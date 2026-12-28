using Devaneio.Domain;

namespace Devaneio.Infrastructure;

/// <summary>Seção `Devaneio` do `appsettings.json`, ou variáveis de ambiente `Devaneio__Nome`.</summary>
public sealed class GameSettings
{
    public const string SectionName = "Devaneio";
    /// <summary>Pasta com uma subpasta por pack. Se for relativa, conta a partir da pasta do projeto.</summary>
    public string PacksFolder { get; set; } = "packs";
    public int TargetScore { get; set; } = 30;
    public int ThinkSeconds { get; set; } = 90;
    public double RevealSeconds { get; set; } = 4;
    public double RevealVoteSeconds { get; set; } = .8;
    public double RevealNarratorSeconds { get; set; } = 8;
    public double ScoresSeconds { get; set; } = 12;
    public double AwaySeconds { get; set; } = 30;
    public int DisconnectSeconds { get; set; } = 12;
    public bool OpenBrowserOnStart { get; set; } = true;
    public string BrowserUrl { get; set; } = "";
    public string JoinHost { get; set; } = "";

    public GameState InitialState() => GameState.Initial(
        new(Math.Clamp(TargetScore, GameRules.TargetScore.Min, GameRules.TargetScore.Max), Math.Clamp(ThinkSeconds, GameRules.ThinkSeconds.Min, GameRules.ThinkSeconds.Max), []),
        new(RevealSeconds, RevealVoteSeconds, RevealNarratorSeconds, ScoresSeconds, AwaySeconds: AwaySeconds));
}
