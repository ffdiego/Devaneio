# Packs de imagens

Cada subpasta é um pack, e o nome da pasta é o nome que aparece na sala:

```
packs/
  redon/
    aparicao.jpg
    ciclope.jpg
  minhas-fotos/
    001.webp
```

- Formatos: `jpg`, `jpeg`, `png`, `webp`, `avif` e `gif`. O nome do arquivo não aparece no jogo.
- `back.jpg` (ou `back.png`…) é o verso do pack e não entra no baralho.
- As cartas são retratos 2:3. Imagem de outro formato aparece inteira, com ela mesma desfocada nas sobras.
- Os celulares baixam as imagens pela rede local; cerca de 1200 px no lado maior basta.
- Um pack posto aqui com o servidor no ar aparece na sala em até 3 segundos.

## Folhas de cartas

Cartas que vêm juntas numa folha só, como as do Tabletop Simulator, viram um pack com:

```
dotnet run tools/cut-sheets.cs -- temp Devaneio/packs/dixit
```

Cada folha tem 10 colunas, e o último quadro, que é o verso, fica de fora. Uma imagem avulsa no formato de carta vira `back.jpg`. As cartas saem como `dixit-0001.jpg`, `dixit-0002.jpg`…, na ordem dos nomes das folhas. O prefixo é o nome da pasta, ou o terceiro argumento.

| Jogadores | Cartas necessárias (somando os packs escolhidos) |
| --- | --- |
| 3 | 26 |
| 4 | 28 |
| 5 | 35 |
| 6 | 42 |
| 8 | 56 |
| 10 | 70 |

Com mais cartas do que isso, elas demoram mais a se repetir.
