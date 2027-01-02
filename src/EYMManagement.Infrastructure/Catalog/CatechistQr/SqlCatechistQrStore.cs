using System.Data;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace EYMManagement.Infrastructure.Catalog.CatechistQr;

internal sealed class SqlCatechistQrStore(
    CatalogDbContext db,
    CatechistQrPayloadProtector protector,
    CatechistQrRenderer renderer,
    TimeProvider clock,
    ICurrentActor actor) : ICatechistQrStore
{
    private const int Deadlock = 1205;
    private const int LockTimeout = 1222;
    private const int UniqueIndexViolation = 2601;
    private const int UniqueConstraintViolation = 2627;
    private const int MaxDigestAttempts = 3;

    public Task<PageFiltered<CatechistQrRosterItem>> ListRosterAsync(
        string? query, string? status, CatalogPage page, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            var normalizedPattern = query is null ? null : $"%{EscapeLike(NormalizeForSearch(query))}%";
            bool? issuedFilter = status switch
            {
                "issued" => true,
                "unissued" => false,
                _ => null
            };

            await db.Database.OpenConnectionAsync(ct);
            try
            {
                await using var command = CreateCommand("""
                    WITH [Roster] AS (
                        SELECT
                            c.[Id] AS [CatechistId],
                            CONCAT(CASE WHEN NULLIF(c.[SaintName], N'') IS NOT NULL THEN c.[SaintName] + N' ' END, c.[SurnameAndMiddleName], N' ', c.[GivenName]) AS [DisplayName],
                            CAST(CASE WHEN q.[CatechistId] IS NULL THEN 0 ELSE 1 END AS bit) AS [Issued],
                            c.[GivenName],
                            c.[SurnameAndMiddleName]
                        FROM [dbo].[Catechists] c
                        LEFT JOIN [dbo].[CatechistQrCodes] q ON q.[CatechistId] = c.[Id]
                        WHERE (@issued IS NULL OR (@issued = 1 AND q.[CatechistId] IS NOT NULL) OR (@issued = 0 AND q.[CatechistId] IS NULL))
                          AND (
                              @pattern IS NULL OR
                              REPLACE(REPLACE(
                                  CONCAT(CASE WHEN NULLIF(c.[SaintName], N'') IS NOT NULL THEN c.[SaintName] + N' ' END, c.[SurnameAndMiddleName], N' ', c.[GivenName]),
                                  N'đ', N'd'), N'Đ', N'd') COLLATE Vietnamese_100_CI_AI LIKE @pattern ESCAPE N'\'
                          )
                    )
                    SELECT [page].[CatechistId], [page].[DisplayName], [page].[Issued], totals.[TotalCount]
                    FROM (SELECT COUNT_BIG(*) AS [TotalCount] FROM [Roster]) totals
                    OUTER APPLY (
                        SELECT [CatechistId], [DisplayName], [Issued], [GivenName], [SurnameAndMiddleName]
                        FROM [Roster]
                        ORDER BY [GivenName], [SurnameAndMiddleName], [CatechistId]
                        OFFSET @offset ROWS FETCH NEXT @size ROWS ONLY
                    ) [page]
                    ORDER BY [page].[GivenName], [page].[SurnameAndMiddleName], [page].[CatechistId];
                    """,
                    new SqlParameter("@issued", SqlDbType.Bit) { Value = (object?)issuedFilter ?? DBNull.Value },
                    new SqlParameter("@pattern", SqlDbType.NVarChar, 256) { Value = (object?)normalizedPattern ?? DBNull.Value },
                    new SqlParameter("@offset", SqlDbType.Int) { Value = page.Offset },
                    new SqlParameter("@size", SqlDbType.Int) { Value = page.Size });

                await using var reader = await command.ExecuteReaderAsync(ct);
                var items = new List<CatechistQrRosterItem>();
                long total = 0;
                while (await reader.ReadAsync(ct))
                {
                    total = reader.GetInt64(3);
                    if (!reader.IsDBNull(0))
                        items.Add(new CatechistQrRosterItem(reader.GetGuid(0), reader.GetString(1), reader.GetBoolean(2)));
                }

                return new PageFiltered<CatechistQrRosterItem>(items, page.Number, page.Size, total);
            }
            finally
            {
                await db.Database.CloseConnectionAsync();
            }
        }, ct);

    public async Task<CatechistQrIssueResponse> IssueMissingAsync(IReadOnlyList<Guid> catechistIds, CancellationToken ct)
    {
        protector.EnsureAvailable();

        var results = new List<CatechistQrIssueResult>(catechistIds.Count);
        foreach (var catechistId in catechistIds)
        {
            ct.ThrowIfCancellationRequested();
            results.Add(await IssueOneAsync(catechistId, ct));
        }

        return new CatechistQrIssueResponse(results);
    }

    public Task ReissueAsync(Guid catechistId, CancellationToken ct)
    {
        protector.EnsureAvailable();

        return SqlServerUnitOfWork.MapAsync(async () =>
        {
            await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
            var committing = false;
            try
            {
                if (!await LockCatechistAsync(catechistId, ct))
                    throw new CatalogException("resource_not_found");

                if (!await HasCodeAsync(catechistId, ct))
                    throw new CatalogException("qr_reissue_requires_code");

                var updated = false;
                for (var attempt = 0; attempt < MaxDigestAttempts && !updated; attempt++)
                {
                    var secret = RandomNumberGenerator.GetBytes(QrToken.SecretByteLength);
                    var digest = SHA256.HashData(secret);
                    var payload = protector.Protect(catechistId, secret);
                    var utcNow = clock.GetUtcNow().UtcDateTime;

                    try
                    {
                        await using var update = CreateCommand("""
                            UPDATE [dbo].[CatechistQrCodes]
                            SET [TokenDigest] = @digest,
                                [ProtectedPayload] = @payload,
                                [UpdatedAt] = @utcNow,
                                [UpdatedBy] = @actor
                            WHERE [CatechistId] = @catechistId;
                            SELECT @@ROWCOUNT;
                            """,
                            GuidParameter("@catechistId", catechistId),
                            DigestParameter("@digest", digest),
                            PayloadParameter("@payload", payload),
                            TimestampParameter("@utcNow", utcNow),
                            ActorParameter(actor.Id));

                        if (await update.ExecuteScalarAsync(ct) is not 1)
                            throw new CatalogException("qr_reissue_requires_code");

                        updated = true;
                    }
                    catch (SqlException ex) when (IsDigestCollision(ex) && attempt + 1 < MaxDigestAttempts)
                    {
                    }
                }

                committing = true;
                await transaction.CommitAsync(ct);
                return true;
            }
            catch (Exception ex) when (committing && !ct.IsCancellationRequested && ex is not CatalogException)
            {
                throw new CatalogException("qr_write_unconfirmed", ex);
            }
            finally
            {
                if (db.Database.GetDbConnection().State == ConnectionState.Open)
                    await db.Database.CloseConnectionAsync();
            }
        }, ct);
    }

    public Task<byte[]> RenderCatechistPngAsync(Guid catechistId, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            protector.EnsureAvailable();
            await db.Database.OpenConnectionAsync(ct);
            try
            {
                await using var command = CreateCommand("""
                    SELECT c.[Id], q.[TokenDigest], q.[ProtectedPayload]
                    FROM [dbo].[Catechists] c
                    LEFT JOIN [dbo].[CatechistQrCodes] q ON q.[CatechistId] = c.[Id]
                    WHERE c.[Id] = @catechistId;
                    """, GuidParameter("@catechistId", catechistId));
                await using var reader = await command.ExecuteReaderAsync(ct);
                if (!await reader.ReadAsync(ct))
                    throw new CatalogException("resource_not_found");
                if (reader.IsDBNull(1) || reader.IsDBNull(2))
                    throw new CatalogException("qr_not_issued");

                var digest = (byte[])reader.GetValue(1);
                var payload = (byte[])reader.GetValue(2);
                var secret = protector.Unprotect(catechistId, payload, digest);
                return renderer.RenderPng(QrToken.Format(secret));
            }
            finally
            {
                await db.Database.CloseConnectionAsync();
            }
        }, ct);

    public Task<CatechistQrExportPdfResult> ExportGroupAsync(IReadOnlyList<Guid> catechistIds, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            var rows = new Dictionary<Guid, (string DisplayName, string? SaintName, string FullName, DateOnly DateOfBirth, byte[]? Digest, byte[]? Payload)>(catechistIds.Count);
            await db.Database.OpenConnectionAsync(ct);
            try
            {
                var paramNames = new string[catechistIds.Count];
                var parameters = new SqlParameter[catechistIds.Count];
                for (var i = 0; i < catechistIds.Count; i++)
                {
                    paramNames[i] = $"@p{i}";
                    parameters[i] = GuidParameter(paramNames[i], catechistIds[i]);
                }

                await using var command = CreateCommand($"""
                    SELECT
                        c.[Id],
                        CONCAT(CASE WHEN NULLIF(c.[SaintName], N'') IS NOT NULL THEN c.[SaintName] + N' ' END, c.[SurnameAndMiddleName], N' ', c.[GivenName]) AS [DisplayName],
                        c.[SaintName],
                        c.[SurnameAndMiddleName],
                        c.[GivenName],
                        c.[DateOfBirth],
                        q.[TokenDigest],
                        q.[ProtectedPayload]
                    FROM [dbo].[Catechists] c
                    LEFT JOIN [dbo].[CatechistQrCodes] q ON q.[CatechistId] = c.[Id]
                    WHERE c.[Id] IN ({string.Join(", ", paramNames)});
                    """, parameters);

                await using var reader = await command.ExecuteReaderAsync(ct);
                while (await reader.ReadAsync(ct))
                {
                    var id = reader.GetGuid(0);
                    var displayName = reader.GetString(1);
                    var saintName = reader.IsDBNull(2) ? null : reader.GetString(2);
                    var surnameAndMiddleName = reader.GetString(3);
                    var givenName = reader.GetString(4);
                    var fullName = $"{surnameAndMiddleName} {givenName}".Trim();
                    var dob = DateOnly.FromDateTime(reader.GetDateTime(5));
                    var digest = reader.IsDBNull(6) ? null : (byte[])reader.GetValue(6);
                    var payload = reader.IsDBNull(7) ? null : (byte[])reader.GetValue(7);
                    rows[id] = (displayName, saintName, fullName, dob, digest, payload);
                }
            }
            finally
            {
                await db.Database.CloseConnectionAsync();
            }

            var renderItems = new List<CatechistQrCardItem>();
            var skipped = new List<CatechistQrExportSkip>();

            foreach (var id in catechistIds)
            {
                if (!rows.TryGetValue(id, out var row))
                {
                    skipped.Add(new CatechistQrExportSkip(id, null, "not_found"));
                    continue;
                }

                if (row.Digest is null || row.Payload is null)
                {
                    skipped.Add(new CatechistQrExportSkip(id, row.DisplayName, "unissued"));
                    continue;
                }

                var secret = protector.Unprotect(id, row.Payload, row.Digest);
                renderItems.Add(new CatechistQrCardItem(row.SaintName, row.FullName, row.DateOfBirth, QrToken.Format(secret)));
            }

            if (renderItems.Count == 0)
                return new CatechistQrExportPdfResult(null, skipped);

            var pdfBytes = renderer.RenderPdf(renderItems);
            return new CatechistQrExportPdfResult(pdfBytes, skipped);
        }, ct);

    public Task<CatechistSelfQrResponse> ReadMineAsync(Guid accountId, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            await db.Database.OpenConnectionAsync(ct);
            try
            {
                await using var command = CreateCommand("""
                    SELECT CASE WHEN q.[CatechistId] IS NULL THEN CAST(0 AS bit) ELSE CAST(1 AS bit) END
                    FROM [dbo].[AccountCatechistLinks] l
                    LEFT JOIN [dbo].[CatechistQrCodes] q ON q.[CatechistId] = l.[CatechistId]
                    WHERE l.[AccountId] = @accountId;
                    """, GuidParameter("@accountId", accountId));
                var scalar = await command.ExecuteScalarAsync(ct);
                if (scalar is null or DBNull)
                    return new CatechistSelfQrResponse("unlinked");

                return (bool)scalar
                    ? new CatechistSelfQrResponse("ready")
                    : new CatechistSelfQrResponse("unissued");
            }
            finally
            {
                await db.Database.CloseConnectionAsync();
            }
        }, ct);

    public Task<byte[]> RenderMinePngAsync(Guid accountId, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            protector.EnsureAvailable();
            await db.Database.OpenConnectionAsync(ct);
            try
            {
                await using var command = CreateCommand("""
                    SELECT l.[CatechistId], q.[TokenDigest], q.[ProtectedPayload]
                    FROM [dbo].[AccountCatechistLinks] l
                    LEFT JOIN [dbo].[CatechistQrCodes] q ON q.[CatechistId] = l.[CatechistId]
                    WHERE l.[AccountId] = @accountId;
                    """, GuidParameter("@accountId", accountId));
                await using var reader = await command.ExecuteReaderAsync(ct);
                if (!await reader.ReadAsync(ct))
                    throw new CatalogException("resource_not_found");
                if (reader.IsDBNull(1) || reader.IsDBNull(2))
                    throw new CatalogException("qr_not_issued");

                var catechistId = reader.GetGuid(0);
                var digest = (byte[])reader.GetValue(1);
                var payload = (byte[])reader.GetValue(2);
                var secret = protector.Unprotect(catechistId, payload, digest);
                return renderer.RenderPng(QrToken.Format(secret));
            }
            finally
            {
                await db.Database.CloseConnectionAsync();
            }
        }, ct);

    private async Task<CatechistQrIssueResult> IssueOneAsync(Guid catechistId, CancellationToken ct)
    {
        var committing = false;
        try
        {
            await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
            if (!await LockCatechistAsync(catechistId, ct))
                return new CatechistQrIssueResult(catechistId, "failed", "not_found");

            if (await HasCodeAsync(catechistId, ct))
                return new CatechistQrIssueResult(catechistId, "skipped", "already_issued");

            var inserted = false;
            for (var attempt = 0; attempt < MaxDigestAttempts && !inserted; attempt++)
            {
                var secret = RandomNumberGenerator.GetBytes(QrToken.SecretByteLength);
                var digest = SHA256.HashData(secret);
                var payload = protector.Protect(catechistId, secret);
                var utcNow = clock.GetUtcNow().UtcDateTime;

                try
                {
                    await using var insert = CreateCommand("""
                        INSERT INTO [dbo].[CatechistQrCodes]
                            ([CatechistId], [TokenDigest], [ProtectedPayload], [CreatedAt], [UpdatedAt], [CreatedBy], [UpdatedBy])
                        VALUES (@catechistId, @digest, @payload, @utcNow, @utcNow, @actor, @actor);
                        """,
                        GuidParameter("@catechistId", catechistId),
                        DigestParameter("@digest", digest),
                        PayloadParameter("@payload", payload),
                        TimestampParameter("@utcNow", utcNow),
                        ActorParameter(actor.Id));
                    await insert.ExecuteNonQueryAsync(ct);
                    inserted = true;
                }
                catch (SqlException ex) when (IsDigestCollision(ex) && attempt + 1 < MaxDigestAttempts)
                {
                }
            }

            committing = true;
            await transaction.CommitAsync(ct);
            return new CatechistQrIssueResult(catechistId, "issued", null);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            throw;
        }
        catch (CatalogException ex) when (ex.Code == "qr_render_unavailable")
        {
            throw;
        }
        catch (SqlException ex) when (IsStorageBusy(ex))
        {
            return new CatechistQrIssueResult(catechistId, "failed", "storage_busy");
        }
        catch (Exception) when (committing)
        {
            return new CatechistQrIssueResult(catechistId, "failed", "qr_write_unconfirmed");
        }
        catch (Exception)
        {
            return new CatechistQrIssueResult(catechistId, "failed", "qr_issue_failed");
        }
        finally
        {
            if (db.Database.GetDbConnection().State == ConnectionState.Open)
                await db.Database.CloseConnectionAsync();
        }
    }

    private async Task<bool> LockCatechistAsync(Guid catechistId, CancellationToken ct)
    {
        await using var command = CreateCommand("""
            SELECT 1 FROM [dbo].[Catechists] WITH (UPDLOCK, HOLDLOCK, INDEX(PK_Catechists)) WHERE [Id] = @id;
            """, GuidParameter("@id", catechistId));
        return await command.ExecuteScalarAsync(ct) is 1;
    }

    private async Task<bool> HasCodeAsync(Guid catechistId, CancellationToken ct)
    {
        await using var command = CreateCommand("""
            SELECT 1 FROM [dbo].[CatechistQrCodes] WHERE [CatechistId] = @id;
            """, GuidParameter("@id", catechistId));
        return await command.ExecuteScalarAsync(ct) is 1;
    }

    private SqlCommand CreateCommand(string sql, params SqlParameter[] parameters)
    {
        var command = ((SqlConnection)db.Database.GetDbConnection()).CreateCommand();
        command.CommandText = sql;
        command.Transaction = (SqlTransaction?)db.Database.CurrentTransaction?.GetDbTransaction();
        command.Parameters.AddRange(parameters);
        return command;
    }

    private static bool IsStorageBusy(SqlException ex) =>
        ex.Errors.Cast<SqlError>().Any(error => error.Number is Deadlock or LockTimeout);

    private static bool IsDigestCollision(SqlException ex) =>
        ex.Errors.Cast<SqlError>().Any(error =>
            error.Number is UniqueIndexViolation or UniqueConstraintViolation &&
            error.Message.Contains(CatechistQrModel.DigestIndexName, StringComparison.OrdinalIgnoreCase));

    private static string NormalizeForSearch(string value)
    {
        var decomposed = value.Trim().Normalize(NormalizationForm.FormD);
        var builder = new StringBuilder(decomposed.Length);
        foreach (var ch in decomposed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) == UnicodeCategory.NonSpacingMark)
                continue;
            builder.Append(ch is 'đ' or 'Đ' ? 'd' : char.ToLowerInvariant(ch));
        }

        return builder.ToString();
    }

    private static string EscapeLike(string value) =>
        value.Replace(@"\", @"\\", StringComparison.Ordinal)
            .Replace("%", @"\%", StringComparison.Ordinal)
            .Replace("_", @"\_", StringComparison.Ordinal)
            .Replace("[", @"\[", StringComparison.Ordinal);

    private static SqlParameter GuidParameter(string name, Guid value) =>
        new(name, SqlDbType.UniqueIdentifier) { Value = value };

    private static SqlParameter DigestParameter(string name, byte[] value) =>
        new(name, SqlDbType.Binary, 32) { Value = value };

    private static SqlParameter PayloadParameter(string name, byte[] value) =>
        new(name, SqlDbType.VarBinary, 512) { Value = value };

    private static SqlParameter TimestampParameter(string name, DateTime value) =>
        new(name, SqlDbType.DateTime2) { Scale = 7, Value = value };

    private static SqlParameter ActorParameter(string value) =>
        new("@actor", SqlDbType.NVarChar, -1) { Value = value };
}
