using System.Text;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace EYMManagement.Infrastructure.Persistence;

internal static class CatalogKeyEncoding
{
    // SQL Server pads a shorter varbinary with zeros, so a trailing NUL must stay distinct.
    internal static readonly ValueConverter<string, byte[]> Converter = new(
        value => Encode(value),
        value => Decode(value));

    public static byte[] Encode(string normalizedKey)
    {
        var bytes = Encoding.UTF8.GetBytes(normalizedKey);
        var encoded = new byte[bytes.Length + CountZeros(bytes)];
        var written = 0;
        foreach (var value in bytes)
        {
            encoded[written++] = value;
            if (value == 0)
                encoded[written++] = 1;
        }

        return encoded;
    }

    public static string Decode(byte[] encoded)
    {
        var decoded = new byte[encoded.Length];
        var written = 0;
        for (var index = 0; index < encoded.Length; index++)
        {
            var value = encoded[index];
            decoded[written++] = value;
            if (value == 0 && index + 1 < encoded.Length && encoded[index + 1] == 1)
                index++;
        }

        return Encoding.UTF8.GetString(decoded, 0, written);
    }

    private static int CountZeros(byte[] bytes)
    {
        var zeros = 0;
        foreach (var value in bytes)
        {
            if (value == 0)
                zeros++;
        }

        return zeros;
    }
}
