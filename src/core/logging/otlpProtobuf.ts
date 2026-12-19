import { concatBytes, double64, encodeUtf8, fixed64, hexBytes, ld, strField, tag, varint } from './protobufWire';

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

function encodeAttr(a: OtlpAttrInput): Uint8Array {
  let anyVal = new Uint8Array(0);
  if (a.value.stringValue !== undefined) anyVal = ld(1, encodeUtf8(a.value.stringValue));
  else if (a.value.boolValue !== undefined) anyVal = concatBytes([tag(2, 0), varint(a.value.boolValue ? 1 : 0)]);
  else if (a.value.intValue !== undefined) anyVal = concatBytes([tag(3, 0), varint(BigInt(a.value.intValue))]);
  else if (a.value.doubleValue !== undefined) anyVal = concatBytes([tag(4, 1), double64(a.value.doubleValue)]);
  return concatBytes([strField(1, a.key), ld(2, anyVal)]);
}

function encodeSpan(s: OtlpSpanInput): Uint8Array {
  const parts: Uint8Array[] = [
    ld(1, hexBytes(s.traceId, 16)),
    ld(2, hexBytes(s.spanId, 8)),
    ...(s.parentSpanId ? [ld(4, hexBytes(s.parentSpanId, 8))] : []),
    strField(5, s.name),
    concatBytes([tag(6, 0), varint(s.kind || 1)]),
    concatBytes([tag(7, 1), fixed64(BigInt(s.startTimeUnixNano))]),
    concatBytes([tag(8, 1), fixed64(BigInt(s.endTimeUnixNano))]),
    ...s.attributes.map((a) => ld(9, encodeAttr(a))),
    ...s.events.map((ev) => ld(11, concatBytes([
      concatBytes([tag(1, 1), fixed64(BigInt(ev.timeUnixNano))]),
      strField(2, ev.name),
      ...ev.attributes.map((a) => ld(3, encodeAttr(a))),
    ]))),
    ld(15, concatBytes([
      ...(s.status.message ? [strField(2, s.status.message)] : []),
      concatBytes([tag(3, 0), varint(s.status.code)]),
    ])),
  ];
  return concatBytes(parts);
}

export function encodeOtlpTraceRequest(spans: OtlpSpanInput[], serviceName = 'studio-companion', projectName?: string): Uint8Array {
  const resAttrs: OtlpAttrInput[] = [{ key: 'service.name', value: { stringValue: serviceName } }];
  if (projectName) resAttrs.push({ key: 'openinference.project.name', value: { stringValue: projectName } });
  const resource = concatBytes(resAttrs.map((a) => ld(1, encodeAttr(a))));
  const scope = concatBytes([strField(1, 'studio-companion.tracer'), strField(2, '1.0.0')]);
  const scopeSpans = concatBytes([ld(1, scope), ...spans.map((s) => ld(2, encodeSpan(s)))]);
  const resourceSpans = concatBytes([ld(1, resource), ld(2, scopeSpans)]);
  return ld(1, resourceSpans);
}
