using System.Collections.Immutable;
using Devaneio.Domain;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Options;

namespace Devaneio.Infrastructure;

/// <summary>Lê os packs do disco (`packs/redon/*.jpg`) e serve as imagens em `/packs/redon/...`.</summary>
public sealed class PackFolder(IOptions<GameSettings> settings, IWebHostEnvironment environment)
{
    private static readonly Dictionary<string, string> ImageTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png", [".webp"] = "image/webp", [".avif"] = "image/avif", [".gif"] = "image/gif",
    };

    public string Root { get; } = Directory.CreateDirectory(Path.Combine(environment.ContentRootPath, settings.Value.PacksFolder)).FullName;

    public ImmutableArray<Pack> Read() =>
    [
        .. new DirectoryInfo(Root).EnumerateDirectories()
            .Where(folder => !folder.Name.StartsWith('.'))
            .OrderBy(folder => folder.Name, StringComparer.OrdinalIgnoreCase)
            .Select(folder => new Pack(folder.Name,
            [
                .. folder.EnumerateFiles().Where(IsCard)
                    .Select(file => $"{folder.Name}/{file.Name}").Order(StringComparer.Ordinal),
            ]))
            .Where(pack => pack.Cards.Length > 0),
    ];

    /// <summary>`back.jpg` é o verso do pack e não entra no baralho.</summary>
    private static bool IsCard(FileInfo file) =>
        !file.Name.StartsWith('.')
        && ImageTypes.ContainsKey(file.Extension)
        && !Path.GetFileNameWithoutExtension(file.Name).Equals("back", StringComparison.OrdinalIgnoreCase);

    /// <summary>Só imagens: outro arquivo que esteja na pasta não sai do servidor.</summary>
    public StaticFileOptions StaticFiles() => new()
    {
        FileProvider = new PhysicalFileProvider(Root),
        RequestPath = "/packs",
        ContentTypeProvider = new FileExtensionContentTypeProvider(ImageTypes),
        OnPrepareResponse = context => context.Context.Response.Headers.CacheControl = "public, max-age=3600",
    };
}

/// <summary>Uma pasta posta em `packs/` com o servidor no ar aparece na sala sem reiniciar.</summary>
public sealed class PackWatcher(PackFolder folder, GameSession game, TimeProvider time, ILogger<PackWatcher> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("Packs em {Folder}", folder.Root);
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(3));
        try
        {
            do
            {
                try { await game.PublishPacksAsync(new PacksFound(time.GetUtcNow(), folder.Read())); }
                catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { logger.LogWarning(ex, "Não foi possível ler os packs"); }
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { }
    }
}
