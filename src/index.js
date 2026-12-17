import { json, err, readJson, HttpError, str, int, now, randomToken } from './util.js';
import {
  hashPassword, verifyPassword, createSession, getUser, destroySession, requireUser, forgetUserSessions,
} from './auth.js';
import { pushToUsers, pushEnabled } from './push.js';
import { Hub, hub, broadcast } from './hub.js';

export { Hub };

const MENU_TTL = 15_000; // cardápio fica em memória por 15 s em cada servidor
let menuCache = null;
let mesaHtml = null;
const STATUSES = ['novo', 'cozinha', 'entregue', 'cancelado'];
const OPEN_WINDOW = 16 * 3600; // pedidos das últimas 16 h aparecem para o garçom

export default {
  async fetch(request, env, ctx) {
    try {
      return await route(request, env, ctx);
    } catch (e) {
      if (e instanceof HttpError) return err(e.message, e.status);
      console.error(e);
      return err('Erro interno, tente de novo', 500);
    }
  },
};

async function route(request, env, ctx) {
  const url = new URL(request.url);
  const p = url.pathname;
  const m = request.method;

  // ---------- páginas ----------
  if (p.startsWith('/m/')) return mesaPage(request, env, p.slice(3));
  if (p === '/' || p === '/garcom' || p === '/garcom/') return asset(env, request, '/garcom.html');
  if (p === '/admin' || p === '/admin/') return asset(env, request, '/admin.html');
  if (p.startsWith('/img/') && m === 'GET') return image(env, p.slice(5));

  if (!p.startsWith('/api/')) return env.ASSETS.fetch(request);

  // ---------- cliente (sem login) ----------
  let r;
  if ((r = p.match(/^\/api\/t\/([a-z0-9]+)\/orders$/))) {
    if (m === 'POST') return createOrder(request, env, ctx, r[1]);
    if (m === 'GET') return tableOrders(env, r[1], url.searchParams.get('ids'));
  }
  if (p === '/api/menu' && m === 'GET') return json(await getMenu(env), 200, { 'cache-control': 'public, max-age=15' });

  // ---------- conta ----------
  if (p === '/api/me') {
    const user = await getUser(request, env);
    if (user) return json({ user, push: pushEnabled(env) });
    const admins = await env.DB.prepare("SELECT COUNT(*) n FROM users WHERE role='admin'").first('n');
    return json({ user: null, needsSetup: admins === 0 });
  }
  if (p === '/api/setup' && m === 'POST') return setup(request, env);
  if (p === '/api/login' && m === 'POST') return login(request, env);
  if (p === '/api/logout' && m === 'POST') {
    await destroySession(request, env);
    return json({ ok: true }, 200, { 'set-cookie': 'sid=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' });
  }

  const user = await requireUser(request, env);

  if (p === '/api/ws') {
    if (request.headers.get('upgrade') !== 'websocket') return err('Esperado WebSocket', 426);
    const tags = user.role === 'admin' ? ['admin'] : [`waiter:${user.id}`, 'garcons'];
    const headers = new Headers(request.headers);
    headers.set('x-tags', JSON.stringify(tags));
    return hub(env).fetch(new Request('https://hub/connect', { headers }));
  }

  // ---------- notificações ----------
  if (p === '/api/push/key') return json({ key: env.VAPID_PUBLIC_KEY || null });
  if (p === '/api/push/subscribe' && m === 'POST') {
    const b = await readJson(request);
    const endpoint = str(b.endpoint, 1000);
    const p256dh = str(b.keys?.p256dh, 200);
    const auth = str(b.keys?.auth, 100);
    if (!endpoint.startsWith('https://') || !p256dh || !auth) return err('Inscrição inválida');
    await env.DB.prepare(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`
    ).bind(user.id, endpoint, p256dh, auth).run();
    return json({ ok: true });
  }
  if (p === '/api/push/test' && m === 'POST') {
    await pushToUsers(env, [user.id], { title: 'Notificações ativadas', body: 'Você vai receber os pedidos das suas mesas aqui.', url: '/garcom', tag: 'teste' });
    return json({ ok: true });
  }

  // ---------- garçom ----------
  if (p === '/api/orders' && m === 'GET') return listOrders(env, user, url.searchParams);
  if ((r = p.match(/^\/api\/orders\/(\d+)$/)) && m === 'PATCH') return updateOrder(request, env, ctx, user, int(r[1]));
  if (p === '/api/my-tables') {
    const { results } = await env.DB.prepare('SELECT number FROM tables WHERE waiter_id = ? AND active = 1 ORDER BY number').bind(user.id).all();
    return json({ tables: results.map((t) => t.number) });
  }

  // ---------- administrador ----------
  if (p.startsWith('/api/admin/')) {
    if (user.role !== 'admin') return err('Acesso restrito ao administrador', 403);
    return adminRoute(request, env, url, p.slice(11), m);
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
async function getMenu(env, fresh = false) {
  if (!fresh && menuCache && menuCache.until > Date.now()) return menuCache.data;
  const [cats, prods] = await env.DB.batch([
    env.DB.prepare('SELECT id, name FROM categories WHERE active = 1 ORDER BY sort, id'),
    env.DB.prepare('SELECT id, category_id c, name, description d, variants, choice, image FROM products WHERE available = 1 ORDER BY sort, id'),
  ]);
  const byCat = new Map(cats.results.map((c) => [c.id, { id: c.id, name: c.name, items: [] }]));
  for (const pr of prods.results) {
    const cat = byCat.get(pr.c);
    if (!cat) continue;
    cat.items.push({
      id: pr.id, name: pr.name, d: pr.d, img: pr.image || null,
      v: JSON.parse(pr.variants), ch: pr.choice ? JSON.parse(pr.choice) : null,
    });
  }
  const data = { categories: [...byCat.values()].filter((c) => c.items.length) };
  menuCache = { data, until: Date.now() + MENU_TTL };
  return data;
}

function invalidateMenu() {
  menuCache = null;
}

async function tableByToken(env, token) {
  return env.DB.prepare('SELECT id, number, waiter_id, active FROM tables WHERE token = ?').bind(token).first();
}

async function mesaPage(request, env, token) {
  if (!/^[a-z0-9]{6,32}$/.test(token)) return new Response('Mesa não encontrada', { status: 404 });
  const [table, menu] = await Promise.all([tableByToken(env, token), getMenu(env)]);
  if (!table || !table.active) {
    return new Response('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><p style="font:18px system-ui;padding:24px">Este QR Code não está ativo. Chame um garçom.</p>', { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
  if (!mesaHtml) mesaHtml = await (await env.ASSETS.fetch(new Request(new URL('/mesa.html', request.url)))).text();
  const boot = JSON.stringify({ token, mesa: table.number, menu }).replace(/</g, '\\u003c');
  const html = mesaHtml.replace('/*BOOT*/null', boot);
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

// ======================= PEDIDOS =======================
async function createOrder(request, env, ctx, token) {
  const body = await readJson(request, 32 * 1024);
  const table = await env.DB.prepare(
    `SELECT t.id, t.number, t.waiter_id, t.active,
       (SELECT created_at FROM orders o WHERE o.table_id = t.id ORDER BY o.id DESC LIMIT 1) last_at
     FROM tables t WHERE t.token = ?`
  ).bind(token).first();
  if (!table || !table.active) return err('Mesa não encontrada', 404);
  if (table.last_at && now() - table.last_at < 5) return err('Aguarde alguns segundos antes de enviar outro pedido', 429);

  const menu = await getMenu(env);
  const products = new Map();
  for (const c of menu.categories) for (const it of c.items) products.set(it.id, it);

  if (!Array.isArray(body.items) || !body.items.length) return err('O pedido está vazio');
  if (body.items.length > 40) return err('Pedido grande demais, divida em dois');
  const items = [];
  let total = 0;
  for (const raw of body.items) {
    const pr = products.get(int(raw.id));
    if (!pr) return err('Um dos itens não está mais disponível. Atualize a página.', 409);
    const vi = int(raw.v ?? 0);
    const variant = pr.v[vi];
    if (!variant) return err(`Escolha uma opção para ${pr.name}`);
    let choice = '';
    if (pr.ch) {
      choice = str(raw.ch, 60);
      if (!pr.ch.items.includes(choice)) return err(`Escolha ${pr.ch.label.toLowerCase()} para ${pr.name}`);
    }
    const qty = int(raw.q);
    if (!(qty >= 1 && qty <= 50)) return err('Quantidade inválida');
    items.push({ id: pr.id, name: pr.name, v: variant.n, ch: choice, q: qty, p: variant.p, note: str(raw.note, 140) });
    total += variant.p * qty;
  }
  const note = str(body.note, 280);

  const order = await env.DB.prepare(
    `INSERT INTO orders (table_id, table_number, waiter_id, items, note, total_cents) VALUES (?, ?, ?, ?, ?, ?)
     RETURNING id, created_at`
  ).bind(table.id, table.number, table.waiter_id, JSON.stringify(items), note, total).first();

  const full = { id: order.id, table: table.number, waiter_id: table.waiter_id, status: 'novo', items, note, total, created_at: order.created_at, updated_at: order.created_at };
  ctx.waitUntil(notifyNewOrder(env, full));
  return json({ order: { id: order.id, status: 'novo', created_at: order.created_at, total } }, 201);
}

async function notifyNewOrder(env, order) {
  const tags = ['admin', order.waiter_id ? `waiter:${order.waiter_id}` : 'garcons'];
  let targets;
  if (order.waiter_id) targets = [order.waiter_id];
  else {
    const { results } = await env.DB.prepare("SELECT id FROM users WHERE role = 'garcom' AND active = 1").all();
    targets = results.map((u) => u.id);
  }
  const summary = order.items.map((i) => `${i.q}× ${i.name}${i.v ? ` (${i.v})` : ''}`).join(', ');
  await Promise.all([
    broadcast(env, tags, { type: 'order', order }),
    pushToUsers(env, targets, {
      title: `Mesa ${order.table} · novo pedido`,
      body: summary.length > 160 ? summary.slice(0, 157) + '…' : summary,
      tag: `pedido-${order.id}`,
      url: '/garcom',
    }),
  ]);
}

async function tableOrders(env, token, idsParam) {
  const ids = String(idsParam || '').split(',').map(int).filter((n) => n > 0).slice(0, 30);
  if (!ids.length) return json({ orders: [] });
  const { results } = await env.DB.prepare(
    `SELECT o.id, o.status, o.updated_at FROM orders o JOIN tables t ON t.id = o.table_id
     WHERE t.token = ? AND o.id IN (${ids.map(() => '?').join(',')})`
  ).bind(token, ...ids).all();
  return json({ orders: results });
}

function rowToOrder(o) {
  return {
    id: o.id, table: o.table_number, waiter_id: o.waiter_id, waiter: o.waiter || null, status: o.status,
    items: JSON.parse(o.items), note: o.note, total: o.total_cents, created_at: o.created_at, updated_at: o.updated_at,
  };
}

async function listOrders(env, user, params) {
  const since = now() - OPEN_WINDOW;
  let stmt;
  if (user.role === 'admin') {
    stmt = env.DB.prepare(
      `SELECT o.*, u.name waiter FROM orders o LEFT JOIN users u ON u.id = o.waiter_id
       WHERE o.created_at > ? ORDER BY o.id DESC LIMIT 500`
    ).bind(since);
  } else {
    stmt = env.DB.prepare(
      `SELECT o.* FROM orders o WHERE o.created_at > ? AND (o.waiter_id = ? OR o.waiter_id IS NULL)
       ORDER BY o.id DESC LIMIT 300`
    ).bind(since, user.id);
  }
  const { results } = await stmt.all();
  return json({ orders: results.map(rowToOrder), now: now() });
}

async function updateOrder(request, env, ctx, user, id) {
  const b = await readJson(request);
  if (!STATUSES.includes(b.status)) return err('Status inválido');
  const order = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
  if (!order) return err('Pedido não encontrado', 404);
  if (user.role !== 'admin' && order.waiter_id && order.waiter_id !== user.id) return err('Este pedido é de outra mesa', 403);
  const updated = await env.DB.prepare(
    'UPDATE orders SET status = ?, updated_at = ?, handled_by = ? WHERE id = ? RETURNING *'
  ).bind(b.status, now(), user.id, id).first();
  const out = rowToOrder(updated);
  ctx.waitUntil(broadcast(env, ['admin', out.waiter_id ? `waiter:${out.waiter_id}` : 'garcons'], { type: 'order', order: out }));
  return json({ order: out });
}

// ======================= CONTA =======================
async function setup(request, env) {
  const b = await readJson(request);
  if (!env.SETUP_KEY) return err('Defina o segredo SETUP_KEY no Cloudflare antes de criar o administrador', 500);
  if (str(b.setupKey) !== env.SETUP_KEY) return err('Chave de instalação incorreta', 403);
  const admins = await env.DB.prepare("SELECT COUNT(*) n FROM users WHERE role='admin'").first('n');
  if (admins > 0) return err('O administrador já foi criado', 409);
  const name = str(b.name, 60), username = str(b.username, 40).toLowerCase(), password = String(b.password || '');
  if (!name || !/^[a-z0-9._-]{3,40}$/.test(username) || password.length < 6) return err('Preencha nome, usuário (sem espaços) e senha com 6+ caracteres');
  const u = await env.DB.prepare("INSERT INTO users (name, username, pass_hash, role) VALUES (?, ?, ?, 'admin') RETURNING id")
    .bind(name, username, await hashPassword(password)).first();
  const s = await createSession(env, u.id);
  return json({ ok: true }, 200, { 'set-cookie': s.cookie });
}

async function login(request, env) {
  const b = await readJson(request);
  const username = str(b.username, 40).toLowerCase();
  const user = await env.DB.prepare('SELECT id, pass_hash, active FROM users WHERE username = ?').bind(username).first();
  if (!user || !user.active || !(await verifyPassword(String(b.password || ''), user.pass_hash))) {
    return err('Usuário ou senha incorretos', 401);
  }
  const s = await createSession(env, user.id);
  return json({ ok: true }, 200, { 'set-cookie': s.cookie });
}

// ======================= ADMIN =======================
async function adminRoute(request, env, url, p, m) {
  let r;
  const DB = env.DB;

  // ----- garçons -----
  if (p === 'waiters' && m === 'GET') {
    const { results } = await DB.prepare(
      `SELECT u.id, u.name, u.username, u.role, u.active,
         (SELECT COUNT(*) FROM tables t WHERE t.waiter_id = u.id AND t.active = 1) tables,
         (SELECT COUNT(*) FROM push_subscriptions s WHERE s.user_id = u.id) devices
       FROM users u ORDER BY u.role, u.name`
    ).all();
    return json({ users: results });
  }
  if (p === 'waiters' && m === 'POST') {
    const b = await readJson(request);
    const name = str(b.name, 60), username = str(b.username, 40).toLowerCase(), password = String(b.password || '');
    const role = b.role === 'admin' ? 'admin' : 'garcom';
    if (!name) return err('Informe o nome');
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) return err('Usuário precisa ter 3+ letras ou números, sem espaços');
    if (password.length < 4) return err('A senha precisa ter pelo menos 4 caracteres');
    const exists = await DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first();
    if (exists) return err('Esse usuário já existe');
    await DB.prepare('INSERT INTO users (name, username, pass_hash, role) VALUES (?, ?, ?, ?)')
      .bind(name, username, await hashPassword(password), role).run();
    return json({ ok: true }, 201);
  }
  if ((r = p.match(/^waiters\/(\d+)$/))) {
    const id = int(r[1]);
    if (m === 'PATCH') {
      const b = await readJson(request);
      const stmts = [];
      if (b.name !== undefined) stmts.push(DB.prepare('UPDATE users SET name = ? WHERE id = ?').bind(str(b.name, 60), id));
      if (b.active !== undefined) {
        stmts.push(DB.prepare('UPDATE users SET active = ? WHERE id = ?').bind(b.active ? 1 : 0, id));
        if (!b.active) stmts.push(DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id));
      }
      if (b.password) {
        if (String(b.password).length < 4) return err('A senha precisa ter pelo menos 4 caracteres');
        stmts.push(DB.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').bind(await hashPassword(String(b.password)), id));
        stmts.push(DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id));
      }
      if (stmts.length) await DB.batch(stmts);
      forgetUserSessions();
      return json({ ok: true });
    }
    if (m === 'DELETE') {
      const u = await DB.prepare('SELECT role FROM users WHERE id = ?').bind(id).first();
      if (u?.role === 'admin') {
        const n = await DB.prepare("SELECT COUNT(*) n FROM users WHERE role='admin' AND active = 1").first('n');
        if (n <= 1) return err('Não dá para excluir o único administrador');
      }
      await DB.batch([
        DB.prepare('UPDATE tables SET waiter_id = NULL WHERE waiter_id = ?').bind(id),
        DB.prepare('DELETE FROM users WHERE id = ?').bind(id),
      ]);
      forgetUserSessions();
      return json({ ok: true });
    }
  }

  // ----- mesas -----
  if (p === 'tables' && m === 'GET') {
    const { results } = await DB.prepare(
      'SELECT t.id, t.number, t.token, t.waiter_id, t.active FROM tables t ORDER BY t.number'
    ).all();
    return json({ tables: results });
  }
  if (p === 'tables/count' && m === 'POST') {
    const b = await readJson(request);
    const count = int(b.count);
    if (!(count >= 1 && count <= 1000)) return err('Informe de 1 a 1000 mesas');
    const max = (await DB.prepare('SELECT COALESCE(MAX(number), 0) n FROM tables').first('n')) || 0;
    const stmts = [];
    for (let n = max + 1; n <= count; n++) {
      stmts.push(DB.prepare('INSERT INTO tables (number, token) VALUES (?, ?)').bind(n, randomToken(8).toLowerCase().replace(/[^a-z0-9]/g, 'x')));
    }
    stmts.push(DB.prepare('UPDATE tables SET active = CASE WHEN number <= ? THEN 1 ELSE 0 END').bind(count));
    for (let i = 0; i < stmts.length; i += 100) await DB.batch(stmts.slice(i, i + 100));
    return json({ ok: true });
  }
  if (p === 'tables/assign' && m === 'POST') {
    const b = await readJson(request);
    const from = int(b.from), to = int(b.to);
    const waiter = b.waiter_id ? int(b.waiter_id) : null;
    if (!(from >= 1 && to >= from)) return err('Informe o intervalo de mesas, por exemplo 1 a 20');
    await DB.prepare('UPDATE tables SET waiter_id = ? WHERE number BETWEEN ? AND ?').bind(waiter, from, to).run();
    return json({ ok: true });
  }
  if ((r = p.match(/^tables\/(\d+)$/)) && m === 'PATCH') {
    const b = await readJson(request);
    const id = int(r[1]);
    if (b.waiter_id !== undefined) await DB.prepare('UPDATE tables SET waiter_id = ? WHERE id = ?').bind(b.waiter_id ? int(b.waiter_id) : null, id).run();
    if (b.regenerate) await DB.prepare('UPDATE tables SET token = ? WHERE id = ?').bind(randomToken(8).toLowerCase().replace(/[^a-z0-9]/g, 'x'), id).run();
    return json({ ok: true });
  }

  // ----- cardápio -----
  if (p === 'menu' && m === 'GET') {
    const [cats, prods] = await DB.batch([
      DB.prepare('SELECT * FROM categories ORDER BY sort, id'),
      DB.prepare('SELECT * FROM products ORDER BY sort, id'),
    ]);
    return json({
      categories: cats.results,
      products: prods.results.map((x) => ({ ...x, variants: JSON.parse(x.variants), choice: x.choice ? JSON.parse(x.choice) : null })),
    });
  }
  if (p === 'categories' && m === 'POST') {
    const b = await readJson(request);
    const name = str(b.name, 60);
    if (!name) return err('Informe o nome da categoria');
    const sort = (await DB.prepare('SELECT COALESCE(MAX(sort), 0) + 1 s FROM categories').first('s')) || 1;
    await DB.prepare('INSERT INTO categories (name, sort) VALUES (?, ?)').bind(name, sort).run();
    invalidateMenu();
    return json({ ok: true }, 201);
  }
  if ((r = p.match(/^categories\/(\d+)$/))) {
    const id = int(r[1]);
    if (m === 'PATCH') {
      const b = await readJson(request);
      if (b.name !== undefined) await DB.prepare('UPDATE categories SET name = ? WHERE id = ?').bind(str(b.name, 60), id).run();
      if (b.active !== undefined) await DB.prepare('UPDATE categories SET active = ? WHERE id = ?').bind(b.active ? 1 : 0, id).run();
      if (b.sort !== undefined) await DB.prepare('UPDATE categories SET sort = ? WHERE id = ?').bind(int(b.sort) || 0, id).run();
    } else if (m === 'DELETE') {
      await DB.batch([DB.prepare('DELETE FROM products WHERE category_id = ?').bind(id), DB.prepare('DELETE FROM categories WHERE id = ?').bind(id)]);
    }
    invalidateMenu();
    return json({ ok: true });
  }
  if (p === 'products' && m === 'POST') {
    const b = await readJson(request);
    const data = cleanProduct(b);
    const sort = (await DB.prepare('SELECT COALESCE(MAX(sort), 0) + 1 s FROM products WHERE category_id = ?').bind(data.category_id).first('s')) || 1;
    const row = await DB.prepare(
      'INSERT INTO products (category_id, name, description, variants, choice, available, sort) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id'
    ).bind(data.category_id, data.name, data.description, data.variants, data.choice, data.available, sort).first();
    invalidateMenu();
    return json({ ok: true, id: row.id }, 201);
  }
  if ((r = p.match(/^products\/(\d+)$/))) {
    const id = int(r[1]);
    if (m === 'PATCH') {
      const b = await readJson(request);
      if (Object.keys(b).length === 1 && 'available' in b) {
        await DB.prepare('UPDATE products SET available = ? WHERE id = ?').bind(b.available ? 1 : 0, id).run();
      } else {
        const d = cleanProduct(b);
        await DB.prepare('UPDATE products SET category_id = ?, name = ?, description = ?, variants = ?, choice = ?, available = ? WHERE id = ?')
          .bind(d.category_id, d.name, d.description, d.variants, d.choice, d.available, id).run();
      }
    } else if (m === 'DELETE') {
      const pr = await DB.prepare('SELECT image FROM products WHERE id = ?').bind(id).first();
      if (pr?.image && env.IMAGES) await env.IMAGES.delete(pr.image.replace('/img/', ''));
      await DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
    }
    invalidateMenu();
    return json({ ok: true });
  }
  if ((r = p.match(/^products\/(\d+)\/image$/))) {
    const id = int(r[1]);
    if (!env.IMAGES) return err('Configure o R2 (IMAGES) para enviar fotos', 500);
    const pr = await DB.prepare('SELECT image FROM products WHERE id = ?').bind(id).first();
    if (!pr) return err('Produto não encontrado', 404);
    if (pr.image) await env.IMAGES.delete(pr.image.replace('/img/', ''));
    if (m === 'DELETE') {
      await DB.prepare('UPDATE products SET image = NULL WHERE id = ?').bind(id).run();
      invalidateMenu();
      return json({ ok: true });
    }
    if (m === 'PUT') {
      const type = request.headers.get('content-type') || '';
      if (!/^image\/(webp|jpeg|png)$/.test(type)) return err('Envie uma imagem JPG, PNG ou WebP');
      const buf = await request.arrayBuffer();
      if (buf.byteLength > 2_000_000) return err('Imagem acima de 2 MB');
      const key = `p${id}-${Date.now().toString(36)}.${type.split('/')[1]}`;
      await env.IMAGES.put(key, buf, { httpMetadata: { contentType: type } });
      await DB.prepare('UPDATE products SET image = ? WHERE id = ?').bind(`/img/${key}`, id).run();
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
  if (variants.length > 1 && variants.some((v) => !v.n)) throw new HttpError('Dê um nome para cada tamanho/opção de preço');
  let choice = null;
  if (b.choice && Array.isArray(b.choice.items)) {
    const items = b.choice.items.map((x) => str(x, 40)).filter(Boolean).slice(0, 12);
    if (items.length) choice = JSON.stringify({ label: str(b.choice.label, 30) || 'Opção', items });
  }
  return { category_id, name, description: str(b.description, 300), variants: JSON.stringify(variants), choice, available: b.available === false ? 0 : 1 };
}

async function image(env, key) {
  if (!env.IMAGES || !/^[a-z0-9.-]+$/i.test(key)) return new Response('Not found', { status: 404 });
  // Foto fica guardada no cache da borda da Cloudflare: o R2 é lido uma vez só
  const cacheKey = new Request(`https://img.cache/${key}`);
  const cache = caches.default;
  const hit = await cache.match(cacheKey);
  if (hit) return hit;
  const obj = await env.IMAGES.get(key);
  if (!obj) return new Response('Not found', { status: 404 });
  const res = new Response(obj.body, {
    headers: { 'content-type': obj.httpMetadata?.contentType || 'image/webp', 'cache-control': 'public, max-age=31536000, immutable' },
  });
  await cache.put(cacheKey, res.clone());
  return res;
}
