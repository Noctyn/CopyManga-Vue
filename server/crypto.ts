/** AES-128-CBC decoding via WebCrypto (works in Node 18+ and Cloudflare Workers). */

const DEFAULT_KEY = '0p0zzpvv.nmn.oop';

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) throw new Error('Invalid hex payload');
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) throw new Error('Invalid hex payload');
    bytes[i] = byte;
  }
  return bytes;
}

/**
 * The upstream payload is `iv(16 chars) + hex(ciphertext)`.
 */
export async function decryptPayload<T>(payload: string, keyStr = DEFAULT_KEY): Promise<T> {
  if (!payload || payload.length <= 16) throw new Error('Ciphertext too short');

  const iv = new TextEncoder().encode(payload.slice(0, 16));
  const cipher = hexToBytes(payload.slice(16));

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(keyStr),
    { name: 'AES-CBC' },
    false,
    ['decrypt']
  );

  const plain = await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, key, cipher);
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}
