import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes } from 'node:crypto';
import { encodeOtlpTraceRequest } from './otlpProtobuf';

export interface SpanContext { traceId: string; spanId: string; }

export type SpanAttrValue = string | number | boolean;

export interface ActiveSpan {
  context: SpanContext;
  setAttribute(key: string, value: SpanAttrValue): void;
  addEvent(name: string, attrs?: Record<string, SpanAttrValue>): void;
  end(status?: 'OK' | 'ERROR', errorMessage?: string): void;
}

interface OtlpAttr { key: string; value: { stringValue?: string; intValue?: string; doubleValue?: number; boolValue?: boolean } }
interface OtlpSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  kind: number;
  startTimeUnixNano: string;
  endTimeUnixNano: string;
  attributes: OtlpAttr[];
  events: Array<{ timeUnixNano: string; name: string; attributes: OtlpAttr[] }>;
  status: { code: number; message?: string };
}

const spanStorage = new AsyncLocalStorage<SpanContext>();
const pendingSpans: OtlpSpan[] = [];
const recentSpans: OtlpSpan[] = [];
const MAX_RECENT_SPANS = 250;
let flushTimer: NodeJS.Timeout | undefined;
let configuredEnabled = true;
let configuredEndpoint = 'http://localhost:6006/v1/traces';

export function configureTracer(opts: { enabled?: boolean; endpoint?: string }): void {
  if (typeof opts.enabled === 'boolean') configuredEnabled = opts.enabled;
  if (typeof opts.endpoint === 'string' && opts.endpoint.trim()) configuredEndpoint = opts.endpoint.trim();
}

export function getActiveSpanContext(): SpanContext | undefined {
  return spanStorage.getStore();
}

const nowNano = (): string => (BigInt(Date.now()) * 1_000_000n).toString();

function encodeAttrs(attrs?: Record<string, SpanAttrValue>): OtlpAttr[] {
  if (!attrs) return [];
  return Object.entries(attrs).map(([key, val]) => {
    if (typeof val === 'boolean') return { key, value: { boolValue: val } };
    if (typeof val === 'number') return Number.isInteger(val) ? { key, value: { intValue: String(val) } } : { key, value: { doubleValue: val } };
    return { key, value: { stringValue: String(val).slice(0, 1000) } };
  });
}

export function buildOtlpPayload(spans: OtlpSpan[], serviceName = 'studio-companion'): Record<string, unknown> {
  return {
    resourceSpans: [{
      resource: { attributes: [{ key: 'service.name', value: { stringValue: serviceName } }] },
      scopeSpans: [{ scope: { name: 'studio-companion.tracer', version: '1.0.0' }, spans }],
    }],
  };
}

export function buildRecentOtlpTracesJson(serviceName = 'studio-companion'): Record<string, unknown> {
  return buildOtlpPayload([...recentSpans], serviceName);
}

function toJaegerTag(a: OtlpAttr) {
  if (a.value.boolValue !== undefined) return { key: a.key, type: 'bool', value: a.value.boolValue };
  if (a.value.intValue !== undefined) return { key: a.key, type: 'int64', value: Number(a.value.intValue) };
  if (a.value.doubleValue !== undefined) return { key: a.key, type: 'float64', value: a.value.doubleValue };
  return { key: a.key, type: 'string', value: a.value.stringValue ?? '' };
}

export function buildJaegerUiTracesJson(serviceName = 'studio-companion'): { data: unknown[]; spanCount: number } {
  const byTrace = new Map<string, OtlpSpan[]>();
  for (const s of recentSpans) {
    const arr = byTrace.get(s.traceId) ?? [];
    arr.push(s);
    byTrace.set(s.traceId, arr);
  }
  const data = Array.from(byTrace.entries()).map(([traceID, spans]) => ({
    traceID,
    spans: spans.map((s) => {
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
    }),
    processes: { p1: { serviceName, tags: [] } },
    warnings: null,
  }));
  return { data, spanCount: recentSpans.length };
}

export async function flushTraces(): Promise<void> {
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = undefined; }
  if (!configuredEnabled || !configuredEndpoint || pendingSpans.length === 0) {
    pendingSpans.length = 0;
    return;
  }
  const batch = pendingSpans.splice(0, pendingSpans.length);
  try {
    const res = await fetch(configuredEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-protobuf' },
      body: encodeOtlpTraceRequest(batch),
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) console.warn(`[Tracer] Collector ${configuredEndpoint} returned ${res.status}`);
  } catch { /* Trace collector may not be running */ }
}

function scheduleFlush(): void {
  if (flushTimer || !configuredEnabled || !configuredEndpoint) return;
  flushTimer = setTimeout(() => { void flushTraces(); }, 1200);
  flushTimer.unref?.();
}

export function startSpan(name: string, attrs?: Record<string, SpanAttrValue>, parentOverride?: SpanContext): ActiveSpan {
  const parent = parentOverride ?? spanStorage.getStore();
  const context: SpanContext = { traceId: parent?.traceId || randomBytes(16).toString('hex'), spanId: randomBytes(8).toString('hex') };
  const startNano = nowNano();
  const spanAttrs: Record<string, SpanAttrValue> = { ...(attrs || {}) };
  const events: OtlpSpan['events'] = [];
  let ended = false;
  return {
    context,
    setAttribute(key, value) { spanAttrs[key] = value; },
    addEvent(evName, evAttrs) { events.push({ timeUnixNano: nowNano(), name: evName, attributes: encodeAttrs(evAttrs) }); },
    end(status = 'OK', errorMessage) {
      if (ended) return;
      ended = true;
      const span: OtlpSpan = {
        traceId: context.traceId, spanId: context.spanId, ...(parent?.spanId ? { parentSpanId: parent.spanId } : {}),
        name, kind: 1, startTimeUnixNano: startNano, endTimeUnixNano: nowNano(),
        attributes: encodeAttrs(spanAttrs), events,
        status: { code: status === 'ERROR' ? 2 : 1, ...(errorMessage ? { message: errorMessage.slice(0, 400) } : {}) },
      };
      recentSpans.push(span);
      if (recentSpans.length > MAX_RECENT_SPANS) recentSpans.shift();
      if (!configuredEnabled || !configuredEndpoint) return;
      pendingSpans.push(span);
      if (!parent) void flushTraces();
      else scheduleFlush();
    },
  };
}

export async function withSpan<T>(name: string, attrs: Record<string, SpanAttrValue>, fn: (span: ActiveSpan) => Promise<T>): Promise<T> {
  const span = startSpan(name, attrs);
  try {
    const res = await spanStorage.run(span.context, () => fn(span));
    span.end('OK');
    return res;
  } catch (err) {
    span.end('ERROR', err instanceof Error ? err.message : String(err));
    throw err;
  }
}
