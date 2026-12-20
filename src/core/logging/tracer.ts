import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes } from 'node:crypto';
import { formatJaegerUiTraces } from './jaegerFormatter';
import { logInfo, logWarn } from './logger';
import { encodeOtlpTraceRequest, OtlpSpanInput } from './otlpProtobuf';
import { ActiveSpan, buildOtlpSpanRecord, encodeSpanAttrs, SpanAttrValue, SpanContext } from './otlpSpanBuilder';
import { clearPendingSpans, drainPendingSpans, getRecentSpans, hasPendingSpans, pushPendingSpan, pushRecentSpan, requeuePendingSpans } from './spanBuffer';
import { groupSpansByProject, persistSpanToDisk, readPendingSpansFromDisk, StoredSpanEntry, writePendingSpansToDisk } from './spanStore';

export type { ActiveSpan, SpanAttrValue, SpanContext };
const spanStorage = new AsyncLocalStorage<SpanContext>();
let flushTimer: NodeJS.Timeout | undefined, configuredEnabled = true, lastWarnAt = 0;
let configuredEndpoint = 'http://localhost:6006/v1/traces', configuredProject = 'studio-companion';

function warnThrottled(msg: string, err?: unknown): void {
  const now = Date.now(); if (now - lastWarnAt < 30000) return;
  lastWarnAt = now; logWarn('Tracer', msg, err);
}

export function configureTracer(opts: { enabled?: boolean; endpoint?: string; projectName?: string }): void {
  if (typeof opts.enabled === 'boolean') configuredEnabled = opts.enabled;
  if (typeof opts.endpoint === 'string' && opts.endpoint.trim()) configuredEndpoint = opts.endpoint.trim();
  if (typeof opts.projectName === 'string' && opts.projectName.trim()) configuredProject = opts.projectName.trim();
  logInfo('Tracer', `configured enabled=${configuredEnabled} project=${configuredProject} endpoint=${configuredEndpoint}`);
  if (configuredEnabled && configuredEndpoint) scheduleFlush(2000);
}

export const getActiveSpanContext = (): SpanContext | undefined => spanStorage.getStore();
const nowNano = (): string => (BigInt(Date.now()) * 1_000_000n).toString();
export function buildOtlpPayload(spans: OtlpSpanInput[], serviceName = 'studio-companion'): Record<string, unknown> {
  return { resourceSpans: [{ resource: { attributes: [{ key: 'service.name', value: { stringValue: serviceName } }, { key: 'openinference.project.name', value: { stringValue: configuredProject } }] }, scopeSpans: [{ scope: { name: 'studio-companion.tracer', version: '1.0.0' }, spans }] }] };
}
export const buildRecentOtlpTracesJson = (serviceName = 'studio-companion'): Record<string, unknown> => buildOtlpPayload(getRecentSpans(), serviceName);
export function buildJaegerUiTracesJson(serviceName = 'studio-companion'): { data: unknown[]; spanCount: number } { return formatJaegerUiTraces(getRecentSpans(), serviceName); }

function scheduleFlush(delayMs = 1200): void {
  if (flushTimer || !configuredEnabled || !configuredEndpoint) return;
  flushTimer = setTimeout(() => { void flushTraces(); }, delayMs); flushTimer.unref?.();
}

async function sendProjectBatch(project: string, spans: OtlpSpanInput[]): Promise<boolean> {
  try {
    const res = await fetch(configuredEndpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/x-protobuf', 'x-project-name': project },
      body: Buffer.from(encodeOtlpTraceRequest(spans, 'studio-companion', project)), signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).slice(0, 200);
      warnThrottled(`Collector ${configuredEndpoint} returned ${res.status} project=${project}${detail ? ` body=${detail}` : ''}`);
      return false;
    }
    logInfo('Tracer', `exported ${spans.length} span(s) to ${configuredEndpoint} project=${project}`);
    return true;
  } catch (err) { warnThrottled(`Export failed to ${configuredEndpoint} project=${project}`, err); return false; }
}

export async function flushTraces(): Promise<void> {
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = undefined; }
  if (!configuredEnabled || !configuredEndpoint) { clearPendingSpans(); return; }
  const diskPending = readPendingSpansFromDisk();
  const memPending = hasPendingSpans() ? drainPendingSpans() : [];
  if (!diskPending.length && !memPending.length) return;
  const remainingDisk: StoredSpanEntry[] = [];
  if (diskPending.length) {
    for (const [project, spans] of groupSpansByProject(diskPending)) {
      if (!(await sendProjectBatch(project, spans))) remainingDisk.push(...spans.map((span) => ({ projectName: project, span })));
    }
    writePendingSpansToDisk(remainingDisk);
  } else if (memPending.length && !(await sendProjectBatch(configuredProject, memPending))) requeuePendingSpans(memPending);
  if (remainingDisk.length || hasPendingSpans()) scheduleFlush(15000);
}

export function startSpan(name: string, attrs?: Record<string, SpanAttrValue>, parentOverride?: SpanContext): ActiveSpan {
  const parent = parentOverride ?? spanStorage.getStore();
  const context: SpanContext = { traceId: parent?.traceId || randomBytes(16).toString('hex'), spanId: randomBytes(8).toString('hex') };
  const startNano = nowNano(), spanAttrs: Record<string, SpanAttrValue> = { ...(attrs || {}) }, events: OtlpSpanInput['events'] = [];
  let ended = false;
  return {
    context,
    setAttribute(key, value) { spanAttrs[key] = value; },
    addEvent(evName, evAttrs) { events.push({ timeUnixNano: nowNano(), name: evName, attributes: encodeSpanAttrs(evAttrs) }); },
    end(status = 'OK', errorMessage) {
      if (ended) return; ended = true;
      const span = buildOtlpSpanRecord({ traceId: context.traceId, spanId: context.spanId, parentSpanId: parent?.spanId, name, startNano, endNano: nowNano(), attrs: spanAttrs, events, status, errorMessage });
      pushRecentSpan(span); persistSpanToDisk(configuredProject, span);
      if (!configuredEnabled || !configuredEndpoint) return;
      pushPendingSpan(span); if (!parent) void flushTraces(); else scheduleFlush();
    },
  };
}

export async function withSpan<T>(name: string, attrs: Record<string, SpanAttrValue>, fn: (span: ActiveSpan) => Promise<T>): Promise<T> {
  const span = startSpan(name, attrs);
  try { const res = await spanStorage.run(span.context, () => fn(span)); span.end('OK'); return res; }
  catch (err) { span.end('ERROR', err instanceof Error ? err.message : String(err)); throw err; }
}
