using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using EYMManagement.Application.Catalog;

namespace EYMManagement.Infrastructure.Catalog.Children.Workbook;

internal sealed class WorkbookWorkspace : IWorkbookAdmission, IWorkbookFiles, IAsyncDisposable
{
    internal const long DefaultInputLimit = 5L * 1024 * 1024;
    internal const long DefaultOutputLimit = 512L * 1024 * 1024;
    internal const long DefaultAggregateLimit = 1024L * 1024 * 1024;
    internal const int DefaultArtifactLimit = 64;
    internal const int RecoveryLimit = 16;
    private static readonly TimeSpan AbandonedAge = TimeSpan.FromHours(24);
    private static readonly HashSet<string> LocalBindings = new(StringComparer.OrdinalIgnoreCase);
    private readonly ProbeOptions? probe;
    private readonly TimeProvider clock;
    private readonly IServiceProvider services;
    private readonly SemaphoreSlim slots = new(2, 2);
    private readonly object sync = new();
    private Dictionary<string, long> charges = new(StringComparer.OrdinalIgnoreCase);
    private readonly HashSet<string> active = new(StringComparer.OrdinalIgnoreCase);
    private Dictionary<string, DateTimeOffset> restartStages = new(StringComparer.OrdinalIgnoreCase);
    private readonly Queue<string> pending = new();
    private string? root;
    private long inputLimit = DefaultInputLimit;
    private long outputLimit = DefaultOutputLimit;
    private long aggregateLimit = DefaultAggregateLimit;
    private int artifactLimit = DefaultArtifactLimit;
    private volatile bool bound;
    private FileStream? ownerLock;
    private string? localBinding;
    private long bytes;
    private int artifacts;

    public WorkbookWorkspace(ProbeOptions? probe, TimeProvider clock, IServiceProvider services)
    {
        this.probe = probe;
        this.clock = clock;
        this.services = services;
    }

    internal sealed class ProbeOptions
    {
        public ProbeOptions(string root, long inputLimit, long outputLimit, long aggregateLimit, int artifactLimit,
            Action<string, Stream?, long, byte[]?, CancellationToken> observe)
        {
            Root = root;
            InputLimit = inputLimit;
            OutputLimit = outputLimit;
            AggregateLimit = aggregateLimit;
            ArtifactLimit = artifactLimit;
            Observe = observe;
        }

        internal Func<string, FileAttributes>? ReadAttributes { get; set; }
        internal string Root { get; }
        internal long InputLimit { get; }
        internal long OutputLimit { get; }
        internal long AggregateLimit { get; }
        internal int ArtifactLimit { get; }
        internal Action<string, Stream?, long, byte[]?, CancellationToken> Observe { get; }
    }

    public async ValueTask<IAsyncDisposable> EnterAsync(CancellationToken ct)
    {
        if (!await slots.WaitAsync(0, ct))
            throw new CatalogException("excel_busy");
        return new Slot(slots);
    }

    public async ValueTask<IWorkbookOperation> BeginAsync(CancellationToken requestAborted, CancellationToken stopping)
    {
        EnsureRoot();
        if (!await slots.WaitAsync(0, requestAborted))
            throw new CatalogException("excel_busy");
        var budget = CancellationTokenSource.CreateLinkedTokenSource(requestAborted, stopping);
        var timer = clock.CreateTimer(_ => budget.Cancel(), null, TimeSpan.FromSeconds(60), Timeout.InfiniteTimeSpan);
        return new Operation(this, budget, timer);
    }

    public async ValueTask<IStagedWorkbook> CopyInputAsync(Stream body, CancellationToken ct)
    {
        EnsureRoot();
        StageStream? stream = null;
        try
        {
            stream = Create(input: true, ct);
            var buffer = new byte[64 * 1024];
            while (true)
            {
                var read = await body.ReadAsync(buffer, ct);
                if (read == 0)
                    break;
                stream.Accept(buffer.AsSpan(0, read));
            }

            await stream.FlushAsync(ct);
            stream.ReportCommitted();
            stream.Freeze();
            var digest = stream.Digest();
            Observe("input-ready", stream, stream.Length, digest, ct);
            var staged = stream;
            stream = null;
            return new StagedInput(this, staged, digest);
        }
        catch
        {
            if (stream is not null)
                await ReleaseAsync(stream, ct);
            throw;
        }
    }

    public ValueTask<IExportStage> CreateOutputAsync(CancellationToken ct)
    {
        EnsureRoot();
        return ValueTask.FromResult<IExportStage>(new ExportOutput(this, Create(input: false, ct)));
    }

    internal (long Bytes, int Artifacts) GetStageUsage()
    {
        lock (sync)
            return (bytes, artifacts);
    }

    internal void Observe(string point, Stream? stream, long length, byte[]? digest, CancellationToken ct)
    {
        if (probe is null)
            return;
        try
        {
            probe.Observe(point, stream, length, digest, ct);
        }
        catch (IOException)
        {
            Log("storage_busy");
            throw new CatalogException("storage_busy");
        }
        catch (InvalidOperationException)
        {
            Log("server_error");
            throw new CatalogException("server_error");
        }
    }

    internal int Take(StageStream stream, int requested)
    {
        lock (sync)
        {
            var fileRoom = Math.Max(0, (stream.Input ? inputLimit : outputLimit) - stream.Committed);
            var aggregateRoom = Math.Max(0, aggregateLimit - bytes);
            var room = (int)Math.Min(requested, Math.Min(fileRoom, aggregateRoom));
            if (room > 0)
            {
                bytes += room;
                charges[stream.Path] = charges.GetValueOrDefault(stream.Path) + room;
            }

            return room;
        }
    }

    internal void Rollback(StageStream stream, int count)
    {
        lock (sync)
        {
            bytes -= count;
            charges[stream.Path] = Math.Max(0, charges.GetValueOrDefault(stream.Path) - count);
        }
    }

    internal void FailLimit(StageStream stream)
    {
        var fileRoom = (stream.Input ? inputLimit : outputLimit) - stream.Committed;
        if (stream.Input && fileRoom <= 0)
            throw new CatalogException("workbook_too_large");
        Log("storage_busy");
        throw new CatalogException("storage_busy");
    }

    internal void Reconcile(StageStream stream)
    {
        lock (sync)
        {
            var recorded = charges.GetValueOrDefault(stream.Path);
            var actual = stream.Committed;
            bytes += actual - recorded;
            charges[stream.Path] = actual;
        }
    }

    public async ValueTask DisposeAsync()
    {
        try
        {
            if (ownerLock is not null)
                await ownerLock.DisposeAsync();
        }
        finally
        {
            ReleaseLocalBinding();
        }
    }

    private StageStream Create(bool input, CancellationToken ct)
    {
        Recover();
        var path = Path.Combine(root!, Guid.NewGuid().ToString("N") + ".stage");
        lock (sync)
        {
            if (artifacts >= artifactLimit)
            {
                Log("storage_busy");
                throw new CatalogException("storage_busy");
            }
            charges.Add(path, 0);
            active.Add(path);
            artifacts++;
        }

        try
        {
            Observe("stage-before-create", null, 0, null, ct);
            ct.ThrowIfCancellationRequested();
            var file = new FileStream(path, FileMode.CreateNew, FileAccess.ReadWrite, FileShare.None, 64 * 1024, FileOptions.Asynchronous);
            return new StageStream(this, file, path, input, ct);
        }
        catch (Exception error)
        {
            lock (sync)
            {
                active.Remove(path);
                Forget(path);
            }
            if (error is IOException or UnauthorizedAccessException)
            {
                Log("storage_busy");
                throw new CatalogException("storage_busy");
            }
            throw;
        }
    }

    private async ValueTask ReleaseAsync(StageStream stream, CancellationToken _)
    {
        lock (sync)
        {
            if (!active.Remove(stream.Path))
                return;
        }
        var deleted = false;
        try
        {
            await stream.DisposeAsync();
            deleted = TryDelete(stream.Path, stream.Committed);
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        {
            Log("storage_busy");
        }
        finally
        {
            lock (sync)
            {
                if (deleted)
                    Forget(stream.Path);
                else
                    pending.Enqueue(stream.Path);
            }
        }
    }

    private bool TryDelete(string path, long length)
    {
        try
        {
            Observe("stage-before-delete", null, length, null, CancellationToken.None);
            File.Delete(path);
            return true;
        }
        catch (Exception error) when (error is CatalogException or IOException or UnauthorizedAccessException)
        {
            Log("storage_busy");
            return false;
        }
    }

    private void Forget(string path)
    {
        if (charges.Remove(path, out var length))
        {
            bytes -= length;
            artifacts--;
        }
    }

    private void Recover()
    {
        KeyValuePair<string, long>[] victims;
        lock (sync)
        {
            foreach (var path in restartStages.Where(pair => clock.GetUtcNow() >= pair.Value).Select(pair => pair.Key).ToArray())
            {
                restartStages.Remove(path);
                pending.Enqueue(path);
            }
            victims = new KeyValuePair<string, long>[Math.Min(RecoveryLimit, pending.Count)];
            for (var index = 0; index < victims.Length; index++)
            {
                var path = pending.Dequeue();
                victims[index] = KeyValuePair.Create(path, charges[path]);
            }
        }

        foreach (var (path, length) in victims)
        {
            var deleted = TryDelete(path, length);
            lock (sync)
            {
                if (deleted)
                    Forget(path);
                else
                    pending.Enqueue(path);
            }
        }
    }

    private void EnsureRoot()
    {
        if (bound)
            return;
        lock (sync)
        {
            if (bound)
                return;
            if (probe is not null)
            {
                root = probe.Root;
                inputLimit = probe.InputLimit;
                outputLimit = probe.OutputLimit;
                aggregateLimit = probe.AggregateLimit;
                artifactLimit = probe.ArtifactLimit;
            }
            else
            {
                var configured = Environment.GetEnvironmentVariable("EYM_WORKBOOK_ROOT");
                if (!string.IsNullOrWhiteSpace(configured))
                {
                    root = Path.GetFullPath(configured);
                }
                else
                {
                    var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                    if (!Path.IsPathFullyQualified(local))
                        throw new CatalogException("storage_busy");
                    var deployment = Path.TrimEndingDirectorySeparator(AppContext.BaseDirectory);
                    if (OperatingSystem.IsWindows())
                        deployment = deployment.ToUpperInvariant();
                    var key = Convert.ToHexString(SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(deployment)));
                    var basePath = Path.Combine(local, "EYMManagement", "Workbook", key);
                    lock (LocalBindings)
                    {
                        root = basePath;
                        for (var index = 1; !LocalBindings.Add(root); index++)
                            root = basePath + "-" + index.ToString(System.Globalization.CultureInfo.InvariantCulture);
                        localBinding = root;
                    }
                }
            }

            FileStream? candidate = null;
            try
            {
                root = Path.GetFullPath(root!);
                CheckAncestry(root);
                CreatePrivateRoot(root);
                CheckAncestry(root);
                var lockPath = Path.Combine(root, "owner.lock");
                if (TryAttributes(lockPath) is { } metadata &&
                    (metadata & (FileAttributes.Directory | FileAttributes.ReparsePoint)) != 0)
                    throw new CatalogException("storage_busy");
                candidate = new FileStream(lockPath, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
                AccountExisting();
                ownerLock = candidate;
                candidate = null;
                bound = true;
            }
            catch (Exception error) when (error is CatalogException or IOException or UnauthorizedAccessException or ArgumentException)
            {
                Log("storage_busy");
                throw new CatalogException("storage_busy");
            }
            finally
            {
                if (!bound)
                {
                    try
                    {
                        candidate?.Dispose();
                    }
                    finally
                    {
                        ReleaseLocalBinding();
                    }
                }
            }
        }
    }

    private void ReleaseLocalBinding()
    {
        lock (LocalBindings)
        {
            if (localBinding is not null)
                LocalBindings.Remove(localBinding);
            localBinding = null;
        }
    }

    private void AccountExisting()
    {
        var candidateCharges = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);
        var candidateRestartStages = new Dictionary<string, DateTimeOffset>(StringComparer.OrdinalIgnoreCase);
        long total = 0;
        foreach (var path in Directory.EnumerateFileSystemEntries(root!))
        {
            if (Path.GetFileName(path) == "owner.lock")
                continue;
            if (candidateCharges.Count >= artifactLimit || !path.EndsWith(".stage", StringComparison.OrdinalIgnoreCase) ||
                TryAttributes(path) is not { } metadata || (metadata & (FileAttributes.Directory | FileAttributes.ReparsePoint)) != 0)
                throw new CatalogException("storage_busy");
            var length = new FileInfo(path).Length;
            if (length > aggregateLimit - total || !candidateCharges.TryAdd(path, length))
                throw new CatalogException("storage_busy");
            total += length;
            candidateRestartStages.Add(path, File.GetLastWriteTimeUtc(path) + AbandonedAge);
            Observe("inventory-adoption-checkpoint", null, length, null, CancellationToken.None);
        }

        charges = candidateCharges;
        restartStages = candidateRestartStages;
        bytes = total;
        artifacts = candidateCharges.Count;
    }

    private void Log(string code) => WorkbookOperationLog.Write(services, code);

    private void CheckAncestry(string path)
    {
        if (Path.GetDirectoryName(path) is { } parent)
            CheckAncestry(parent);
        if (TryAttributes(path) is { } metadata &&
            ((metadata & FileAttributes.Directory) == 0 || (metadata & FileAttributes.ReparsePoint) != 0))
            throw new CatalogException("storage_busy");
    }

    private FileAttributes? TryAttributes(string path)
    {
        try
        {
            return probe?.ReadAttributes?.Invoke(path) ?? File.GetAttributes(path);
        }
        catch (Exception error) when (error is FileNotFoundException or DirectoryNotFoundException)
        {
            return null;
        }
    }

    private static void CreatePrivateRoot(string path)
    {
        if (!OperatingSystem.IsWindows())
        {
            const UnixFileMode mode = UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute;
            Directory.CreateDirectory(path, mode);
            File.SetUnixFileMode(path, mode);
            return;
        }
        var identity = WindowsIdentity.GetCurrent().User ?? throw new InvalidOperationException();
        var security = new DirectorySecurity();
        security.SetAccessRuleProtection(isProtected: true, preserveInheritance: false);
        security.AddAccessRule(new FileSystemAccessRule(identity, FileSystemRights.FullControl,
            InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit, PropagationFlags.None, AccessControlType.Allow));
        var directory = new DirectoryInfo(path);
        if (directory.Exists)
            directory.SetAccessControl(security);
        else
        {
            directory.Parent!.Create();
            directory.Create(security);
        }
    }

    private void ReleaseSlot() => slots.Release();

    private sealed class Slot(SemaphoreSlim gate) : IAsyncDisposable
    {
        public ValueTask DisposeAsync()
        {
            gate.Release();
            return ValueTask.CompletedTask;
        }
    }

    private sealed class Operation(WorkbookWorkspace owner, CancellationTokenSource budget, ITimer timer) : IWorkbookOperation
    {
        private int released;
        public CancellationToken Token => budget.Token;

        public ValueTask DisposeAsync()
        {
            if (Interlocked.Exchange(ref released, 1) != 0)
                return ValueTask.CompletedTask;
            timer.Dispose();
            budget.Dispose();
            owner.ReleaseSlot();
            return ValueTask.CompletedTask;
        }
    }

    private sealed class StagedInput(WorkbookWorkspace owner, StageStream stream, byte[] digest) : IStagedWorkbook
    {
        public Stream Content => stream;
        public byte[] Digest { get; } = digest;
        public long Length => stream.Length;

        public ValueTask DisposeAsync() => owner.ReleaseAsync(stream, CancellationToken.None);
    }

    private sealed class ExportOutput(WorkbookWorkspace owner, StageStream stream) : IExportStage
    {
        public Stream Destination => stream;
        public Stream Content => stream;
        public long Length => stream.Length;

        public void Complete()
        {
            stream.Flush();
            stream.ReportCommitted();
            owner.Reconcile(stream);
            stream.Position = 0;
            owner.Observe("export-ready", stream, stream.Length, null, stream.Token);
        }

        public ValueTask DisposeAsync() => owner.ReleaseAsync(stream, CancellationToken.None);
    }
}

internal sealed class StageStream : Stream
{
    private readonly WorkbookWorkspace owner;
    private readonly FileStream file;
    private readonly IncrementalHash hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
    private readonly CancellationToken token;
    private bool frozen;
    private bool closed;
    private bool reported;

    internal StageStream(WorkbookWorkspace owner, FileStream file, string path, bool input, CancellationToken token)
    {
        this.owner = owner;
        this.file = file;
        Path = path;
        Input = input;
        this.token = token;
    }

    internal string Path { get; }
    internal bool Input { get; }
    internal long Committed { get; private set; }
    internal CancellationToken Token => token;
    public override bool CanRead => !closed && file.CanRead;
    public override bool CanSeek => !closed && file.CanSeek;
    public override bool CanWrite => !closed && !frozen;
    public override long Length => file.Length;
    public override long Position
    {
        get => file.Position;
        set => file.Position = value;
    }

    public override void Flush() => file.Flush();
    public override Task FlushAsync(CancellationToken cancellationToken) => file.FlushAsync(cancellationToken);
    public override int Read(byte[] buffer, int offset, int count) => file.Read(buffer, offset, count);
    public override int Read(Span<byte> buffer) => file.Read(buffer);
    public override ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken cancellationToken = default) =>
        file.ReadAsync(buffer, cancellationToken);
    public override long Seek(long offset, SeekOrigin origin) => file.Seek(offset, origin);
    public override void SetLength(long value) => throw new NotSupportedException();

    public override void Write(byte[] buffer, int offset, int count) => Accept(buffer.AsSpan(offset, count));
    public override void Write(ReadOnlySpan<byte> buffer) => Accept(buffer);
    public override ValueTask WriteAsync(ReadOnlyMemory<byte> buffer, CancellationToken cancellationToken = default)
    {
        Accept(buffer.Span);
        return ValueTask.CompletedTask;
    }

    public void Accept(ReadOnlySpan<byte> data)
    {
        if (frozen)
            throw new NotSupportedException();
        while (!data.IsEmpty)
        {
            var position = file.Position;
            var growth = (int)Math.Max(0, position + data.Length - Committed);
            var granted = growth == 0 ? 0 : owner.Take(this, growth);
            if (growth > 0 && granted == 0)
            {
                Report(Committed);
                owner.FailLimit(this);
            }
            var allowed = growth == 0 ? data.Length : (int)Math.Max(0, Committed - position) + granted;
            var count = Math.Min(data.Length, allowed);
            if (count <= 0)
                owner.FailLimit(this);
            var slice = data[..count];
            var extends = position + count > Committed;
            if (extends)
            {
                try
                {
                    owner.Observe("stage-before-write", null, position + count, null, token);
                }
                catch
                {
                    Report(position + count);
                    owner.Rollback(this, granted);
                    throw;
                }
            }

            try
            {
                file.Write(slice);
                file.Flush(true);
            }
            catch (IOException)
            {
                if (granted > 0)
                    owner.Rollback(this, granted);
                Report(Committed);
                owner.FailLimit(this);
                throw;
            }

            if (position >= Committed)
                hash.AppendData(slice);
            else if (position + count > Committed)
                hash.AppendData(slice[(int)(Committed - position)..]);
            if (file.Position > Committed)
                Committed = file.Position;
            data = data[count..];
            if (!data.IsEmpty)
            {
                Report(Committed);
                owner.FailLimit(this);
            }
        }
    }

    internal void ReportCommitted() => Report(Committed);

    private void Report(long length)
    {
        if (reported || length <= 0)
            return;
        reported = true;
        owner.Observe("stage-after-write", null, length, null, token);
    }

    internal void BeforeZipClose() => owner.Observe("export-before-zip-close", null, Committed, null, token);

    internal void Freeze()
    {
        file.Flush();
        file.Position = 0;
        frozen = true;
    }

    internal byte[] Digest() => hash.GetHashAndReset();

    internal void CloseFile()
    {
        if (closed)
            return;
        closed = true;
        file.Dispose();
    }

    public override ValueTask DisposeAsync()
    {
        try
        {
            CloseFile();
        }
        finally
        {
            hash.Dispose();
        }
        return ValueTask.CompletedTask;
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
            CloseFile();
        base.Dispose(disposing);
    }
}

internal sealed class LeaveOpenStream(Stream inner) : Stream
{
    public override bool CanRead => inner.CanRead;
    public override bool CanSeek => inner.CanSeek;
    public override bool CanWrite => false;
    public override long Length => inner.Length;
    public override long Position { get => inner.Position; set => inner.Position = value; }
    public override void Flush() { }
    public override int Read(byte[] buffer, int offset, int count) => inner.Read(buffer, offset, count);
    public override int Read(Span<byte> buffer) => inner.Read(buffer);
    public override ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken cancellationToken = default) =>
        inner.ReadAsync(buffer, cancellationToken);
    public override long Seek(long offset, SeekOrigin origin) => inner.Seek(offset, origin);
    public override void SetLength(long value) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    protected override void Dispose(bool disposing) { }
}
