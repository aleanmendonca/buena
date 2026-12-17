# Buena Carne · instruções para o Claude Code

Cardápio digital por QR Code de uma churrascaria (Buena Carne). O cliente monta o pedido e chama o garçom. O garçom já vê o pedido, confere na mesa e confirma. A cozinha (papel `cozinha`, tela `/cozinha`) marca pronto e o garçom é avisado. Fluxo de status: `novo` (garçom chamado) → `cozinha` (confirmado na mesa) → `pronto` → `entregue`, ou `cancelado`. A cozinha só altera entre `cozinha` e `pronto`. Leia o README para a arquitetura e o deploy.

## Stack

- Cloudflare Workers (`src/`) com arquivos estáticos em `public/`. Não há framework. O único build é `npm run build`, que compacta `public/` em `dist/`, a pasta publicada. Edite sempre em `public/`.
- Supabase Postgres via Hyperdrive (`src/db.js`, driver `postgres`). As migrações ficam em `supabase/migrations/`, e `supabase/instalar.sql` junta todas para colar no SQL Editor (atualize os dois). Colunas e tabelas usam nomes em português.
- O tempo real usa um Durable Object (`src/hub.js`). As notificações usam Web Push próprio (`src/push.js`).
- Fotos no R2 (`IMAGES`).

## Regras do projeto

- **Velocidade**: são 160 mesas pedindo ao mesmo tempo.
  - Não adicione consultas no caminho da mesa (`/m/:codigo`, `POST /api/t/:codigo/orders`) sem cache.
  - Não adicione dependências no front-end. O cliente baixa uma página só.
- **Atualizar só os campos, nunca a página toda**:
  - listas de pedidos usam `reconcile()` (`public/app.js`);
  - os textos de tempo usam `tickTimes()`;
  - o cardápio do cliente é desenhado uma vez, e depois só os contadores mudam;
  - nunca use `location.reload()` nem re-renderize listas inteiras em intervalos.
- **Preço é sempre calculado no servidor**. O cliente manda só id, tamanho, escolha e quantidade.
- **Textos da interface** em português do Brasil, com maiúscula só na primeira palavra. Botões começam com verbo. Erros dizem o que aconteceu e o que fazer (veja `.claude/skills/apple-design/references/pt-br-copy.md`).
- **Tema**: só claro (o cliente não quis o modo escuro em preto). Todo par de texto precisa de 4,5:1. Os tokens ficam em `public/ui.css`.
- **Imagens**: categorias usam ícones (`public/ilustra.js`). Produtos só mostram foto enviada pelo admin (R2). Sem foto, o produto aparece sem imagem. Carrinho e pedidos não mostram imagem.

## Skills de design (já em `.claude/skills/`)

Use estas skills em qualquer mudança visual:

| Skill | Para quê |
|---|---|
| `apple-design` | Revisar e construir telas no estilo iOS/HIG, com tokens, lentes de revisão e textos em pt-BR |
| `accessibility` | Checklist WCAG: rótulos, foco, alvos de 44 px, regiões ao vivo |
| `accessible-animation` | Movimento em camadas com `prefers-reduced-motion` (veja o bloco "Movimento" em `ui.css`) |
| `agency-grid-layout-minimal` | Grade editorial do painel admin |
| `build-iterated-agentic-loop` | Montar um loop recorrente de agente (GitHub Actions) se quiser automatizar revisões |

A skill `apple-hig` (referência completa da Apple, cerca de 13 MB) não vem no repositório. Para instalar:

```bash
npx skills add https://github.com/justinwetch/HIGAgentSkills --skill apple-hig
```

## Como verificar uma mudança

1. Postgres local na porta 54322, com `supabase/instalar.sql` aplicado (veja o README).
2. `npm run dev`.
3. Tire screenshots com o Playwright das três telas (cliente no iPhone 13, garçom no Pixel 7, admin em 1280 px), nos modos claro e escuro e com `reducedMotion: 'reduce'`.
4. Confirme que a chegada de um pedido novo não recria os cartões já existentes na tela do garçom: marque os elementos antes e confira depois.
