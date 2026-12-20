# Directory: src/core/logging

Intent: Holds 7 module(s) under `src/core/logging`. Read individual files only when editing them.

- **jaegerFormatter.ts** (51L) — Defines formatJaegerUiTraces.
  - Exports: `formatJaegerUiTraces`
  - Calls: `./otlpProtobuf`
- **logger.ts** (85L) — Defines showLogs, formatErrorDetails, logInfo, logWarn.
  - Exports: `showLogs`, `formatErrorDetails`, `logInfo`, `logWarn`, `logError`, `failLoudly`
  - Calls: `../host/runtimeHost`
- **otlpProtobuf.ts** (62L) — Defines OtlpAttrInput, OtlpSpanInput, encodeOtlpTraceRequest.
  - Exports: `OtlpAttrInput`, `OtlpSpanInput`, `encodeOtlpTraceRequest`
  - Calls: `./protobufWire`
- **otlpSpanBuilder.ts** (48L) — Defines SpanAttrValue, SpanContext, ActiveSpan, encodeSpanAttrs.
  - Exports: `SpanAttrValue`, `SpanContext`, `ActiveSpan`, `encodeSpanAttrs`, `buildOtlpSpanRecord`
  - Calls: `./otlpProtobuf`
- **protobufWire.ts** (56L) — Defines varint, fixed64, double64, concatBytes.
  - Exports: `varint`, `fixed64`, `double64`, `concatBytes`, `tag`, `ld`
- **spanBuffer.ts** (36L) — Defines pushRecentSpan, pushPendingSpan, drainPendingSpans, requeuePendingSpans.
  - Exports: `pushRecentSpan`, `pushPendingSpan`, `drainPendingSpans`, `requeuePendingSpans`, `clearPendingSpans`, `hasPendingSpans`
  - Calls: `./otlpProtobuf`
- **tracer.ts** (87L) — Defines configureTracer, getActiveSpanContext, buildOtlpPayload, buildRecentOtlpTracesJson.
  - Exports: `configureTracer`, `getActiveSpanContext`, `buildOtlpPayload`, `buildRecentOtlpTracesJson`, `buildJaegerUiTracesJson`, `flushTraces`
  - Calls: `./jaegerFormatter`, `./otlpProtobuf`, `./otlpSpanBuilder`, `./spanBuffer`
