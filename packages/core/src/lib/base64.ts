const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/**
 * Decodes standard or URL-safe base64 into a string. Platform-neutral (no `atob`).
 * Returns `undefined` for malformed input or bytes outside ASCII.
 */
export function decodeBase64Ascii(input: string): string | undefined {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  if (!/^[A-Za-z0-9+/]*$/.test(normalized) || normalized.length % 4 === 1) return undefined;

  let output = "";
  let buffer = 0;
  let bits = 0;
  for (const char of normalized) {
    buffer = ((buffer << 6) | ALPHABET.indexOf(char)) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      const byte = (buffer >> bits) & 0xff;
      if (byte > 0x7f) return undefined;
      output += String.fromCharCode(byte);
    }
  }
  return output;
}
