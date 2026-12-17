import { b64u, randomToken, sha256, now, HttpError } from './util.js';

const ITER = 100000; // limite máximo do PBKDF2 nos Workers
const SESSION_DAYS = 30;
const sessionCache = new Map(); // cache curto em memória do isolate

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await pbkdf2(password, salt);
  return `pbkdf2$${ITER}$${b64u.enc(salt)}$${b64u.enc(bits)}`;
}

export async function verifyPassword(password, stored) {
  const [, iter, salt, hash] = String(stored).split('$');
  const bits = await pbkdf2(password, b64u.dec(salt), Number(iter));
  const a = b64u.enc(bits);
  if (a.length !== hash.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

async function pbkdf2(password, salt, iter = ITER) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256);
}

export async function createSession(env, userId) {
  const token = randomToken(32);
  const expires = now() + SESSION_DAYS * 86400;
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), userId, expires)
    .run();
  return {
    token,
    cookie: `sid=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`,
  };
}

export function readCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

export async function getUser(request, env) {
  const token = readCookie(request, 'sid');
  if (!token) return null;
  const hit = sessionCache.get(token);
  if (hit && hit.until > Date.now()) return hit.user;
  const user = await env.DB.prepare(
    `SELECT u.id, u.name, u.username, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`
  )
    .bind(await sha256(token), now())
    .first();
  if (sessionCache.size > 2000) sessionCache.clear();
  sessionCache.set(token, { user, until: Date.now() + 30_000 });
  return user;
}

export async function destroySession(request, env) {
  const token = readCookie(request, 'sid');
  if (!token) return;
  sessionCache.delete(token);
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
}

export function forgetUserSessions() {
  sessionCache.clear();
}

export async function requireUser(request, env, role) {
  const user = await getUser(request, env);
  if (!user) throw new HttpError('Faça login para continuar', 401);
  if (role && user.role !== role) throw new HttpError('Acesso restrito ao administrador', 403);
  return user;
}
