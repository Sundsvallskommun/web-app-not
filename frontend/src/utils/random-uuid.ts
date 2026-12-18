const VERSION_4 = 0x40;
const VARIANT_RFC_4122 = 0x80;

/**
 * A random (version 4) UUID. `crypto.randomUUID()` exists only in secure contexts (https and localhost), and NOT is also
 * served over plain http, as at http://dev.test; `crypto.getRandomValues()` works everywhere.
 */
export const randomUuid = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | VERSION_4;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | VARIANT_RFC_4122;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
};
