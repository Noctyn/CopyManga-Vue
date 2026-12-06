import { describe, expect, it } from 'vitest';
import { decryptPayload } from '../server/crypto.ts';
import { decryptAES } from '../src/services/crypto';

async function encryptAES(data: unknown, keyStr = '0p0zzpvv.nmn.oop', ivStr = '1234567890abcdef'): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(keyStr),
    { name: 'AES-CBC' },
    false,
    ['encrypt']
  );
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-CBC', iv: new TextEncoder().encode(ivStr) },
    key,
    new TextEncoder().encode(JSON.stringify(data))
  );
  const hex = Array.from(new Uint8Array(cipher))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${ivStr}${hex}`;
}

describe('AES-128-CBC WebCrypto decryption', () => {
  it('decrypts server and client payloads consistently', async () => {
    const sample = { groups: { default: { count: 1, chapters: [{ id: 'u1', name: '第1话' }] } } };
    const encrypted = await encryptAES(sample);

    const serverOut = await decryptPayload<typeof sample>(encrypted);
    const clientOut = await decryptAES<typeof sample>(encrypted);

    expect(serverOut).toEqual(sample);
    expect(clientOut).toEqual(sample);
  });

  it('rejects malformed or short ciphertexts', async () => {
    await expect(decryptPayload('short')).rejects.toThrow();
    await expect(decryptAES('short')).rejects.toThrow();
    await expect(decryptPayload('1234567890abcdef123')).rejects.toThrow();
    await expect(decryptAES('1234567890abcdefzzzz')).rejects.toThrow();
  });
});
