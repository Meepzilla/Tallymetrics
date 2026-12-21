// License keys as people type them: "TM-" and 16 characters in four groups, from Crockford's base32 alphabet (no I,
// L, O or U, so a key read aloud or copied by hand isn't mistyped). 16 characters carry 80 random bits, far too many
// to guess.
//
// No imports: the license server (worker/licensing/) uses this file too.

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const GROUPS = 4;
const GROUP_LENGTH = 4;

/**
 * A typed key in its standard form ("TM-ABCD-EFGH-JKMN-PQRS"), or null if it can't be one. Case, spaces and dashes
 * don't matter, and the letters people confuse with digits are read as those digits (I and L as 1, O as 0).
 */
export function normalizeLicenseKey(input: string): string | null {
  let text = input.toUpperCase().replace(/[\s-]/g, '');
  // The "TM" prefix is dropped only when it is a prefix (18 characters), never from a bare 16-character key that
  // happens to start with T and M (about 1 key in 1,000).
  if (text.length === 2 + GROUPS * GROUP_LENGTH && text.startsWith('TM')) text = text.slice(2);
  text = text.replace(/[IL]/g, '1').replace(/O/g, '0');
  if (text.length !== GROUPS * GROUP_LENGTH) return null;
  for (const ch of text) if (!ALPHABET.includes(ch)) return null;
  const groups: string[] = [];
  for (let i = 0; i < GROUPS; i++) groups.push(text.slice(i * GROUP_LENGTH, (i + 1) * GROUP_LENGTH));
  return `TM-${groups.join('-')}`;
}

/** A key in standard form made from random bytes (the first 10 bytes are used: 80 bits, 16 characters). */
export function licenseKeyFromBytes(bytes: Uint8Array): string {
  if (bytes.length < 10) throw new Error('A license key needs 10 random bytes');
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes.subarray(0, 10)) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
  }
  // Not through the normalizer, which would read a leading "TM" in the body as the prefix.
  return `TM-${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8, 12)}-${out.slice(12, 16)}`;
}

/** The key with all but its last group hidden, for showing on screen. */
export const maskLicenseKey = (key: string) => key.replace(/^TM-(\w{4})-(\w{4})-(\w{4})-/, 'TM-••••-••••-••••-');
