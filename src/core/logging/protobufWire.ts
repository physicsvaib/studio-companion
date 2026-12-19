const enc = new TextEncoder();

export function varint(n: number | bigint): Uint8Array {
  let v = typeof n === 'bigint' ? n : BigInt(n);
  if (v < 0n) v = BigInt.asUintN(64, v);
  const out: number[] = [];
  while (v >= 0x80n) {
    out.push(Number(v & 0x7fn) | 0x80);
    v >>= 7n;
  }
  out.push(Number(v));
  return Uint8Array.from(out);
}

export function fixed64(val: bigint): Uint8Array {
  const buf = new ArrayBuffer(8);
  new DataView(buf).setBigUint64(0, BigInt.asUintN(64, val), true);
  return new Uint8Array(buf);
}

export function double64(val: number): Uint8Array {
  const buf = new ArrayBuffer(8);
  new DataView(buf).setFloat64(0, val, true);
  return new Uint8Array(buf);
}

export function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

export const tag = (field: number, wire: number): Uint8Array => varint((field << 3) | wire);

export const ld = (field: number, bytes: Uint8Array): Uint8Array =>
  bytes.length ? concatBytes([tag(field, 2), varint(bytes.length), bytes]) : new Uint8Array(0);

export const strField = (field: number, s: string): Uint8Array =>
  s ? ld(field, enc.encode(s)) : new Uint8Array(0);

export const encodeUtf8 = (s: string): Uint8Array => enc.encode(s);

export function hexBytes(hex: string, len: number): Uint8Array {
  const clean = hex.replace(/[^0-9a-f]/gi, '').padStart(len * 2, '0').slice(0, len * 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}
