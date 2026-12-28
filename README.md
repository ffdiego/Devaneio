<img src="Devaneio/client/public/icon.svg" width="112" alt="Ícone do Devaneio: um olho com a lua crescente na íris">

# Devaneio

Jogo de imagens e dicas para uma tela grande e celulares na mesma rede. Em cada rodada, alguém narra: escolhe uma carta da mão e dá uma dica. Os outros põem cartas que combinem com a dica, tudo é embaralhado na mesa, e cada um tenta descobrir qual era a do narrador.

## Requisitos

- .NET SDK 10 e Node.js 20 ou mais recente, ou só o Docker
- De 3 a 10 jogadores, com celulares na mesma rede do servidor
- Pelo menos um pack de imagens

## Packs

O repositório vem sem imagens. Crie uma pasta por pack, como `Devaneio/packs/redon/`, e ponha as imagens dentro. O nome da pasta aparece na sala, onde quem lidera escolhe com quais packs jogar. Detalhes e quantidade mínima de cartas em [Devaneio/packs/README.md](Devaneio/packs/README.md).

## Jogar

```bash
cd Devaneio
dotnet run
```

O `dotnet run` também instala as dependências e monta as telas. Na primeira vez isso leva mais tempo.

Abra `http://localhost:5079` na tela grande (o navegador abre sozinho quando há área de trabalho) e use o QR code nos celulares. Libere a porta 5079 no firewall se for preciso. Para usar outra porta: `dotnet run --urls http://0.0.0.0:7000`.

O navegador só libera o som depois de um clique na tela.

### Docker

```bash
docker compose up -d --build
```

Na tela grande, abra `http://IP-DA-MAQUINA:5079`. Por `localhost`, o QR code sairia errado; se precisar, informe o IP: `IP=192.168.0.10 docker compose up -d --build`. Outra porta: `PORTA=7000`.

## Como a partida anda

1. **Sala**: cada um escolhe seu ícone. Quem entrou primeiro lidera: escolhe os packs, a pontuação final e o tempo para pensar, e começa.
2. **Sonho**: o narrador escolhe uma carta e escreve a dica.
3. **Disfarce**: os outros escolhem uma carta da mão (duas, se forem 3 jogadores).
4. **Votação**: as cartas aparecem numeradas na tela, e todos menos o narrador votam pelo celular.
5. **Revelação**: uma a uma, da menos à mais votada, a tela mostra quem votou e de quem era a carta. A do narrador é sempre a última.
6. **Placar**: soma os pontos e passa a vez de narrar. Termina quando alguém chega à pontuação final.

### Pontos

| Situação | Narrador | Quem achou a carta | Os outros |
| --- | --- | --- | --- |
| Alguns acharam a carta do narrador | 3 | 3 | 0 |
| Todos ou ninguém acharam | 0 | 2 | 2 |

Além disso, cada voto numa carta que não é do narrador dá 1 ponto a quem a pôs. Quem não votou não ganha os pontos do voto.

### Chegar no meio e cair

- Dá para entrar com a partida em andamento, pelo QR code no canto da tela. A pessoa começa com 0 pontos e joga já nesta rodada, se a dica ainda não saiu, ou na próxima. O limite é de 10 jogadores, e os packs da partida precisam ter cartas para mais um.
- O narrador que deixa o tempo acabar passa a vez, sem pontos para ninguém.
- Quem não escolhe carta a tempo joga uma ao acaso.
- Quem cai volta sozinho ao reabrir a página. Depois de 30 segundos fora, a partida deixa de esperar por essa pessoa.
- Quem lidera pode pular esperas na revelação e no placar e, em "•••", encerrar a partida ou voltar à sala.

## Configuração

Na seção `Devaneio` de `Devaneio/appsettings.json`, ou em variáveis de ambiente como `Devaneio__ThinkSeconds=120`:

| Chave | Padrão | O que é |
| --- | --- | --- |
| `PacksFolder` | `packs` | Pasta dos packs; pode ser um caminho absoluto |
| `TargetScore` | 30 | Pontuação final inicial da sala |
| `ThinkSeconds` | 90 | Tempo inicial para dica, escolha e voto |
| `RevealSeconds` | 4 | Duração de cada carta revelada |
| `RevealVoteSeconds` | 0.8 | Tempo a mais por voto recebido |
| `RevealNarratorSeconds` | 8 | Duração da carta do narrador |
| `ScoresSeconds` | 12 | Duração do placar |
| `AwaySeconds` | 30 | Quanto a partida espera por quem caiu |
| `DisconnectSeconds` | 12 | Silêncio até considerar um celular desconectado |
| `OpenBrowserOnStart` | true | Abrir o navegador ao iniciar |
| `BrowserUrl` | vazio | Endereço a abrir, se não for o do próprio servidor |
| `JoinHost` | vazio | IP ou nome para o QR code; vazio, é descoberto |

A animação da revelação supõe 0,8 s por voto e pelo menos 3 s por carta. Se reduzir esses tempos, ajuste também `client/src/screen/CardTable.tsx`.

## Desenvolvimento

Para ver mudanças nas telas sem recompilar, use dois terminais:

```bash
cd Devaneio/client && npm ci && npm run dev                              # terminal 1
cd Devaneio && dotnet run --launch-profile Vite -p:SkipClient=true       # terminal 2
```

A tela fica em `http://localhost:5174`. Testes das regras:

```bash
cd Devaneio.Tests && dotnet test -p:SkipClient=true
```

### Arquitetura

O estado da partida é imutável e só muda por uma função pura, `(estadoAntigo, ação) => novoEstado`:

- `Domain/GameState.cs`: o estado. `Domain/GameAction.cs`: tudo o que pode mudá-lo, com o instante e a semente da sorte dentro da ação.
- `Domain/GameReducer.cs`: a função. `Domain/GameRules.cs`: se a ação vale e, se não, por quê.
- `Domain/GameView.cs`: o que cada cliente pode ver do estado.
- `Infrastructure/GameSession.cs`: recebe mensagens por WebSocket, transforma em ações e envia o novo estado a todos.
- `client/src/shared/protocol.ts`: o espelho em TypeScript do que sai do servidor.
- `client/src/screen` é a tela (`/`); `client/src/phone`, o celular (`/jogar`).
