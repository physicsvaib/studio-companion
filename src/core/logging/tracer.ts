import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes } from 'node:crypto';
import { formatJaegerUiTraces } from './jaegerFormatter';
import { encodeOtlpTraceRequest, OtlpSpanInput } from './otlpProtobuf';
import { ActiveSpan, buildOtlpSpanRecord, encodeSpanAttrs, SpanAttrValue, SpanContext } from './otlpSpanBuilder';
import { clearPendingSpans, drainPendingSpans, getRecentSpans, hasPendingSpans, pushPendingSpan, pushRecentSpan, requeuePendingSpans } from './spanBuffer';

export type { ActiveSpan, SpanAttrValue, SpanContext };

const spanStorage = new AsyncLocalStorage<SpanContext>();
let flushTimer: NodeJS.Timeout | undefined;
let configuredEnabled = true;
let configuredEndpoint = 'http://localhost:6006/v1/traces';
let configuredProject = 'studio-companion';

export function configureTracer(opts: { enabled?: boolean; endpoint?: string; projectName?: string }): void {
  if (typeof opts.enabled === 'boolean') configuredEnabled = opts.enabled;
  if (typeof opts.endpoint === 'string' && opts.endpoint.trim()) configuredEndpoint = opts.endpoint.trim();
  if (typeof opts.projectName === 'string' && opts.projectName.trim()) configuredProject = opts.projectName.trim();
}

export const getActiveSpanContext = (): SpanContext | undefined => spanStorage.getStore();
const nowNano = (): string => (BigInt(Date.now()) * 1_000_000n).toString();

export function buildOtlpPayload(spans: OtlpSpanInput[], serviceName = 'studio-companion'): Record<string, unknown> {
  return {
    resourceSpans: [{
      resource: { attributes: [{ key: 'service.name', value: { stringValue: serviceName } }, { key: 'openinference.project.name', value: { stringValue: configuredProject } }] },
      scopeSpans: [{ scope: { name: 'studio-companion.tracer', version: '1.0.0' }, spans }],
    }],
  };
}

export const buildRecentOtlpTracesJson = (serviceName = 'studio-companion'): Record<string, unknown> => buildOtlpPayload(getRecentSpans(), serviceName);
export function buildJaegerUiTracesJson(serviceName = 'studio-companion'): { data: unknown[]; spanCount: number } { return formatJaegerUiTraces(getRecentSpans(), serviceName); }

function scheduleFlush(delayMs = 1200): void {
  if (flushTimer || !configuredEnabled || !configuredEndpoint) return;
  flushTimer = setTimeout(() => { void flushTraces(); }, delayMs);
  flushTimer.unref?.();
}

export async function flushTraces(): Promise<void> {
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = undefined; }
  if (!configuredEnabled || !configuredEndpoint || !hasPendingSpans()) { clearPendingSpans(); return; }
  const batch = drainPendingSpans();
  try {
    const res = await fetch(configuredEndpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/x-protobuf' },
      body: encodeOtlpTraceRequest(batch, 'studio-companion', configuredProject), signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) { requeuePendingSpans(batch); console.warn(`[Tracer] Collector ${configuredEndpoint} returned ${res.status}`); scheduleFlush(15000); }
  } catch { requeuePendingSpans(batch); scheduleFlush(15000); }
}

export function startSpan(name: string, attrs?: Record<string, SpanAttrValue>, parentOverride?: SpanContext): ActiveSpan {
  const parent = parentOverride ?? spanStorage.getStore();
  const context: SpanContext = { traceId: parent?.traceId || randomBytes(16).toString('hex'), spanId: randomBytes(8).toString('hex') };
  const startNano = nowNano();
  const spanAttrs: Record<string, SpanAttrValue> = { ...(attrs || {}) };
  const events: OtlpSpanInput['events'] = [];
  let ended = false;
  return {
    context,
    setAttribute(key, value) { spanAttrs[key] = value; },
    addEvent(evName, evAttrs) { events.push({ timeUnixNano: nowNano(), name: evName, attributes: encodeSpanAttrs(evAttrs) }); },
    end(status = 'OK', errorMessage) {
      if (ended) return;
      ended = true;
      const span = buildOtlpSpanRecord({
        traceId: context.traceId, spanId: context.spanId, parentSpanId: parent?.spanId,
        name, startNano, endNano: nowNano(), attrs: spanAttrs, events, status, errorMessage,
      });
      pushRecentSpan(span);
      if (!configuredEnabled || !configuredEndpoint) return;
      pushPendingSpan(span);
      if (!parent) void flushTraces(); else scheduleFlush();
    },
  };
}

export async function withSpan<T>(name: string, attrs: Record<string, SpanAttrValue>, fn: (span: ActiveSpan) => Promise<T>): Promise<T> {
  const span = startSpan(name, attrs);
  try { const res = await spanStorage.run(span.context, () => fn(span)); span.end('OK'); return res; }
  catch (err) { span.end('ERROR', err instanceof Error ? err.message : String(err)); throw err; }
}
