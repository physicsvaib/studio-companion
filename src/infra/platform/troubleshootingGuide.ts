import * as vscode from 'vscode';

export const TROUBLESHOOTING_GUIDE_MD = `# Studio Companion — Freeze Prevention & Troubleshooting Guide

If VS Code displays **"The window is not responding"** while running local LLMs with LM Studio, the **Electron Renderer / GPU compositor** has stalled for >5 seconds (not an Extension Host crash). Follow these steps in order:

---

## 1. Disable VS Code GPU Hardware Acceleration (Most Effective on Linux)
LM Studio's GPU inference (Vulkan / CUDA / ROCm) shares driver queues and VRAM with Chromium/Electron's GPU compositor. Isolating VS Code prevents UI freezes:

1. Press \`Ctrl+Shift+P\` (macOS: \`Cmd+Shift+P\`).
2. Run **Preferences: Configure Runtime Arguments** (opens \`~/.vscode/argv.json\`).
3. Add this line inside the JSON object:
   \`\`\`json
   "disable-hardware-acceleration": true
   \`\`\`
4. **Fully quit and relaunch VS Code** (close all windows).

---

## 2. Leave CPU, RAM, and VRAM Headroom in LM Studio
If LM Studio maxes out CPU cores or spills KV cache into Linux swap, VS Code's UI thread will freeze waiting on pages:

- **CPU Threads**: Leave **2–4 threads free** (do not set to 100% of your cores).
- **Context Length**: Cap context length to what fits comfortably in VRAM/RAM (e.g., \`8192\` or \`16384\` instead of \`32768+\`).
- **GPU Offload**: If VRAM is nearly full, reduce GPU layers slightly or pick a smaller quantization (e.g., \`Q4_K_M\`).

---

## 3. Exclude Heavy Build Folders from VS Code File Watchers
Compiling Rust (\`target/\`), Node (\`node_modules/\`), or Python (\`.venv/\`) while an agent edits files can trigger file-watcher storms. Add to VS Code \`settings.json\`:

\`\`\`json
"files.watcherExclude": {
  "**/.git/objects/**": true,
  "**/node_modules/**": true,
  "**/target/**": true,
  "**/dist/**": true,
  "**/.venv/**": true
}
\`\`\`

---

## 4. Resume Interrupted Harness / Pipeline Runs
If VS Code froze, crashed, or hit \`maxAgentSteps\`:

- Simply send **\`continue\`** (or \`resume\`) in Studio Companion chat.
- Harness Mode (\`.studio_companion/scratch_pad/harness/checkpoint.json\`) and Custom Pipelines (\`.studio_companion/config/pipelines/.checkpoint.json\`) automatically resume from the last completed stage or dev ticket.

---

## 5. Inspect Logs & Diagnostics
- **Studio Companion Logs**: Run \`Ctrl+Shift+P\` -> **Studio Companion: Open Logs**.
- **Redacted Debug Report**: Run \`Ctrl+Shift+P\` -> **Studio Companion: Copy Debug Report**.
- **Extension Host Logs**: Run \`Ctrl+Shift+P\` -> **Developer: Open Extension Logs Folder**.
`;

export async function openTroubleshootingGuide(): Promise<void> {
  const doc = await vscode.workspace.openTextDocument({
    content: TROUBLESHOOTING_GUIDE_MD,
    language: 'markdown',
  });
  await vscode.window.showTextDocument(doc, { preview: false });
}
