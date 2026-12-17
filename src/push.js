// Web Push (RFC 8291 aes128gcm + VAPID RFC 8292) usando apenas WebCrypto.
import { b64u } from './util.js';

const enc = new TextEncoder();
let vapidKeyCache = null;

function concat(...arrays) {
  const len = arrays.reduce((n, a) => n + a.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const a of arrays) {
    out.set(a, o);
    o += a.length;
  }
  return out;
}

async function hkdf(salt, ikm, info, bytes) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}

export async function encryptPayload(payload, p256dhB64, authB64) {
  const uaPublic = b64u.dec(p256dhB64);
  const authSecret = b64u.dec(authB64);
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const asKeys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', asKeys.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asKeys.privateKey, 256));

  const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, shared, keyInfo, 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);

  const plain = concat(enc.encode(payload), new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, plain));

  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, cipher);
}

async function vapidKey(env) {
  if (vapidKeyCache) return vapidKeyCache;
  const jwk = JSON.parse(env.VAPID_PRIVATE_JWK);
  vapidKeyCache = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return vapidKeyCache;
}

export { chavePublica };

async function vapidAuth(env, endpoint) {
  const aud = new URL(endpoint).origin;
  const header = b64u.enc(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u.enc(
    enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT || 'mailto:admin@example.com' }))
  );
  const unsigned = `${header}.${claims}`;
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await vapidKey(env), enc.encode(unsigned));
  return `vapid t=${unsigned}.${b64u.enc(sig)}, k=${chavePublica(env)}`;
}

const chavePublica = (env) => env.VAPID_PUBLIC_KEY || env.VAPID_CHAVE_PUBLICA;

export function pushEnabled(env) {
  return Boolean(chavePublica(env) && env.VAPID_PRIVATE_JWK);
}

/**
 * Envia a notificação para todos os aparelhos dos usuários indicados.
 * Devolve o resultado de cada aparelho (usado no botão "Testar notificação").
 */
export async function pushToUsers(env, db, userIds, message) {
  if (!pushEnabled(env) || !userIds.length) return [];
  const subs = await db.sql`select id, endpoint, p256dh, auth from push_inscricoes where usuario_id in ${db.sql(userIds)}`;
  const payload = JSON.stringify(message);
  const dead = [];
  const results = await Promise.all(
    subs.map(async (s) => {
      const host = new URL(s.endpoint).host;
      try {
        const body = await encryptPayload(payload, s.p256dh, s.auth);
        const res = await fetch(s.endpoint, {
          method: 'POST',
          headers: {
            Authorization: await vapidAuth(env, s.endpoint),
            'Content-Encoding': 'aes128gcm',
            'Content-Type': 'application/octet-stream',
            TTL: '3600',
            Urgency: 'high',
          },
          body,
        });
        if (res.status === 404 || res.status === 410) dead.push(s.id);
        const detail = res.ok ? '' : (await res.text()).slice(0, 200);
        if (!res.ok) console.log('push recusado', host, res.status, detail);
        return { host, status: res.status, ok: res.ok, detail };
      } catch (e) {
        console.log('push falhou', host, e?.message);
        return { host, status: 0, ok: false, detail: e?.message || 'erro' };
      }
    })
  );
  if (dead.length) await db.sql`delete from push_inscricoes where id in ${db.sql(dead)}`;
  return results;
}
