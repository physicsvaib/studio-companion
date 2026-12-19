import { OtlpAttrInput, OtlpSpanInput } from './otlpProtobuf';

function toJaegerTag(a: OtlpAttrInput) {
  if (a.value.boolValue !== undefined) return { key: a.key, type: 'bool', value: a.value.boolValue };
  if (a.value.intValue !== undefined) return { key: a.key, type: 'int64', value: Number(a.value.intValue) };
  if (a.value.doubleValue !== undefined) return { key: a.key, type: 'float64', value: a.value.doubleValue };
  return { key: a.key, type: 'string', value: a.value.stringValue ?? '' };
}

function formatJaegerSpan(traceID: string, s: OtlpSpanInput) {
  const startUs = Math.floor(Number(BigInt(s.startTimeUnixNano) / 1000n));
  const endUs = Math.floor(Number(BigInt(s.endTimeUnixNano) / 1000n));
  const tags = s.attributes.map(toJaegerTag);
  if (s.status.code === 2) tags.push({ key: 'error', type: 'bool', value: true });
  if (s.status.message) tags.push({ key: 'error.message', type: 'string', value: s.status.message });
  return {
    traceID,
    spanID: s.spanId,
    operationName: s.name,
    references: s.parentSpanId ? [{ refType: 'CHILD_OF', traceID, spanID: s.parentSpanId }] : [],
    startTime: startUs,
    duration: Math.max(1, endUs - startUs),
    tags,
    logs: s.events.map((ev) => ({
      timestamp: Math.floor(Number(BigInt(ev.timeUnixNano) / 1000n)),
      fields: [{ key: 'event', type: 'string', value: ev.name }, ...ev.attributes.map(toJaegerTag)],
    })),
    processID: 'p1',
    warnings: null,
  };
}

export function formatJaegerUiTraces(
  spans: OtlpSpanInput[],
  serviceName = 'studio-companion',
): { data: unknown[]; spanCount: number } {
  const byTrace = new Map<string, OtlpSpanInput[]>();
  for (const s of spans) {
    const arr = byTrace.get(s.traceId) ?? [];
    arr.push(s);
    byTrace.set(s.traceId, arr);
  }
  const data = Array.from(byTrace.entries()).map(([traceID, traceSpans]) => ({
    traceID,
    spans: traceSpans.map((s) => formatJaegerSpan(traceID, s)),
    processes: { p1: { serviceName, tags: [] } },
    warnings: null,
  }));
  return { data, spanCount: spans.length };
}
