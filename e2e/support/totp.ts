import { createHmac } from 'node:crypto';

/** Código TOTP (RFC 6238: SHA-1, 30 s, 6 dígitos) a partir do segredo em base32, para os e2e contra a API real. */
export function totp(secretBase32: string, now = Date.now()): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = secretBase32.replace(/[\s=]/g, '').toUpperCase();
  let bits = '';
  for (const char of clean) {
    const index = alphabet.indexOf(char);
    if (index < 0) throw new Error('segredo TOTP fora do base32');
    bits += index.toString(2).padStart(5, '0');
  }
  const key = Buffer.from(bits.match(/.{8}/g)?.map((byte) => parseInt(byte, 2)) ?? []);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 1000 / 30)));
  const hmac = createHmac('sha1', key).update(counter).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, '0');
}

/** Último passo de 30 s usado por segredo neste processo (a API recusa um passo já aceito: proteção contra replay). */
const usedSteps = new Map<string, number>();

/**
 * Código de um passo ainda não usado neste processo: se o passo atual já foi usado, espera o próximo. Contra a API real
 * os testes rodam num único processo (`workers: 1`), então várias entradas da mesma conta nunca repetem o código.
 */
export async function freshTotp(secretBase32: string): Promise<string> {
  const step = () => Math.floor(Date.now() / 30_000);
  const last = usedSteps.get(secretBase32);
  if (last !== undefined && step() <= last) {
    await new Promise((resolve) => setTimeout(resolve, (last + 1) * 30_000 - Date.now() + 1_000));
  }
  usedSteps.set(secretBase32, step());
  return totp(secretBase32);
}
