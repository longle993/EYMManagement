using System.Globalization;
using System.Reflection;
using EYMManagement.Application.Catalog;
using PdfSharp;
using PdfSharp.Drawing;
using PdfSharp.Fonts;
using PdfSharp.Pdf;
using QRCoder;

namespace EYMManagement.Infrastructure.Catalog.CatechistQr;

internal sealed record CatechistQrCardItem(
    string? SaintName,
    string FullName,
    DateOnly DateOfBirth,
    string Token);

internal sealed class CatechistQrRenderer
{
    internal const int MaxPdfBytes = 8 * 1024 * 1024;
    private const string FontFamily = "Be Vietnam Pro";
    private const string FontResourceName = "EYMManagement.CatechistQr.Fonts.BeVietnamPro-Regular.ttf";
    private const string LogoResourceName = "EYMManagement.CatechistQr.Assets.eym-logo.png";
    private const double MinimumNameFontSize = 7.5;

    // Standard CR80 landscape ID card dimensions in points (85.6mm x 53.98mm)
    private const double CardWidth = 242.65;
    private const double CardHeight = 153.01;
    private const double CardRadius = 8.5;

    private static readonly Lock FontLock = new();
    private static bool fontRegistered;
    private static readonly byte[] LogoBytes = LoadEmbeddedResource(LogoResourceName);

    public byte[] RenderPng(string token)
    {
        using var generator = new QRCodeGenerator();
        using var data = generator.CreateQrCode(token, QRCodeGenerator.ECCLevel.M);
        using var png = new PngByteQRCode(data);
        return png.GetGraphic(pixelsPerModule: 10, drawQuietZones: true);
    }

    public byte[] RenderPdf(IReadOnlyList<CatechistQrCardItem> items)
    {
        EnsureFontResolver();

        using var document = new PdfDocument();
        document.Info.Title = "Thẻ QR Giáo lý viên - Xứ đoàn Thiên Thần Raphael";

        const int columns = 2;
        const int rows = 4;
        const int perPage = columns * rows;
        const double gapX = 24;
        const double gapY = 20;

        var headerLine1Font = new XFont(FontFamily, 8.0, XFontStyleEx.Bold);
        var headerLine2Font = new XFont(FontFamily, 8.6, XFontStyleEx.Bold);
        var labelFont = new XFont(FontFamily, 7.4, XFontStyleEx.Bold);
        var valueFont = new XFont(FontFamily, 7.4, XFontStyleEx.Regular);
        var footerFont = new XFont(FontFamily, 6.4, XFontStyleEx.Bold);

        var borderPen = new XPen(XColor.FromArgb(229, 231, 235), 0.75);
        var qrFramePen = new XPen(XColor.FromArgb(229, 231, 235), 0.6);
        var dividerPen = new XPen(XColor.FromArgb(243, 217, 192), 0.85);

        var primaryTextBrush = new XSolidBrush(XColor.FromArgb(31, 41, 55));
        var headerBlackBrush = new XSolidBrush(XColor.FromArgb(17, 24, 39));
        var headerAccentBrush = new XSolidBrush(XColor.FromArgb(121, 11, 19));
        var mutedBrush = new XSolidBrush(XColor.FromArgb(84, 93, 106));
        var cardBgBrush = new XSolidBrush(XColor.FromArgb(255, 255, 255));

        using var logoStream = new MemoryStream(LogoBytes, writable: false);
        using var logoImage = XImage.FromStream(logoStream);

        for (var offset = 0; offset < items.Count; offset += perPage)
        {
            var page = document.AddPage();
            page.Size = PageSize.A4;
            using var gfx = XGraphics.FromPdfPage(page);

            var pageWidth = page.Width.Point;
            var pageHeight = page.Height.Point;
            var gridWidth = columns * CardWidth + (columns - 1) * gapX;
            var gridHeight = rows * CardHeight + (rows - 1) * gapY;
            var startX = (pageWidth - gridWidth) / 2;
            var startY = (pageHeight - gridHeight) / 2;

            var count = Math.Min(perPage, items.Count - offset);
            for (var index = 0; index < count; index++)
            {
                var item = items[offset + index];
                var col = index % columns;
                var row = index / columns;
                var x = startX + col * (CardWidth + gapX);
                var y = startY + row * (CardHeight + gapY);

                DrawCard(
                    gfx,
                    x,
                    y,
                    item,
                    logoImage,
                    headerLine1Font,
                    headerLine2Font,
                    labelFont,
                    valueFont,
                    footerFont,
                    cardBgBrush,
                    primaryTextBrush,
                    headerBlackBrush,
                    headerAccentBrush,
                    mutedBrush,
                    borderPen,
                    qrFramePen,
                    dividerPen);
            }
        }

        using var output = new MemoryStream();
        document.Save(output, closeStream: false);
        if (output.Length > MaxPdfBytes)
            throw new CatalogException("export_capacity_exceeded");

        return output.ToArray();
    }

    private static void DrawCard(
        XGraphics gfx,
        double x,
        double y,
        CatechistQrCardItem item,
        XImage logoImage,
        XFont headerLine1Font,
        XFont headerLine2Font,
        XFont labelFont,
        XFont valueFont,
        XFont footerFont,
        XBrush cardBgBrush,
        XBrush primaryTextBrush,
        XBrush headerBlackBrush,
        XBrush headerAccentBrush,
        XBrush mutedBrush,
        XPen borderPen,
        XPen qrFramePen,
        XPen dividerPen)
    {
        var cardPath = CreateRoundedRect(x, y, CardWidth, CardHeight, CardRadius);

        gfx.Save();
        gfx.IntersectClip(cardPath);

        // White card background
        gfx.DrawRectangle(cardBgBrush, x, y, CardWidth, CardHeight);

        // Bottom sweeping burgundy waves matching EYM system primary (#790b13)
        DrawBottomWaves(gfx, x, y, CardWidth, CardHeight);

        // Top-left app logo (slightly larger, preserving 672x819 aspect ratio)
        const double logoHeight = 44;
        var logoWidth = logoHeight * logoImage.PixelWidth / logoImage.PixelHeight;
        const double logoXPad = 11;
        const double logoYPad = 6;
        gfx.DrawImage(logoImage, x + logoXPad, y + logoYPad, logoWidth, logoHeight);

        // Top header text (Parish in bold black, Youth Group in bold primary burgundy)
        var headerLeft = x + logoXPad + logoWidth + 7;
        var headerWidth = x + CardWidth - 10 - headerLeft;
        gfx.DrawString(
            "GIÁO XỨ BÙI PHÁT",
            headerLine1Font,
            headerBlackBrush,
            new XRect(headerLeft, y + 14, headerWidth, 13),
            XStringFormats.TopCenter);
        gfx.DrawString(
            "XỨ ĐOÀN THIÊN THẦN RAPHAEL",
            headerLine2Font,
            headerAccentBrush,
            new XRect(headerLeft, y + 27.5, headerWidth, 14),
            XStringFormats.TopCenter);

        // Subtle warm accent divider below header
        var dividerY = y + 54;
        gfx.DrawLine(dividerPen, x + 12, dividerY, x + CardWidth - 12, dividerY);

        // Right column: QR code box
        const double qrOuterSize = 64;
        const double qrPadding = 4;
        var qrBoxX = x + CardWidth - 14 - qrOuterSize;
        var qrBoxY = dividerY + 6.5;
        var qrFramePath = CreateRoundedRect(qrBoxX, qrBoxY, qrOuterSize, qrOuterSize, 4);
        gfx.DrawPath(qrFramePen, XBrushes.White, qrFramePath);
        DrawQrVector(gfx, item.Token, qrBoxX + qrPadding, qrBoxY + qrPadding, qrOuterSize - 2 * qrPadding);

        // Left column: Catechist information
        var infoX = x + 14;
        var infoWidth = qrBoxX - infoX - 10;
        var nameTop = dividerY + 8;
        var upperName = item.FullName.ToUpper(CultureInfo.GetCultureInfo("vi-VN"));

        var nameFont = new XFont(FontFamily, 10.2, XFontStyleEx.Bold);
        var nameLines = WrapLines(gfx, nameFont, upperName, infoWidth);
        var nameLineHeight = gfx.MeasureString("Ag", nameFont).Height + 1.5;
        while (nameLines.Count > 2 && nameFont.Size > MinimumNameFontSize)
        {
            nameFont = new XFont(FontFamily, nameFont.Size - 0.5, XFontStyleEx.Bold);
            nameLines = WrapLines(gfx, nameFont, upperName, infoWidth);
            nameLineHeight = gfx.MeasureString("Ag", nameFont).Height + 1.5;
        }

        if (nameLines.Count > 2 && nameFont.Size <= MinimumNameFontSize)
        {
            while (nameLines.Count * nameLineHeight > 30)
            {
                if (nameFont.Size <= 6)
                    throw new CatalogException("export_capacity_exceeded");
                nameFont = new XFont(FontFamily, nameFont.Size - 0.5, XFontStyleEx.Bold);
                nameLines = WrapLines(gfx, nameFont, upperName, infoWidth);
                nameLineHeight = gfx.MeasureString("Ag", nameFont).Height + 1.5;
            }
        }

        for (var i = 0; i < nameLines.Count; i++)
        {
            gfx.DrawString(
                nameLines[i],
                nameFont,
                primaryTextBrush,
                new XRect(infoX, nameTop + i * nameLineHeight, infoWidth, nameLineHeight),
                XStringFormats.TopLeft);
        }

        // Metadata rows with aligned colons (matching reference card)
        var metaY = nameTop + nameLines.Count * nameLineHeight + 6;
        const double labelWidth = 42;
        const double colonXOffset = 44;
        const double valueXOffset = 50;
        var valueWidth = infoWidth - valueXOffset;
        const double rowStep = 13.5;

        var rowsToDraw = new List<(string Label, string Value)>();
        if (!string.IsNullOrWhiteSpace(item.SaintName))
            rowsToDraw.Add(("Tên thánh", item.SaintName.Trim()));
        rowsToDraw.Add(("Ngày sinh", item.DateOfBirth.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture)));
        rowsToDraw.Add(("Vai trò", "Giáo lý viên"));

        foreach (var (label, value) in rowsToDraw)
        {
            gfx.DrawString(label, labelFont, primaryTextBrush, new XRect(infoX, metaY, labelWidth, 12), XStringFormats.TopLeft);
            gfx.DrawString(":", labelFont, primaryTextBrush, new XRect(infoX + colonXOffset, metaY, 6, 12), XStringFormats.TopLeft);
            gfx.DrawString(value, valueFont, primaryTextBrush, new XRect(infoX + valueXOffset, metaY, valueWidth, 12), XStringFormats.TopLeft);
            metaY += rowStep;
        }

        // Bottom-left subtle footer
        gfx.DrawString(
            "Thiếu Nhi Thánh Thể Việt Nam",
            footerFont,
            mutedBrush,
            new XRect(x + 14, y + CardHeight - 16, 130, 10),
            XStringFormats.TopLeft);

        gfx.Restore();

        // Crisp rounded card border (cut guide)
        gfx.DrawPath(borderPen, cardPath);
    }

    private static void DrawBottomWaves(XGraphics gfx, double x, double y, double w, double h)
    {
        // Outer crimson-burgundy wave sweeping up to bottom-right (#a41924)
        var upperWave = new XGraphicsPath();
        upperWave.AddLine(x, y + h, x, y + h - 3);
        upperWave.AddBezier(
            x, y + h - 3,
            x + w * 0.25, y + h - 2,
            x + w * 0.72, y + h - 8,
            x + w, y + h - 32);
        upperWave.AddLine(x + w, y + h - 32, x + w, y + h);
        upperWave.CloseFigure();
        gfx.DrawPath(new XSolidBrush(XColor.FromArgb(164, 25, 36)), upperWave);

        // Warm cream ribbon highlight between waves (#fff0dc)
        var ribbon = new XGraphicsPath();
        ribbon.AddBezier(
            x + w * 0.12, y + h - 1,
            x + w * 0.66, y + h - 4,
            x + w * 0.86, y + h - 15,
            x + w, y + h - 26);
        gfx.DrawPath(new XPen(XColor.FromArgb(230, 255, 240, 220), 1.4), ribbon);

        // Primary burgundy main wave at bottom-right (#790b13)
        var mainWave = new XGraphicsPath();
        mainWave.AddBezier(
            x + w * 0.14, y + h,
            x + w * 0.42, y + h - 3,
            x + w * 0.78, y + h - 7,
            x + w, y + h - 22);
        mainWave.AddLine(x + w, y + h - 22, x + w, y + h);
        mainWave.CloseFigure();
        gfx.DrawPath(new XSolidBrush(XColor.FromArgb(121, 11, 19)), mainWave);

        // Subtle secondary translucent cream curve inside the main wave
        var innerStreak = new XGraphicsPath();
        innerStreak.AddBezier(
            x + w * 0.28, y + h,
            x + w * 0.58, y + h - 10,
            x + w * 0.80, y + h - 9,
            x + w, y + h - 16);
        gfx.DrawPath(new XPen(XColor.FromArgb(115, 255, 240, 220), 1.0), innerStreak);
    }

    private static XGraphicsPath CreateRoundedRect(double x, double y, double w, double h, double r)
    {
        var path = new XGraphicsPath();
        var d = r * 2;
        path.AddArc(x, y, d, d, 180, 90);
        path.AddArc(x + w - d, y, d, d, 270, 90);
        path.AddArc(x + w - d, y + h - d, d, d, 0, 90);
        path.AddArc(x, y + h - d, d, d, 90, 90);
        path.CloseFigure();
        return path;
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

    private static byte[] LoadEmbeddedResource(string resourceName)
    {
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(resourceName)
            ?? throw new InvalidOperationException($"Embedded resource '{resourceName}' is missing.");
        using var copy = new MemoryStream();
        stream.CopyTo(copy);
        return copy.ToArray();
    }

    private sealed class BeVietnamProFontResolver : IFontResolver
    {
        private const string FaceName = "BeVietnamPro-Regular";
        private readonly byte[] fontBytes = LoadEmbeddedResource(FontResourceName);

        public FontResolverInfo ResolveTypeface(string familyName, bool isBold, bool isItalic) =>
            new(FaceName, mustSimulateBold: isBold, mustSimulateItalic: isItalic);

        public byte[] GetFont(string faceName) => fontBytes;
    }
}
