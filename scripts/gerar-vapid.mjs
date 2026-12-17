// Gera as chaves das notificações push (VAPID). Rode uma vez:
//   node scripts/gerar-vapid.mjs
// e cadastre os dois valores como segredos no Cloudflare.
const { subtle } = globalThis.crypto;
const keys = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const jwk = await subtle.exportKey('jwk', keys.privateKey);
const raw = new Uint8Array(await subtle.exportKey('raw', keys.publicKey));
const pub = Buffer.from(raw).toString('base64url');
const priv = JSON.stringify({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d });

console.log('\nVAPID_PUBLIC_KEY=' + pub);
console.log("VAPID_PRIVATE_JWK='" + priv + "'\n");
console.log('Cadastre no Cloudflare:');
console.log(`  echo '${pub}' | npx wrangler secret put VAPID_PUBLIC_KEY`);
console.log(`  echo '${priv}' | npx wrangler secret put VAPID_PRIVATE_JWK\n`);
