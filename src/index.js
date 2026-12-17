import { json, err, readJson, HttpError, str, int } from './util.js';
import {
  hashPassword, verifyPassword, createSession, getUser, destroySession, requireUser, forgetUserSessions, sessionCookie,
} from './auth.js';
import { pushToUsers, pushEnabled, chavePublica } from './push.js';
import { Hub, hub, broadcast } from './hub.js';
import { lazyDb } from './db.js';

export { Hub };

const MENU_TTL = 15_000; // cardápio fica em memória por 15 s em cada servidor
// novo: garçom chamado · cozinha: confirmado na mesa e enviado à cozinha · pronto: cozinha terminou
// entregue: garçom levou à mesa · cancelado
const STATUSES = ['novo', 'cozinha', 'pronto', 'entregue', 'cancelado'];
const COZINHA_PODE = ['cozinha', 'pronto']; // a cozinha só marca pronto (ou desfaz)
const OPEN_HOURS = 16; // pedidos das últimas 16 h aparecem para o garçom
let menuCache = null;
let menuLoading = null; // várias mesas abrindo juntas fazem uma consulta só
let pageCache = null;
const tableCache = new Map(); // código do QR -> mesa, por 30 s

export default {
  async fetch(request, env, ctx) {
    const db = lazyDb(env, ctx);
    try {
      return await route(request, env, ctx, db);
    } catch (e) {
      if (e instanceof HttpError) return err(e.message, e.status);
      if (!env.HYPERDRIVE) return err('O banco de dados ainda não está conectado. Configure o Hyperdrive (veja o README).', 503);
      console.error(e);
      return err('Erro no servidor. Tente de novo em instantes.', 500);
    } finally {
      db.close();
    }
  },
};

// Colunas devolvidas para as telas (nomes curtos usados no front-end)
const ORDER_COLS = (sql) => sql`
  p.id, p.mesa_numero as "table", p.garcom_id as waiter_id, p.status, p.itens as items,
  p.observacao as note, p.total_centavos as total,
  extract(epoch from p.criado_em)::int as created_at, extract(epoch from p.atualizado_em)::int as updated_at`;

async function route(request, env, ctx, db) {
  const url = new URL(request.url);
  const p = url.pathname;
  const m = request.method;
  let r;

  // ---------- páginas ----------
  if (p.startsWith('/m/')) return mesaPage(request, env, db, p.slice(3));
  if (p === '/' || p === '/garcom' || p === '/garcom/') return asset(env, request, '/garcom.html');
  if (p === '/admin' || p === '/admin/') return asset(env, request, '/admin.html');
  if (p === '/cozinha' || p === '/cozinha/') return asset(env, request, '/cozinha.html');
  if (p.startsWith('/img/') && m === 'GET') return image(env, ctx, p.slice(5));
  if (!p.startsWith('/api/')) return env.ASSETS.fetch(request);

  // ---------- cliente (sem login) ----------
  if ((r = p.match(/^\/api\/t\/([a-z0-9]+)\/orders$/))) {
    if (m === 'POST') return createOrder(request, env, ctx, db, r[1]);
    if (m === 'GET') return tableOrders(db, r[1], url.searchParams.get('ids'));
  }
  if (p === '/api/menu' && m === 'GET') return json(await getMenu(db), 200, { 'cache-control': 'public, max-age=15' });

  // ---------- conta ----------
  if (p === '/api/me') {
    const user = await getUser(request, db);
    if (user) return json({ user, push: pushEnabled(env) });
    const [{ n }] = await db.sql`select count(*)::int n from usuarios where papel = 'admin'`;
    return json({ user: null, needsSetup: n === 0 });
  }
  if (p === '/api/setup' && m === 'POST') return setup(request, env, db);
  if (p === '/api/login' && m === 'POST') return login(request, db);
  if (p === '/api/logout' && m === 'POST') {
    await destroySession(request, db);
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie(request, '', 0) });
  }

  const user = await requireUser(request, db);

  if (p === '/api/ws') {
    if (request.headers.get('upgrade') !== 'websocket') return err('Esperado WebSocket', 426);
    const tags = user.role === 'admin' ? ['admin'] : user.role === 'cozinha' ? ['cozinha'] : [`waiter:${user.id}`, 'garcons'];
    const headers = new Headers(request.headers);
    headers.set('x-tags', JSON.stringify(tags));
    return hub(env).fetch(new Request('https://hub/connect', { headers }));
  }

  // ---------- notificações ----------
  if (p === '/api/push/key') return json({ key: chavePublica(env) || null });
  if (p === '/api/push/subscribe' && m === 'POST') {
    const b = await readJson(request);
    const endpoint = str(b.endpoint, 1000);
    const p256dh = str(b.keys?.p256dh, 200);
    const auth = str(b.keys?.auth, 100);
    if (!endpoint.startsWith('https://') || !p256dh || !auth) return err('Inscrição de notificação inválida');
    await db.sql`insert into push_inscricoes (usuario_id, endpoint, p256dh, auth) values (${user.id}, ${endpoint}, ${p256dh}, ${auth})
      on conflict (endpoint) do update set usuario_id = excluded.usuario_id, p256dh = excluded.p256dh, auth = excluded.auth`;
    return json({ ok: true });
  }
  if (p === '/api/push/test' && m === 'POST') {
    if (!pushEnabled(env)) return err('Falta o segredo VAPID_PRIVATE_JWK na Cloudflare (Settings → Variables and Secrets, tipo Secret).', 503);
    const results = await pushToUsers(env, db, [user.id], {
      title: 'Teste de notificação', body: 'Tudo certo: os pedidos das suas mesas vão chegar aqui.', url: '/garcom', tag: 'teste',
    });
    if (!results.length) return err('Este aparelho ainda não está inscrito. Toque em "Ativar notificações".', 409);
    const failed = results.filter((x) => !x.ok);
    if (failed.length === results.length) {
      return err(`O serviço de notificação recusou (${failed[0].host}, código ${failed[0].status}). ${failed[0].detail}`.trim(), 502);
    }
    return json({ ok: true, devices: results.length, failed: failed.length });
  }

  // ---------- garçom ----------
  if (p === '/api/orders' && m === 'GET') return listOrders(db, user);
  if ((r = p.match(/^\/api\/orders\/(\d+)$/)) && m === 'PATCH') return updateOrder(request, env, ctx, db, user, int(r[1]));
  if ((r = p.match(/^\/api\/tables\/(\d+)\/clear$/)) && m === 'POST') return clearTable(env, ctx, db, user, int(r[1]));
  if (p === '/api/my-tables') {
    const rows = await db.sql`select numero from mesas where garcom_id = ${user.id} and ativa order by numero`;
    return json({ tables: rows.map((t) => t.numero) });
  }

  // ---------- administrador ----------
  if (p.startsWith('/api/admin/')) {
    if (user.role !== 'admin') return err('Acesso restrito ao administrador', 403);
    return adminRoute(request, env, db, p.slice(11), m);
  }

  return err('Não encontrado', 404);
}

async function asset(env, request, path) {
  const res = await env.ASSETS.fetch(new Request(new URL(path, request.url), request));
  const out = new Response(res.body, res);
  out.headers.set('cache-control', 'no-cache');
  return out;
}

// ======================= CARDÁPIO =======================
async function getMenu(db) {
  if (menuCache && menuCache.until > Date.now()) return menuCache.data;
  if (!menuLoading) menuLoading = loadMenu(db).finally(() => (menuLoading = null));
  return menuLoading;
}

async function loadMenu(db) {
  const rows = await db.sql`
    select c.id cid, c.nome cnome, p.id, p.nome, p.descricao, p.variacoes, p.escolha, p.foto
    from categorias c join produtos p on p.categoria_id = c.id
    where c.ativa and p.disponivel
    order by c.ordem, c.id, p.ordem, p.id`;
  const cats = new Map();
  for (const x of rows) {
    if (!cats.has(x.cid)) cats.set(x.cid, { id: x.cid, name: x.cnome, items: [] });
    cats.get(x.cid).items.push({ id: x.id, name: x.nome, d: x.descricao, img: x.foto || null, v: x.variacoes, ch: x.escolha || null });
  }
  const data = { categories: [...cats.values()] };
  menuCache = { data, until: Date.now() + MENU_TTL };
  return data;
}

function invalidateMenu() {
  menuCache = null;
}

async function tableByCode(db, code) {
  const hit = tableCache.get(code);
  if (hit && hit.until > Date.now()) return hit.table;
  const [table] = await db.sql`select numero, ativa, coalesce(extract(epoch from limpa_em)::int, 0) as limpa from mesas where codigo = ${code}`;
  if (tableCache.size > 5000) tableCache.clear();
  tableCache.set(code, { table: table || null, until: Date.now() + 30_000 });
  return table || null;
}

async function loadPage(env, request) {
  if (pageCache) return pageCache;
  const [html, css, ilustra] = await Promise.all(
    ['/mesa.html', '/ui.css', '/ilustra.js'].map(async (f) => (await env.ASSETS.fetch(new Request(new URL(f, request.url)))).text())
  );
  pageCache = html
    .replace('<!--UI_CSS-->', () => `<style>${css}</style>`)
    .replace('<!--ILUSTRA-->', () => `<script>${ilustra}</script>`);
  return pageCache;
}

async function mesaPage(request, env, db, code) {
  if (!/^[a-z0-9]{6,32}$/.test(code)) return notActive();
  const [table, menu, html] = await Promise.all([
    tableByCode(db, code),
    getMenu(db),
    loadPage(env, request),
  ]);
  if (!table || !table.ativa) return notActive();
  const boot = JSON.stringify({ token: code, mesa: table.numero, limpa: table.limpa, menu }).replace(/</g, '\\u003c');
  return new Response(html.replace('<!--BOOT-->', () => `<script>window.__BOOT=${boot}</script>`), {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function notActive() {
  return new Response(
    '<!doctype html><html lang="pt-BR"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Buena Carne</title>' +
      '<body style="font:17px/1.4 -apple-system,system-ui,sans-serif;padding:32px 20px;max-width:480px;margin:auto">' +
      '<h1 style="font-size:22px">Este QR Code não está ativo</h1><p>Chame um garçom para fazer o pedido.</p></body></html>',
    { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } }
  );
}

// ======================= PEDIDOS =======================
async function createOrder(request, env, ctx, db, code) {
  const body = await readJson(request, 32 * 1024);
  const [[table], menu] = await Promise.all([
    db.sql`select m.id, m.numero, m.garcom_id, m.ativa,
             (select extract(epoch from now() - p.criado_em) from pedidos p where p.mesa_id = m.id order by p.id desc limit 1) as since
           from mesas m where m.codigo = ${code}`,
    getMenu(db),
  ]);
  if (!table || !table.ativa) return err('Mesa não encontrada', 404);
  if (table.since !== null && Number(table.since) < 5) return err('Aguarde alguns segundos antes de enviar outro pedido', 429);

  const products = new Map();
  for (const c of menu.categories) for (const it of c.items) products.set(it.id, it);
  if (!Array.isArray(body.items) || !body.items.length) return err('O pedido está vazio');
  if (body.items.length > 40) return err('Pedido grande demais. Divida em dois.');
  const items = [];
  let total = 0;
  for (const raw of body.items) {
    const pr = products.get(int(raw.id));
    if (!pr) return err('Um dos itens acabou de sair do cardápio. Atualize a página.', 409);
    const variant = pr.v[int(raw.v ?? 0)];
    if (!variant) return err(`Escolha o tamanho de ${pr.name}`);
    let choice = '';
    if (pr.ch) {
      choice = str(raw.ch, 60);
      if (!pr.ch.items.includes(choice)) return err(`Escolha ${pr.ch.label.toLowerCase()} de ${pr.name}`);
    }
    const qty = int(raw.q);
    if (!(qty >= 1 && qty <= 50)) return err('Quantidade inválida');
    items.push({ id: pr.id, name: pr.name, v: variant.n, ch: choice, q: qty, p: variant.p, note: str(raw.note, 140) });
    total += variant.p * qty;
  }
  const note = str(body.note, 280);

  const [order] = await db.sql`
    insert into pedidos (mesa_id, mesa_numero, garcom_id, itens, observacao, total_centavos)
    values (${table.id}, ${table.numero}, ${table.garcom_id}, ${db.sql.json(items)}, ${note}, ${total})
    returning id, extract(epoch from criado_em)::int as created_at`;

  const full = { id: order.id, table: table.numero, waiter_id: table.garcom_id, status: 'novo', items, note, total, created_at: order.created_at, updated_at: order.created_at };
  ctx.waitUntil(notifyNewOrder(env, db, full));
  return json({ order: { id: order.id, status: 'novo', created_at: order.created_at, total } }, 201);
}

async function notifyNewOrder(env, db, order) {
  const tags = ['admin', order.waiter_id ? `waiter:${order.waiter_id}` : 'garcons'];
  // Garçom da mesa (ou todos, se a mesa não tem garçom) e os administradores que ativaram o aviso.
  const targets = (await db.sql`
    select id from usuarios where ativo and (
      papel = 'admin' or (papel = 'garcom' and (${order.waiter_id ?? null}::int is null or id = ${order.waiter_id ?? null}::int))
    )`).map((u) => u.id);
  const summary = order.items.map((i) => `${i.q}× ${i.name}${i.v ? ` (${i.v})` : ''}`).join(', ');
  await Promise.all([
    broadcast(env, tags, { type: 'order', order }),
    pushToUsers(env, db, targets, {
      title: `Mesa ${order.table} · novo pedido`,
      body: summary.length > 160 ? summary.slice(0, 157) + '…' : summary,
      tag: `pedido-${order.id}`,
      url: '/garcom',
    }),
  ]);
}

async function tableOrders(db, code, idsParam) {
  const ids = String(idsParam || '').split(',').map(int).filter((n) => n > 0).slice(0, 30);
  if (!ids.length) return json({ orders: [] });
  const rows = await db.sql`
    select p.id, p.status from pedidos p join mesas m on m.id = p.mesa_id
    where m.codigo = ${code} and p.id in ${db.sql(ids)}`;
  return json({ orders: rows });
}

async function clearedTables(db) {
  const rows = await db.sql`select numero, extract(epoch from limpa_em)::int as t from mesas
    where limpa_em > now() - ${OPEN_HOURS + ' hours'}::interval`;
  return Object.fromEntries(rows.map((x) => [x.numero, x.t]));
}

async function listOrders(db, user) {
  if (user.role === 'cozinha') {
    const rows = await db.sql`select ${ORDER_COLS(db.sql)}, u.nome as waiter from pedidos p left join usuarios u on u.id = p.garcom_id
      where p.criado_em > now() - ${OPEN_HOURS + ' hours'}::interval and p.status in ('cozinha', 'pronto')
      order by p.id desc limit 300`;
    return json({ orders: rows, now: Math.floor(Date.now() / 1000) });
  }
  const rows = user.role === 'admin'
    ? await db.sql`select ${ORDER_COLS(db.sql)}, u.nome as waiter from pedidos p left join usuarios u on u.id = p.garcom_id
        where p.criado_em > now() - ${OPEN_HOURS + ' hours'}::interval order by p.id desc limit 500`
    : await db.sql`select ${ORDER_COLS(db.sql)} from pedidos p
        where p.criado_em > now() - ${OPEN_HOURS + ' hours'}::interval and (p.garcom_id = ${user.id} or p.garcom_id is null)
        order by p.id desc limit 300`;
  return json({ orders: rows, cleared: await clearedTables(db), now: Math.floor(Date.now() / 1000) });
}

/** Limpa a mesa quando um grupo sai e outro chega. Só sem pedido em aberto. */
async function clearTable(env, ctx, db, user, numero) {
  if (!['garcom', 'admin'].includes(user.role)) return err('Só o garçom ou o administrador limpa a mesa', 403);
  const [mesa] = await db.sql`select id, garcom_id, limpa_em from mesas where numero = ${numero} and ativa`;
  if (!mesa) return err('Mesa não encontrada', 404);
  if (user.role === 'garcom' && mesa.garcom_id && mesa.garcom_id !== user.id) return err('Esta mesa é de outro garçom', 403);
  const [{ n }] = await db.sql`select count(*)::int as n from pedidos where mesa_id = ${mesa.id}
    and status in ('novo', 'cozinha', 'pronto') and criado_em > coalesce(${mesa.limpa_em}::timestamptz, '-infinity')`;
  if (n) return err(`A mesa ${numero} ainda tem ${n === 1 ? 'um pedido' : n + ' pedidos'} em aberto. Marque como entregue ou cancele antes de limpar.`, 409);
  const [{ t }] = await db.sql`update mesas set limpa_em = now() where id = ${mesa.id} returning extract(epoch from limpa_em)::int as t`;
  tableCache.clear();
  ctx.waitUntil(broadcast(env, ['admin', 'garcons'], { type: 'table', table: numero, cleared: t }));
  return json({ ok: true, table: numero, cleared: t });
}

async function updateOrder(request, env, ctx, db, user, id) {
  const b = await readJson(request);
  if (!STATUSES.includes(b.status)) return err('Status inválido');
  const [current] = await db.sql`select garcom_id, status from pedidos where id = ${id}`;
  if (!current) return err('Pedido não encontrado', 404);
  if (user.role === 'cozinha') {
    if (!COZINHA_PODE.includes(b.status) || !COZINHA_PODE.includes(current.status)) return err('A cozinha só marca pedidos confirmados como prontos', 403);
  } else if (user.role !== 'admin' && current.garcom_id && current.garcom_id !== user.id) {
    return err('Este pedido é de uma mesa de outro garçom', 403);
  }
  const [order] = await db.sql`
    update pedidos p set status = ${b.status}, atualizado_em = now(), atendido_por = ${user.id}
    where p.id = ${id} returning ${ORDER_COLS(db.sql)}`;
  ctx.waitUntil(notifyStatus(env, db, order, current.status));
  return json({ order });
}

async function notifyStatus(env, db, order, antes) {
  const garcom = order.waiter_id ? `waiter:${order.waiter_id}` : 'garcons';
  const jobs = [broadcast(env, ['admin', garcom, 'cozinha'], { type: 'order', order })];
  const resumo = order.items.map((i) => `${i.q}× ${i.name}`).join(', ').slice(0, 150);
  // Confirmado na mesa: avisa a cozinha
  if (order.status === 'cozinha' && antes === 'novo') {
    const cozinha = (await db.sql`select id from usuarios where papel = 'cozinha' and ativo`).map((u) => u.id);
    jobs.push(pushToUsers(env, db, cozinha, { title: `Mesa ${order.table} · novo pedido para preparar`, body: resumo, tag: `cozinha-${order.id}`, url: '/cozinha' }));
  }
  // Cozinha terminou: avisa o garçom da mesa (ou todos, se a mesa não tem garçom)
  if (order.status === 'pronto' && antes !== 'pronto') {
    const alvo = (await db.sql`
      select id from usuarios where ativo and (
        papel = 'admin' or (papel = 'garcom' and (${order.waiter_id ?? null}::int is null or id = ${order.waiter_id ?? null}::int))
      )`).map((u) => u.id);
    jobs.push(pushToUsers(env, db, alvo, { title: `Mesa ${order.table} · pedido pronto`, body: `Pode buscar na cozinha: ${resumo}`, tag: `pronto-${order.id}`, url: '/garcom' }));
  }
  await Promise.all(jobs);
}

// ======================= CONTA =======================
const USERNAME = /^[a-z0-9._-]{3,40}$/;

async function setup(request, env, db) {
  const b = await readJson(request);
  if (!env.SETUP_KEY) return err('Defina o segredo SETUP_KEY na Cloudflare antes de criar o administrador', 500);
  if (str(b.setupKey) !== env.SETUP_KEY) return err('Chave de instalação incorreta', 403);
  const name = str(b.name, 60), username = str(b.username, 40).toLowerCase(), password = String(b.password || '');
  if (!name || !USERNAME.test(username) || password.length < 6) return err('Preencha nome, usuário (sem espaços) e senha com 6 ou mais caracteres');
  const [{ n }] = await db.sql`select count(*)::int n from usuarios where papel = 'admin'`;
  if (n > 0) return err('O administrador já foi criado', 409);
  const [u] = await db.sql`insert into usuarios (nome, usuario, senha_hash, papel) values (${name}, ${username}, ${await hashPassword(password)}, 'admin') returning id`;
  return json({ ok: true }, 200, { 'set-cookie': await createSession(db.sql, request, u.id) });
}

async function login(request, db) {
  const b = await readJson(request);
  const username = str(b.username, 40).toLowerCase();
  const [user] = await db.sql`select id, senha_hash, ativo from usuarios where usuario = ${username}`;
  if (!user || !user.ativo || !(await verifyPassword(String(b.password || ''), user.senha_hash))) {
    return err('Usuário ou senha incorretos', 401);
  }
  return json({ ok: true }, 200, { 'set-cookie': await createSession(db.sql, request, user.id) });
}

// ======================= ADMIN =======================
async function adminRoute(request, env, db, p, m) {
  const sql = db.sql;
  let r;

  // ----- garçons -----
  if (p === 'waiters' && m === 'GET') {
    const users = await sql`
      select u.id, u.nome as name, u.usuario as username, u.papel as role, u.ativo as active,
        (select count(*)::int from mesas t where t.garcom_id = u.id and t.ativa) as tables,
        (select count(*)::int from push_inscricoes s where s.usuario_id = u.id) as devices
      from usuarios u order by u.papel, u.nome`;
    return json({ users });
  }
  if (p === 'waiters' && m === 'POST') {
    const b = await readJson(request);
    const name = str(b.name, 60), username = str(b.username, 40).toLowerCase(), password = String(b.password || '');
    const role = ['admin', 'cozinha'].includes(b.role) ? b.role : 'garcom';
    if (!name) return err('Informe o nome');
    if (!USERNAME.test(username)) return err('O usuário precisa ter 3 ou mais letras ou números, sem espaços');
    if (password.length < 4) return err('A senha precisa ter pelo menos 4 caracteres');
    const [exists] = await sql`select 1 from usuarios where usuario = ${username}`;
    if (exists) return err('Esse usuário já existe');
    await sql`insert into usuarios (nome, usuario, senha_hash, papel) values (${name}, ${username}, ${await hashPassword(password)}, ${role})`;
    return json({ ok: true }, 201);
  }
  if ((r = p.match(/^waiters\/(\d+)$/))) {
    const id = int(r[1]);
    if (m === 'PATCH') {
      const b = await readJson(request);
      const hash = b.password ? await hashPassword(String(b.password)) : null;
      if (b.password && String(b.password).length < 4) return err('A senha precisa ter pelo menos 4 caracteres');
      await sql.begin(async (t) => {
        if (b.name !== undefined) await t`update usuarios set nome = ${str(b.name, 60)} where id = ${id}`;
        if (b.active !== undefined) {
          await t`update usuarios set ativo = ${!!b.active} where id = ${id}`;
          if (!b.active) await t`delete from sessoes where usuario_id = ${id}`;
        }
        if (hash) {
          await t`update usuarios set senha_hash = ${hash} where id = ${id}`;
          await t`delete from sessoes where usuario_id = ${id}`;
        }
      });
      forgetUserSessions();
      return json({ ok: true });
    }
    if (m === 'DELETE') {
      const [u] = await sql`select papel from usuarios where id = ${id}`;
      if (u?.papel === 'admin') {
        const [{ n }] = await sql`select count(*)::int n from usuarios where papel = 'admin' and ativo`;
        if (n <= 1) return err('Não dá para excluir o único administrador');
      }
      await sql`delete from usuarios where id = ${id}`;
      forgetUserSessions();
      return json({ ok: true });
    }
  }

  // ----- mesas -----
  if (p === 'tables' && m === 'GET') {
    const tables = await sql`select id, numero as number, codigo as token, garcom_id as waiter_id, ativa as active from mesas order by numero`;
    return json({ tables });
  }
  if (p.startsWith('tables')) tableCache.clear();
  if (p === 'tables/count' && m === 'POST') {
    const b = await readJson(request);
    const count = int(b.count);
    if (!(count >= 1 && count <= 1000)) return err('Informe de 1 a 1000 mesas');
    await sql.begin(async (t) => {
      await t`insert into mesas (numero) select g from generate_series(1, ${count}::int) g on conflict (numero) do nothing`;
      await t`update mesas set ativa = (numero <= ${count})`;
    });
    return json({ ok: true });
  }
  if (p === 'tables/assign' && m === 'POST') {
    // Aceita "1-20, 35, 41-45" (ou from/to): um garçom pode ter várias mesas
    const b = await readJson(request);
    const waiter = b.waiter_id ? int(b.waiter_id) : null;
    const texto = b.mesas !== undefined ? String(b.mesas) : `${int(b.from)}-${int(b.to)}`;
    const numeros = new Set();
    for (const parte of texto.split(/[,;\s]+/).filter(Boolean)) {
      const mm = parte.match(/^(\d+)(?:-(\d+))?$/);
      if (!mm) return err(`Não entendi "${parte}". Use números e intervalos, como 1-20, 35, 41-45`);
      const de = int(mm[1]), ate = int(mm[2] ?? mm[1]);
      if (!(de >= 1 && ate >= de && ate - de <= 1000)) return err(`Intervalo inválido: ${parte}`);
      for (let n = de; n <= ate; n++) numeros.add(n);
    }
    if (!numeros.size) return err('Informe as mesas, por exemplo 1-20, 35');
    const lista = [...numeros];
    await sql`update mesas set garcom_id = ${waiter} where numero in ${sql(lista)}`;
    return json({ ok: true, mesas: lista.length });
  }
  if ((r = p.match(/^tables\/(\d+)$/)) && m === 'PATCH') {
    const b = await readJson(request);
    const id = int(r[1]);
    if (b.waiter_id !== undefined) await sql`update mesas set garcom_id = ${b.waiter_id ? int(b.waiter_id) : null} where id = ${id}`;
    if (b.regenerate) await sql`update mesas set codigo = substr(replace(gen_random_uuid()::text, '-', ''), 1, 12) where id = ${id}`;
    return json({ ok: true });
  }

  // ----- cardápio -----
  if (p === 'menu' && m === 'GET') {
    const [categories, products] = await Promise.all([
      sql`select id, nome as name, ordem as sort, ativa as active from categorias order by ordem, id`,
      sql`select id, categoria_id as category_id, nome as name, descricao as description, variacoes as variants,
            escolha as choice, foto as image, disponivel as available, ordem as sort from produtos order by ordem, id`,
    ]);
    return json({ categories, products });
  }
  if (p === 'categories' && m === 'POST') {
    const b = await readJson(request);
    const name = str(b.name, 60);
    if (!name) return err('Informe o nome da categoria');
    await sql`insert into categorias (nome, ordem) values (${name}, (select coalesce(max(ordem), 0) + 1 from categorias))`;
    invalidateMenu();
    return json({ ok: true }, 201);
  }
  if ((r = p.match(/^categories\/(\d+)$/))) {
    const id = int(r[1]);
    if (m === 'PATCH') {
      const b = await readJson(request);
      if (b.name !== undefined) await sql`update categorias set nome = ${str(b.name, 60)} where id = ${id}`;
      if (b.active !== undefined) await sql`update categorias set ativa = ${!!b.active} where id = ${id}`;
      if (b.sort !== undefined) await sql`update categorias set ordem = ${int(b.sort) || 0} where id = ${id}`;
    } else if (m === 'DELETE') {
      await sql`delete from categorias where id = ${id}`;
    }
    invalidateMenu();
    return json({ ok: true });
  }
  if (p === 'products' && m === 'POST') {
    const d = cleanProduct(await readJson(request));
    const [row] = await sql`
      insert into produtos (categoria_id, nome, descricao, variacoes, escolha, disponivel, ordem)
      values (${d.category_id}, ${d.name}, ${d.description}, ${sql.json(d.variants)}, ${d.choice ? sql.json(d.choice) : null}, ${d.available},
              (select coalesce(max(ordem), 0) + 1 from produtos where categoria_id = ${d.category_id}))
      returning id`;
    invalidateMenu();
    return json({ ok: true, id: row.id }, 201);
  }
  if ((r = p.match(/^products\/(\d+)$/))) {
    const id = int(r[1]);
    if (m === 'PATCH') {
      const b = await readJson(request);
      if (Object.keys(b).length === 1 && 'available' in b) {
        await sql`update produtos set disponivel = ${!!b.available} where id = ${id}`;
      } else {
        const d = cleanProduct(b);
        await sql`update produtos set categoria_id = ${d.category_id}, nome = ${d.name}, descricao = ${d.description},
          variacoes = ${sql.json(d.variants)}, escolha = ${d.choice ? sql.json(d.choice) : null}, disponivel = ${d.available} where id = ${id}`;
      }
    } else if (m === 'DELETE') {
      const [pr] = await sql`delete from produtos where id = ${id} returning foto`;
      if (pr?.foto?.startsWith('/img/') && env.IMAGES) await env.IMAGES.delete(pr.foto.slice(5));
    }
    invalidateMenu();
    return json({ ok: true });
  }
  // Tira de uma vez as fotos de banco de imagens (links externos). As enviadas pelo admin (R2) ficam.
  if (p === 'products/clear-photos' && m === 'POST') {
    const rows = await sql`update produtos set foto = null where foto is not null and foto not like '/img/%' returning id`;
    invalidateMenu();
    return json({ ok: true, removed: rows.length });
  }
  if ((r = p.match(/^products\/(\d+)\/image$/))) {
    const id = int(r[1]);
    const [pr] = await sql`select foto from produtos where id = ${id}`;
    if (!pr) return err('Produto não encontrado', 404);
    const doR2 = (foto) => foto?.startsWith('/img/') && env.IMAGES ? env.IMAGES.delete(foto.slice(5)) : null;
    if (m === 'DELETE') {
      await doR2(pr.foto);
      await sql`update produtos set foto = null where id = ${id}`;
      invalidateMenu();
      return json({ ok: true });
    }
    if (m === 'PUT') {
      if (!env.IMAGES) return err('Configure o R2 (IMAGES) para enviar fotos', 500);
      const type = request.headers.get('content-type') || '';
      if (!/^image\/(webp|jpeg|png)$/.test(type)) return err('Envie uma imagem JPG, PNG ou WebP');
      const buf = await request.arrayBuffer();
      if (buf.byteLength > 2_000_000) return err('A imagem passa de 2 MB');
      const key = `p${id}-${Date.now().toString(36)}.${type.split('/')[1]}`;
      await env.IMAGES.put(key, buf, { httpMetadata: { contentType: type } });
      await doR2(pr.foto);
      await sql`update produtos set foto = ${'/img/' + key} where id = ${id}`;
      invalidateMenu();
      return json({ ok: true, image: `/img/${key}` });
    }
  }

  return err('Não encontrado', 404);
}

function cleanProduct(b) {
  const category_id = int(b.category_id);
  const name = str(b.name, 80);
  if (!(category_id > 0)) throw new HttpError('Escolha a categoria');
  if (!name) throw new HttpError('Informe o nome do produto');
  const variants = (Array.isArray(b.variants) ? b.variants : [])
    .map((v) => ({ n: str(v.n, 40), p: Math.round(Number(v.p)) }))
    .filter((v) => Number.isFinite(v.p) && v.p >= 0)
    .slice(0, 8);
  if (!variants.length) throw new HttpError('Informe o preço');
  if (variants.length > 1 && variants.some((v) => !v.n)) throw new HttpError('Dê um nome para cada tamanho');
  let choice = null;
  if (b.choice && Array.isArray(b.choice.items)) {
    const items = b.choice.items.map((x) => str(x, 40)).filter(Boolean).slice(0, 12);
    if (items.length) choice = { label: str(b.choice.label, 30) || 'Opção', items };
  }
  return { category_id, name, description: str(b.description, 300), variants, choice, available: b.available !== false };
}

async function image(env, ctx, key) {
  if (!env.IMAGES || !/^[a-z0-9.-]+$/i.test(key)) return new Response('Not found', { status: 404 });
  // A foto fica no cache da borda da Cloudflare: o R2 é lido uma vez só
  const cacheKey = new Request(`https://img.cache/${key}`);
  const hit = await caches.default.match(cacheKey);
  if (hit) return hit;
  const obj = await env.IMAGES.get(key);
  if (!obj) return new Response('Not found', { status: 404 });
  const res = new Response(obj.body, {
    headers: { 'content-type': obj.httpMetadata?.contentType || 'image/webp', 'cache-control': 'public, max-age=31536000, immutable' },
  });
  ctx.waitUntil(caches.default.put(cacheKey, res.clone()));
  return res;
}
