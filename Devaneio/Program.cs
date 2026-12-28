using Devaneio.Infrastructure;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);
builder.Services.Configure<GameSettings>(builder.Configuration.GetSection(GameSettings.SectionName));
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<PackFolder>();
builder.Services.AddSingleton<GameSession>();
builder.Services.AddHostedService<GameClock>();
builder.Services.AddHostedService<PackWatcher>();
builder.Services.AddHostedService<BrowserLauncher>();
// Sem porta escolhida, o padrão do ASP.NET só aceitaria conexões desta máquina, e os celulares ficariam de fora.
if (string.IsNullOrEmpty(builder.Configuration["urls"])) builder.WebHost.UseUrls("http://0.0.0.0:5079");

var app = builder.Build();
var disconnectSeconds = Math.Clamp(app.Services.GetRequiredService<IOptions<GameSettings>>().Value.DisconnectSeconds, 3, 120);
// Sem o timeout, um celular que apaga a tela ou perde o Wi-Fi contaria como conectado para sempre.
app.UseWebSockets(new() { KeepAliveInterval = TimeSpan.FromSeconds(disconnectSeconds / 3d), KeepAliveTimeout = TimeSpan.FromSeconds(disconnectSeconds * 2 / 3d) });
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseStaticFiles(app.Services.GetRequiredService<PackFolder>().StaticFiles());
app.Map("/ws", async (HttpContext context, GameSession game) =>
{
    if (!context.WebSockets.IsWebSocketRequest) { context.Response.StatusCode = 400; return; }
    using var socket = await context.WebSockets.AcceptWebSocketAsync();
    await game.HandleConnectionAsync(socket, context.RequestAborted);
});
app.MapFallbackToFile("index.html");
app.Run();
