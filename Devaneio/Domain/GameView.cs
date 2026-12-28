namespace Devaneio.Domain;

/// <summary>
/// O que sai do servidor. É o único caminho do estado para a rede: o que ainda é segredo (de quem é cada carta,
/// em que cada um votou, os pontos da rodada) não entra aqui antes da hora. O espelho em TypeScript é `client/src/shared/protocol.ts`.
/// </summary>
/// <param name="Revealing">Número da carta sendo revelada agora.</param>
/// <param name="You">Só no celular; nulo na tela.</param>
public sealed record GameView(
    Phase Phase,
    IReadOnlyList<PlayerView> Players,
    string? LeaderId,
    string? NarratorId,
    int Round,
    string Clue,
    int TargetScore,
    int ThinkSeconds,
    IReadOnlyList<PackView> Packs,
    string? StartProblem,
    double? RemainingMs,
    double? TotalMs,
    IReadOnlyList<TableCardView> Table,
    int? Revealing,
    int Revealed,
    IReadOnlyList<Gain> Gains,
    YouView? You)
{
    public static GameView ForScreen(GameState state, DateTimeOffset now) => Build(state, now, null);

    public static GameView? ForPlayer(GameState state, string playerId, DateTimeOffset now) =>
        state.Find(playerId) is { } player ? Build(state, now, player) : null;

    private static GameView Build(GameState state, DateTimeOffset now, Player? you)
    {
        var round = state.Round;
        var revealed = round is null ? [] : round.RevealOrder.Take(round.Revealed).ToHashSet();
        return new(
            state.Phase,
            [.. state.Players.Select(player => new PlayerView(player.Id, player.Name, player.Icon, player.Score, player.AwaySince is not null, IsReady(state, player.Id), GameRules.IsWaiting(state, player.Id)))],
            state.LeaderId,
            round?.NarratorId,
            round?.Number ?? 0,
            round?.Clue ?? "",
            state.Options.TargetScore,
            state.Options.ThinkSeconds,
            state.Phase == Phase.Lobby ? [.. state.Packs.Select(pack => new PackView(pack.Id, pack.Cards.Length, state.Options.Packs.Contains(pack.Id)))] : [],
            state.Phase == Phase.Lobby ? GameRules.WhyNotStart(state) : null,
            state.Deadline is { } deadline ? Math.Max(0, (deadline - now).TotalMilliseconds) : null,
            state.Deadline is { } end ? (end - state.Since).TotalMilliseconds : null,
            state.Phase is Phase.Vote or Phase.Reveal or Phase.Scores ? [.. round!.Table.Select(card => new TableCardView(card.Number, card.Card, revealed.Contains(card.Number) ? Truth(round, card) : null))] : [],
            state.Phase == Phase.Reveal ? round!.RevealOrder[round.Revealed - 1] : null,
            round?.Revealed ?? 0,
            state.Phase == Phase.Scores ? round!.Gains : [],
            you is null ? null : ForYou(state, you));
    }

    private static CardTruth Truth(Round round, TableCard card) =>
        new(card.OwnerId, card.OwnerId == round.NarratorId, [.. round.Votes.Where(vote => vote.Value == card.Number).Select(vote => vote.Key).Order()]);

    private static YouView ForYou(GameState state, Player you) => new(
        you.Id,
        you.Hand,
        GameRules.CardsToPlay(state.Round?.PlayerIds.Length ?? state.Players.Length),
        state.Round?.Played.GetValueOrDefault(you.Id) is { IsDefault: false } played ? played : [],
        state.Round?.Votes.TryGetValue(you.Id, out var vote) == true ? vote : null,
        GameRules.CanChooseIcon(state, you.Id));

    private static bool IsReady(GameState state, string id) => state.Phase switch
    {
        Phase.Disguise => state.Round!.Played.ContainsKey(id),
        Phase.Vote => state.Round!.Votes.ContainsKey(id),
        _ => false,
    };
}

/// <param name="Waiting">Chegou no meio da rodada e joga a partir da próxima.</param>
public sealed record PlayerView(string Id, string Name, string Icon, int Score, bool Away, bool Ready, bool Waiting);
public sealed record PackView(string Id, int Count, bool Selected);
/// <param name="Truth">De quem é e quem votou; nulo até a carta ser revelada.</param>
public sealed record TableCardView(int Number, string Card, CardTruth? Truth);
public sealed record CardTruth(string OwnerId, bool IsNarrator, IReadOnlyList<string> VoterIds);
public sealed record YouView(string Id, IReadOnlyList<string> Hand, int CardsToPlay, IReadOnlyList<string> Played, int? Vote, bool CanChooseIcon);
