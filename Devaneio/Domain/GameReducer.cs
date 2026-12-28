using System.Collections.Immutable;

namespace Devaneio.Domain;

/// <summary>
/// <c>(estadoAntigo, ação) => novoEstado</c>. Puro: sem rede, sem relógio e sem sorte própria.
/// Uma ação que não vale devolve o mesmo estado; o motivo está em <see cref="GameRules.WhyNot"/>.
/// </summary>
public static class GameReducer
{
    public static GameState Reduce(GameState state, GameAction action) =>
        GameRules.WhyNot(state, action) is null ? Advance(Apply(state, action), action.At) : state;

    private static GameState Apply(GameState state, GameAction action) => action switch
    {
        PacksFound found => WithPacks(state, found.Packs),
        Enter enter => EnterRoom(state, enter),
        Disconnect leave => WithPlayer(state, leave.PlayerId, player => player with { AwaySince = player.AwaySince ?? leave.At }),
        ChooseIcon choose => WithPlayer(state, choose.PlayerId, player => player with { Icon = choose.Icon }),
        Configure configure => state with { Options = configure.Options with { Packs = [.. configure.Options.Packs.Distinct()] } },
        Start start => Deal(state, start),
        GiveClue give => Narrate(state, give),
        PlayCards play => Play(state, play.PlayerId, play.Cards),
        CastVote vote => state with { Round = state.Round! with { Votes = state.Round.Votes.Add(vote.PlayerId, vote.Number) } },
        Skip skip => state with { Deadline = skip.At },
        Restart restart => BackToLobby(state, restart.At),
        Finish finish => GoTo(state, Phase.Finished, finish.At),
        _ => state,
    };

    /// <summary>O que acontece sozinho: fases que se completam, prazos que vencem e gente que sumiu.</summary>
    private static GameState Advance(GameState state, DateTimeOffset at)
    {
        var expired = state.Deadline <= at;
        switch (state.Phase)
        {
            case Phase.Lobby:
                return state.Players.Any(player => GameRules.IsGone(state, player, at))
                    ? state with { Players = state.Players.RemoveAll(player => GameRules.IsGone(state, player, at)) } : state;
            // Sem ninguém conectado, a partida espera; abandonada de vez, a sala se abre para outras pessoas.
            case var _ when state.LeaderId is null:
                return state.Players.All(player => at - player.AwaySince >= TimeSpan.FromSeconds(state.Pacing.AbandonSeconds)) ? BackToLobby(state, at) : state;
            case Phase.Clue:
                return expired || GameRules.IsGone(state, state.Find(state.Round!.NarratorId)!, at) ? NextRound(state, at) : state;
            case Phase.Disguise:
                return expired ? LayTable(state, at) : CloseWhenAllReady(state, state.Round!.Played.ContainsKey, at);
            case Phase.Vote:
                return expired ? BeginReveal(state, at) : CloseWhenAllReady(state, state.Round!.Votes.ContainsKey, at);
            case Phase.Reveal when expired:
                return state.Round!.Revealed < state.Round.RevealOrder.Length ? RevealNext(state, at) : ShowScores(state, at);
            case Phase.Scores when expired:
                return state.Players.Any(player => player.Score >= state.Options.TargetScore) ? GoTo(state, Phase.Finished, at) : NextRound(state, at);
            default:
                return state;
        }
    }

    /// <summary>Quando ninguém mais falta, encurta o prazo em vez de fechar na hora: dá tempo de ver a última carta chegar.</summary>
    private static GameState CloseWhenAllReady(GameState state, Func<string, bool> isReady, DateTimeOffset at)
    {
        var waiting = state.Players.Any(player => player.Id != state.Round!.NarratorId && !isReady(player.Id) && !GameRules.IsWaiting(state, player.Id) && !GameRules.IsGone(state, player, at));
        var closing = at.AddSeconds(state.Pacing.ClosingSeconds);
        return waiting || state.Deadline <= closing ? state : state with { Deadline = closing };
    }

    private static GameState WithPacks(GameState state, ImmutableArray<Pack> packs)
    {
        var known = state.Packs.Select(pack => pack.Id).ToHashSet();
        // Um pack novo já entra escolhido; os que quem lidera desmarcou continuam de fora.
        return state with
        {
            Packs = packs,
            Options = state.Options with { Packs = [.. packs.Select(pack => pack.Id).Where(id => !known.Contains(id) || state.Options.Packs.Contains(id))] },
        };
    }

    private static GameState EnterRoom(GameState state, Enter enter)
    {
        // Se a sala inteira caiu, o prazo parou enquanto não havia ninguém.
        if (state.LeaderId is null && !state.Players.IsEmpty)
        {
            var pause = enter.At - state.Players.Max(player => player.AwaySince!.Value);
            state = state with { Since = state.Since + pause, Deadline = state.Deadline + pause };
        }
        if (state.Find(enter.PlayerId) is not null) return WithPlayer(state, enter.PlayerId, player => player with { AwaySince = null });

        var icon = GameRules.Icons.First(icon => state.Players.All(player => player.Icon != icon));
        state = state with { Players = state.Players.Add(new(enter.PlayerId, enter.Name, icon, 0, [], null)) };
        // Enquanto a dica não sai, ninguém jogou nada: quem chega já entra nesta rodada.
        return state.Phase == Phase.Clue ? Refill(state with { Round = state.Round! with { PlayerIds = state.Round.PlayerIds.Add(enter.PlayerId) } }) : state;
    }

    private static GameState Deal(GameState state, Start start)
    {
        var random = new Random(start.Seed);
        var deck = Shuffled(state.Packs.Where(pack => state.Options.Packs.Contains(pack.Id)).SelectMany(pack => pack.Cards), random);
        // `NextRound` passa a vez adiante: a sorte escolhe quem vem antes do primeiro narrador.
        var before = state.Players[random.Next(state.Players.Length)].Id;
        return NextRound(state with
        {
            DrawPile = deck,
            DiscardPile = [],
            Round = EmptyRound(0, before, []),
            Seed = random.Next(),
        }, start.At);
    }

    private static Round EmptyRound(int number, string narratorId, ImmutableArray<string> playerIds) =>
        new(number, narratorId, playerIds, "", ImmutableDictionary<string, ImmutableArray<string>>.Empty, [], ImmutableDictionary<string, int>.Empty, [], 0, []);

    private static GameState NextRound(GameState state, DateTimeOffset at)
    {
        var round = state.Round!;
        var turn = state.Players.IndexOf(state.Find(round.NarratorId)!);
        var order = Enumerable.Range(1, state.Players.Length).Select(step => state.Players[(turn + step) % state.Players.Length]).ToArray();
        var narrator = order.FirstOrDefault(player => !GameRules.IsGone(state, player, at)) ?? order[0];
        // Se o narrador deixou o tempo passar, ninguém jogou nada: a rodada muda de mãos com o mesmo número.
        var number = round.Played.IsEmpty && round.Number > 0 ? round.Number : round.Number + 1;
        var discarded = state with { DiscardPile = [.. state.DiscardPile, .. round.Played.Values.SelectMany(cards => cards)], Round = EmptyRound(number, narrator.Id, [.. state.Players.Select(player => player.Id)]) };
        return GoTo(Refill(discarded), Phase.Clue, at, state.Options.ThinkSeconds);
    }

    private static GameState Refill(GameState state)
    {
        foreach (var player in state.Players)
        {
            // De três para quatro jogadores a mão diminui: quem tem uma a mais só não compra.
            var missing = Math.Max(0, GameRules.HandSize(state.Players.Length) - player.Hand.Length);
            if (state.DrawPile.Length < missing)
            {
                var random = new Random(state.Seed);
                state = state with { DrawPile = [.. state.DrawPile, .. Shuffled(state.DiscardPile, random)], DiscardPile = [], Seed = random.Next() };
            }
            var drawn = state.DrawPile[..Math.Min(missing, state.DrawPile.Length)];
            state = WithPlayer(state, player.Id, current => current with { Hand = [.. current.Hand, .. drawn] }) with { DrawPile = state.DrawPile[drawn.Length..] };
        }
        return state;
    }

    private static GameState Play(GameState state, string playerId, ImmutableArray<string> cards) =>
        WithPlayer(state, playerId, player => player with { Hand = player.Hand.RemoveRange(cards) }) with
        {
            Round = state.Round! with { Played = state.Round.Played.Add(playerId, cards) },
        };

    private static GameState Narrate(GameState state, GiveClue give)
    {
        var played = Play(state, give.PlayerId, [give.Card]);
        return GoTo(played with { Round = played.Round! with { Clue = give.Clue } }, Phase.Disguise, give.At, state.Options.ThinkSeconds);
    }

    private static GameState LayTable(GameState state, DateTimeOffset at)
    {
        var random = new Random(state.Seed);
        // Quem está na partida mas não escolheu a tempo joga ao acaso; quem sumiu fica fora da rodada.
        foreach (var player in state.Players.Where(player => !state.Round!.Played.ContainsKey(player.Id) && !GameRules.IsWaiting(state, player.Id) && !GameRules.IsGone(state, player, at)))
            state = Play(state, player.Id, Shuffled(player.Hand, random)[..GameRules.CardsToPlay(state.Round!.PlayerIds.Length)]);

        if (state.Round!.Played.Count < 2) return NextRound(state, at);
        var cards = Shuffled(state.Round.Played.OrderBy(played => played.Key).SelectMany(played => played.Value.Select(card => (Card: card, Owner: played.Key))), random);
        var table = cards.Select((played, index) => new TableCard(index + 1, played.Card, played.Owner));
        return GoTo(state with { Round = state.Round with { Table = [.. table] }, Seed = random.Next() }, Phase.Vote, at, state.Options.ThinkSeconds);
    }

    private static GameState BeginReveal(GameState state, DateTimeOffset at)
    {
        var round = state.Round!;
        var order = round.Table.OrderBy(card => card.OwnerId == round.NarratorId).ThenBy(card => VotesFor(round, card.Number)).ThenBy(card => card.Number);
        return RevealNext(state with { Round = round with { RevealOrder = [.. order.Select(card => card.Number)], Gains = Scoring.Score(round) } }, at);
    }

    private static GameState RevealNext(GameState state, DateTimeOffset at)
    {
        var round = state.Round! with { Revealed = state.Round.Revealed + 1 };
        var isNarrator = round.Revealed == round.RevealOrder.Length;
        var seconds = (isNarrator ? state.Pacing.RevealNarratorSeconds : state.Pacing.RevealSeconds)
            + state.Pacing.RevealVoteSeconds * VotesFor(round, round.RevealOrder[round.Revealed - 1]);
        return GoTo(state with { Round = round }, Phase.Reveal, at, seconds);
    }

    private static GameState ShowScores(GameState state, DateTimeOffset at)
    {
        var points = state.Round!.Gains.ToLookup(gain => gain.PlayerId, gain => gain.Points);
        return GoTo(state with { Players = [.. state.Players.Select(player => player with { Score = player.Score + points[player.Id].Sum() })] },
            Phase.Scores, at, state.Pacing.ScoresSeconds);
    }

    private static GameState BackToLobby(GameState state, DateTimeOffset at) => GoTo(state with
    {
        Players = [.. state.Players.Select(player => player with { Score = 0, Hand = [] })],
        DrawPile = [],
        DiscardPile = [],
        Round = null,
    }, Phase.Lobby, at);

    private static GameState GoTo(GameState state, Phase phase, DateTimeOffset at, double? seconds = null) =>
        state with { Phase = phase, Since = at, Deadline = seconds is { } length ? at.AddSeconds(length) : null };

    private static GameState WithPlayer(GameState state, string id, Func<Player, Player> change) =>
        state with { Players = [.. state.Players.Select(player => player.Id == id ? change(player) : player)] };

    private static int VotesFor(Round round, int number) => round.Votes.Values.Count(vote => vote == number);

    private static ImmutableArray<T> Shuffled<T>(IEnumerable<T> items, Random random)
    {
        var shuffled = items.ToArray();
        random.Shuffle(shuffled);
        return [.. shuffled];
    }
}
