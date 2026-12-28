using System.Collections.Immutable;

namespace Devaneio.Domain;

/// <summary>
/// Tudo o que pode mudar a partida. O instante e a sorte vêm na ação, de fora: é isso que deixa o reducer puro,
/// e a mesma sequência de ações sempre dá a mesma partida.
/// </summary>
public abstract record GameAction(DateTimeOffset At);

/// <summary>Ação de um jogador conectado.</summary>
public abstract record PlayerAction(DateTimeOffset At, string PlayerId) : GameAction(At);

/// <summary>Só aceita de quem lidera a sala.</summary>
public abstract record LeaderAction(DateTimeOffset At, string PlayerId) : PlayerAction(At, PlayerId);

public sealed record Tick(DateTimeOffset At) : GameAction(At);
public sealed record PacksFound(DateTimeOffset At, ImmutableArray<Pack> Packs) : GameAction(At);
public sealed record Enter(DateTimeOffset At, string PlayerId, string Name) : GameAction(At);
public sealed record Disconnect(DateTimeOffset At, string PlayerId) : GameAction(At);

public sealed record ChooseIcon(DateTimeOffset At, string PlayerId, string Icon) : PlayerAction(At, PlayerId);
public sealed record GiveClue(DateTimeOffset At, string PlayerId, string Card, string Clue) : PlayerAction(At, PlayerId);
public sealed record PlayCards(DateTimeOffset At, string PlayerId, ImmutableArray<string> Cards) : PlayerAction(At, PlayerId);
public sealed record CastVote(DateTimeOffset At, string PlayerId, int Number) : PlayerAction(At, PlayerId);

public sealed record Configure(DateTimeOffset At, string PlayerId, Options Options) : LeaderAction(At, PlayerId);
public sealed record Start(DateTimeOffset At, string PlayerId, int Seed) : LeaderAction(At, PlayerId);
/// <param name="From">Fase que a pessoa estava vendo.</param>
/// <param name="Revealed">Quantas cartas ela via reveladas. Um toque duplo ou atrasado não bate com o estado e é ignorado.</param>
public sealed record Skip(DateTimeOffset At, string PlayerId, Phase From, int Revealed) : LeaderAction(At, PlayerId);
/// <summary>Volta à sala, com tudo zerado.</summary>
public sealed record Restart(DateTimeOffset At, string PlayerId) : LeaderAction(At, PlayerId);
/// <summary>Vai ao final com os pontos até ali; a rodada sem placar não conta.</summary>
public sealed record Finish(DateTimeOffset At, string PlayerId) : LeaderAction(At, PlayerId);
