#:package SkiaSharp@4.159.0
#:package SkiaSharp.NativeAssets.Linux.NoDependencies@4.159.0

// Corta folhas de cartas (do jeito do Tabletop Simulator) em um arquivo por carta, prontas para virar um pack.
//
//   dotnet run tools/cut-sheets.cs -- <pasta das folhas> <pasta do pack> [prefixo]
//   dotnet run tools/cut-sheets.cs -- temp Devaneio/packs/dixit
//
// - Cada folha tem 10 colunas; o número de linhas sai da proporção da carta.
// - O último quadro de cada folha é o verso e fica de fora.
// - Uma imagem que já tem o formato de uma carta é o verso avulso e vira `back.jpg`.
// - As cartas saem como `<prefixo>-0001.jpg`, na ordem dos nomes das folhas e, em cada folha, linha a linha.
//   O prefixo padrão é o nome da pasta do pack.

using SkiaSharp;

const int Columns = 10;
const double CardRatio = 1.44; // altura / largura; as folhas variam entre 1,40 e 1,49
const int JpegQuality = 85;
string[] imageExtensions = [".jpg", ".jpeg", ".png", ".webp"];

if (args.Length is < 2 or > 3)
{
    Console.Error.WriteLine("Uso: dotnet run tools/cut-sheets.cs -- <pasta das folhas> <pasta do pack> [prefixo]");
    return 1;
}

var source = new DirectoryInfo(args[0]);
if (!source.Exists)
{
    Console.Error.WriteLine($"Pasta não encontrada: {source.FullName}");
    return 1;
}
var target = Directory.CreateDirectory(args[1]);
var prefix = args.Length == 3 ? args[2] : target.Name;

// Rodar de novo não deixa cartas velhas para trás.
foreach (var old in target.EnumerateFiles($"{prefix}-*.jpg")) old.Delete();

var sheets = source.EnumerateFiles()
    .Where(file => imageExtensions.Contains(file.Extension, StringComparer.OrdinalIgnoreCase))
    .OrderBy(file => file.Name, StringComparer.Ordinal)
    .ToList();

var number = 0;
foreach (var file in sheets)
{
    using var sheet = SKBitmap.Decode(file.FullName) ?? throw new InvalidDataException($"Imagem ilegível: {file.Name}");

    if (IsSingleCard(sheet.Width, sheet.Height))
    {
        SaveJpeg(sheet, SKRectI.Create(sheet.Width, sheet.Height), Path.Combine(target.FullName, "back.jpg"));
        Console.WriteLine($"{file.Name}: verso, salvo como back.jpg");
        continue;
    }

    var rows = RowsOf(sheet.Width, sheet.Height);
    var cellWidth = sheet.Width / (double)Columns;
    var cellHeight = sheet.Height / (double)rows;
    var cells = Columns * rows - 1; // o último quadro é o verso

    for (var index = 0; index < cells; index++)
    {
        var (row, column) = Math.DivRem(index, Columns);
        var area = new SKRectI(
            (int)Math.Round(column * cellWidth), (int)Math.Round(row * cellHeight),
            (int)Math.Round((column + 1) * cellWidth), (int)Math.Round((row + 1) * cellHeight));
        SaveJpeg(sheet, area, Path.Combine(target.FullName, $"{prefix}-{++number:0000}.jpg"));
    }

    Console.WriteLine($"{file.Name}: {Columns}×{rows}, {cells} cartas de {cellWidth:0}×{cellHeight:0}");
}

Console.WriteLine($"{number} cartas em {target.FullName}");
return 0;

static bool IsSingleCard(int width, int height) => height / (double)width is > 1.3 and < 1.6;

static int RowsOf(int width, int height)
{
    var cellWidth = width / (double)Columns;
    return Enumerable.Range(1, 10).MinBy(rows => Math.Abs(height / (double)rows / cellWidth - CardRatio));
}

static void SaveJpeg(SKBitmap sheet, SKRectI area, string path)
{
    using var card = new SKBitmap();
    if (!sheet.ExtractSubset(card, area)) throw new InvalidOperationException($"Recorte fora da folha: {area}");
    using var image = SKImage.FromBitmap(card);
    using var data = image.Encode(SKEncodedImageFormat.Jpeg, JpegQuality);
    using var output = File.Create(path);
    data.SaveTo(output);
}
