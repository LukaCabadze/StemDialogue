using System.Globalization;
using System.Text;

namespace StemDialogue.Infrastructure.Persistence.Seed;

/// <summary>
/// Generated illustrations (SVG) and small PDFs for local test content, so the development
/// database never needs third-party images or documents. Output is deterministic per seed.
/// </summary>
internal static class TestArt
{
    public enum Motif
    {
        Atom,
        Planet,
        Molecule,
        Waves,
        Circuit,
        Stage,
        Bars,
        Bridge,
    }

    private sealed record Palette(string From, string To, string Accent, string Ink);

    private static readonly Palette[] Palettes =
    [
        new("#0845B5", "#3B7BF0", "#EC367E", "#FFFFFF"),
        new("#EC367E", "#FF9BC0", "#0845B5", "#FFFFFF"),
        new("#0E2244", "#1F4F9E", "#FFC83D", "#FFFFFF"),
        new("#0F8F70", "#7BE0C3", "#0E2244", "#0E2244"),
        new("#5B36C9", "#B49BFF", "#FFC83D", "#FFFFFF"),
        new("#E8641F", "#FFC83D", "#0845B5", "#0E2244"),
    ];

    /// <summary>A cover illustration of <paramref name="width"/>×<paramref name="height"/> pixels.</summary>
    public static byte[] Cover(int seed, int width, int height, Motif motif)
    {
        var p = Palettes[seed % Palettes.Length];
        var random = new Random(seed * 7919 + (int)motif);
        var svg = new StringBuilder();
        Open(svg, width, height, p, seed);

        double cx = width / 2.0, cy = height / 2.0, s = Math.Min(width, height);
        switch (motif)
        {
            case Motif.Atom:
                foreach (var angle in new[] { 0, 60, 120 })
                    svg.Append($"<ellipse cx=\"{F(cx)}\" cy=\"{F(cy)}\" rx=\"{F(s * .36)}\" ry=\"{F(s * .13)}\" fill=\"none\" stroke=\"{p.Ink}\" stroke-width=\"{F(s * .018)}\" opacity=\".9\" transform=\"rotate({angle} {F(cx)} {F(cy)})\"/>");
                svg.Append($"<circle cx=\"{F(cx)}\" cy=\"{F(cy)}\" r=\"{F(s * .07)}\" fill=\"{p.Accent}\"/>");
                foreach (var angle in new[] { 20.0, 140, 260 })
                {
                    var rad = angle * Math.PI / 180;
                    svg.Append($"<circle cx=\"{F(cx + Math.Cos(rad) * s * .36)}\" cy=\"{F(cy + Math.Sin(rad) * s * .13)}\" r=\"{F(s * .025)}\" fill=\"{p.Accent}\" transform=\"rotate({F(angle / 2)} {F(cx)} {F(cy)})\"/>");
                }
                break;

            case Motif.Planet:
                Stars(svg, random, width, height, 40, p.Ink);
                svg.Append($"<circle cx=\"{F(cx)}\" cy=\"{F(cy)}\" r=\"{F(s * .24)}\" fill=\"{p.Accent}\"/>");
                svg.Append($"<circle cx=\"{F(cx - s * .07)}\" cy=\"{F(cy - s * .08)}\" r=\"{F(s * .05)}\" fill=\"{p.Ink}\" opacity=\".18\"/>");
                svg.Append($"<ellipse cx=\"{F(cx)}\" cy=\"{F(cy)}\" rx=\"{F(s * .42)}\" ry=\"{F(s * .09)}\" fill=\"none\" stroke=\"{p.Ink}\" stroke-width=\"{F(s * .02)}\" transform=\"rotate(-18 {F(cx)} {F(cy)})\"/>");
                break;

            case Motif.Molecule:
            {
                var nodes = Enumerable.Range(0, 7)
                    .Select(i => (X: cx + (random.NextDouble() - .5) * s * .8, Y: cy + (random.NextDouble() - .5) * s * .7))
                    .ToArray();
                for (var i = 1; i < nodes.Length; i++)
                {
                    var j = random.Next(i);
                    svg.Append($"<line x1=\"{F(nodes[i].X)}\" y1=\"{F(nodes[i].Y)}\" x2=\"{F(nodes[j].X)}\" y2=\"{F(nodes[j].Y)}\" stroke=\"{p.Ink}\" stroke-width=\"{F(s * .015)}\" opacity=\".8\"/>");
                }
                for (var i = 0; i < nodes.Length; i++)
                    svg.Append($"<circle cx=\"{F(nodes[i].X)}\" cy=\"{F(nodes[i].Y)}\" r=\"{F(s * (.035 + random.NextDouble() * .045))}\" fill=\"{(i % 3 == 0 ? p.Accent : p.Ink)}\"/>");
                break;
            }

            case Motif.Waves:
                for (var line = 0; line < 6; line++)
                {
                    var amplitude = s * (.04 + line * .015);
                    var baseY = height * (.25 + line * .1);
                    var path = new StringBuilder($"M0 {F(baseY)}");
                    for (var x = 0; x <= width; x += 20)
                        path.Append($" L{x} {F(baseY + Math.Sin(x / (width / (2.0 + line * .4)) * Math.PI * 2 + line) * amplitude)}");
                    svg.Append($"<path d=\"{path}\" fill=\"none\" stroke=\"{(line == 2 ? p.Accent : p.Ink)}\" stroke-width=\"{F(s * .012)}\" opacity=\"{F(.35 + line * .1)}\"/>");
                }
                break;

            case Motif.Circuit:
                for (var trace = 0; trace < 9; trace++)
                {
                    double x = 0, y = height * (.12 + trace * .095);
                    var path = new StringBuilder($"M0 {F(y)}");
                    while (x < width)
                    {
                        x += width * (.08 + random.NextDouble() * .14);
                        path.Append($" L{F(x)} {F(y)}");
                        y = Math.Clamp(y + (random.Next(3) - 1) * height * .07, height * .08, height * .92);
                        x += height * .07;
                        path.Append($" L{F(x)} {F(y)}");
                    }
                    svg.Append($"<path d=\"{path}\" fill=\"none\" stroke=\"{p.Ink}\" stroke-width=\"{F(s * .01)}\" opacity=\".55\"/>");
                    svg.Append($"<circle cx=\"{F(width * (.2 + random.NextDouble() * .6))}\" cy=\"{F(height * (.12 + trace * .095))}\" r=\"{F(s * .018)}\" fill=\"{p.Accent}\"/>");
                }
                svg.Append($"<rect x=\"{F(cx - s * .14)}\" y=\"{F(cy - s * .14)}\" width=\"{F(s * .28)}\" height=\"{F(s * .28)}\" rx=\"{F(s * .03)}\" fill=\"{p.From}\" stroke=\"{p.Ink}\" stroke-width=\"{F(s * .014)}\"/>");
                svg.Append($"<rect x=\"{F(cx - s * .07)}\" y=\"{F(cy - s * .07)}\" width=\"{F(s * .14)}\" height=\"{F(s * .14)}\" rx=\"{F(s * .015)}\" fill=\"{p.Accent}\"/>");
                break;

            case Motif.Stage:
            {
                // A meeting on stage: two speakers in chairs, a screen behind them and the audience in front.
                svg.Append($"<rect x=\"{F(width * .3)}\" y=\"{F(height * .12)}\" width=\"{F(width * .4)}\" height=\"{F(height * .28)}\" rx=\"{F(s * .02)}\" fill=\"{p.Ink}\" opacity=\".85\"/>");
                svg.Append($"<circle cx=\"{F(cx)}\" cy=\"{F(height * .26)}\" r=\"{F(s * .06)}\" fill=\"none\" stroke=\"{p.Accent}\" stroke-width=\"{F(s * .012)}\"/>");
                svg.Append($"<ellipse cx=\"{F(cx)}\" cy=\"{F(height * .62)}\" rx=\"{F(width * .42)}\" ry=\"{F(height * .1)}\" fill=\"{p.Ink}\" opacity=\".22\"/>");
                foreach (var side in new[] { -1, 1 })
                {
                    var x = cx + side * width * .13;
                    svg.Append($"<rect x=\"{F(x - s * .07)}\" y=\"{F(height * .5)}\" width=\"{F(s * .14)}\" height=\"{F(s * .12)}\" rx=\"{F(s * .025)}\" fill=\"{p.Accent}\"/>");
                    svg.Append($"<rect x=\"{F(x - s * .045)}\" y=\"{F(height * .43)}\" width=\"{F(s * .09)}\" height=\"{F(s * .12)}\" rx=\"{F(s * .04)}\" fill=\"{p.Ink}\"/>");
                    svg.Append($"<circle cx=\"{F(x)}\" cy=\"{F(height * .41)}\" r=\"{F(s * .035)}\" fill=\"{p.Ink}\"/>");
                }
                for (var row = 0; row < 3; row++)
                {
                    var count = 9 + row * 2;
                    for (var i = 0; i < count; i++)
                    {
                        var x = width * (i + .5 + (row % 2) * .3) / count;
                        var y = height * (.78 + row * .09);
                        svg.Append($"<circle cx=\"{F(x)}\" cy=\"{F(y)}\" r=\"{F(s * (.035 + row * .008))}\" fill=\"{p.To}\" stroke=\"{p.From}\" stroke-width=\"{F(s * .006)}\"/>");
                    }
                }
                break;
            }

            case Motif.Bars:
                for (var i = 0; i < 7; i++)
                {
                    var barHeight = height * (.2 + random.NextDouble() * .55);
                    var x = width * (.12 + i * .11);
                    svg.Append($"<rect x=\"{F(x)}\" y=\"{F(height * .85 - barHeight)}\" width=\"{F(width * .07)}\" height=\"{F(barHeight)}\" rx=\"{F(width * .02)}\" fill=\"{(i == 4 ? p.Accent : p.Ink)}\" opacity=\"{(i == 4 ? "1" : ".75")}\"/>");
                }
                svg.Append($"<line x1=\"{F(width * .08)}\" y1=\"{F(height * .86)}\" x2=\"{F(width * .92)}\" y2=\"{F(height * .86)}\" stroke=\"{p.Ink}\" stroke-width=\"{F(s * .01)}\"/>");
                break;

            case Motif.Bridge:
            {
                var deck = height * .62;
                svg.Append($"<path d=\"M{F(width * .05)} {F(deck)} Q{F(cx)} {F(height * .12)} {F(width * .95)} {F(deck)}\" fill=\"none\" stroke=\"{p.Accent}\" stroke-width=\"{F(s * .025)}\"/>");
                for (var i = 1; i < 12; i++)
                {
                    var x = width * (.05 + i * .075);
                    var t = (x - width * .05) / (width * .9);
                    var archY = (1 - t) * (1 - t) * deck + 2 * (1 - t) * t * height * .12 + t * t * deck;
                    svg.Append($"<line x1=\"{F(x)}\" y1=\"{F(archY)}\" x2=\"{F(x)}\" y2=\"{F(deck)}\" stroke=\"{p.Ink}\" stroke-width=\"{F(s * .008)}\" opacity=\".8\"/>");
                }
                svg.Append($"<rect x=\"0\" y=\"{F(deck)}\" width=\"{width}\" height=\"{F(s * .03)}\" fill=\"{p.Ink}\"/>");
                svg.Append($"<path d=\"M0 {F(height * .8)} Q{F(width * .25)} {F(height * .76)} {F(cx)} {F(height * .8)} T{width} {F(height * .8)} V{height} H0Z\" fill=\"{p.Ink}\" opacity=\".18\"/>");
                break;
            }
        }

        Close(svg, width, height, seed);
        return Encoding.UTF8.GetBytes(svg.ToString());
    }

    /// <summary>A square portrait placeholder: head and shoulders on a gradient.</summary>
    public static byte[] Portrait(int seed)
    {
        const int size = 640;
        var p = Palettes[seed % Palettes.Length];
        var svg = new StringBuilder();
        Open(svg, size, size, p, seed + 100);
        svg.Append($"<circle cx=\"320\" cy=\"250\" r=\"110\" fill=\"{p.Ink}\" opacity=\".92\"/>");
        svg.Append($"<path d=\"M110 640 C120 470 220 400 320 400 C420 400 520 470 530 640Z\" fill=\"{p.Ink}\" opacity=\".92\"/>");
        svg.Append($"<circle cx=\"500\" cy=\"120\" r=\"34\" fill=\"{p.Accent}\"/>");
        svg.Append("</svg>");
        return Encoding.UTF8.GetBytes(svg.ToString());
    }

    /// <summary>A small PDF with one page per entry of <paramref name="pages"/> (ASCII text only).</summary>
    public static byte[] Pdf(IReadOnlyList<string[]> pages, bool landscape)
    {
        var (w, h) = landscape ? (842, 595) : (595, 842);
        var objects = new List<string>
        {
            "<< /Type /Catalog /Pages 2 0 R >>",
            $"<< /Type /Pages /Kids [{string.Join(' ', pages.Select((_, i) => $"{4 + i * 2} 0 R"))}] /Count {pages.Count} >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        };
        foreach (var lines in pages)
        {
            var content = new StringBuilder();
            content.Append($"0.03 0.27 0.71 rg 0 {h - 70} {w} 70 re f ");
            content.Append($"BT /F1 13 Tf 1 1 1 rg 40 {h - 44} Td (STEM Dialogue - test file) Tj ET ");
            var y = h - 130;
            for (var i = 0; i < lines.Length; i++)
            {
                var sizePt = i == 0 ? 26 : 14;
                content.Append($"BT /F1 {sizePt} Tf 0.05 0.13 0.27 rg 40 {y} Td ({PdfText(lines[i])}) Tj ET ");
                y -= i == 0 ? 48 : 24;
            }
            var stream = content.ToString();
            objects.Add($"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {w} {h}] /Resources << /Font << /F1 3 0 R >> >> /Contents {objects.Count + 2} 0 R >>");
            objects.Add($"<< /Length {stream.Length} >>\nstream\n{stream}\nendstream");
        }

        var pdf = new StringBuilder("%PDF-1.4\n");
        var offsets = new List<int>();
        for (var i = 0; i < objects.Count; i++)
        {
            offsets.Add(pdf.Length);
            pdf.Append($"{i + 1} 0 obj\n{objects[i]}\nendobj\n");
        }
        var xref = pdf.Length;
        pdf.Append($"xref\n0 {objects.Count + 1}\n0000000000 65535 f \n");
        foreach (var offset in offsets) pdf.Append($"{offset:D10} 00000 n \n");
        pdf.Append($"trailer\n<< /Size {objects.Count + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n");
        return Encoding.ASCII.GetBytes(pdf.ToString());
    }

    private static void Open(StringBuilder svg, int width, int height, Palette p, int seed)
    {
        svg.Append($"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{width}\" height=\"{height}\" viewBox=\"0 0 {width} {height}\">");
        svg.Append($"<defs><linearGradient id=\"g{seed}\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"{p.From}\"/><stop offset=\"1\" stop-color=\"{p.To}\"/></linearGradient>");
        svg.Append($"<pattern id=\"p{seed}\" width=\"40\" height=\"40\" patternUnits=\"userSpaceOnUse\"><path d=\"M40 0H0V40\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\".08\"/></pattern></defs>");
        svg.Append($"<rect width=\"{width}\" height=\"{height}\" fill=\"url(#g{seed})\"/><rect width=\"{width}\" height=\"{height}\" fill=\"url(#p{seed})\"/>");
    }

    private static void Close(StringBuilder svg, int width, int height, int seed)
    {
        var label = $"TEST #{seed:D2}";
        svg.Append($"<rect x=\"24\" y=\"{height - 64}\" width=\"{label.Length * 13 + 28}\" height=\"40\" rx=\"20\" fill=\"#000\" fill-opacity=\".35\"/>");
        svg.Append($"<text x=\"38\" y=\"{height - 37}\" font-family=\"system-ui, sans-serif\" font-size=\"20\" font-weight=\"700\" fill=\"#fff\">{label}</text>");
        svg.Append("</svg>");
    }

    private static void Stars(StringBuilder svg, Random random, int width, int height, int count, string color)
    {
        for (var i = 0; i < count; i++)
            svg.Append($"<circle cx=\"{F(random.NextDouble() * width)}\" cy=\"{F(random.NextDouble() * height)}\" r=\"{F(1 + random.NextDouble() * 2.5)}\" fill=\"{color}\" opacity=\"{F(.3 + random.NextDouble() * .6)}\"/>");
    }

    private static string PdfText(string text) =>
        text.Replace("\\", "\\\\").Replace("(", "\\(").Replace(")", "\\)");

    private static string F(double value) => value.ToString("0.#", CultureInfo.InvariantCulture);
}
