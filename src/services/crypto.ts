/**
 * CopyManga AES Decryption Utility
 * Decrypts AES-128-CBC encrypted chapter catalogs and content payloads.
 */

export async function decryptAES<T = unknown>(
  ciphertextWithIv: string,
  keyStr = '0p0zzpvv.nmn.oop'
): Promise<T> {
  if (!ciphertextWithIv || ciphertextWithIv.length <= 16) {
    throw new Error('Invalid ciphertext format: too short');
  }

  const ivStr = ciphertextWithIv.substring(0, 16);
  const hexCipher = ciphertextWithIv.substring(16);
  if (hexCipher.length % 2 !== 0) {
    throw new Error('Invalid hex payload');
  }

  const ivBytes = new TextEncoder().encode(ivStr);
  const keyBytes = new TextEncoder().encode(keyStr);

  const cryptoKey = await globalThis.crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'AES-CBC' },
    false,
    ['decrypt']
  );

  const cipherBytes = new Uint8Array(hexCipher.length / 2);
  for (let i = 0; i < hexCipher.length; i += 2) {
    const byte = Number.parseInt(hexCipher.slice(i, i + 2), 16);
    if (Number.isNaN(byte)) throw new Error('Invalid hex payload');
    cipherBytes[i / 2] = byte;
  }

  const decryptedBuffer = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-CBC', iv: ivBytes },
    cryptoKey,
    cipherBytes
  );

  const decodedText = new TextDecoder('utf-8').decode(decryptedBuffer);
  return JSON.parse(decodedText) as T;
}
