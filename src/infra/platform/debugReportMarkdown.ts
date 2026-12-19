export function formatDebugReportMarkdown(opts: {
  traceCount: number;
  spanCount: number;
  otlpPath: string;
  jaegerPath: string;
  snapshotJson: string;
}): string {
  return [
    '# Studio Companion — Debug Report & Trace Guide',
    '',
    `- **Generated**: ${new Date().toISOString()}`,
    `- **Buffered Traces / Spans**: ${opts.traceCount} trace(s), ${opts.spanCount} span(s)`,
    `- **OTLP Trace JSON**: \`${opts.otlpPath}\``,
    `- **Jaeger UI Trace JSON**: \`${opts.jaegerPath}\``,
    '',
    '## Option 1 (Main — Python): Arize Phoenix (No Docker Required)',
    '',
    '1. Start Arize Phoenix in one command (using `uv` or `pip`):',
    '   ```bash',
    '   uvx arize-phoenix serve',
    '   # or: pip install arize-phoenix && phoenix serve',
    '   ```',
    '2. Open **http://localhost:6006** in your browser.',
    '3. Studio Companion already streams OTLP spans to `http://localhost:6006/v1/traces` by default.',
    '',
    '## Option 2 (Optional — Docker): Jaeger UI',
    '',
    '1. Set `studioCompanion.traceEndpoint` to `http://localhost:4318/v1/traces` (for live spans), or upload the offline JSON below:',
    '   ```bash',
    '   docker run -d --name jaeger -p 16686:16686 -p 4318:4318 jaegertracing/all-in-one:latest',
    '   ```',
    `2. Open **http://localhost:16686** -> **Search** -> **Upload** -> **Load JSON** -> select \`${opts.jaegerPath}\`.`,
    '',
    '## Redacted Environment & Config Snapshot',
    '',
    '```json',
    opts.snapshotJson,
    '```',
    '',
  ].join('\n');
}
