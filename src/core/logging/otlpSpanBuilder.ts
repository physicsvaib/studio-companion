import { OtlpAttrInput, OtlpSpanInput } from './otlpProtobuf';

export type SpanAttrValue = string | number | boolean;
export interface SpanContext { traceId: string; spanId: string; }
export interface ActiveSpan {
  context: SpanContext;
  setAttribute(key: string, value: SpanAttrValue): void;
  addEvent(name: string, attrs?: Record<string, SpanAttrValue>): void;
  end(status?: 'OK' | 'ERROR', errorMessage?: string): void;
}

export function encodeSpanAttrs(attrs?: Record<string, SpanAttrValue>): OtlpAttrInput[] {
  if (!attrs) return [];
  return Object.entries(attrs).map(([key, val]) => {
    if (typeof val === 'boolean') return { key, value: { boolValue: val } };
    if (typeof val === 'number') {
      return Number.isInteger(val) ? { key, value: { intValue: String(val) } } : { key, value: { doubleValue: val } };
    }
    return { key, value: { stringValue: String(val).slice(0, 4000) } };
  });
}

export function buildOtlpSpanRecord(opts: {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  startNano: string;
  endNano: string;
  attrs: Record<string, SpanAttrValue>;
  events: OtlpSpanInput['events'];
  status: 'OK' | 'ERROR';
  errorMessage?: string;
}): OtlpSpanInput {
  return {
    traceId: opts.traceId,
    spanId: opts.spanId,
    ...(opts.parentSpanId ? { parentSpanId: opts.parentSpanId } : {}),
    name: opts.name,
    kind: 1,
    startTimeUnixNano: opts.startNano,
    endTimeUnixNano: opts.endNano,
    attributes: encodeSpanAttrs(opts.attrs),
    events: opts.events,
    status: { code: opts.status === 'ERROR' ? 2 : 1, ...(opts.errorMessage ? { message: opts.errorMessage.slice(0, 400) } : {}) },
  };
}
