using System.Collections.Immutable;

namespace Devaneio.Domain;

public static class Scoring
{
    /// <summary>
    /// Se alguns, mas não todos, acham a carta do narrador, ele e quem achou ganham 3. Se todos ou ninguém acham,
    /// o narrador fica sem nada e os outros ganham 2. Cada voto numa carta que não é do narrador dá 1 a quem a pôs.
    /// Quem não votou não ganha os pontos do voto.
    /// </summary>
    public static ImmutableArray<Gain> Score(Round round)
    {
        var narratorCard = round.Table.First(card => card.OwnerId == round.NarratorId).Number;
        var voters = round.Votes.Keys.Order().ToArray();
        var found = voters.Where(id => round.Votes[id] == narratorCard).ToArray();
        var gains = ImmutableArray.CreateBuilder<Gain>();

        if (found.Length > 0 && found.Length < voters.Length)
        {
            gains.Add(new(round.NarratorId, GainReason.ClueLanded, 3));
            gains.AddRange(found.Select(id => new Gain(id, GainReason.FoundNarrator, 3)));
        }
        else gains.AddRange(voters.Select(id => new Gain(id, GainReason.ClueFailed, 2)));

        gains.AddRange(round.Table.Where(card => card.OwnerId != round.NarratorId)
            .GroupBy(card => card.OwnerId, card => round.Votes.Values.Count(number => number == card.Number))
            .Where(votes => votes.Sum() > 0)
            .Select(votes => new Gain(votes.Key, GainReason.Deceived, votes.Sum())));
        return gains.ToImmutable();
    }
}
