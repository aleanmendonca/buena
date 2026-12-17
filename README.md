# Buena Carne · Cardápio digital com pedido na mesa

Sistema de cardápio por QR Code que roda inteiro na Cloudflare.

- **Cliente** lê o QR Code da mesa, o cardápio abre já na mesa certa (sem cadastro), monta o pedido e envia.
- **Garçom** recebe na hora, com notificação no celular (app instalável/PWA), só das mesas dele. Marca "Enviado à cozinha" e depois "Entregue". O cliente vê o status mudar.
- **Administrador** cria os acessos dos garçons, define quantas mesas existem, distribui as mesas, baixa o **PDF com todos os QR Codes** e edita o cardápio (preços, fotos, itens esgotados).

## Endereços

| Quem | Endereço |
|---|---|
| Cliente | `https://SEU-DOMINIO/m/<código-da-mesa>` (vem no QR Code) |
| Garçom | `https://SEU-DOMINIO/garcom` |
| Administrador | `https://SEU-DOMINIO/admin` |

## Como fica rápido com 160 mesas

- Tudo roda nos servidores da Cloudflare mais próximos do cliente (Workers), sem servidor próprio.
- A página da mesa já vem com o cardápio embutido: **uma única requisição** (~30 KB) e o cardápio aparece. Sem framework, sem build.
- O cardápio fica em memória por 15 s em cada servidor, então 160 mesas abrindo juntas não batem no banco.
- Pedidos são validados e gravados no D1 com uma consulta; os preços são recalculados no servidor (o cliente não consegue alterar preço).
- Garçons recebem por WebSocket com hibernação (Durable Object), que não custa nada enquanto está parado, e por Web Push.
- Fotos são reduzidas no navegador do admin para ~900 px WebP antes de subir, e ficam no cache da borda.
- Teste local: 160 pedidos simultâneos de mesas diferentes foram aceitos em menos de 1 segundo; 320 aberturas de cardápio simultâneas, também abaixo de 1 segundo.

## Publicar na Cloudflare (uma vez só)

Precisa do Node 18+ e da conta Cloudflare onde já está o site.

```bash
npm install
npx wrangler login

# 1) Banco de dados — copie o "database_id" que aparecer para o wrangler.jsonc
npx wrangler d1 create buena-carne-db

# 2) Bucket para as fotos dos produtos
npx wrangler r2 bucket create buena-carne-fotos

# 3) Cria as tabelas, as 160 mesas e o cardápio
npm run db:remoto

# 4) Chaves das notificações (rode e siga as duas linhas que ele imprime)
npm run vapid

# 5) Chave para criar o administrador (invente uma senha forte)
npx wrangler secret put SETUP_KEY

# 6) Publicar
npm run deploy
```

Depois, no painel da Cloudflare, em **Workers & Pages → buena-carne-cardapio → Settings → Domains & Routes**, adicione um domínio próprio, por exemplo `pedidos.buenacarne.com.br`. **Faça isso antes de imprimir os QR Codes**, porque o link impresso usa o endereço em que o admin estiver aberto.

Em `wrangler.jsonc`, troque também `VAPID_SUBJECT` por um e-mail de contato real.

## Primeiro acesso

1. Abra `/admin`. Como ainda não existe administrador, aparece a tela "Criar a conta do administrador". Informe a `SETUP_KEY` do passo 5 e crie seu usuário.
2. **Garçons**: crie um acesso para cada garçom.
3. **Mesas e QR Codes**: confirme a quantidade (já vem 160), distribua as mesas (ex.: 1 a 20 → João) e clique em **Baixar PDF com os QR Codes**. Sai em A4, 6 por folha, com linha de corte.
4. Cada garçom abre `/garcom` no celular, entra com o usuário dele e toca em **Ativar**.
   - **Android (Chrome)**: aceite a notificação. Pode instalar pelo menu "Adicionar à tela inicial".
   - **iPhone (iOS 16.4+)**: primeiro *Compartilhar → Adicionar à Tela de Início*, abra pelo ícone e então ative. No iPhone a notificação só funciona com o app instalado.
5. Em **Garçons**, a coluna "Notificações" mostra quem já ativou.

## Regras do dia a dia

- Pedido de mesa **sem garçom** aparece para todos os garçons; qualquer um pode assumir.
- Um garçom não consegue alterar pedido de mesa de outro garçom. O admin vê e altera tudo.
- O garçom vê os pedidos das últimas 16 horas.
- A mesma mesa só pode enviar um novo pedido a cada 5 segundos (evita toque duplo).
- Item esgotado: em **Cardápio**, desligue "Disponível". Some do cardápio em até 15 s.
- Se um QR Code vazar ou for fotografado e usado fora, clique em **Novo QR** na mesa: o código antigo para de funcionar. Imprima de novo só aquela mesa (o PDF sai com todas; imprima a página dela).

## Desenvolvimento local

```bash
npm install
cp .dev.vars.exemplo .dev.vars   # e preencha as chaves (npm run vapid)
npm run db:local
npm run dev                      # http://localhost:8787/admin
```

## Estrutura

```
src/index.js       rotas da API, páginas e regras dos pedidos
src/auth.js        login, sessões, senhas (PBKDF2)
src/push.js        notificações Web Push (criptografia RFC 8291 + VAPID), sem dependências
src/hub.js         Durable Object de tempo real (WebSocket com hibernação)
public/mesa.html   tela do cliente (HTML, CSS e JS num arquivo só)
public/garcom.html app do garçom (PWA)
public/admin.html  painel do administrador
public/sw.js       service worker das notificações
migrations/        banco: estrutura + 160 mesas + cardápio
scripts/           gerador do cardápio e das chaves VAPID
```
