import { b64u, randomToken, sha256, HttpError } from './util.js';

const ITER = 100000; // limite máximo do PBKDF2 nos Workers
const SESSION_DAYS = 30;
const sessionCache = new Map(); // cache curto em memória do servidor

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await pbkdf2(password, salt);
  return `pbkdf2$${ITER}$${b64u.enc(salt)}$${b64u.enc(bits)}`;
}

export async function verifyPassword(password, stored) {
  const [, iter, salt, hash] = String(stored).split('$');
  if (!hash) return false;
  const a = b64u.enc(await pbkdf2(password, b64u.dec(salt), Number(iter)));
  if (a.length !== hash.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

async function pbkdf2(password, salt, iter = ITER) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256);
}

/** Cookie só com "Secure" em HTTPS, para o login também funcionar em testes na rede local. */
export function sessionCookie(request, token, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? ' Secure;' : '';
  return `sid=${token}; Path=/; HttpOnly;${secure} SameSite=Lax; Max-Age=${maxAge}`;
}

export async function createSession(sql, request, userId) {
  const token = randomToken(32);
  await sql`insert into sessoes (token_hash, usuario_id, expira_em)
            values (${await sha256(token)}, ${userId}, now() + ${SESSION_DAYS + ' days'}::interval)`;
  return sessionCookie(request, token, SESSION_DAYS * 86400);
}

export function readCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

export async function getUser(request, db) {
  const token = readCookie(request, 'sid');
  if (!token) return null;
  const hit = sessionCache.get(token);
  if (hit && hit.until > Date.now()) return hit.user;
  const [user] = await db.sql`
    select u.id, u.nome as name, u.usuario as username, u.papel as role
    from sessoes s join usuarios u on u.id = s.usuario_id
    where s.token_hash = ${await sha256(token)} and s.expira_em > now() and u.ativo`;
  if (sessionCache.size > 2000) sessionCache.clear();
  sessionCache.set(token, { user: user || null, until: Date.now() + 30_000 });
  return user || null;
}

export async function destroySession(request, db) {
  const token = readCookie(request, 'sid');
  if (!token) return;
  sessionCache.delete(token);
  await db.sql`delete from sessoes where token_hash = ${await sha256(token)}`;
}

export function forgetUserSessions() {
  sessionCache.clear();
}

export async function requireUser(request, db) {
  const user = await getUser(request, db);
  if (!user) throw new HttpError('Faça login para continuar', 401);
  return user;
}
