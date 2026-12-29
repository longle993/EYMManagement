using System.Globalization;
using System.Reflection;
using EYMManagement.Application.Catalog;
using PdfSharp;
using PdfSharp.Drawing;
using PdfSharp.Fonts;
using PdfSharp.Pdf;
using QRCoder;

namespace EYMManagement.Infrastructure.Catalog.CatechistQr;

internal sealed class CatechistQrRenderer
{
    internal const int MaxPdfBytes = 8 * 1024 * 1024;
    private const string FontFamily = "Be Vietnam Pro";
    private const string FontResourceName = "EYMManagement.CatechistQr.Fonts.BeVietnamPro-Regular.ttf";
    private const double MinimumPrintFontSize = 8;

    private static readonly Lock FontLock = new();
    private static bool fontRegistered;

    public byte[] RenderPng(string token)
    {
        using var generator = new QRCodeGenerator();
        using var data = generator.CreateQrCode(token, QRCodeGenerator.ECCLevel.M);
        using var png = new PngByteQRCode(data);
        return png.GetGraphic(pixelsPerModule: 10, drawQuietZones: true);
    }

    public byte[] RenderPdf(IReadOnlyList<(string DisplayName, string Token)> items)
    {
        EnsureFontResolver();

        using var document = new PdfDocument();
        document.Info.Title = "Catechist QR Codes";

        const int columns = 2;
        const int rows = 2;
        const int perPage = columns * rows;
        const double marginX = 36;
        const double marginY = 36;
        const double gapX = 24;
        const double gapY = 24;

        var font = new XFont(FontFamily, 13, XFontStyleEx.Regular);
        var borderPen = new XPen(XColors.LightGray, 0.75);

        for (var offset = 0; offset < items.Count; offset += perPage)
        {
            var page = document.AddPage();
            page.Size = PageSize.A4;
            using var gfx = XGraphics.FromPdfPage(page);

            var pageWidth = page.Width.Point;
            var pageHeight = page.Height.Point;
            var cellWidth = (pageWidth - (2 * marginX) - gapX) / columns;
            var cellHeight = (pageHeight - (2 * marginY) - gapY) / rows;
            var qrSize = Math.Min(cellWidth - 36, cellHeight - 104);

            var count = Math.Min(perPage, items.Count - offset);
            for (var index = 0; index < count; index++)
            {
                var (displayName, token) = items[offset + index];
                var col = index % columns;
                var row = index / columns;
                var cellX = marginX + col * (cellWidth + gapX);
                var cellY = marginY + row * (cellHeight + gapY);

                gfx.DrawRectangle(borderPen, cellX, cellY, cellWidth, cellHeight);

                var qrX = cellX + (cellWidth - qrSize) / 2;
                var qrY = cellY + 18;
                DrawQrVector(gfx, token, qrX, qrY, qrSize);

                var textTop = qrY + qrSize + 14;
                var textMaxWidth = cellWidth - 24;
                var textMaxHeight = cellY + cellHeight - 12 - textTop;
                var nameFont = font;
                var lines = WrapLines(gfx, nameFont, displayName, textMaxWidth);
                var lineHeight = gfx.MeasureString("Ag", nameFont).Height + 3;
                while (lines.Count * lineHeight > textMaxHeight)
                {
                    if (nameFont.Size <= MinimumPrintFontSize)
                        throw new CatalogException("export_capacity_exceeded");

                    nameFont = new XFont(FontFamily, nameFont.Size - 1, XFontStyleEx.Regular);
                    lines = WrapLines(gfx, nameFont, displayName, textMaxWidth);
                    lineHeight = gfx.MeasureString("Ag", nameFont).Height + 3;
                }
                for (var lineIndex = 0; lineIndex < lines.Count; lineIndex++)
                {
                    var lineRect = new XRect(cellX + 12, textTop + lineIndex * lineHeight, textMaxWidth, lineHeight);
                    gfx.DrawString(lines[lineIndex], nameFont, XBrushes.Black, lineRect, XStringFormats.TopCenter);
                }
            }
        }

        using var output = new MemoryStream();
        document.Save(output, closeStream: false);
        if (output.Length > MaxPdfBytes)
            throw new CatalogException("export_capacity_exceeded");

        return output.ToArray();
    }

    private static void DrawQrVector(XGraphics gfx, string token, double x, double y, double size)
    {
        using var generator = new QRCodeGenerator();
        using var data = generator.CreateQrCode(token, QRCodeGenerator.ECCLevel.M);
        var matrix = data.ModuleMatrix;
        var count = matrix.Count;
        if (count == 0)
            return;

        gfx.DrawRectangle(XBrushes.White, x, y, size, size);
        var moduleSize = size / count;
        for (var r = 0; r < count; r++)
        {
            var row = matrix[r];
            for (var c = 0; c < count; c++)
            {
                if (row[c])
                    gfx.DrawRectangle(XBrushes.Black, x + c * moduleSize, y + r * moduleSize, moduleSize + 0.1, moduleSize + 0.1);
            }
        }
    }

    private static List<string> WrapLines(XGraphics gfx, XFont font, string text, double maxWidth)
    {
        var lines = new List<string>();
        var words = text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        var current = "";

        foreach (var word in words)
        {
            var candidate = current.Length == 0 ? word : $"{current} {word}";
            if (gfx.MeasureString(candidate, font).Width <= maxWidth)
            {
                current = candidate;
                continue;
            }

            if (current.Length > 0)
            {
                lines.Add(current);
                current = "";
            }

            if (gfx.MeasureString(word, font).Width <= maxWidth)
            {
                current = word;
            }
            else
            {
                var segment = "";
                var elements = StringInfo.GetTextElementEnumerator(word);
                while (elements.MoveNext())
                {
                    var element = elements.GetTextElement();
                    var next = segment + element;
                    if (gfx.MeasureString(next, font).Width > maxWidth && segment.Length > 0)
                    {
                        lines.Add(segment);
                        segment = element;
                    }
                    else
                    {
                        segment = next;
                    }
                }
                current = segment;
            }
        }

        if (current.Length > 0)
            lines.Add(current);

        return lines;
    }

    private static void EnsureFontResolver()
    {
        if (fontRegistered)
            return;

        lock (FontLock)
        {
            if (fontRegistered)
                return;

            GlobalFontSettings.FontResolver ??= new BeVietnamProFontResolver();
            fontRegistered = true;
        }
    }

    private sealed class BeVietnamProFontResolver : IFontResolver
    {
        private const string FaceName = "BeVietnamPro-Regular";
        private readonly byte[] fontBytes = LoadEmbeddedFont();

        public FontResolverInfo ResolveTypeface(string familyName, bool isBold, bool isItalic) =>
            new(FaceName);

        public byte[] GetFont(string faceName) => fontBytes;

        private static byte[] LoadEmbeddedFont()
        {
            using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(FontResourceName)
                ?? throw new InvalidOperationException("Embedded Be Vietnam Pro font resource is missing.");
            using var copy = new MemoryStream();
            stream.CopyTo(copy);
            return copy.ToArray();
        }
    }
}
