using System.Collections.Concurrent;
using System.Collections.Immutable;
using System.Net.WebSockets;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using Devaneio.Domain;
using Microsoft.Extensions.Options;

namespace Devaneio.Infrastructure;

/// <summary>
/// Guarda o estado atual e liga os WebSockets ao <see cref="GameReducer"/>: transforma mensagens em ações,
/// aplica uma de cada vez e envia o resultado a todos. Os clientes nunca mudam o estado, só pedem.
/// </summary>
public sealed class GameSession(IOptions<GameSettings> settings, TimeProvider time, ILogger<GameSession> logger)
{
    private const int MaxMessageBytes = 16384;
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private readonly object gate = new();
    private GameState state = settings.Value.InitialState();
    private readonly HashSet<WebSocket> screens = [];
    private readonly Dictionary<string, WebSocket> phones = [];
    /// <summary>Credencial secreta guardada no celular → jogador. É o que permite voltar depois de cair.</summary>
    private readonly Dictionary<string, (string Id, string Name)> sessions = [];
    private readonly ConcurrentDictionary<WebSocket, SemaphoreSlim> sendLocks = new();
    private readonly string? joinHost = string.IsNullOrWhiteSpace(settings.Value.JoinHost) ? LocalNetwork.FindAddress() : settings.Value.JoinHost.Trim();

    private DateTimeOffset Now => time.GetUtcNow();

    /// <summary>O único lugar em que o estado muda. Devolve o motivo quando a ação não vale.</summary>
    private string? Dispatch(GameAction action, out bool changed)
    {
        lock (gate)
        {
            var previous = state;
            state = GameReducer.Reduce(previous, action);
            changed = !ReferenceEquals(previous, state);
            return changed ? null : GameRules.WhyNot(previous, action);
        }
    }

    public async Task TickAsync()
    {
        Dispatch(new Tick(Now), out var changed);
        if (changed) await BroadcastAsync();
    }

    public async Task PublishPacksAsync(PacksFound found)
    {
        lock (gate) if (Same(state.Packs, found.Packs)) return;
        Dispatch(found, out var changed);
        if (changed) await BroadcastAsync();

        static bool Same(ImmutableArray<Pack> a, ImmutableArray<Pack> b) =>
            a.Length == b.Length && a.Zip(b).All(pair => pair.First.Id == pair.Second.Id && pair.First.Cards.SequenceEqual(pair.Second.Cards));
    }

    public async Task HandleConnectionAsync(WebSocket socket, CancellationToken ct)
    {
        try
        {
            if (await ReceiveAsync(socket, ct) is not { } hello) return;
            switch (ReadString(hello, "type"))
            {
                case "screen": await RunScreenAsync(socket, ct); break;
                case "join": await JoinAsync(socket, ReadString(hello, "name").Trim(), ct); break;
                case "resume": await ResumeAsync(socket, ReadString(hello, "token"), ct); break;
            }
        }
        // Celular que perde o Wi-Fi ou navegador fechado à força: a conexão termina sem handshake.
        catch (Exception ex) when (ex is WebSocketException or OperationCanceledException or JsonException) { logger.LogDebug(ex, "Conexão interrompida"); }
        finally
        {
            await CloseAsync(socket);
            sendLocks.TryRemove(socket, out _);
        }
    }

    private async Task RunScreenAsync(WebSocket socket, CancellationToken ct)
    {
        lock (gate) screens.Add(socket);
        try
        {
            await SendScreenAsync(socket);
            // A tela só mostra: os comandos vêm dos celulares.
            while (await ReceiveAsync(socket, ct) is not null) { }
        }
        finally { lock (gate) screens.Remove(socket); }
    }

    private async Task JoinAsync(WebSocket socket, string name, CancellationToken ct)
    {
        var id = Guid.NewGuid().ToString("N");
        var token = RandomNumberGenerator.GetHexString(32, lowercase: true);
        string? refusal;
        lock (gate)
        {
            refusal = Dispatch(new Enter(Now, id, name), out _);
            if (refusal is null) { phones[id] = socket; sessions[token] = (id, name); }
        }
        if (refusal is not null) { await RejectAsync(socket, refusal); return; }
        await SendAsync(socket, () => new { type = "session", token, name });
        await RunPhoneAsync(socket, id, ct);
    }

    private async Task ResumeAsync(WebSocket socket, string token, CancellationToken ct)
    {
        string? refusal;
        WebSocket? replaced = null;
        (string Id, string Name) session;
        lock (gate)
        {
            refusal = sessions.TryGetValue(token, out session) ? Dispatch(new Enter(Now, session.Id, session.Name), out _) : "Essa sala não existe mais. Entre de novo.";
            if (refusal is null) { phones.TryGetValue(session.Id, out replaced); phones[session.Id] = socket; }
        }
        if (refusal is not null) { await RejectAsync(socket, refusal); return; }
        if (replaced is not null) _ = ReplaceAsync(replaced);
        await RunPhoneAsync(socket, session.Id, ct);
    }

    private async Task RunPhoneAsync(WebSocket socket, string id, CancellationToken ct)
    {
        try
        {
            await BroadcastAsync();
            while (await ReceiveAsync(socket, ct) is { } message)
            {
                var refusal = ReadAction(message, id) is { } action ? Dispatch(action, out _) : "Mensagem inválida.";
                if (refusal is null) await BroadcastAsync();
                else await SendAsync(socket, () => new { type = "notice", message = refusal });
            }
        }
        finally
        {
            // Se o jogador já voltou por outra conexão, o fim desta não o derruba.
            lock (gate) if (phones.TryGetValue(id, out var active) && ReferenceEquals(active, socket)) { phones.Remove(id); Dispatch(new Disconnect(Now, id), out _); }
            await BroadcastAsync();
        }
    }

    private GameAction? ReadAction(JsonElement message, string id) => ReadString(message, "type") switch
    {
        "icon" => new ChooseIcon(Now, id, ReadString(message, "icon")),
        "configure" => new Configure(Now, id, new(ReadInt(message, "targetScore"), ReadInt(message, "thinkSeconds"), ReadStrings(message, "packs"))),
        "start" => new Start(Now, id, RandomNumberGenerator.GetInt32(int.MaxValue)),
        "clue" => new GiveClue(Now, id, ReadString(message, "card"), ReadString(message, "clue").Trim()),
        "play" => new PlayCards(Now, id, ReadStrings(message, "cards")),
        "vote" => new CastVote(Now, id, ReadInt(message, "number")),
        "skip" => Enum.TryParse<Phase>(ReadString(message, "phase"), out var phase) ? new Skip(Now, id, phase, ReadInt(message, "revealed")) : null,
        "restart" => new Restart(Now, id),
        "finish" => new Finish(Now, id),
        _ => null,
    };

    private Task BroadcastAsync()
    {
        List<Task> sends;
        lock (gate) sends = [.. screens.Select(SendScreenAsync), .. phones.Select(phone => SendPhoneAsync(phone.Value, phone.Key))];
        return Task.WhenAll(sends);
    }

    private Task SendScreenAsync(WebSocket socket) => SendAsync(socket, () => new { type = "state", joinHost, state = GameView.ForScreen(Current(), Now) });

    private Task SendPhoneAsync(WebSocket socket, string id) =>
        SendAsync(socket, () => GameView.ForPlayer(Current(), id, Now) is { } view ? new { type = "state", state = view } : null);

    private GameState Current() { lock (gate) return state; }

    /// <summary>Encerra só o lado de envio: o laço de leitura da conexão antiga ainda está ativo e termina sozinho.</summary>
    private async Task ReplaceAsync(WebSocket socket)
    {
        await RejectAsync(socket, "Você continuou o jogo em outra aba ou aparelho.");
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(2));
        try { await socket.CloseOutputAsync(WebSocketCloseStatus.NormalClosure, "Substituída", timeout.Token); }
        catch (Exception ex) when (ex is WebSocketException or OperationCanceledException or ObjectDisposedException or IOException) { logger.LogDebug(ex, "Conexão antiga já encerrada"); }
    }

    private Task RejectAsync(WebSocket socket, string message) => SendAsync(socket, () => new { type = "rejected", message });

    /// <summary>A mensagem é montada já com a vez de envio garantida, para um estado antigo nunca chegar depois de um novo.</summary>
    private async Task SendAsync(WebSocket socket, Func<object?> build)
    {
        // Sai do lock de quem chamou antes de serializar ou tocar a rede.
        await Task.Yield();
        if (socket.State != WebSocketState.Open) return;
        var turn = sendLocks.GetOrAdd(socket, _ => new SemaphoreSlim(1, 1));
        await turn.WaitAsync();
        try
        {
            if (socket.State != WebSocketState.Open || build() is not { } message) return;
            await socket.SendAsync(JsonSerializer.SerializeToUtf8Bytes(message, JsonOptions), WebSocketMessageType.Text, true, CancellationToken.None);
        }
        catch (Exception ex) when (ex is WebSocketException or OperationCanceledException or ObjectDisposedException or IOException) { logger.LogDebug(ex, "Envio interrompido"); }
        finally { turn.Release(); }
    }

    private static async Task<JsonElement?> ReceiveAsync(WebSocket socket, CancellationToken ct)
    {
        var buffer = new byte[MaxMessageBytes];
        var length = 0;
        while (length < buffer.Length)
        {
            var result = await socket.ReceiveAsync(buffer.AsMemory(length), ct);
            if (result.MessageType != WebSocketMessageType.Text) return null;
            length += result.Count;
            if (!result.EndOfMessage) continue;
            using var document = JsonDocument.Parse(buffer.AsMemory(0, length));
            return document.RootElement.ValueKind == JsonValueKind.Object ? document.RootElement.Clone() : null;
        }
        return null;
    }

    private static async Task CloseAsync(WebSocket socket)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(2));
        try { if (socket.State is WebSocketState.Open or WebSocketState.CloseReceived) await socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "Encerrado", timeout.Token); }
        catch (Exception ex) when (ex is WebSocketException or OperationCanceledException or IOException) { }
    }

    private static string ReadString(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() ?? "" : "";

    private static ImmutableArray<string> ReadStrings(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.Array
            ? [.. value.EnumerateArray().Take(200).Where(item => item.ValueKind == JsonValueKind.String).Select(item => item.GetString() ?? "")] : [];

    private static int ReadInt(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out var number) ? number : -1;
}

public sealed class GameClock(GameSession game, ILogger<GameClock> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(100));
        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try { await game.TickAsync(); }
                catch (Exception ex) when (ex is not OperationCanceledException) { logger.LogError(ex, "Erro no relógio da partida"); }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { }
    }
}
