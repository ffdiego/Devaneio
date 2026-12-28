using System.Collections.Immutable;
using System.Text.Json;
using Devaneio.Domain;

namespace Devaneio.Tests;

public class GameReducerTests
{
    [Fact]
    public void Mesma_sequencia_de_acoes_da_a_mesma_partida()
    {
        static string Play()
        {
            var table = Table.Started(4).ToVote();
            table.ToScores((table.Others[0], table.Narrator)).Wait(20);
            return JsonSerializer.Serialize(table.State);
        }
        Assert.Equal(Play(), Play());
    }

    [Fact]
    public void Reducer_nao_altera_o_estado_antigo()
    {
        var table = Table.Started(4);
        var old = table.State;
        var before = JsonSerializer.Serialize(old);
        table.ToVote();
        Assert.Equal(before, JsonSerializer.Serialize(old));
        Assert.NotSame(old, table.State);
    }

    [Fact]
    public void Acao_invalida_e_tick_sem_efeito_devolvem_o_mesmo_estado()
    {
        var table = Table.Started(4);
        var before = table.State;
        table.Do(now => new GiveClue(now, table.Others[0], table.HandOf(table.Others[0])[0], "não sou eu")).Wait(1);
        Assert.Same(before, table.State);
    }

    [Theory]
    [InlineData(3, 7), InlineData(4, 6), InlineData(10, 6)]
    public void Distribui_maos_sem_repetir_carta(int players, int hand)
    {
        var table = Table.Started(players);
        Assert.All(table.State.Players, player => Assert.Equal(hand, player.Hand.Length));
        Assert.Equal(players * hand, table.State.Players.SelectMany(player => player.Hand).Distinct().Count());
        Assert.Equal(Phase.Clue, table.State.Phase);
    }

    [Fact]
    public void So_comeca_com_jogadores_e_cartas_suficientes()
    {
        Assert.Contains("3 jogadores", Table.WithPlayers(2).WhyNot(now => new Start(now, "ana", 1)));
        Assert.Contains("Faltam cartas", Table.WithPlayers(4, cards: 27).WhyNot(now => new Start(now, "ana", 1)));
        Assert.Null(Table.WithPlayers(4, cards: 28).WhyNot(now => new Start(now, "ana", 1)));
        Assert.NotNull(Table.WithPlayers(4).WhyNot(now => new Start(now, "beto", 1)));
    }

    [Fact]
    public void Usa_so_as_cartas_dos_packs_escolhidos()
    {
        var table = Table.WithPlayers(4);
        table.Do(now => new PacksFound(now, [.. table.State.Packs, new("klimt", [.. Enumerable.Range(1, 50).Select(n => $"klimt/{n}.jpg")])]));
        Assert.Equal(["redon", "klimt"], table.State.Options.Packs.AsEnumerable());
        table.Do(now => new Configure(now, "ana", new(20, 60, ["klimt"]))).Do(now => new Start(now, "ana", 1));
        Assert.All(table.State.Players.SelectMany(player => player.Hand).Concat(table.State.DrawPile), card => Assert.StartsWith("klimt/", card));
    }

    [Fact]
    public void Pack_desmarcado_continua_fora_quando_outro_aparece()
    {
        var table = Table.WithPlayers(3);
        table.Do(now => new Configure(now, "ana", new(30, 60, [])));
        table.Do(now => new PacksFound(now, [.. table.State.Packs, new("novo", ["novo/1.jpg"])]));
        Assert.Equal(["novo"], table.State.Options.Packs.AsEnumerable());
    }

    [Fact]
    public void Icone_nao_se_repete()
    {
        var table = Table.WithPlayers(3);
        Assert.Equal(3, table.State.Players.Select(player => player.Icon).Distinct().Count());
        Assert.NotNull(table.WhyNot(now => new ChooseIcon(now, "beto", table.State.Find("ana")!.Icon)));
        Assert.NotNull(table.WhyNot(now => new ChooseIcon(now, "beto", "inexistente")));
        Assert.Equal("star", table.Do(now => new ChooseIcon(now, "beto", "star")).State.Find("beto")!.Icon);
    }

    [Fact]
    public void Com_tres_jogadores_cada_um_disfarca_com_duas_cartas()
    {
        var table = Table.Started(3).ToVote();
        Assert.Equal(Phase.Vote, table.State.Phase);
        Assert.Equal(5, table.Round.Table.Length);
    }

    [Fact]
    public void Ninguem_vota_na_propria_carta_nem_duas_vezes_e_o_narrador_nao_vota()
    {
        var table = Table.Started(4).ToVote();
        var (a, b) = (table.Others[0], table.Others[1]);
        Assert.NotNull(table.WhyNot(now => new CastVote(now, a, table.NumberOf(a))));
        Assert.NotNull(table.WhyNot(now => new CastVote(now, table.Narrator, table.NumberOf(a))));
        table.Vote(a, b);
        Assert.NotNull(table.WhyNot(now => new CastVote(now, a, table.NumberOf(table.Narrator))));
    }

    [Fact]
    public void Alguns_acham_narrador_e_quem_achou_ganham_tres_e_voto_enganado_vale_um()
    {
        var table = Table.Started(4).ToVote();
        var (narrator, a, b, c) = (table.Narrator, table.Others[0], table.Others[1], table.Others[2]);
        table.ToScores((a, narrator), (b, a), (c, a));
        Assert.Equal(Phase.Scores, table.State.Phase);
        Assert.Equal([3, 5, 0, 0], new[] { narrator, a, b, c }.Select(id => table.State.Find(id)!.Score));
    }

    [Fact]
    public void Todos_acham_e_so_os_outros_ganham_dois()
    {
        var table = Table.Started(4).ToVote();
        var (narrator, others) = (table.Narrator, table.Others);
        table.ToScores([.. others.Select(id => (id, narrator))]);
        Assert.Equal(0, table.State.Find(narrator)!.Score);
        Assert.All(others, id => Assert.Equal(2, table.State.Find(id)!.Score));
    }

    [Fact]
    public void Ninguem_acha_e_os_outros_ganham_dois_mais_os_votos()
    {
        var table = Table.Started(4).ToVote();
        var (narrator, a, b, c) = (table.Narrator, table.Others[0], table.Others[1], table.Others[2]);
        table.ToScores((a, b), (b, a), (c, a));
        Assert.Equal([0, 4, 3, 2], new[] { narrator, a, b, c }.Select(id => table.State.Find(id)!.Score));
    }

    [Fact]
    public void Quem_nao_vota_nao_ganha_pontos_de_voto()
    {
        var table = Table.Started(4).ToVote();
        var (narrator, a, b) = (table.Narrator, table.Others[0], table.Others[1]);
        table.ToScores((a, narrator));
        Assert.Equal([0, 2, 0], new[] { narrator, a, b }.Select(id => table.State.Find(id)!.Score));
    }

    [Fact]
    public void Revela_uma_a_uma_e_a_do_narrador_por_ultimo()
    {
        var table = Table.Started(5).ToVote();
        var (narrator, a, b, c, d) = (table.Narrator, table.Others[0], table.Others[1], table.Others[2], table.Others[3]);
        table.Vote(a, b).Vote(b, narrator).Vote(c, narrator).Vote(d, b).Wait(2);
        var shown = new List<int>();
        while (table.State.Phase == Phase.Reveal)
        {
            var view = GameView.ForScreen(table.State, table.Now);
            shown.Add(view.Revealing!.Value);
            // Só as já reveladas dizem de quem são e quem votou.
            Assert.Equal(shown.Order(), view.Table.Where(card => card.Truth is not null).Select(card => card.Number).Order());
            table.Wait(30);
        }
        Assert.Equal(5, shown.Count);
        Assert.Equal(table.NumberOf(b), shown[3]);
        Assert.Equal(table.NumberOf(narrator), shown[4]);
    }

    [Fact]
    public void Antes_da_hora_nenhum_cliente_recebe_segredos()
    {
        var table = Table.Started(4);
        table.GiveClue();
        foreach (var id in table.Others) table.Play(id);
        Assert.Empty(GameView.ForScreen(table.State, table.Now).Table);
        table.Wait(2).Vote(table.Others[0], table.Narrator);
        var views = table.State.Players.Select(player => GameView.ForPlayer(table.State, player.Id, table.Now)!).Append(GameView.ForScreen(table.State, table.Now));
        Assert.All(views, view => { Assert.All(view.Table, card => Assert.Null(card.Truth)); Assert.Empty(view.Gains); });
        Assert.Null(GameView.ForScreen(table.State, table.Now).You);
        Assert.Null(GameView.ForPlayer(table.State, table.Others[1], table.Now)!.You!.Vote);
    }

    [Fact]
    public void Narrador_que_estoura_o_tempo_passa_a_vez()
    {
        var table = Table.Started(4);
        var first = table.Narrator;
        table.Wait(61);
        Assert.Equal(Phase.Clue, table.State.Phase);
        Assert.NotEqual(first, table.Narrator);
        Assert.Equal(1, table.Round.Number);
    }

    [Fact]
    public void Quem_nao_escolhe_a_tempo_joga_ao_acaso_e_quem_sumiu_fica_fora()
    {
        var table = Table.Started(5).GiveClue();
        var (slow, gone) = (table.Others[0], table.Others[1]);
        table.Play(table.Others[2]).Play(table.Others[3]).Do(now => new Disconnect(now, gone)).Wait(61);
        Assert.Equal(Phase.Vote, table.State.Phase);
        Assert.Contains(table.Round.Table, card => card.OwnerId == slow);
        Assert.DoesNotContain(table.Round.Table, card => card.OwnerId == gone);
    }

    [Fact]
    public void Queda_curta_nao_fecha_a_votacao()
    {
        var table = Table.Started(4).ToVote();
        var away = table.Others[2];
        table.Vote(table.Others[0], table.Narrator).Vote(table.Others[1], table.Narrator).Do(now => new Disconnect(now, away)).Wait(10);
        Assert.Equal(Phase.Vote, table.State.Phase);
        table.Do(now => new Enter(now, away, away)).Vote(away, table.Narrator).Wait(2);
        Assert.Equal(Phase.Reveal, table.State.Phase);
    }

    [Fact]
    public void Sem_ninguem_o_prazo_espera_e_sala_abandonada_reabre()
    {
        var table = Table.Started(3);
        foreach (var id in new[] { "ana", "beto", "caio" }) table.Do(now => new Disconnect(now, id));
        var narrator = table.Wait(200).Narrator;
        table.Do(now => new Enter(now, narrator, narrator));
        Assert.Equal((Phase.Clue, narrator), (table.State.Phase, table.Narrator));
        table.Do(now => new Disconnect(now, narrator)).Wait(400);
        Assert.Equal(Phase.Lobby, table.State.Phase);
        Assert.Empty(table.Wait(1).State.Players);
        Assert.Null(table.WhyNot(now => new Enter(now, "novo", "Novo")));
    }

    [Fact]
    public void Lideranca_passa_adiante_e_volta()
    {
        var table = Table.WithPlayers(3).Do(now => new Disconnect(now, "ana"));
        Assert.Equal("beto", table.State.LeaderId);
        Assert.Equal("ana", table.Do(now => new Enter(now, "ana", "ana")).State.LeaderId);
    }

    [Fact]
    public void Pular_com_toque_duplo_avanca_uma_vez()
    {
        var table = Table.Started(4).ToVote();
        foreach (var id in table.Others) table.Vote(id, table.Narrator);
        table.Wait(2);
        table.Do(now => new Skip(now, "ana", Phase.Reveal, 1)).Do(now => new Skip(now, "ana", Phase.Reveal, 1));
        Assert.Equal(2, table.Round.Revealed);
    }

    [Theory]
    [InlineData(3, 26), InlineData(4, 28), InlineData(10, 70)]
    public void Baralho_minimo_dura_ate_o_fim_sem_perder_cartas(int players, int cards)
    {
        var table = Table.Started(players, cards);
        for (var round = 0; table.State.Phase != Phase.Finished; round++)
        {
            Assert.True(round < 200);
            Assert.All(table.State.Players, player => Assert.Equal(GameRules.HandSize(players), player.Hand.Length));
            Assert.Equal(cards, table.State.Players.SelectMany(player => player.Hand).Concat(table.State.DrawPile).Concat(table.State.DiscardPile).Distinct().Count());
            table.ToVote();
            var others = table.Others;
            table.ToScores([.. others.Select((id, index) => (id, index == 0 ? table.Narrator : others[0]))]);
            table.Wait(13);
        }
        Assert.Contains(table.State.Players, player => player.Score >= 30);
        table.Do(now => new Restart(now, "ana"));
        Assert.Equal(Phase.Lobby, table.State.Phase);
        Assert.All(table.State.Players, player => Assert.Equal((0, 0), (player.Score, player.Hand.Length)));
    }

    [Fact]
    public void Encerrar_no_meio_nao_conta_a_rodada_aberta()
    {
        var table = Table.Started(4).ToVote();
        table.Vote(table.Others[0], table.Narrator);
        table.Do(now => new Finish(now, "ana"));
        Assert.Equal(Phase.Finished, table.State.Phase);
        Assert.All(table.State.Players, player => Assert.Equal(0, player.Score));
    }

    [Fact]
    public void Quem_chega_antes_da_dica_ja_joga_a_rodada()
    {
        var table = Table.Started(4).Do(now => new Enter(now, "nina", "Nina"));
        Assert.Equal((0, 6), (table.State.Find("nina")!.Score, table.HandOf("nina").Length));
        table.GiveClue();
        Assert.Null(table.WhyNot(now => new PlayCards(now, "nina", [table.HandOf("nina")[0]])));
        foreach (var id in table.Others) table.Play(id);
        Assert.Equal(5, table.Wait(2).Round.Table.Length);
    }

    [Fact]
    public void Quem_chega_depois_da_dica_espera_sem_travar_e_joga_a_proxima()
    {
        var table = Table.Started(4).GiveClue().Do(now => new Enter(now, "nina", "Nina"));
        Assert.Contains("próxima rodada", table.WhyNot(now => new PlayCards(now, "nina", ["x"])));
        Assert.True(GameView.ForPlayer(table.State, "nina", table.Now)!.Players.Last().Waiting);
        Assert.Equal("star", table.Do(now => new ChooseIcon(now, "nina", "star")).State.Find("nina")!.Icon);
        foreach (var id in table.Others) table.Play(id);
        table.Wait(2);
        Assert.Equal((Phase.Vote, 4), (table.State.Phase, table.Round.Table.Length));
        Assert.Contains("próxima rodada", table.WhyNot(now => new CastVote(now, "nina", 1)));
        table.ToScores([.. table.Others.Select(id => (id, table.Narrator))]).Wait(13);
        Assert.Equal((Phase.Clue, 6), (table.State.Phase, table.HandOf("nina").Length));
        Assert.Equal(5, table.ToVote().Round.Table.Length);
    }

    [Theory]
    [InlineData(true), InlineData(false)]
    public void De_tres_para_quatro_as_regras_mudam_so_entre_rodadas(bool beforeClue)
    {
        var table = Table.Started(3, cards: 28);
        if (!beforeClue) table.GiveClue();
        table.Do(now => new Enter(now, "nina", "Nina"));
        if (beforeClue) table.GiveClue();
        foreach (var id in table.Others) table.Play(id);
        Assert.Equal(beforeClue ? 4 : 5, table.Wait(2).Round.Table.Length);
        table.ToScores([.. table.Others.Select(id => (id, table.Narrator))]).Wait(13);
        Assert.All(table.State.Players, player => Assert.Equal(6, player.Hand.Length));
        Assert.Equal(4, table.ToVote().Round.Table.Length);
        Assert.Equal(28, table.State.Players.SelectMany(player => player.Hand).Concat(table.State.DrawPile).Concat(table.State.DiscardPile).Concat(table.Round.Table.Select(card => card.Card)).Distinct().Count());
    }

    [Fact]
    public void Nao_entra_mais_gente_do_que_as_cartas_ou_a_sala_comportam()
    {
        Assert.Contains("não têm cartas", Table.Started(4, cards: 34).WhyNot(now => new Enter(now, "nina", "Nina")));
        Assert.Null(Table.Started(4, cards: 35).WhyNot(now => new Enter(now, "nina", "Nina")));
        Assert.Contains("cheia", Table.Started(10).WhyNot(now => new Enter(now, "nina", "Nina")));
    }
}
