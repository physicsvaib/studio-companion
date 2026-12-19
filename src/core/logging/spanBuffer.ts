import { OtlpSpanInput } from './otlpProtobuf';

const pendingSpans: OtlpSpanInput[] = [];
const recentSpans: OtlpSpanInput[] = [];
const MAX_RECENT_SPANS = 250;

export function pushRecentSpan(span: OtlpSpanInput): void {
  recentSpans.push(span);
  if (recentSpans.length > MAX_RECENT_SPANS) recentSpans.shift();
}

export function pushPendingSpan(span: OtlpSpanInput): void {
  pendingSpans.push(span);
}

export function drainPendingSpans(): OtlpSpanInput[] {
  return pendingSpans.splice(0, pendingSpans.length);
}

export function requeuePendingSpans(spans: OtlpSpanInput[]): void {
  pendingSpans.unshift(...spans);
  if (pendingSpans.length > MAX_RECENT_SPANS) pendingSpans.splice(0, pendingSpans.length - MAX_RECENT_SPANS);
}

export function clearPendingSpans(): void {
  pendingSpans.length = 0;
}

export function hasPendingSpans(): boolean {
  return pendingSpans.length > 0;
}

export function getRecentSpans(): OtlpSpanInput[] {
  return [...recentSpans];
}
