# Mutirão · Recife

**Ninguém cobra sozinho.** Mapa colaborativo em que moradores do Recife marcam problemas do bairro (barreira, alagamento, buraco, esgoto, lixo, obra parada), apoiam o que os vizinhos marcaram e votam no que a associação de moradores deve cobrar primeiro.

Projeto do coletivo soluCINona na disciplina Concepção de Artefatos Digitais (CIn-UFPE). É um protótipo: não é um site da prefeitura e os dados ficam só no navegador.

## O caminho de um problema

1. Um morador marca o problema no mapa. O nome não aparece e o local fica aproximado.
2. Os vizinhos apoiam. Os 3 mais apoiados de cada região entram na votação do mês.
3. A associação gera o pedido no app e abre no órgão responsável (Defesa Civil, Emlurb, Compesa ou Conecta Recife), leva ao vereador e registra o protocolo.
4. Vistoria. Se vier só paliativo, o ponto continua no ranking e volta para a votação.
5. Obra. O ponto só fica resolvido quando os moradores confirmam.

## Rodar no computador

Precisa de [Node.js](https://nodejs.org) 18 ou mais novo e internet (mapa e Leaflet vêm de CDN).

```bash
npm run dev
```

Abra o endereço que aparece no terminal (normalmente http://localhost:3000). Não abra o `index.html` com dois cliques: os módulos JS só funcionam por um servidor.

Para começar do zero (apagar conta, apoios e votos de teste), no console do navegador:

```js
localStorage.clear(); location.reload()
```

## Onde fica cada coisa

| O quê | Arquivo |
|---|---|
| Telas, ficha do ponto, linha do tempo, pedido, protocolo, boas-vindas | `src/js/modules/install/runtime.js` |
| Tipos de problema e situações | `src/js/modules/lib/constants.js` |
| Textos da Ajuda | `src/js/modules/ui/help.js` |
| Pontos de exemplo | `src/js/data/seed.js` |
| Fotos dos pontos de exemplo | `src/img/` |
| Estilos das telas do pitch | `src/css/features/pitch.css` |

Pânico, obras, mensagens, painel do líder, mapa de calor, tema escuro e Street View estão desligados. O código continua em `runtime.js`: troque `EXTRAS` para `true` para reativar.

## Créditos das fotos

- Barreira com lona: Diario de Pernambuco.
- Lona rasgada na encosta: Marco Zero Conteúdo.

## Mais documentação

- [Visão geral](DOCUMENTATION/ARCHITECTURE/SYSTEM_OVERVIEW.md), [dados e fluxos](DOCUMENTATION/ARCHITECTURE/DATA_AND_FLOWS.md) e [diagramas](DOCUMENTATION/ARCHITECTURE/DIAGRAMS.md)
- [Design system](DOCUMENTATION/DESIGN_SYSTEM.md) e [responsividade](DOCUMENTATION/DEVELOPMENT/RESPONSIVE.md)
- [Histórico de versões](DOCUMENTATION/DEVELOPMENT/CHANGELOG.md)
