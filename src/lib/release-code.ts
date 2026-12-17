// Release code helpers, shared by the buyer's browser, the rider app and the server.
// The secret is 32 random bytes. The QR holds it as hex; the text code is the same
// 32 bytes in Crockford base32 (52 characters, shown in groups of 4).
// It can't be shorter: anyone who knows the order's hash could otherwise guess it.

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function bytesToHex(b: Uint8Array): string {
  return "0x" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(h: string): Uint8Array {
  const s = h.replace(/^0x/i, "");
  if (!/^[0-9a-fA-F]*$/.test(s) || s.length % 2) throw new Error("not hex");
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function newSecret(): string {
  const b = new Uint8Array(32);
  globalThis.crypto.getRandomValues(b);
  return bytesToHex(b);
}

/** sha256 of the secret's bytes, as 0x-hex. Matches Fiber's hash_algorithm: sha256. */
export async function hashSecret(secretHex: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", hexToBytes(secretHex) as BufferSource);
  return bytesToHex(new Uint8Array(digest));
}

export function secretToText(secretHex: string): string {
  const bytes = hexToBytes(secretHex);
  let bits = 0, value = 0, out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out.match(/.{1,4}/g)!.join("-");
}

export function textToSecret(text: string): string {
  const clean = text
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) throw new Error("invalid character in code");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  if (out.length !== 32) throw new Error("code is the wrong length");
  return bytesToHex(Uint8Array.from(out));
}

/** Accepts what a rider scans or types: hex (QR) or the grouped text code. */
export function parseCode(input: string): string {
  const s = input.trim();
  if (/^(0x)?[0-9a-fA-F]{64}$/.test(s)) return s.startsWith("0x") ? s.toLowerCase() : "0x" + s.toLowerCase();
  return textToSecret(s);
}

/** The offline check the rider app runs: does this code belong to this order? */
export async function codeMatches(input: string, paymentHash: string): Promise<boolean> {
  try {
    return (await hashSecret(parseCode(input))).toLowerCase() === paymentHash.toLowerCase();
  } catch {
    return false;
  }
}
