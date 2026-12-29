using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Xml.Linq;
using EYMManagement.Application.Catalog;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.DataProtection.KeyManagement;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace EYMManagement.Infrastructure.Catalog.CatechistQr;

internal sealed class CatechistQrPayloadProtector(IConfiguration configuration) : IDisposable
{
    private const string RootPurpose = "EYMManagement.CatechistQr.v1";
    private const string DefaultApplicationName = "EYMManagement.CatechistQr";
    private const int MaxProtectedPayloadLength = 512;

    private readonly Lock sync = new();
    private IDataProtectionProvider? provider;
    private ServiceProvider? keyServices;
    private readonly List<X509Certificate2> certificates = [];
    private bool initialized;
    private bool available;

    public void EnsureAvailable()
    {
        if (!TryGetProvider(out _))
            throw new CatalogException("qr_render_unavailable");
    }

    public byte[] Protect(Guid catechistId, ReadOnlySpan<byte> secret)
    {
        if (secret.Length != QrToken.SecretByteLength)
            throw new ArgumentException("QR secret must be 32 bytes.", nameof(secret));

        if (!TryGetProvider(out var current))
            throw new CatalogException("qr_render_unavailable");

        try
        {
            var protector = current.CreateProtector(RootPurpose, catechistId.ToString("D"));
            var protectedBytes = protector.Protect(secret.ToArray());
            if (protectedBytes.Length == 0 || protectedBytes.Length > MaxProtectedPayloadLength)
                throw new CatalogException("qr_render_unavailable");

            return protectedBytes;
        }
        catch (CatalogException)
        {
            throw;
        }
        catch (Exception)
        {
            throw new CatalogException("qr_render_unavailable");
        }
    }

    public byte[] Unprotect(Guid catechistId, byte[] protectedPayload, byte[] expectedDigest)
    {
        if (!TryGetProvider(out var current))
            throw new CatalogException("qr_render_unavailable");

        try
        {
            var protector = current.CreateProtector(RootPurpose, catechistId.ToString("D"));
            var secret = protector.Unprotect(protectedPayload);
            if (secret.Length != QrToken.SecretByteLength ||
                !CryptographicOperations.FixedTimeEquals(SHA256.HashData(secret), expectedDigest))
            {
                throw new CatalogException("qr_render_unavailable");
            }

            return secret;
        }
        catch (CatalogException)
        {
            throw;
        }
        catch (Exception)
        {
            throw new CatalogException("qr_render_unavailable");
        }
    }

    public void Dispose()
    {
        lock (sync)
        {
            keyServices?.Dispose();
            keyServices = null;
            foreach (var cert in certificates)
                cert.Dispose();
            certificates.Clear();
            provider = null;
            available = false;
            initialized = true;
        }
    }

    private bool TryGetProvider(out IDataProtectionProvider result)
    {
        lock (sync)
        {
            if (initialized)
            {
                result = provider!;
                return available;
            }

            initialized = true;
            available = TryInitialize(out var created);
            provider = created;
            result = provider!;
            return available;
        }
    }

    private bool TryInitialize(out IDataProtectionProvider? created)
    {
        created = null;
        var keyPath = configuration["CatechistQr:KeyPath"];
        var certPath = configuration["CatechistQr:KeyCertificatePath"];
        var certPassword = configuration["CatechistQr:KeyCertificatePassword"];
        var appName = configuration["CatechistQr:ApplicationName"];
        if (string.IsNullOrWhiteSpace(appName))
            appName = DefaultApplicationName;

        var allowInitialize = string.Equals(
            configuration["CatechistQr:AllowInitializeKeyRing"], "true", StringComparison.OrdinalIgnoreCase);

        if (string.IsNullOrWhiteSpace(keyPath) || string.IsNullOrWhiteSpace(certPath))
            return false;

        string fullKeyPath;
        try
        {
            fullKeyPath = NormalizeDirectoryPath(keyPath);
        }
        catch (Exception)
        {
            return false;
        }

        var defaultKeyPath = configuration["DataProtection:KeyPath"];
        if (!string.IsNullOrWhiteSpace(defaultKeyPath))
        {
            try
            {
                var fullDefaultPath = NormalizeDirectoryPath(defaultKeyPath);
                if (PathsOverlap(fullKeyPath, fullDefaultPath))
                    return false;
            }
            catch (Exception)
            {
                return false;
            }
        }

        if (!File.Exists(certPath))
            return false;

        var directoryExists = Directory.Exists(fullKeyPath);
        var existingKeyFiles = directoryExists
            ? Directory.GetFiles(fullKeyPath, "key-*.xml", SearchOption.TopDirectoryOnly)
            : [];

        if (existingKeyFiles.Length == 0 && !allowInitialize)
            return false;

        foreach (var file in existingKeyFiles)
        {
            if (!IsEncryptedKeyFile(file))
                return false;
        }

        var loaded = new List<X509Certificate2>();
        ServiceProvider? services = null;
        try
        {
            var signingCert = X509CertificateLoader.LoadPkcs12FromFile(
                certPath, certPassword, X509KeyStorageFlags.EphemeralKeySet);
            loaded.Add(signingCert);

            var decryptionSection = configuration.GetSection("CatechistQr:DecryptionCertificates");
            foreach (var child in decryptionSection.GetChildren())
            {
                var path = child["Path"];
                if (string.IsNullOrWhiteSpace(path) || !File.Exists(path))
                    return false;
                var pass = child["Password"];
                loaded.Add(X509CertificateLoader.LoadPkcs12FromFile(
                    path, pass, X509KeyStorageFlags.EphemeralKeySet));
            }

            if (!directoryExists)
                Directory.CreateDirectory(fullKeyPath);

            var collection = new ServiceCollection();
            collection.AddDataProtection()
                .PersistKeysToFileSystem(new DirectoryInfo(fullKeyPath))
                .SetApplicationName(appName)
                .ProtectKeysWithCertificate(signingCert)
                .UnprotectKeysWithAnyCertificate(loaded.ToArray());
            services = collection.BuildServiceProvider();

            // A protect probe can generate a fresh key, so first validate all persisted keys.
            var existingKeys = services.GetRequiredService<IKeyManager>().GetAllKeys();
            if (existingKeys.Count < existingKeyFiles.Length || existingKeys.Any(key => key.CreateEncryptor() is null))
                return false;

            var dp = services.GetRequiredService<IDataProtectionProvider>();
            var probeProtector = dp.CreateProtector(RootPurpose, "probe");
            var probeInput = new byte[] { 0x45, 0x59, 0x4D, 0x51, 0x52 };
            var probeProtected = probeProtector.Protect(probeInput);
            var probeUnprotected = probeProtector.Unprotect(probeProtected);
            if (!probeInput.AsSpan().SequenceEqual(probeUnprotected))
                return false;

            var keyFilesAfter = Directory.GetFiles(fullKeyPath, "key-*.xml", SearchOption.TopDirectoryOnly);
            if (keyFilesAfter.Length == 0 || keyFilesAfter.Any(file => !IsEncryptedKeyFile(file)))
                return false;

            certificates.AddRange(loaded);
            loaded.Clear();
            keyServices = services;
            services = null;
            created = dp;
            return true;
        }
        catch (Exception)
        {
            return false;
        }
        finally
        {
            services?.Dispose();
            foreach (var cert in loaded)
                cert.Dispose();
        }
    }

    private static string NormalizeDirectoryPath(string path) =>
        Path.GetFullPath(path).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar)
        + Path.DirectorySeparatorChar;

    private static bool PathsOverlap(string a, string b)
    {
        var comparison = OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
        return a.StartsWith(b, comparison) || b.StartsWith(a, comparison);
    }

    private static bool IsEncryptedKeyFile(string path)
    {
        try
        {
            var document = XDocument.Load(path);
            var hasEncryptedSecret = document.Descendants().Any(e =>
                string.Equals(e.Name.LocalName, "encryptedSecret", StringComparison.OrdinalIgnoreCase));
            var hasPlaintextMasterKey = document.Descendants().Any(e =>
                string.Equals(e.Name.LocalName, "masterKey", StringComparison.OrdinalIgnoreCase));
            return hasEncryptedSecret && !hasPlaintextMasterKey;
        }
        catch (Exception)
        {
            return false;
        }
    }
}
