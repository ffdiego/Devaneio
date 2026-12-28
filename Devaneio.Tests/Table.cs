using System.Collections.Immutable;
using Devaneio.Domain;

namespace Devaneio.Tests;

/// <summary>Uma partida de teste: guarda o estado e o relógio, e aplica ações no reducer de verdade.</summary>
internal sealed class Table
{
    private static readonly string[] Names = ["ana", "beto", "caio", "duda", "eva", "fabio", "gil", "hugo", "iris", "joao", "kaue"];

    public GameState State { get; private set; } = GameState.Initial(new(30, 60, []), new());
    public DateTimeOffset Now { get; private set; } = DateTimeOffset.UnixEpoch;

    public static Table WithPlayers(int count, int cards = 100)
    {
        var table = new Table();
        table.Do(now => new PacksFound(now, [new("redon", [.. Enumerable.Range(1, cards).Select(n => $"redon/{n}.jpg")])]));
        foreach (var name in Names.Take(count)) table.Do(now => new Enter(now, name, name));
        return table;
    }

    public static Table Started(int count, int cards = 100, int seed = 7) => WithPlayers(count, cards).Do(now => new Start(now, "ana", seed));

    public Round Round => State.Round!;
    public string Narrator => Round.NarratorId;
    public string[] Others => [.. State.Players.Select(player => player.Id).Where(id => id != Narrator)];
    public int NumberOf(string owner) => Round.Table.First(card => card.OwnerId == owner).Number;
    public ImmutableArray<string> HandOf(string id) => State.Find(id)!.Hand;

    public Table Do(Func<DateTimeOffset, GameAction> action) { State = GameReducer.Reduce(State, action(Now)); return this; }
    public string? WhyNot(Func<DateTimeOffset, GameAction> action) => GameRules.WhyNot(State, action(Now));
    public Table Wait(double seconds) { Now = Now.AddSeconds(seconds); return Do(now => new Tick(now)); }

    public Table GiveClue(string clue = "saudade") => Do(now => new GiveClue(now, Narrator, HandOf(Narrator)[0], clue));
    public Table Play(string id) => Do(now => new PlayCards(now, id, HandOf(id)[..GameRules.CardsToPlay(State)]));
    public Table Vote(string id, string owner) => Do(now => new CastVote(now, id, NumberOf(owner)));

    public Table ToVote()
    {
        GiveClue();
        foreach (var id in Others) Play(id);
        return Wait(2);
    }

    /// <summary>Vota (quem → dono da carta) e avança até o placar.</summary>
    public Table ToScores(params (string Voter, string Owner)[] votes)
    {
        foreach (var (voter, owner) in votes) Vote(voter, owner);
        Wait(2);
        if (State.Phase == Phase.Vote) Wait(60);
        while (State.Phase == Phase.Reveal) Wait(30);
        return this;
    }
}
