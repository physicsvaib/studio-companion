# Directory: src/core/logging

Intent: Holds 3 module(s) under `src/core/logging`. Read individual files only when editing them.

- **logger.ts** (85L) — Provides logging utilities for displaying logs, formatting error details, and handling various log levels.
  - Exports: `showLogs`, `formatErrorDetails`, `logInfo`, `logWarn`, `logError`, `failLoudly`
  - Calls: `../host/runtimeHost`
- **otlpProtobuf.ts** (103L) — Defines OTLP trace request interfaces and provides a function to encode trace data into binary format.
  - Exports: `OtlpAttrInput`, `OtlpSpanInput`, `encodeOtlpTraceRequest`
- **tracer.ts** (180L) — Manages active spans, builds various trace payloads (OTLP, Jaeger), and handles flushing or converting traces to JSON.
  - Exports: `SpanContext`, `SpanAttrValue`, `ActiveSpan`, `configureTracer`, `getActiveSpanContext`, `buildOtlpPayload`
  - Calls: `./otlpProtobuf`
