# Buena Carne · Cardápio digital com pedido na mesa

Cardápio por QR Code. O servidor roda na Cloudflare e os dados ficam no Supabase.

- **Cliente**: lê o QR Code da mesa e o cardápio abre na mesa certa, sem cadastro. Monta o pedido e envia. Na hora aparece "Pedido enviado", com o status ao vivo: enviado, na cozinha, entregue.
- **Garçom**: usa um app instalável (PWA). Recebe notificação com o celular bloqueado, só das mesas dele. Toca em "Enviar à cozinha" e depois em "Marcar entregue".
- **Administrador**: cria os acessos dos garçons, define quantas mesas existem e distribui as mesas. Também baixa o **PDF com todos os QR Codes** e edita o cardápio (preços, fotos e itens esgotados).

## Endereços

| Quem | Endereço |
|---|---|
| Cliente | `https://SEU-DOMINIO/m/<código-da-mesa>` (vem no QR Code) |
| Garçom | `https://SEU-DOMINIO/garcom` |
| Administrador | `https://SEU-DOMINIO/admin` |

## Arquitetura

```
Celular do cliente ──► Cloudflare Worker ──► Hyperdrive (pool) ──► Supabase Postgres
                         │  ├─ cardápio em cache na memória (15 s)
                         │  ├─ R2: fotos dos produtos (cache na borda)
                         │  └─ Durable Object "Hub": WebSocket ao vivo para garçons e admin
                         └─► Web Push (notificação no celular do garçom)
```

- **Supabase** guarda usuários, sessões, mesas, cardápio, pedidos e inscrições de notificação (`supabase/migrations`). O RLS fica ligado e sem políticas, então as chaves públicas do Supabase não leem nada. Só o servidor acessa, pela conexão do Hyperdrive.
- **Hyperdrive** mantém o pool de conexões com o Supabase perto do servidor da Cloudflare. Sem ele, cada pedido abriria uma conexão nova até o banco.
- **Velocidade com 160 mesas**:
  - a página da mesa já vem com o cardápio dentro, numa requisição só;
  - quando muitas mesas abrem ao mesmo tempo, o servidor faz uma consulta só ao banco;
  - o código da mesa fica em cache por 30 s;
  - o pedido grava com uma consulta.
- **Teste local**, com Postgres 16 e o pool simulado: 160 pedidos simultâneos de mesas diferentes foram aceitos em cerca de 1 s, e 320 aberturas de cardápio simultâneas também levaram cerca de 1 s.

## Publicar (uma vez só)

Precisa do Node 18+, da conta Cloudflare e de um projeto no Supabase.

### 1. Supabase: criar as tabelas

No painel do Supabase, abra **SQL Editor** e rode, nesta ordem:

1. `supabase/migrations/20261217120000_estrutura.sql` (tabelas e as 160 mesas)
2. `supabase/migrations/20261217120100_cardapio.sql` (o cardápio da Buena Carne)

Com a CLI do Supabase, `supabase db push` faz o mesmo.

### 2. Cloudflare: conexão com o Supabase (Hyperdrive)

No Supabase, vá em **Connect** e copie a string de conexão do **Session pooler** (porta 5432). O Hyperdrive não funciona com o *Transaction pooler* (porta 6543).

```bash
npm install
npx wrangler login

npx wrangler hyperdrive create buena-supabase --caching-disabled \
  --connection-string="postgres://postgres.SEU_PROJETO:SUA_SENHA@aws-0-sa-east-1.pooler.supabase.com:5432/postgres"
```

Copie o `id` que aparecer para `wrangler.jsonc`, no campo `hyperdrive[0].id`.

**Importante:** use `--caching-disabled`. Com o cache ligado, a lista de pedidos do garçom pode chegar até 60 s atrasada.

### 3. Fotos, chaves e publicação

```bash
# bucket das fotos
npx wrangler r2 bucket create buena-carne-fotos

# chaves das notificações (rode e cole os dois comandos que ele imprime)
npm run vapid

# chave para criar o administrador (invente uma senha forte)
npx wrangler secret put SETUP_KEY

npm run deploy
```

Em `wrangler.jsonc`, troque `VAPID_SUBJECT` por um e-mail real de contato. A Apple recusa notificações sem esse campo.

### 4. Domínio

No painel da Cloudflare, vá em **Workers & Pages → buena-carne-cardapio → Settings → Domains & Routes** e adicione, por exemplo, `pedidos.buenacarne.com.br`. **Faça isso antes de baixar o PDF dos QR Codes**, porque o link impresso usa o endereço em que o admin está aberto.

## Primeiro acesso

1. Abra `/admin`. Aparece "Criar a conta do administrador". Informe a `SETUP_KEY` e crie o seu usuário.
2. Em **Garçons**, crie um acesso para cada garçom.
3. Em **Mesas e QR Codes**, confira a quantidade, distribua as mesas (por exemplo, de 1 a 20 para o João) e baixe o PDF.
4. Cada garçom abre `/garcom` no celular, entra e toca em **Ativar**. Depois, **Testar aviso** confirma que a notificação chega.
   - **Android (Chrome)**: aceitar a notificação basta.
   - **iPhone (iOS 16.4 ou mais novo)**: primeiro Compartilhar → Adicionar à Tela de Início. Depois abra pelo ícone e ative.
5. Em **Garçons**, a coluna "Notificações" mostra quem já ativou.

### Se o teste de notificação não chegar

O botão **Testar aviso** mostra o motivo:

- *"O servidor está sem as chaves de notificação"*: faltam os segredos `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_JWK` (passo 3).
- *"Este aparelho ainda não está inscrito"*: toque em Ativar de novo.
- *"O serviço de notificação recusou (código 403)"*: as chaves VAPID foram trocadas depois que o aparelho se inscreveu. Basta abrir o app de novo, que ele se inscreve outra vez sozinho.
- *Teste enviado, mas nada aparece*: confira se o celular está em modo Foco ou "Não perturbe". No iPhone, confira também se o app foi aberto pelo ícone da Tela de Início.

## Regras do dia a dia

- Pedido de mesa **sem garçom** aparece para todos os garçons, e qualquer um pode assumir.
- Um garçom não altera pedido da mesa de outro garçom. O admin vê e altera tudo.
- O garçom vê os pedidos das últimas 16 horas.
- A mesma mesa só envia um novo pedido a cada 5 segundos, para evitar toque duplo.
- Item esgotado: em **Cardápio**, desligue "Disponível". Ele some para os clientes em até 15 s.
- QR Code vazado: na mesa, use **Novo QR**. O código antigo para de funcionar.

## Desenvolvimento local

```bash
npm install
cp .dev.vars.exemplo .dev.vars        # preencha com: npm run vapid
# Postgres local em 127.0.0.1:54322 (supabase start, ou um Postgres qualquer nessa porta)
psql "postgres://postgres:postgres@127.0.0.1:54322/postgres" -f supabase/migrations/20261217120000_estrutura.sql
psql "postgres://postgres:postgres@127.0.0.1:54322/postgres" -f supabase/migrations/20261217120100_cardapio.sql
npm run dev                           # http://localhost:8787/admin
```

## Estrutura

```
src/index.js          rotas, páginas, regras de pedido e painel admin
src/db.js             conexão com o Supabase via Hyperdrive (postgres.js)
src/auth.js           login, sessões e senhas (PBKDF2)
src/push.js           Web Push (criptografia RFC 8291 + VAPID), sem dependências
src/hub.js            Durable Object de tempo real (WebSocket com hibernação)
public/ui.css         sistema visual: tokens claro/escuro, componentes, movimento acessível
public/mesa.html      tela do cliente (o servidor embute o ui.css e o cardápio)
public/garcom.html    app do garçom (PWA)
public/admin.html     painel do administrador
public/app.js         código compartilhado entre garçom e admin
public/sw.js          service worker das notificações
supabase/migrations/  estrutura do banco + cardápio
.claude/skills/       skills de design usadas no projeto (ver CLAUDE.md)
```
