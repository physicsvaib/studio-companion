export interface OtlpAttrInput {
  key: string;
  value: { stringValue?: string; intValue?: string; doubleValue?: number; boolValue?: boolean };
}

export interface OtlpSpanInput {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  kind: number;
  startTimeUnixNano: string;
  endTimeUnixNano: string;
  attributes: OtlpAttrInput[];
  events: Array<{ timeUnixNano: string; name: string; attributes: OtlpAttrInput[] }>;
  status: { code: number; message?: string };
}

const enc = new TextEncoder();

function varint(n: number | bigint): Uint8Array {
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

function fixed64(val: bigint): Uint8Array {
  const buf = new ArrayBuffer(8);
  new DataView(buf).setBigUint64(0, BigInt.asUintN(64, val), true);
  return new Uint8Array(buf);
}

function double64(val: number): Uint8Array {
  const buf = new ArrayBuffer(8);
  new DataView(buf).setFloat64(0, val, true);
  return new Uint8Array(buf);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

const tag = (field: number, wire: number) => varint((field << 3) | wire);
const ld = (field: number, bytes: Uint8Array) => bytes.length ? concat([tag(field, 2), varint(bytes.length), bytes]) : new Uint8Array(0);
const strField = (field: number, s: string) => s ? ld(field, enc.encode(s)) : new Uint8Array(0);

function hexBytes(hex: string, len: number): Uint8Array {
  const clean = hex.replace(/[^0-9a-f]/gi, '').padStart(len * 2, '0').slice(0, len * 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function encodeAttr(a: OtlpAttrInput): Uint8Array {
  let anyVal = new Uint8Array(0);
  if (a.value.stringValue !== undefined) anyVal = ld(1, enc.encode(a.value.stringValue));
  else if (a.value.boolValue !== undefined) anyVal = concat([tag(2, 0), varint(a.value.boolValue ? 1 : 0)]);
  else if (a.value.intValue !== undefined) anyVal = concat([tag(3, 0), varint(BigInt(a.value.intValue))]);
  else if (a.value.doubleValue !== undefined) anyVal = concat([tag(4, 1), double64(a.value.doubleValue)]);
  return concat([strField(1, a.key), ld(2, anyVal)]);
}

function encodeSpan(s: OtlpSpanInput): Uint8Array {
  const parts: Uint8Array[] = [
    ld(1, hexBytes(s.traceId, 16)),
    ld(2, hexBytes(s.spanId, 8)),
    ...(s.parentSpanId ? [ld(4, hexBytes(s.parentSpanId, 8))] : []),
    strField(5, s.name),
    concat([tag(6, 0), varint(s.kind || 1)]),
    concat([tag(7, 1), fixed64(BigInt(s.startTimeUnixNano))]),
    concat([tag(8, 1), fixed64(BigInt(s.endTimeUnixNano))]),
    ...s.attributes.map((a) => ld(9, encodeAttr(a))),
    ...s.events.map((ev) => ld(11, concat([
      concat([tag(1, 1), fixed64(BigInt(ev.timeUnixNano))]),
      strField(2, ev.name),
      ...ev.attributes.map((a) => ld(3, encodeAttr(a))),
    ]))),
    ld(15, concat([
      ...(s.status.message ? [strField(2, s.status.message)] : []),
      concat([tag(3, 0), varint(s.status.code)]),
    ])),
  ];
  return concat(parts);
}

export function encodeOtlpTraceRequest(spans: OtlpSpanInput[], serviceName = 'studio-companion'): Uint8Array {
  const resource = ld(1, encodeAttr({ key: 'service.name', value: { stringValue: serviceName } }));
  const scope = concat([strField(1, 'studio-companion.tracer'), strField(2, '1.0.0')]);
  const scopeSpans = concat([ld(1, scope), ...spans.map((s) => ld(2, encodeSpan(s)))]);
  const resourceSpans = concat([ld(1, resource), ld(2, scopeSpans)]);
  return ld(1, resourceSpans);
}
