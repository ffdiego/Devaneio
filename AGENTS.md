# Devaneio

Jogo de imagens e dicas, no estilo de Dixit, para uma tela grande e celulares. Servidor em .NET 10, clientes em TypeScript e React. O README explica como rodar, as regras e a arquitetura.

Este arquivo registra as decisões. Não invente regras de jogo para preencher lacunas: converse com o usuário antes de mudar a experiência.

## Decisões combinadas

- O estado segue `(estadoAntigo, ação) => novoEstado`. O reducer é puro: relógio e sorte entram pela ação. Nenhum outro lugar muda o estado.
- O servidor é a autoridade; os clientes só pedem ações e desenham o que recebem.
- Cada jogador tem nome e um ícone, escolhido na sala. O ícone não se repete.
- Há um cliente tela, que mostra o andamento, o placar e as imagens para votação, e não tem comandos.
- Na revelação, as imagens aparecem uma a uma com quem votou em cada uma, e a do narrador é a última.
- As imagens são servidas pelo servidor, a partir de `packs/<nome>/`. Os packs da partida são escolhidos na sala. A curadoria das obras fica para depois.
- Visual meio místico, com animações de acordo.
- Dá para entrar com a partida em andamento, com 0 pontos. Até a dica sair, a pessoa joga já nesta rodada; depois, espera a próxima (`Round.PlayerIds` diz quem joga).

## Hipóteses, ainda não confirmadas

- Pontuação, tamanho da mão e duas cartas por pessoa com 3 jogadores seguem as regras conhecidas de Dixit. Vence quem chega a 30, em vez de o fim ser o do baralho, que é reembaralhado.
- De 3 a 10 jogadores.
- A dica é escrita no celular, com até 80 letras.
- Quem entrou primeiro lidera a sala; se cair, a próxima pessoa assume até a primeira voltar.
- 90 segundos para pensar. Narrador que estoura passa a vez; quem não escolhe carta joga ao acaso; quem não vota não ganha os pontos do voto.
- A ordem da revelação vai da menos à mais votada.

## Integridade

- `GameView` é o único caminho do estado para a rede. Dono das cartas, votos e pontos da rodada só entram nele depois de revelados. Campo novo que seja segredo precisa de teste.
- O celular é identificado por uma credencial secreta, guardada no navegador, que nunca vai para a tela nem para outros jogadores.
- Mudou `GameView.cs`, mude `client/src/shared/protocol.ts`. Mudou `GameRules.Icons`, mude `client/src/shared/icons.tsx`.

## Direção visual

- Noite de petróleo `#08191d`, latão `#e3b45c` para ação e destaque, luar `#f6ecd2` para texto. A névoa muda de cor com a fase (`client/src/screen/Mist.tsx`).
- O relógio é uma lua que míngua. Astrolábio, fases da lua e raios marcam o centro da cena.
- Grenze Gotisch nos títulos e Grenze no texto, embutidas: o jogo não depende de internet.
- Na tela, `1rem` vale 1% da largura de um palco 16:9.
- Sons sintetizados em `client/src/screen/sound.ts`, só na tela. Os instantes da revelação em `useSound.ts` e `CardTable.tsx` precisam bater.
- Respeite `prefers-reduced-motion`.

## Estilo

- Componentes pequenos, nomes explícitos, código em inglês e textos e comentários em português.
- Compatível com Windows e Linux.
