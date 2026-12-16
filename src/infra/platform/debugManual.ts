import * as vscode from 'vscode';

export const DEBUG_MANUAL_MD = `# Studio Companion — Debug Manual (Arize Phoenix, Jaeger & Linux GPU)

Use this manual to trace every step of a turn visually in **Arize Phoenix (Python, main)** or **Jaeger (Docker, optional)** instead of reading thousands of flat log lines.

---

## 1. Main Option (Python, No Docker): Arize Phoenix

Run Arize Phoenix locally in one command:

\`\`\`bash
uvx arize-phoenix serve
# or: pip install arize-phoenix && phoenix serve
\`\`\`

1. Open **http://localhost:6006** in your browser.
2. Studio Companion exports OTLP/HTTP spans to **\`http://localhost:6006/v1/traces\`** by default (\`studioCompanion.enableTracing: true\`).
3. Or run \`Ctrl+Shift+P\` -> **Studio Companion: Start Arize Phoenix (Python Trace UI)**.

---

## 2. Optional (Docker): Jaeger UI

If you prefer Jaeger:

\`\`\`bash
docker run -d --name jaeger \\
  -p 16686:16686 \\
  -p 4318:4318 \\
  jaegertracing/all-in-one:latest
\`\`\`

- **Live traces**: Set \`studioCompanion.traceEndpoint\` to \`http://localhost:4318/v1/traces\` and open **http://localhost:16686** -> service **\`studio-companion\`**.
- **Offline upload**: Run \`Ctrl+Shift+P\` -> **Studio Companion: Create Debug Report**, then upload \`jaeger-trace-*.json\` in Jaeger (**Search** -> **Upload** -> **Load JSON**).

---

## 3. How to Read the Span Tree (Every Step Traced)

Every prompt creates one root trace with nested child spans:

1. **\`turn\`** *(root)* — Full user turn (\`mode\`, \`model\`, \`intent\`, \`tier\`, \`effort\`, \`continue\`).
2. **\`pipeline.route\`** — Intent + model routing (\`resolveTurnRoute\`).
3. **\`pipeline.grounding\`** — Workspace manifest/file grounding pack.
4. **Mode Execution**:
   - **Auto Mode**: \`auto.index\` -> \`auto.plan\` -> \`auto.execute\` -> \`auto.verify\` -> \`auto.fix\`
   - **Harness Mode**: \`harness.stage\` (\`PM\`, \`QA Manager\`, \`Architect\`, \`Dev\`, \`QA\`)
   - **Agent Loop**: \`loop.llm_step\` -> \`llm.streamChat\` + \`tool.exec\`
5. **\`llm.streamChat\` / \`llm.completeOnce\`** — \`content_chars\`, \`tool_calls\`, \`completion_tokens\`, \`tokens_per_sec\`.
6. **\`tool.exec\`** — Tool name, policy \`decision\`, \`approved\`, \`error\`, and \`output_chars\`.
7. **\`model.load\` / \`model.unload\`** — Exact payload & context length sent to LM Studio / Ollama.

---

## 4. Diagnostic Checklist (Symptom -> Root Cause -> Fix)

- **Slow \`First byte in Xms\` (> 15,000ms)**: Prompt eval is spilling from GPU VRAM into system RAM. Lower \`context_length\` (e.g. \`8192\` on 8GB VRAM for 9B models) or enable Flash Attention + Q8_0 KV Cache.
- **\`contentChars=0\` with high \`reasoningChars\`**: Model spent its budget in \`<think>\`. Lower reasoning effort to \`low\` or \`none\` for simple turns.
- **\`Load model ... HTTP 400\`**: Remove unsupported \`lmstudio_load_defaults\` keys from \`.studio_companion/config/context_config.json\`.
- **Linux GPU / OOM checks**: Run \`nvtop\`, \`nvidia-smi\`, or \`journalctl -k -g "oom|killed" --since "2 hours ago"\`.
- **Logs & Breakpoints**: \`Ctrl+Shift+P\` -> **Studio Companion: Open Logs** or press **\`F5\`** in the extension repo for live breakpoints.
`;

export async function openDebugManual(): Promise<void> {
  const doc = await vscode.workspace.openTextDocument({
    content: DEBUG_MANUAL_MD,
    language: 'markdown',
  });
  await vscode.window.showTextDocument(doc, { preview: false });
}
