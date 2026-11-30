export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72;

// No look-alike characters (0/O, 1/l/I), since temporary passwords get read out or copied by hand.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

/** Cryptographically random temporary password. */
export function generatePassword(length = 12): string {
  const limit = 256 - (256 % ALPHABET.length); // rejection sampling: no modulo bias
  let out = "";
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < limit && out.length < length) out += ALPHABET[b % ALPHABET.length];
    }
  }
  return out;
}

/** Returns an error message in Portuguese, or null when the password is acceptable. */
export function validatePassword(value: string): string | null {
  if (value.length < MIN_PASSWORD_LENGTH)
    return `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  if (value.length > MAX_PASSWORD_LENGTH)
    return `A senha deve ter no máximo ${MAX_PASSWORD_LENGTH} caracteres.`;
  return null;
}
