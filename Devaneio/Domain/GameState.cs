using System.Collections.Immutable;

namespace Devaneio.Domain;

public enum Phase
{
    /// <summary>Sala: jogadores entram, escolhem o ícone, e quem lidera escolhe os packs.</summary>
    Lobby,
    /// <summary>O narrador escolhe uma carta e escreve a dica.</summary>
    Clue,
    /// <summary>Os outros escolhem, da própria mão, cartas que se passem pela do narrador.</summary>
    Disguise,
    /// <summary>As cartas estão na mesa, embaralhadas, e cada um vota.</summary>
    Vote,
    /// <summary>As cartas são reveladas uma a uma; a do narrador é a última.</summary>
    Reveal,
    Scores,
    Finished,
}

/// <summary>Estado completo da partida. Imutável: só o <see cref="GameReducer"/> produz o próximo.</summary>
public sealed record GameState(
    Phase Phase,
    Options Options,
    Pacing Pacing,
    ImmutableArray<Pack> Packs,
    ImmutableArray<Player> Players,
    ImmutableArray<string> DrawPile,
    ImmutableArray<string> DiscardPile,
    Round? Round,
    DateTimeOffset Since,
    DateTimeOffset? Deadline,
    int Seed)
{
    public static GameState Initial(Options options, Pacing pacing) =>
        new(Phase.Lobby, options, pacing, [], [], [], [], null, DateTimeOffset.MinValue, null, 0);

    /// <summary>Quem entrou primeiro. Se cair, a próxima pessoa assume até a primeira voltar.</summary>
    public string? LeaderId => Players.FirstOrDefault(player => player.AwaySince is null)?.Id;

    public Player? Find(string id) => Players.FirstOrDefault(player => player.Id == id);
}

/// <summary>Um pack é uma pasta de imagens. Cada carta é identificada por `pasta/arquivo`.</summary>
public sealed record Pack(string Id, ImmutableArray<string> Cards);

/// <summary>O que quem lidera escolhe na sala.</summary>
public sealed record Options(int TargetScore, int ThinkSeconds, ImmutableArray<string> Packs);

/// <summary>Ritmo do que não depende de ninguém pensar.</summary>
public sealed record Pacing(
    double RevealSeconds = 4,
    double RevealVoteSeconds = .8,
    double RevealNarratorSeconds = 8,
    double ScoresSeconds = 12,
    double ClosingSeconds = 1.5,
    double AwaySeconds = 30,
    double AbandonSeconds = 300);

/// <param name="AwaySince">Desde quando está sem conexão; nulo para quem está conectado.</param>
public sealed record Player(string Id, string Name, string Icon, int Score, ImmutableArray<string> Hand, DateTimeOffset? AwaySince);

/// <param name="PlayerIds">Quem joga esta rodada. Quem chega depois da dica espera a próxima.</param>
/// <param name="Played">Cartas que cada jogador pôs na rodada, inclusive o narrador.</param>
/// <param name="Table">Cartas na mesa, já embaralhadas e numeradas.</param>
/// <param name="Votes">Jogador → número da carta em que votou.</param>
/// <param name="RevealOrder">Números das cartas na ordem em que aparecem; a do narrador é a última.</param>
/// <param name="Revealed">Quantas cartas de <paramref name="RevealOrder"/> já apareceram.</param>
public sealed record Round(
    int Number,
    string NarratorId,
    ImmutableArray<string> PlayerIds,
    string Clue,
    ImmutableDictionary<string, ImmutableArray<string>> Played,
    ImmutableArray<TableCard> Table,
    ImmutableDictionary<string, int> Votes,
    ImmutableArray<int> RevealOrder,
    int Revealed,
    ImmutableArray<Gain> Gains);

public sealed record TableCard(int Number, string Card, string OwnerId);

public enum GainReason
{
    /// <summary>Narrador: alguns acharam a carta, mas não todos.</summary>
    ClueLanded,
    /// <summary>Votou na carta do narrador.</summary>
    FoundNarrator,
    /// <summary>Todos ou ninguém acharam a carta do narrador: os outros pontuam.</summary>
    ClueFailed,
    /// <summary>Votos recebidos na própria carta.</summary>
    Deceived,
}

public sealed record Gain(string PlayerId, GainReason Reason, int Points);
