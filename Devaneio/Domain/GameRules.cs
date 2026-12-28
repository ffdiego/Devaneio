using System.Collections.Immutable;

namespace Devaneio.Domain;

/// <summary>Números do jogo e o que cada jogador pode fazer em cada momento.</summary>
public static class GameRules
{
    public const int MinPlayers = 3;
    public const int MaxPlayers = 10;
    public const int NameMaxLength = 20;
    public const int ClueMaxLength = 80;
    public static readonly (int Min, int Max) TargetScore = (5, 100);
    public static readonly (int Min, int Max) ThinkSeconds = (20, 600);

    /// <summary>Um por jogador, sem repetir. O desenho de cada um fica em `client/src/shared/icons.tsx`.</summary>
    public static readonly ImmutableArray<string> Icons =
        ["moon", "sun", "eye", "moth", "key", "serpent", "crystal", "mushroom", "hourglass", "cat", "star", "flame"];

    /// <summary>Com três jogadores, os dois que não narram põem duas cartas, e a mão tem uma a mais.</summary>
    public static int HandSize(GameState state) => state.Players.Length == 3 ? 7 : 6;
    public static int CardsToPlay(GameState state) => state.Players.Length == 3 ? 2 : 1;

    /// <summary>Mãos cheias e mais uma rodada na mesa.</summary>
    public static int CardsNeeded(GameState state) =>
        state.Players.Length * HandSize(state) + (state.Players.Length - 1) * CardsToPlay(state) + 1;

    public static int CardsSelected(GameState state) =>
        state.Packs.Where(pack => state.Options.Packs.Contains(pack.Id)).Sum(pack => pack.Cards.Length);

    /// <summary>Sem conexão há tanto tempo que a partida não espera mais. Bloquear a tela por um instante não conta.</summary>
    public static bool IsGone(GameState state, Player player, DateTimeOffset at) =>
        player.AwaySince is { } since && at - since >= TimeSpan.FromSeconds(state.Pacing.AwaySeconds);

    /// <summary>Por que a partida ainda não pode começar; nulo quando pode.</summary>
    public static string? WhyNotStart(GameState state)
    {
        if (state.Packs.IsEmpty) return "Nenhum pack encontrado. Ponha uma pasta de imagens em packs/ no servidor.";
        if (state.Players.Count(player => player.AwaySince is null) < MinPlayers) return $"São necessários pelo menos {MinPlayers} jogadores.";
        if (state.Options.Packs.IsEmpty) return "Escolha pelo menos um pack.";
        var (have, need) = (CardsSelected(state), CardsNeeded(state));
        return have < need ? $"Faltam cartas: {state.Players.Length} jogadores precisam de {need}, e os packs escolhidos têm {have}." : null;
    }

    /// <summary>Por que a ação não vale agora, em texto para mostrar a quem pediu; nulo quando vale.</summary>
    public static string? WhyNot(GameState state, GameAction action)
    {
        if (action is PlayerAction { PlayerId: var id })
        {
            if (state.Find(id) is null) return "Você não está nesta partida.";
            if (action is LeaderAction && state.LeaderId != id) return "Só quem lidera a sala pode fazer isso.";
        }
        return action switch
        {
            PacksFound when state.Phase != Phase.Lobby => "Os packs só mudam na sala.",
            Enter enter => WhyNotEnter(state, enter),
            Disconnect leave when state.Find(leave.PlayerId) is null => "Você não está nesta partida.",
            ChooseIcon choose => WhyNotIcon(state, choose),
            Configure configure => WhyNotConfigure(state, configure.Options),
            Start => state.Phase != Phase.Lobby ? "A partida já começou." : WhyNotStart(state),
            GiveClue give => WhyNotClue(state, give),
            PlayCards play => WhyNotPlay(state, play),
            CastVote vote => WhyNotVote(state, vote),
            Skip skip when state.Phase is not (Phase.Reveal or Phase.Scores) || skip.From != state.Phase || skip.Revealed != state.Round?.Revealed => "Essa parte já passou.",
            Restart when state.Phase == Phase.Lobby => "A partida ainda não começou.",
            Finish when state.Phase is Phase.Lobby or Phase.Finished => "Não há partida em andamento.",
            _ => null,
        };
    }

    private static string? WhyNotEnter(GameState state, Enter enter)
    {
        // Quem já está na partida volta em qualquer fase.
        if (state.Find(enter.PlayerId) is not null) return null;
        if (state.Phase != Phase.Lobby) return "A partida já começou. Espere a próxima.";
        if (enter.Name.Length is 0 or > NameMaxLength || enter.Name.Any(char.IsControl)) return $"Use um nome de até {NameMaxLength} letras.";
        if (state.Players.Any(player => string.Equals(player.Name, enter.Name, StringComparison.CurrentCultureIgnoreCase))) return "Já tem alguém com esse nome.";
        return state.Players.Length >= MaxPlayers ? $"A sala está cheia: são até {MaxPlayers} jogadores." : null;
    }

    private static string? WhyNotIcon(GameState state, ChooseIcon choose)
    {
        if (state.Phase != Phase.Lobby) return "O ícone só muda na sala.";
        if (!Icons.Contains(choose.Icon)) return "Esse ícone não existe.";
        return state.Players.Any(player => player.Icon == choose.Icon && player.Id != choose.PlayerId) ? "Esse ícone acabou de ser escolhido por outra pessoa." : null;
    }

    private static string? WhyNotConfigure(GameState state, Options options)
    {
        if (state.Phase != Phase.Lobby) return "As opções só mudam na sala.";
        if (options.TargetScore < TargetScore.Min || options.TargetScore > TargetScore.Max) return $"A pontuação final vai de {TargetScore.Min} a {TargetScore.Max}.";
        if (options.ThinkSeconds < ThinkSeconds.Min || options.ThinkSeconds > ThinkSeconds.Max) return $"O tempo vai de {ThinkSeconds.Min} a {ThinkSeconds.Max} segundos.";
        return options.Packs.All(id => state.Packs.Any(pack => pack.Id == id)) ? null : "Esse pack não existe mais.";
    }

    private static string? WhyNotClue(GameState state, GiveClue give)
    {
        if (state.Phase != Phase.Clue) return "A dica já foi dada.";
        if (state.Round!.NarratorId != give.PlayerId) return "Outra pessoa está narrando.";
        if (give.Clue.Length is 0 or > ClueMaxLength || give.Clue.Any(char.IsControl)) return $"Escreva uma dica de até {ClueMaxLength} letras.";
        return state.Find(give.PlayerId)!.Hand.Contains(give.Card) ? null : "Essa carta não está na sua mão.";
    }

    private static string? WhyNotPlay(GameState state, PlayCards play)
    {
        if (state.Phase != Phase.Disguise) return "Agora não é hora de escolher cartas.";
        if (state.Round!.Played.ContainsKey(play.PlayerId)) return "Você já escolheu nesta rodada.";
        var need = CardsToPlay(state);
        if (play.Cards.Length != need || play.Cards.Distinct().Count() != need) return need == 1 ? "Escolha uma carta." : $"Escolha {need} cartas diferentes.";
        var hand = state.Find(play.PlayerId)!.Hand;
        return play.Cards.All(hand.Contains) ? null : "Essa carta não está na sua mão.";
    }

    private static string? WhyNotVote(GameState state, CastVote vote)
    {
        if (state.Phase != Phase.Vote) return "Agora não é hora de votar.";
        if (state.Round!.NarratorId == vote.PlayerId) return "Quem narra não vota.";
        if (state.Round.Votes.ContainsKey(vote.PlayerId)) return "Você já votou.";
        if (state.Round.Table.FirstOrDefault(card => card.Number == vote.Number) is not { } chosen) return "Essa carta não está na mesa.";
        return chosen.OwnerId == vote.PlayerId ? "Essa carta é sua." : null;
    }
}
