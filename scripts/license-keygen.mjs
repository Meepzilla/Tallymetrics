// Makes the license server's signing key pair (ECDSA P-256). Run once, on your own computer:
//
//   node scripts/license-keygen.mjs
//
// It prints two keys:
// - the PRIVATE key: give it to the Worker as a secret and keep a copy in a password manager. Never commit it.
//     npx wrangler secret put LICENSE_SIGNING_KEY    (paste the private key line when asked)
// - the PUBLIC key: paste it into LICENSE_PUBLIC_KEY in src/lib/licensing/config.ts and commit that.
//
// A new key pair invalidates every token already issued, so devices must go online to refresh. Only make a new one
// if the private key is lost or leaked.

const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const priv = await crypto.subtle.exportKey('jwk', privateKey);
const pub = await crypto.subtle.exportKey('jwk', publicKey);

console.log('PRIVATE key (Worker secret LICENSE_SIGNING_KEY; keep it secret):');
console.log(JSON.stringify({ kty: priv.kty, crv: priv.crv, x: priv.x, y: priv.y, d: priv.d }));
console.log('');
console.log('PUBLIC key (LICENSE_PUBLIC_KEY in src/lib/licensing/config.ts):');
console.log(JSON.stringify({ kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y }));
