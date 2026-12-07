// Tarayıcıda uçtan uca şifreleme: ECDH P-256 -> HKDF-SHA256 -> AES-256-GCM.
// Uygulamanın açık anahtarı bağlantının "#" kısmında gelir; bu kısım sunucuya HİÇ gönderilmez.

const enc = new TextEncoder();

export function b64uToBytes(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToB64u(buf) {
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function encryptPayload(cryptoApi, idB64u, appPubB64u, obj) {
  const idBytes = b64uToBytes(idB64u);
  const appPubRaw = b64uToBytes(appPubB64u);
  if (idBytes.length !== 16 || appPubRaw.length !== 65 || appPubRaw[0] !== 4) throw new Error('bad-link');
  const s = cryptoApi.subtle;
  const appPub = await s.importKey('raw', appPubRaw, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const eph = await s.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const bits = await s.deriveBits({ name: 'ECDH', public: appPub }, eph.privateKey, 256);
  const hk = await s.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  const key = await s.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: idBytes, info: enc.encode('gx-pair-v1') },
    hk,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  const iv = cryptoApi.getRandomValues(new Uint8Array(12));
  const ct = await s.encrypt(
    { name: 'AES-GCM', iv, additionalData: idBytes, tagLength: 128 },
    key,
    enc.encode(JSON.stringify(obj))
  );
  const pk = await s.exportKey('raw', eph.publicKey);
  return { pk: bytesToB64u(pk), iv: bytesToB64u(iv), ct: bytesToB64u(ct) };
}
