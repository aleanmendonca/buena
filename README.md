# Buena Carne · Cardápio digital com pedido na mesa

Cardápio por QR Code. O servidor roda na Cloudflare e os dados ficam no Supabase.

- **Cliente**: lê o QR Code da mesa e o cardápio abre na mesa certa, sem cadastro. Monta o pedido nas abas **Cardápio** e **Carrinho** e toca em **Chamar o garçom**. Acompanha na aba **Pedidos**: Garçom chamado → Confirmado na mesa → Pronto.
- **Garçom**: usa um app instalável (PWA). Quando a mesa chama, recebe notificação com o celular bloqueado (só das mesas dele, que podem ser várias), já vê o pedido, vai até a mesa, confere com o cliente e toca em **Confirmar e enviar à cozinha**. Quando a cozinha termina, recebe o aviso **Pedido pronto** e marca **Entregue**.
- **Cozinha**: tela própria em `/cozinha` (tablet ou celular) com os pedidos confirmados, letras grandes e tempo de espera. Toca em **Pronto: avisar o garçom**.
- **Administrador**: acompanha o salão ao vivo (mesas esperando o garçom em destaque), cria os acessos dos garçons, define quantas mesas existem e distribui as mesas. Também baixa o **PDF com todos os QR Codes** e edita o cardápio (preços, fotos e itens esgotados).

## Endereços

| Quem | Endereço |
|---|---|
| Cliente | `https://SEU-DOMINIO/m/<código-da-mesa>` (vem no QR Code) |
| Garçom | `https://SEU-DOMINIO/garcom` |
| Cozinha | `https://SEU-DOMINIO/cozinha` |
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

Precisa de uma conta Cloudflare e de um projeto no Supabase. Este projeto roda como **Worker com arquivos estáticos**. Ele fica em **Workers & Pages** no painel da Cloudflare, igual a um site do Pages, e publica sozinho a cada push no GitHub.

> Por que não Pages "puro"? O app do garçom recebe pedidos ao vivo por um Durable Object, e o Pages não consegue criar Durable Objects sozinho. O Worker com arquivos estáticos é o caminho que a Cloudflare recomenda hoje para projetos novos. Na prática, a experiência é a mesma do Pages: Git, build automático e domínio próprio.

### 1. Supabase: criar o banco

1. Crie o projeto em supabase.com. A região **South America (São Paulo)** fica mais perto do restaurante.
2. Abra **SQL Editor → New query**, cole o arquivo **`supabase/instalar.sql`** inteiro e clique em **Run**.
3. No fim, aparece a conferência: **160 mesas, 12 categorias e 79 produtos**.
4. Se o banco já tinha sido criado antes, rode também **`supabase/atualizar.sql`** (acesso da cozinha e retirada das fotos de banco de imagens). Pode rodar mais de uma vez.

**Fotos:** os produtos não usam fotos de banco de imagens. Só aparece foto quando o admin envia uma no cardápio (ela fica no R2). Sem foto, o produto aparece só com nome, descrição e preço.

Esse arquivo pode rodar de novo sem duplicar nada. Os arquivos em `supabase/migrations/` são os mesmos, separados, para quem usa a CLI do Supabase.

### 2. Cloudflare: conexão com o Supabase (Hyperdrive)

1. No Supabase, clique em **Connect** e copie a string de conexão do **Session pooler**, porta 5432. A do *Transaction pooler* (porta 6543) não serve. Troque `[YOUR-PASSWORD]` pela senha do banco.
2. No painel da Cloudflare, vá em **Storage & Databases → Hyperdrive → Create configuration**, com o nome `buena-supabase` e essa string.
3. Nas configurações dela, **desligue o Caching**. Com o cache ligado, os pedidos podem chegar até 60 s atrasados ao garçom.
4. Copie o **ID** do Hyperdrive para `wrangler.jsonc`, no campo `hyperdrive[0].id`, e faça commit.

### 3. Cloudflare: bucket das fotos

Em **Storage & Databases → R2 → Create bucket**, crie um bucket com o nome `buena-carne-fotos`.

### 4. Cloudflare: ligar ao GitHub

1. Vá em **Workers & Pages → Create → Import a repository** e escolha `aleanmendonca/buena`.
2. O build e o deploy já vêm do `wrangler.jsonc`. Se o painel perguntar, use *Build command* vazio e *Deploy command* `npx wrangler deploy`.
3. Depois do primeiro deploy, abra **Settings → Variables and Secrets** e adicione como **Secret**:
   - `SETUP_KEY`: uma senha forte para criar o administrador;
   - `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_JWK`: gere no seu computador com `npm install` e depois `npm run vapid`, e copie os dois valores.
4. Em **Settings → Domains & Routes**, adicione o domínio, por exemplo `pedidos.buenacarne.com.br`. **Faça isso antes de baixar o PDF dos QR Codes**, porque o link impresso usa esse endereço.

A partir daí, cada push no GitHub compacta os arquivos (`npm run build`) e publica sozinho.

Pelo terminal também funciona: `npx wrangler login` e depois `npm run deploy`.

Em `wrangler.jsonc`, troque `VAPID_SUBJECT` por um e-mail real de contato. A Apple recusa notificações sem esse campo.

### Otimização dos arquivos

`npm run build` gera a pasta `dist/` com HTML, CSS e JS compactados. Isso deixa os arquivos 17% menores, e a Cloudflare ainda aplica brotli por cima. O cliente baixa uma página só, de cerca de 12 KB compactada, com o cardápio e o CSS dentro. As fotos ficam no cache da borda com validade de um ano.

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
psql "postgres://postgres:postgres@127.0.0.1:54322/postgres" -f supabase/instalar.sql
npm run dev                           # compacta e abre em http://localhost:8787/admin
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
scripts/build.mjs     compacta public/ em dist/ antes de publicar
supabase/instalar.sql banco completo para colar no SQL Editor do Supabase
supabase/migrations/  o mesmo banco, em migrações separadas
.claude/skills/       skills de design usadas no projeto (ver CLAUDE.md)
```


## Limpar mesa

Quando um grupo sai e outro chega, o garçom abre a aba **Mesas** no app e toca em **Limpar mesa** (o admin faz o mesmo filtrando a mesa em Pedidos). Os pedidos de antes somem do acompanhamento do cliente e do mapa do salão. Só funciona sem pedido em aberto. Precisa da coluna `mesas.limpa_em` (migração `20261217180000_limpar_mesa.sql`, já incluída no `atualizar.sql`).
