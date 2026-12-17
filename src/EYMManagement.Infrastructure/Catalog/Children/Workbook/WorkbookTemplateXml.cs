using System.Security.Cryptography;
using System.Text;
using System.Xml;
using System.Xml.Linq;
using System.Xml.Schema;

namespace EYMManagement.Infrastructure.Catalog.Children.Workbook;

internal static class WorkbookTemplateXml
{
    internal static string Revision(string prefix, ReadOnlyMemory<byte> xml)
    {
        var head = Encoding.ASCII.GetBytes(prefix);
        var buffer = new byte[head.Length + xml.Length];
        head.CopyTo(buffer, 0);
        xml.Span.CopyTo(buffer.AsSpan(head.Length));
        return Convert.ToHexString(SHA256.HashData(buffer));
    }

    internal static XDocument Load(ReadOnlyMemory<byte> xml, string schema, string root)
    {
        if (xml.Length == 0 || xml.Length > WorkbookPackageProfile.TemplateByteLimit)
            throw Invalid();
        var schemas = new XmlSchemaSet();
        using (var schemaReader = XmlReader.Create(new StringReader(schema), SafeSettings()))
            schemas.Add(null, schemaReader);
        var settings = SafeSettings();
        settings.ValidationType = ValidationType.Schema;
        settings.Schemas = schemas;
        settings.ValidationFlags |= XmlSchemaValidationFlags.ReportValidationWarnings;
        var failed = false;
        settings.ValidationEventHandler += (_, _) => failed = true;
        try
        {
            using var reader = XmlReader.Create(new MemoryStream(xml.ToArray(), writable: false), settings);
            var document = XDocument.Load(reader, LoadOptions.None);
            if (failed)
                throw Invalid();
            if (document.Root?.Name.LocalName != root || document.Root.Name.Namespace != XNamespace.None)
                throw Invalid();
            return document;
        }
        catch (XmlException)
        {
            throw Invalid();
        }
    }

    internal static InvalidOperationException Invalid() =>
        new("The published template bundle is invalid.");

    private static XmlReaderSettings SafeSettings() => new()
    {
        DtdProcessing = DtdProcessing.Prohibit,
        XmlResolver = null,
        MaxCharactersInDocument = WorkbookPackageProfile.TemplateByteLimit,
        IgnoreComments = true,
        IgnoreWhitespace = true
    };
}
