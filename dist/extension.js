"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/core/logging/logger.ts
function getOutputChannel() {
  if (!channel) {
    channel = vscode.window.createOutputChannel("Studio Companion");
  }
  return channel;
}
function showLogs() {
  getOutputChannel().show(true);
}
function formatErrorDetails(err) {
  if (err instanceof Error) {
    const cause = err.cause;
    let causeStr = "";
    if (cause instanceof Error) {
      const code = cause.code;
      causeStr = code ? `${code}: ${cause.message}` : cause.message;
    } else if (cause && typeof cause === "object") {
      const rec = cause;
      causeStr = [rec.code, rec.message].filter(Boolean).join(": ") || JSON.stringify(cause);
    } else if (cause !== void 0) {
      causeStr = String(cause);
    }
    const message = causeStr && !err.message.includes(causeStr) ? `${err.message} (${causeStr})` : err.message;
    const detail = [
      message,
      err.stack ? `Stack:
${err.stack}` : "",
      cause instanceof Error && cause.stack ? `Cause stack:
${cause.stack}` : ""
    ].filter(Boolean).join("\n");
    return { message, detail };
  }
  const text = String(err);
  return { message: text, detail: text };
}
function writeLine(level, scope, message, err) {
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  const out = getOutputChannel();
  out.appendLine(`[${ts}] [${level}] [${scope}] ${message}`);
  if (err !== void 0) {
    const { detail } = formatErrorDetails(err);
    for (const line of detail.split("\n")) {
      out.appendLine(`  ${line}`);
    }
  }
}
function logInfo(scope, message) {
  writeLine("INFO", scope, message);
}
function logWarn(scope, message, err) {
  writeLine("WARN", scope, message, err);
}
function logError(scope, message, err) {
  writeLine("ERROR", scope, message, err);
}
function failLoudly(scope, title, err, options) {
  const { message } = formatErrorDetails(err);
  const fullMessage = message ? `${title}: ${message}` : title;
  logError(scope, title, err);
  if (options?.postToWebview) {
    options.postToWebview({ type: "error", message: fullMessage });
  }
  if (options?.notify !== false) {
    void vscode.window.showErrorMessage(`Studio Companion \u2014 ${fullMessage}`, "Open Logs").then((picked) => {
      if (picked === "Open Logs") {
        showLogs();
      }
    });
  }
  return fullMessage;
}
var vscode, channel;
var init_logger = __esm({
  "src/core/logging/logger.ts"() {
    "use strict";
    vscode = __toESM(require("vscode"));
  }
});

// src/engine/context/context.ts
function estimateTextTokens(text) {
  return Math.max(1, Math.ceil(text.length / 4));
}
function getActiveSelection() {
  const editor = vscode3.window.activeTextEditor;
  if (!editor || editor.selection.isEmpty) return null;
  const relPath = vscode3.workspace.asRelativePath(editor.document.uri, false);
  return {
    filePath: relPath,
    languageId: editor.document.languageId,
    startLine: editor.selection.start.line + 1,
    endLine: editor.selection.end.line + 1,
    text: editor.document.getText(editor.selection)
  };
}
function getActiveFileSnapshot() {
  const editor = vscode3.window.activeTextEditor;
  if (!editor || editor.document.uri.scheme !== "file") return null;
  const doc = editor.document;
  const relPath = vscode3.workspace.asRelativePath(doc.uri, false);
  let content = doc.getText();
  const lineCount = doc.lineCount;
  if (lineCount > 400) {
    const start = Math.max(0, editor.selection.active.line - 120);
    const end = Math.min(lineCount - 1, editor.selection.active.line + 120);
    const snippet = doc.getText(new vscode3.Range(start, 0, end, 1e4));
    content = `// Showing lines ${start + 1}-${end + 1} of ${lineCount}
${snippet}`;
  }
  return {
    id: `active:${doc.uri.toString()}`,
    filePath: relPath,
    languageId: doc.languageId,
    lineCount,
    estimatedTokens: estimateTextTokens(content),
    content
  };
}
async function readUriAsAttachment(uri) {
  try {
    const doc = await vscode3.workspace.openTextDocument(uri);
    const relPath = vscode3.workspace.asRelativePath(uri, false);
    const raw = doc.getText();
    const content = raw.length > 32e3 ? raw.slice(0, 32e3) + "\n// ...truncated..." : raw;
    return {
      id: uri.toString(),
      filePath: relPath,
      languageId: doc.languageId,
      lineCount: doc.lineCount,
      estimatedTokens: estimateTextTokens(content),
      content
    };
  } catch {
    return null;
  }
}
function getWorkspaceSummary() {
  const folders = vscode3.workspace.workspaceFolders;
  const folderNames = folders ? folders.map((f) => f.name).join(", ") : "No workspace open";
  const openTabs = vscode3.window.tabGroups.all.flatMap((g) => g.tabs).map((t) => t.label).slice(0, 12);
  const editor = vscode3.window.activeTextEditor;
  const activeLine = editor ? `${vscode3.workspace.asRelativePath(editor.document.uri, false)} (line ${editor.selection.active.line + 1})` : "none";
  return `Workspace: ${folderNames}. Open tabs: ${openTabs.join(", ") || "none"}. Active editor: ${activeLine}.`;
}
var vscode3;
var init_context = __esm({
  "src/engine/context/context.ts"() {
    "use strict";
    vscode3 = __toESM(require("vscode"));
  }
});

// src/infra/storage/workspaceRoot.ts
function getActiveWorkspaceFolder() {
  const activeUri = vscode4.window.activeTextEditor?.document.uri;
  if (activeUri) {
    const folder = vscode4.workspace.getWorkspaceFolder(activeUri);
    if (folder) return folder;
  }
  return vscode4.workspace.workspaceFolders?.[0];
}
function getActiveWorkspaceRootUri() {
  return getActiveWorkspaceFolder()?.uri;
}
function getActiveWorkspaceRootPath() {
  return getActiveWorkspaceFolder()?.uri.fsPath;
}
var vscode4;
var init_workspaceRoot = __esm({
  "src/infra/storage/workspaceRoot.ts"() {
    "use strict";
    vscode4 = __toESM(require("vscode"));
  }
});

// src/infra/storage/scratchpadLogs.ts
async function appendLastEdited(entries) {
  if (entries.length === 0) return;
  const existing = await readScratchFile("last_edited.md");
  const header = existing.trim() ? existing.trim() + "\n" : "# Last Edited Files (Session)\n";
  const ts = (/* @__PURE__ */ new Date()).toLocaleTimeString();
  const lines = entries.map((e) => {
    const kind = e.existed ? "MODIFIED" : "CREATED";
    const src = e.source ? ` [${e.source}]` : "";
    return `- [${ts}]${src} **${kind}** \`${e.path}\` (+${e.added} / -${e.removed})`;
  });
  await writeScratchFile("last_edited.md", header + lines.join("\n"));
}
async function markLastEditedCompleted() {
  const existing = await readScratchFile("last_edited.md");
  if (!existing.trim()) return;
  if (existing.includes("## Session Completed")) return;
  await writeScratchFile(
    "last_edited.md",
    `${existing.trim()}

## Session Completed (${(/* @__PURE__ */ new Date()).toLocaleString()})`
  );
}
async function clearLastEdited() {
  try {
    await vscode6.workspace.fs.delete(getScratchFileUri("last_edited.md"), { useTrash: false });
  } catch {
  }
}
async function appendWorkLog(entry) {
  try {
    const existing = await readScratchFile("work_log.md");
    const entries = existing.split(/(?=^- \*\*\[)/m).map((s) => s.trim()).filter((s) => s.startsWith("- **["));
    const ts = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " ");
    const line1 = entry.action.replace(/\s+/g, " ").trim().slice(0, 140);
    const line2 = (entry.detail || "No file changes recorded.").replace(/\s+/g, " ").trim().slice(0, 180);
    entries.push(`- **[${ts}] [${entry.phase}]** ${line1}
  ${line2}`);
    const capped = entries.slice(-8);
    await writeScratchFile("work_log.md", `# Studio Companion Work Log (Latest 8)
${capped.join("\n")}`);
  } catch {
  }
}
async function clearSessionScratchFiles() {
  for (const [file, template] of Object.entries(RESET_TEMPLATES)) {
    try {
      await writeScratchFile(file, template);
    } catch {
    }
  }
}
async function getSavedTargetFolder() {
  const raw = (await readScratchFile("target_folder.md")).trim();
  if (!raw) return null;
  const m = raw.match(/^Target Folder:\s*(.+)$/m);
  return m ? m[1].trim() : null;
}
async function setSavedTargetFolder(folder) {
  await writeScratchFile(
    "target_folder.md",
    `# Target Working Folder

Target Folder: ${folder}
`
  );
}
async function snapshotSessionScratchFiles() {
  const out = {};
  for (const file of Object.keys(RESET_TEMPLATES)) {
    const content = (await readScratchFile(file)).trim();
    if (content && !/^#[^\n]+\n+_(None yet|No pending tasks|Not selected)\._$/i.test(content)) {
      out[file] = content;
    }
  }
  return out;
}
async function restoreSessionScratchFiles(snapshot) {
  await clearSessionScratchFiles();
  if (!snapshot) return;
  for (const [file, content] of Object.entries(snapshot)) {
    if (file in RESET_TEMPLATES && typeof content === "string" && content.trim()) {
      try {
        await writeScratchFile(file, content);
      } catch {
      }
    }
  }
}
var vscode6, RESET_TEMPLATES;
var init_scratchpadLogs = __esm({
  "src/infra/storage/scratchpadLogs.ts"() {
    "use strict";
    vscode6 = __toESM(require("vscode"));
    init_scratchpad();
    RESET_TEMPLATES = {
      "goal.md": "# Current Goal\n\n_None yet._",
      "user_given_context.md": "# User Context\n\n_None yet._",
      "handoff.md": "# Handoff Tasks\n\n_No pending tasks._",
      "extracted_entities.md": "# Extracted Entities\n\n_None yet._",
      "relations.md": "# Entity Relations\n\n_None yet._",
      "problem_faced.md": "# Problems Faced\n\n_None yet._",
      "test_cases.md": "# Test Cases\n\n_None yet._",
      "bdd_scenarios.md": "# BDD Scenarios\n\n_None yet._",
      "domain_model.md": "# Domain Model\n\n_None yet._",
      "last_edited.md": "# Last Edited Files\n\n_None yet._",
      "target_folder.md": "# Target Working Folder\n\n_Not selected._",
      "compaction_summary.md": "# Compaction Summary\n\n_None yet._"
    };
  }
});

// src/infra/storage/scratchpad.ts
function getScratchDirUri() {
  const root = getActiveWorkspaceRootUri();
  if (!root) {
    throw new Error("Open a workspace folder to use Express Mode.");
  }
  return vscode7.Uri.joinPath(root, ...SCRATCH_REL);
}
function getScratchFileUri(file) {
  return vscode7.Uri.joinPath(getScratchDirUri(), file);
}
async function ensureScratchPadDir() {
  await vscode7.workspace.fs.createDirectory(getScratchDirUri());
}
async function writeScratchFile(file, content) {
  await ensureScratchPadDir();
  const uri = getScratchFileUri(file);
  await vscode7.workspace.fs.writeFile(uri, Buffer.from(content.trim() + "\n", "utf8"));
}
async function readScratchFile(file) {
  try {
    const bytes = await vscode7.workspace.fs.readFile(getScratchFileUri(file));
    return Buffer.from(bytes).toString("utf8");
  } catch {
    return "";
  }
}
function parseHandoffTasks(handoffContent) {
  const tasks = [];
  const lines = handoffContent.split("\n");
  let idx = 0;
  for (const line of lines) {
    const m = line.match(/^\s*-\s*\[( |x|X)\]\s+(.+)$/);
    if (m) {
      tasks.push({
        index: idx++,
        title: m[2].trim(),
        done: m[1].toLowerCase() === "x",
        rawLine: line
      });
    }
  }
  return tasks;
}
async function markHandoffTaskDone(taskIndex, note) {
  const content = await readScratchFile("handoff.md");
  if (!content) return;
  let current = 0;
  const updated = content.split("\n").map((line) => {
    const m = line.match(/^(\s*-\s*\[)( |x|X)(\]\s+.+)$/);
    if (m) {
      if (current === taskIndex) {
        current++;
        const suffix = note ? ` \u2014 _${note}_` : "";
        return `${m[1]}x${m[3]}${suffix}`;
      }
      current++;
    }
    return line;
  }).join("\n");
  await writeScratchFile("handoff.md", updated);
}
async function appendProblemFaced(entry) {
  const existing = await readScratchFile("problem_faced.md");
  const header = existing.trim() ? existing.trim() + "\n\n" : "# Problems Faced & Solutions\n\n";
  const block = [
    `## Task: ${entry.taskTitle} (Attempt ${entry.attempt})`,
    `- **Problem:** ${entry.problem}`,
    `- **Solution:** ${entry.solution || "_Pending resolution_"}`
  ].join("\n");
  await writeScratchFile("problem_faced.md", header + block);
}
async function updateLastProblemSolution(solution) {
  const existing = await readScratchFile("problem_faced.md");
  if (!existing) return;
  const updated = existing.replace(
    /(- \*\*Solution:\*\* )_Pending resolution_(?![\s\S]*_Pending resolution_)/,
    `$1${solution}`
  );
  await writeScratchFile("problem_faced.md", updated);
}
async function getRecentProblemsSlice(maxChars = 1600) {
  const content = await readScratchFile("problem_faced.md");
  if (!content.trim()) return "";
  return content.length > maxChars ? "..." + content.slice(-maxChars) : content;
}
var vscode7, SCRATCH_REL;
var init_scratchpad = __esm({
  "src/infra/storage/scratchpad.ts"() {
    "use strict";
    vscode7 = __toESM(require("vscode"));
    init_workspaceRoot();
    init_scratchpadLogs();
    SCRATCH_REL = [".studio_companion", "scratch_pad"];
  }
});

// src/engine/routing/methodologyDefaults.ts
function getMethodologyLabel(methodology) {
  switch (methodology) {
    case "tdd":
      return "TDD";
    case "bdd":
      return "BDD";
    case "ddd":
      return "DDD";
    case "hdd":
      return "HDD";
    default:
      return "Standard";
  }
}
function getMethodologyPromptNote(methodology) {
  switch (methodology) {
    case "tdd":
      return [
        "METHODOLOGY: TDD (Test-Driven Development).",
        "- Follow Red -> Green -> Refactor strictly.",
        "- Write or update failing unit/edge-case tests FIRST before writing implementation code.",
        "- Run the project test command via run_command after edits to verify tests fail first (Red) and then pass (Green).",
        "- Keep changes small and aligned with the user-selected test cases."
      ].join("\n");
    case "bdd":
      return [
        "METHODOLOGY: BDD (Behavior-Driven Development).",
        "- Work from concrete Given / When / Then user scenarios.",
        "- Write or update behavior/integration specs first, then implement the feature to satisfy each scenario.",
        "- Run the project test/spec command via run_command after edits to verify all scenarios pass."
      ].join("\n");
    case "ddd":
      return [
        "METHODOLOGY: DDD (Domain-Driven Design).",
        "- Honor the Ubiquitous Language, Bounded Contexts, Entities, Value Objects, and Aggregates.",
        "- Keep pure domain logic separate from framework/UI/infrastructure adapters.",
        "- Clarify business invariants with the user rather than guessing domain rules."
      ].join("\n");
    case "hdd":
      return [
        "METHODOLOGY: HDD (Human-Driven Development).",
        "- Treat the human as the primary driver and architect.",
        "- Propose small, clear increments, explain trade-offs and doubts, and ask for human confirmation before making broad architectural leaps."
      ].join("\n");
    default:
      return "";
  }
}
function parseDoubtJson(raw, methodology) {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const unfenced = withoutThink.replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  const match = unfenced.match(/\{[\s\S]*\}/);
  const candidate = match ? match[0] : unfenced;
  try {
    const obj = JSON.parse(candidate);
    const fallback = defaultDoubtFor(methodology);
    const options = Array.isArray(obj.options) ? obj.options.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 5) : fallback.options;
    const assumptions = Array.isArray(obj.assumptions) ? obj.assumptions.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 5) : fallback.assumptions;
    return {
      title: typeof obj.title === "string" && obj.title.trim() ? obj.title.trim() : fallback.title,
      question: typeof obj.question === "string" && obj.question.trim() ? obj.question.trim() : fallback.question,
      options: options.length >= 2 ? options : fallback.options,
      assumptions,
      placeholder: typeof obj.placeholder === "string" && obj.placeholder.trim() ? obj.placeholder.trim() : fallback.placeholder
    };
  } catch {
    return defaultDoubtFor(methodology);
  }
}
function defaultDoubtFor(methodology) {
  switch (methodology) {
    case "tdd":
      return {
        title: "TDD: Select Test Cases",
        question: "Which test cases and edge cases should we cover next before implementing?",
        options: ["Happy path & expected return values", "Null / empty / invalid inputs", "Boundary values & error handling", "Integration with existing modules"],
        assumptions: ["Write failing tests first (Red), then minimal implementation (Green)"],
        placeholder: "Add specific edge cases or test command (e.g. npm test)..."
      };
    case "bdd":
      return {
        title: "BDD: Confirm Scenarios",
        question: "Which Given / When / Then scenarios should be covered next?",
        options: ["Primary user workflow (happy path)", "Validation & error feedback scenario", "Permission / state transition scenario", "Edge-case / fallback behavior"],
        assumptions: ["Specs will be written as Given/When/Then scenarios and verified via test runner"],
        placeholder: "Describe a custom Given/When/Then scenario..."
      };
    case "ddd":
      return {
        title: "DDD: Domain Boundaries & Rules",
        question: "Which domain boundaries or invariants should we lock in first?",
        options: ["Core Entities & Value Objects", "Aggregate boundaries & invariants", "Domain Services & Ubiquitous Language", "Repository / Infrastructure interfaces"],
        assumptions: ["Keep pure domain logic decoupled from framework and I/O layers"],
        placeholder: "Clarify domain terms, invariants, or bounded context..."
      };
    case "hdd":
      return {
        title: "HDD: Choose Next Step",
        question: "How would you like to steer the first increment?",
        options: ["Propose architecture & interfaces first", "Draft a minimal prototype to review", "Focus on one specific file/function", "Review existing code & trade-offs first"],
        assumptions: ["Agent will pause at each logical boundary for your direction"],
        placeholder: "Tell the agent your preferred approach or constraint..."
      };
  }
}
var init_methodologyDefaults = __esm({
  "src/engine/routing/methodologyDefaults.ts"() {
    "use strict";
  }
});

// src/engine/routing/methodology.ts
async function runMethodologyDiscovery(client, modelId, methodology, userPrompt, attachedContext, signal, onStatus) {
  if (methodology === "standard") return null;
  const label = getMethodologyLabel(methodology);
  onStatus(`Preparing ${label} discovery questions...`, label);
  const guidanceByMode = {
    tdd: "Ask the user which test cases and edge cases should be covered next (and confirm test framework/command assumptions).",
    bdd: "Ask the user which Given/When/Then behavioral scenarios and edge cases should be covered next.",
    ddd: "Ask the user about core domain entities, invariants, bounded contexts, and ubiquitous language terms.",
    hdd: "Present the key architectural/design decision and trade-offs so the human can steer the next step."
  };
  const messages = [
    {
      role: "system",
      content: [
        `You are a ${label} discovery assistant for Studio Companion.`,
        guidanceByMode[methodology],
        "Keep everything ultra-concise to save context.",
        "Return ONLY valid JSON (no <think> tags, no markdown fences) with this exact schema:",
        '{ "title": "...", "question": "...", "options": ["..."], "assumptions": ["..."], "placeholder": "..." }'
      ].join("\n")
    },
    {
      role: "user",
      content: [
        `User Request: ${userPrompt}`,
        getWorkspaceSummary(),
        attachedContext ? `Attached Context (excerpt):
${attachedContext.slice(0, 2500)}` : ""
      ].filter(Boolean).join("\n\n")
    }
  ];
  try {
    const raw = await client.completeOnce(modelId, messages, signal);
    return parseDoubtJson(raw, methodology);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") throw err;
    return defaultDoubtFor(methodology);
  }
}
async function saveDiscoveryToScratchpad(methodology, doubt, answer) {
  const lines = [
    `# ${getMethodologyLabel(methodology)} Alignment`,
    "",
    "## Assumptions Taken In",
    ...doubt.assumptions.length ? doubt.assumptions.map((a) => `- ${a}`) : ["- Standard workspace defaults"],
    "",
    `## Question: ${doubt.question}`
  ];
  if (answer.skipped) {
    lines.push("- User skipped interactive selection (proceed with stated assumptions).");
  } else {
    if (answer.selected.length > 0) {
      lines.push("### Selected Cases / Choices");
      for (const s of answer.selected) lines.push(`- ${s}`);
    }
    if (answer.otherText.trim()) {
      lines.push("### Additional User Input");
      lines.push(`- ${answer.otherText.trim()}`);
    }
  }
  const formatted = lines.join("\n") + "\n";
  try {
    await writeScratchFile("user_given_context.md", formatted);
    if (methodology === "tdd") await writeScratchFile("test_cases.md", formatted);
    else if (methodology === "bdd") await writeScratchFile("bdd_scenarios.md", formatted);
    else if (methodology === "ddd") await writeScratchFile("domain_model.md", formatted);
  } catch {
  }
  return formatted;
}
var init_methodology = __esm({
  "src/engine/routing/methodology.ts"() {
    "use strict";
    init_context();
    init_scratchpad();
    init_methodologyDefaults();
  }
});

// src/core/permissions/fileLimitGuard.ts
var vscode26;
var init_fileLimitGuard = __esm({
  "src/core/permissions/fileLimitGuard.ts"() {
    "use strict";
    vscode26 = __toESM(require("vscode"));
    init_ruleset();
  }
});

// src/core/config/ruleset.ts
function getRulesetUri() {
  const root = vscode27.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return null;
  return vscode27.Uri.joinPath(root, ...RULESET_REL);
}
async function ensureRulesetFile(initialContent = DEFAULT_RULESET_TEMPLATE) {
  const root = vscode27.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return null;
  const dirUri = vscode27.Uri.joinPath(root, ".studio_companion", "config");
  const fileUri = vscode27.Uri.joinPath(root, ...RULESET_REL);
  try {
    await vscode27.workspace.fs.createDirectory(dirUri);
    try {
      await vscode27.workspace.fs.stat(fileUri);
    } catch {
      await vscode27.workspace.fs.writeFile(fileUri, Buffer.from(initialContent, "utf8"));
    }
    return fileUri;
  } catch (err) {
    logWarn("Ruleset", "Failed ensuring ruleset.md", err);
    return null;
  }
}
function readRulesetTextSync() {
  const root = vscode27.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return "";
  const filePath = path17.join(root, ...RULESET_REL);
  const now = Date.now();
  if (rulesetCache && rulesetCache.path === filePath && now - rulesetCache.at < 2e3) return rulesetCache.text;
  try {
    const text = fs15.existsSync(filePath) ? fs15.readFileSync(filePath, "utf8").trim() : "";
    rulesetCache = { path: filePath, at: now, text };
    return text;
  } catch {
    return "";
  }
}
function readGuidanceTextSync() {
  const root = vscode27.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return "";
  const filePath = path17.join(root, ".studio_companion", "scratch_pad", "guidance.md");
  const now = Date.now();
  if (guidanceCache && guidanceCache.path === filePath && now - guidanceCache.at < 2e3) return guidanceCache.text;
  try {
    const text = fs15.existsSync(filePath) ? fs15.readFileSync(filePath, "utf8").trim() : "";
    guidanceCache = { path: filePath, at: now, text };
    return text;
  } catch {
    return "";
  }
}
function detectWorkspaceStackSummary() {
  const root = vscode27.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return "Unknown workspace stack";
  const markers = [
    "package.json",
    "tsconfig.json",
    "Cargo.toml",
    "pyproject.toml",
    "requirements.txt",
    "go.mod",
    "pom.xml",
    "build.gradle"
  ];
  const found = markers.filter((m) => fs15.existsSync(path17.join(root, m)));
  return found.length > 0 ? `Detected project files: ${found.join(", ")}` : "General workspace";
}
async function generateGuidanceFromRuleset(client, modelId, signal) {
  const rulesetText = readRulesetTextSync();
  const stackInfo = detectWorkspaceStackSummary();
  const messages = [
    {
      role: "system",
      content: [
        "You are a pre-processing rule distiller for a coding agent.",
        "Convert the user's free-flowing natural language ruleset (if provided) AND appropriate engineering best practices for the detected project stack into a crisp, balanced guidance.md document.",
        "Length target: MEDIUM (neither too tiny nor bloated\u2014around 12 to 22 concise bullet rules grouped into 3\u20134 short sections, ~250\u2013450 words total).",
        "Preserve the exact intent of every user rule (such as file line-count caps, approval gates, style, or testing rules).",
        "If the user specifies a maximum file line count (e.g. 100 lines), include an exact metadata comment at the top: <!-- max_file_lines: 100 --> and state that exceeding it requires human approval with a strong justification.",
        "Return ONLY clean Markdown for guidance.md (no <think> tags, no outer code fences)."
      ].join("\n")
    },
    {
      role: "user",
      content: [
        stackInfo,
        rulesetText ? `User Ruleset (.studio_companion/config/ruleset.md):
${rulesetText}` : "No custom user ruleset provided; generate sensible, balanced default best-practice guidance for this stack."
      ].join("\n\n")
    }
  ];
  let distilled = "";
  if (rulesetText) {
    try {
      const timeoutSig = AbortSignal.timeout(3e4);
      const sig = signal ? AbortSignal.any([signal, timeoutSig]) : timeoutSig;
      distilled = (await client.completeOnce(modelId, messages, sig)).replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    } catch (err) {
      logWarn("Ruleset", "LLM guidance distillation failed; using structured fallback", err);
    }
  }
  if (!distilled) {
    distilled = [
      "# Project Guidance",
      "",
      "## Stack & Structure",
      `- ${stackInfo}`,
      "- Keep modules focused, cohesive, and easy to review.",
      "",
      "## User Rules",
      rulesetText || "- Follow clean code and language best practices.",
      "",
      "## Verification",
      "- Run relevant tests/typechecks before finishing."
    ].join("\n");
  }
  await writeScratchFile("guidance.md", distilled);
  guidanceCache = null;
  logInfo("Ruleset", "Generated .studio_companion/scratch_pad/guidance.md");
  return distilled;
}
async function hasGuidanceOrRuleset() {
  const existingGuidance = await readScratchFile("guidance.md");
  if (existingGuidance.trim()) return true;
  if (readRulesetTextSync().trim()) return true;
  return false;
}
var vscode27, fs15, path17, RULESET_REL, DEFAULT_RULESET_TEMPLATE, rulesetCache, guidanceCache;
var init_ruleset = __esm({
  "src/core/config/ruleset.ts"() {
    "use strict";
    vscode27 = __toESM(require("vscode"));
    fs15 = __toESM(require("fs"));
    path17 = __toESM(require("path"));
    init_logger();
    init_scratchpad();
    init_fileLimitGuard();
    RULESET_REL = [".studio_companion", "config", "ruleset.md"];
    DEFAULT_RULESET_TEMPLATE = `# Project Ruleset (Free-Flowing Natural Language)

Write any rules or constraints in plain English below. Studio Companion's pre-process step will distill them + stack best practices into .studio_companion/scratch_pad/guidance.md.

Example rules (edit or replace freely):
- Keep files modular and concise; no file should exceed 100 lines unless there is a strong reason and I approve it.
- Prefer clean, readable code with explicit error handling and no silent catches.
`;
    rulesetCache = null;
    guidanceCache = null;
  }
});

// src/ui/workspace/projectSetup.ts
async function ensureProjectGuidance(opts) {
  if (opts.alreadyPrompted || opts.mode === "readonly") return;
  if (!vscode41.workspace.workspaceFolders?.length) return;
  opts.onMarkPrompted();
  if (await hasGuidanceOrRuleset()) return;
  void vscode41.window.showInformationMessage(
    "Studio Companion: No project guidance found. Add custom rules or generate stack best practices?",
    "Accept Defaults (Best Practices)",
    "Add Custom Rules",
    "Skip"
  ).then(async (choice) => {
    if (choice === "Accept Defaults (Best Practices)") {
      opts.post({ type: "agentStatus", status: "Generating project guidance.md...", phase: "GUIDANCE" });
      await generateGuidanceFromRuleset(opts.client, opts.modelId);
      opts.post({ type: "agentStatus", status: "", phase: "" });
      vscode41.window.showInformationMessage(
        "Studio Companion: Created .studio_companion/scratch_pad/guidance.md with stack best practices."
      );
    } else if (choice === "Add Custom Rules") {
      const uri = await ensureRulesetFile();
      if (uri) {
        const doc = await vscode41.workspace.openTextDocument(uri);
        await vscode41.window.showTextDocument(doc, { preview: false });
        vscode41.window.showInformationMessage(
          "Edit .studio_companion/config/ruleset.md and save \u2014 Studio Companion will distill it into guidance.md automatically."
        );
      }
    }
  });
}
async function exportChatTranscript(uiMessages, post) {
  const root = vscode41.workspace.workspaceFolders?.[0]?.uri;
  if (!root || uiMessages.length === 0) {
    post({ type: "info", message: "Nothing to export yet." });
    return;
  }
  const dirUri = vscode41.Uri.joinPath(root, ".studio_companion", "scratch_pad", "exports");
  await vscode41.workspace.fs.createDirectory(dirUri);
  const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const fileUri = vscode41.Uri.joinPath(dirUri, `chat-${stamp}.md`);
  const lines = [`# Studio Companion Export (${(/* @__PURE__ */ new Date()).toLocaleString()})`, ""];
  for (const m of uiMessages) {
    if (m.type === "user") lines.push(`## User

${m.text}
`);
    else if (m.type === "assistant") lines.push(`## Assistant

${m.text}
`);
    else if (m.type === "info") lines.push(`> _${m.text}_
`);
  }
  await vscode41.workspace.fs.writeFile(fileUri, Buffer.from(lines.join("\n"), "utf8"));
  const doc = await vscode41.workspace.openTextDocument(fileUri);
  await vscode41.window.showTextDocument(doc, { preview: false });
}
var vscode41;
var init_projectSetup = __esm({
  "src/ui/workspace/projectSetup.ts"() {
    "use strict";
    vscode41 = __toESM(require("vscode"));
    init_ruleset();
  }
});

// src/ui/controllers/turnSetup.ts
var turnSetup_exports = {};
__export(turnSetup_exports, {
  ensureProjectGuidance: () => ensureProjectGuidance,
  exportChatTranscript: () => exportChatTranscript,
  resolveTargetFolderIfNeeded: () => resolveTargetFolderIfNeeded,
  runMethodologyDiscoveryStep: () => runMethodologyDiscoveryStep
});
async function resolveTargetFolderIfNeeded(opts) {
  const folders = vscode42.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    const pick2 = await vscode42.window.showInformationMessage(
      "No project folder is open. Which folder would you like to work with?",
      "Choose Folder",
      "Cancel"
    );
    if (pick2 === "Choose Folder") {
      const chosen = await vscode42.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, canSelectMany: false, openLabel: "Open Folder" });
      if (chosen?.[0]) await vscode42.commands.executeCommand("vscode.openFolder", chosen[0]);
    }
    return null;
  }
  if (opts.mode === "readonly") return null;
  const wantsFolderChange = /\b(change|switch|different|another|other|new)\s+(folder|directory|dir|repo|workspace|project)\b/i.test(opts.userText) || /\bwork\s+(in|on|with)\s+(?:a\s+)?(different|another|other|new)\s+(folder|directory|dir)\b/i.test(opts.userText);
  const savedFolder = await getSavedTargetFolder();
  if (savedFolder && !wantsFolderChange) return savedFolder;
  if (!wantsFolderChange) {
    if (opts.hasManualFiles) return null;
    const hasExplicit = /@\S+/.test(opts.userText) || /[\/\\]/.test(opts.userText) || /\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css)\b/i.test(opts.userText);
    if (hasExplicit) return null;
  }
  const candidates = [];
  if (folders.length > 1) {
    for (const f of folders) candidates.push({ label: `$(folder) ${f.name}`, description: f.uri.fsPath, targetPath: f.name });
  } else {
    const root = folders[0];
    try {
      const entries = await vscode42.workspace.fs.readDirectory(root.uri);
      const skip = /* @__PURE__ */ new Set([".git", "node_modules", "dist", ".studio_companion", "target", "__pycache__", ".venv"]);
      const subdirs = entries.filter(([name, kind]) => kind === vscode42.FileType.Directory && !skip.has(name) && !name.startsWith(".")).map(([name]) => name).sort((a, b) => a.localeCompare(b));
      if (subdirs.length < 2) return null;
      candidates.push({ label: `$(root-folder) Entire workspace (${root.name})`, description: "Work across the whole repository", targetPath: "." });
      for (const dir of subdirs.slice(0, 20)) candidates.push({ label: `$(folder) ${dir}/`, description: `Scope work to ${dir}/`, targetPath: `${dir}/` });
    } catch {
      return null;
    }
  }
  if (candidates.length === 0) return null;
  const picked = await vscode42.window.showQuickPick(candidates, {
    placeHolder: wantsFolderChange ? "Select the new folder you would like to work with" : "Which folder would you like to work with? (saved in scratch_pad/target_folder.md)"
  });
  if (picked) {
    await setSavedTargetFolder(picked.targetPath);
    return picked.targetPath;
  }
  return savedFolder;
}
async function runMethodologyDiscoveryStep(opts) {
  if (opts.methodology === "standard") return "";
  const doubt = await runMethodologyDiscovery(
    opts.client,
    opts.modelId,
    opts.methodology,
    opts.userPrompt,
    opts.attachedContext,
    opts.signal,
    (s, phase) => opts.post({ type: "agentStatus", status: s, phase })
  );
  if (!doubt) return "";
  const label = getMethodologyLabel(opts.methodology);
  opts.post({ type: "methodologyDoubt", methodology: opts.methodology, label, doubt });
  void opts.notifyUser("info", `Studio Companion (${label}): Please confirm test/design cases in chat before continuing.`, "Open Chat", opts.focusChatView);
  const answer = await opts.awaitDoubtAnswer(opts.signal);
  return saveDiscoveryToScratchpad(opts.methodology, doubt, answer);
}
var vscode42;
var init_turnSetup = __esm({
  "src/ui/controllers/turnSetup.ts"() {
    "use strict";
    vscode42 = __toESM(require("vscode"));
    init_methodology();
    init_scratchpad();
    init_projectSetup();
  }
});

// src/extension.ts
var extension_exports = {};
__export(extension_exports, {
  activate: () => activate,
  deactivate: () => deactivate
});
module.exports = __toCommonJS(extension_exports);
var vscode58 = __toESM(require("vscode"));

// src/ui/sidebar/SidebarProvider.ts
var vscode54 = __toESM(require("vscode"));

// src/infra/llm/client.ts
var vscode2 = __toESM(require("vscode"));

// src/core/config/contextConfigTypes.ts
var DEFAULT_CONTEXT_LIMIT = 8192;
var DEFAULT_MAX_AGENT_STEPS = 40;
var MAX_AGENT_STEPS_CAP = 200;
var DEFAULT_MAX_TOOL_RETRIES = 3;
var DEFAULT_DEVELOPMENT_GRANULARITY = 1;
var DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS = 180;
var DEFAULT_TERMINAL_TIMEOUT_SECONDS = 45;
var DEFAULT_LLM_ROUTER_TIMEOUT_MS = 2500;
var DEFAULT_STREAM_BATCH_INTERVAL_MS = 16;
var DEFAULT_TOOL_OUTPUT_MAX_CHARS = 4500;
var DEFAULT_ROUTING_CONFIG = {
  strategy: "hybrid",
  small_model: null,
  use_llm_router: true,
  reasoning_control: "auto",
  default_effort: "medium"
};
var DEFAULT_LOAD_DEFAULTS = {
  context_length: null,
  eval_batch_size: 512,
  max_concurrent_predictions: 1,
  unified_kv_cache: false,
  gpu_offload: null,
  cpu_threads: null
};
var DEFAULT_CONTEXT_CONFIG = {
  default_context_limit: DEFAULT_CONTEXT_LIMIT,
  manual_context_limit: null,
  model_context_limits: {},
  auto_compact_threshold: 0.75,
  max_agent_steps: null,
  max_tool_retries: null,
  development_granularity: DEFAULT_DEVELOPMENT_GRANULARITY,
  stream_idle_timeout_seconds: DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS,
  terminal_timeout_seconds: DEFAULT_TERMINAL_TIMEOUT_SECONDS,
  llm_router_timeout_ms: DEFAULT_LLM_ROUTER_TIMEOUT_MS,
  stream_batch_interval_ms: DEFAULT_STREAM_BATCH_INTERVAL_MS,
  tool_output_max_chars: DEFAULT_TOOL_OUTPUT_MAX_CHARS,
  verify_command: null,
  fast_model: null,
  routing: { ...DEFAULT_ROUTING_CONFIG },
  lmstudio_load_defaults: { ...DEFAULT_LOAD_DEFAULTS },
  notes: "Edit model_context_limits, max_agent_steps, max_tool_retries, development_granularity, timeouts, fast_model, routing, and lmstudio_load_defaults."
};
function resolveClampedInt(fromConfig, fromSetting, def, min, max) {
  const c = typeof fromConfig === "number" && Number.isFinite(fromConfig) ? Math.floor(fromConfig) : null;
  const s = typeof fromSetting === "number" && Number.isFinite(fromSetting) ? Math.floor(fromSetting) : null;
  return Math.min(max, Math.max(min, c ?? s ?? def));
}
function resolveMaxAgentSteps(config, settingValue) {
  return resolveClampedInt(config.max_agent_steps, settingValue, DEFAULT_MAX_AGENT_STEPS, 1, MAX_AGENT_STEPS_CAP);
}
function resolveMaxToolRetries(config, settingValue) {
  return resolveClampedInt(config.max_tool_retries, settingValue, DEFAULT_MAX_TOOL_RETRIES, 1, 10);
}
function resolveDevelopmentGranularity(config, settingValue) {
  const val = resolveClampedInt(config.development_granularity, settingValue, DEFAULT_DEVELOPMENT_GRANULARITY, 1, 3);
  return val;
}
function resolveEffectiveContextLength(modelId, detectedActive, config) {
  const validDetected = typeof detectedActive === "number" && Number.isFinite(detectedActive) && detectedActive > 0 ? Math.floor(detectedActive) : null;
  const perModelRaw = modelId ? config.model_context_limits[modelId] : null;
  const perModel = typeof perModelRaw === "number" && Number.isFinite(perModelRaw) && perModelRaw > 0 ? Math.floor(perModelRaw) : null;
  if (perModel !== null) return perModel;
  const validManual = typeof config.manual_context_limit === "number" && Number.isFinite(config.manual_context_limit) && config.manual_context_limit > 0 ? Math.floor(config.manual_context_limit) : null;
  if (validManual !== null) return validDetected !== null ? Math.min(validDetected, validManual) : validManual;
  if (validDetected !== null) return validDetected;
  return config.default_context_limit > 0 ? config.default_context_limit : DEFAULT_CONTEXT_LIMIT;
}

// src/infra/llm/client.ts
init_logger();

// src/infra/llm/modelApi.ts
init_logger();

// src/infra/llm/providerDetect.ts
var detectedByUrl = /* @__PURE__ */ new Map();
function getCachedProvider(baseUrl, configured) {
  if (configured !== "auto") return configured;
  const cached = detectedByUrl.get(baseUrl);
  if (cached) return cached;
  if (/:11434\b/i.test(baseUrl)) return "ollama";
  if (/:8000\b/i.test(baseUrl)) return "vllm";
  if (/:8080\b/i.test(baseUrl)) return "llamacpp";
  return "lmstudio";
}
function setCachedProvider(baseUrl, provider) {
  detectedByUrl.set(baseUrl, provider);
}
function mapOpenAiModels(rawList, fallbackLoaded) {
  return rawList.map((m) => {
    const loadedInstances = m.loaded_instances;
    const firstInstance = loadedInstances?.[0];
    const instanceCfg = firstInstance?.config;
    const isLoaded = fallbackLoaded || m.state === "loaded" || Array.isArray(loadedInstances) && loadedInstances.length > 0;
    const id = m.key || m.id;
    return {
      id,
      key: m.key,
      type: m.type,
      publisher: m.publisher || m.owned_by,
      arch: m.arch,
      quantization: m.quantization?.name ?? m.quantization,
      vision: m.type === "vlm" || m.vision === true || /vl|vision|llava|pixtral|gemma-?3|minicpm-?v/i.test(`${id} ${m.arch || ""}`),
      state: isLoaded ? "loaded" : "not-loaded",
      max_context_length: typeof m.max_context_length === "number" ? m.max_context_length : typeof m.max_model_len === "number" ? m.max_model_len : null,
      active_context_length: typeof instanceCfg?.context_length === "number" ? instanceCfg.context_length : typeof m.loaded_context_length === "number" ? m.loaded_context_length : null,
      instance_id: firstInstance?.id || m.instance_id || id
    };
  });
}
async function fetchOllamaModels(baseUrl, headers, safeFetch) {
  const tagsRes = await safeFetch(`${baseUrl}/api/tags`, { headers }, "GET /api/tags");
  if (!tagsRes.ok) return null;
  const tagsJson = await tagsRes.json();
  const psMap = /* @__PURE__ */ new Map();
  try {
    const psRes = await safeFetch(`${baseUrl}/api/ps`, { headers }, "GET /api/ps");
    if (psRes.ok) {
      const psJson = await psRes.json();
      for (const p of psJson.models || []) {
        const name = String(p.model || p.name || "");
        if (name) psMap.set(name, typeof p.context_length === "number" ? p.context_length : null);
      }
    }
  } catch {
  }
  return (tagsJson.models || []).map((m) => {
    const id = String(m.model || m.name || "");
    const details = m.details || {};
    const isLoaded = psMap.has(id);
    return {
      id,
      arch: details.family,
      quantization: details.quantization_level,
      vision: /vl|vision|llava|gemma3|minicpm/i.test(`${id} ${String(details.family || "")}`),
      state: isLoaded ? "loaded" : "not-loaded",
      max_context_length: null,
      active_context_length: psMap.get(id) ?? null,
      instance_id: id
    };
  });
}
function applyProviderReasoning(body, messages, provider, effort, control = "auto") {
  if (!effort || control === "off") return messages;
  if (control === "api_effort" || control === "auto") {
    body.reasoning_effort = effort;
    if (provider === "vllm" || provider === "llamacpp" || provider === "lmstudio" && effort === "none") {
      body.chat_template_kwargs = { enable_thinking: effort !== "none" };
    }
    if (provider === "ollama") body.think = effort !== "none";
  }
  const tag = control === "qwen_no_think" ? effort === "none" ? "/no_think" : effort === "high" ? "/think" : "" : "";
  if (!tag) return messages;
  const idx = [...messages].reverse().findIndex((m) => m.role === "user");
  if (idx < 0) return messages;
  const targetIdx = messages.length - 1 - idx;
  const target = messages[targetIdx];
  const copy = messages.slice();
  if (typeof target.content === "string") {
    if (!target.content.includes(tag)) copy[targetIdx] = { ...target, content: `${target.content}
${tag}` };
  } else if (Array.isArray(target.content)) {
    copy[targetIdx] = {
      ...target,
      content: target.content.map((p, i) => i === 0 && p.type === "text" && !p.text.includes(tag) ? { ...p, text: `${p.text}
${tag}` } : p)
    };
  }
  return copy;
}

// src/infra/llm/modelApi.ts
async function fetchModelsList(baseUrl, headers, safeFetch, configuredProvider = "auto") {
  const failures = [];
  if (configuredProvider === "ollama" || configuredProvider === "auto" && /:11434\b/i.test(baseUrl)) {
    try {
      const ollama = await fetchOllamaModels(baseUrl, headers, safeFetch);
      if (ollama) {
        setCachedProvider(baseUrl, "ollama");
        return ollama;
      }
    } catch (err) {
      failures.push(`/api/tags -> ${formatErrorDetails(err).message}`);
    }
  }
  const endpoints = configuredProvider === "lmstudio" || configuredProvider === "auto" ? ["/api/v1/models", "/api/v0/models", "/v1/models"] : ["/v1/models"];
  for (const endpoint of endpoints) {
    try {
      const res = await safeFetch(`${baseUrl}${endpoint}`, { headers }, `GET ${endpoint}`);
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        failures.push(`${endpoint} -> HTTP ${res.status}${body ? `: ${body.slice(0, 120)}` : ""}`);
        continue;
      }
      const json = await res.json();
      const rawList = json.models || json.data || [];
      const isLms = endpoint.startsWith("/api/");
      const resolved = configuredProvider !== "auto" ? configuredProvider : isLms ? "lmstudio" : /:8000\b/i.test(baseUrl) ? "vllm" : /:8080\b/i.test(baseUrl) ? "llamacpp" : "openai-compatible";
      setCachedProvider(baseUrl, resolved);
      return mapOpenAiModels(rawList, !isLms);
    } catch (err) {
      failures.push(`${endpoint} -> ${formatErrorDetails(err).message}`);
    }
  }
  if (configuredProvider === "auto" && !/:11434\b/i.test(baseUrl)) {
    try {
      const ollama = await fetchOllamaModels(baseUrl, headers, safeFetch);
      if (ollama) {
        setCachedProvider(baseUrl, "ollama");
        return ollama;
      }
    } catch (err) {
      failures.push(`/api/tags -> ${formatErrorDetails(err).message}`);
    }
  }
  const detail = failures.join("; ");
  logError("LMStudioClient", `listModels failed for ${baseUrl}: ${detail}`);
  throw new Error(`Could not connect to local LLM server at ${baseUrl} (${detail}). Ensure LM Studio / Ollama / vLLM is running.`);
}
async function postLoadModel(baseUrl, headers, safeFetch, modelId, contextLength, loadDefaults, configuredProvider = "auto") {
  const provider = getCachedProvider(baseUrl, configuredProvider);
  const effectiveCtx = typeof contextLength === "number" && contextLength > 0 ? contextLength : typeof loadDefaults?.context_length === "number" && loadDefaults.context_length > 0 ? loadDefaults.context_length : null;
  if (provider === "ollama") {
    logInfo("OllamaClient", `Warming model ${modelId} (num_ctx=${effectiveCtx ?? "default"})`);
    const body = { model: modelId, messages: [], keep_alive: "10m" };
    if (effectiveCtx !== null) body.options = { num_ctx: effectiveCtx };
    const res2 = await safeFetch(`${baseUrl}/api/chat`, { method: "POST", headers, body: JSON.stringify(body) }, `Warm Ollama model ${modelId}`);
    if (!res2.ok) throw new Error(`Failed to warm Ollama model (${res2.status}): ${await res2.text()}`);
    return;
  }
  if (provider !== "lmstudio") return;
  const fullPayload = { model: modelId };
  if (effectiveCtx !== null) fullPayload.context_length = effectiveCtx;
  if (typeof loadDefaults?.eval_batch_size === "number" && loadDefaults.eval_batch_size > 0) fullPayload.eval_batch_size = loadDefaults.eval_batch_size;
  if (typeof loadDefaults?.max_concurrent_predictions === "number" && loadDefaults.max_concurrent_predictions > 0) fullPayload.max_concurrent_predictions = loadDefaults.max_concurrent_predictions;
  if (typeof loadDefaults?.unified_kv_cache === "boolean") fullPayload.unified_kv_cache = loadDefaults.unified_kv_cache;
  if (typeof loadDefaults?.gpu_offload === "number" && loadDefaults.gpu_offload >= 0) fullPayload.gpu_offload = loadDefaults.gpu_offload;
  if (typeof loadDefaults?.cpu_threads === "number" && loadDefaults.cpu_threads > 0) fullPayload.cpu_threads = loadDefaults.cpu_threads;
  logInfo("LMStudioClient", `Loading model ${modelId} (ctx=${effectiveCtx ?? "default"})`);
  let res = await safeFetch(`${baseUrl}/api/v1/models/load`, { method: "POST", headers, body: JSON.stringify(fullPayload) }, `Load model ${modelId}`);
  if (!res.ok && (res.status === 400 || res.status === 422) && Object.keys(fullPayload).length > 1) {
    const minimal = { model: modelId };
    if (effectiveCtx !== null) minimal.context_length = effectiveCtx;
    logWarn("LMStudioClient", `Load model ${modelId} returned HTTP ${res.status}; retrying with minimal payload`);
    res = await safeFetch(`${baseUrl}/api/v1/models/load`, { method: "POST", headers, body: JSON.stringify(minimal) }, `Load model ${modelId} (minimal)`);
  }
  if (!res.ok) throw new Error(`Failed to load model (${res.status}): ${await res.text()}`);
}
async function postUnloadModel(baseUrl, headers, safeFetch, instanceId, configuredProvider = "auto") {
  const provider = getCachedProvider(baseUrl, configuredProvider);
  if (provider === "ollama") {
    const res2 = await safeFetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers,
      body: JSON.stringify({ model: instanceId, messages: [], keep_alive: 0 })
    }, `Unload Ollama model ${instanceId}`);
    if (!res2.ok) throw new Error(`Failed to unload Ollama model (${res2.status}): ${await res2.text()}`);
    return;
  }
  if (provider !== "lmstudio") return;
  const res = await safeFetch(`${baseUrl}/api/v1/models/unload`, {
    method: "POST",
    headers,
    body: JSON.stringify({ instance_id: instanceId })
  }, `Unload model ${instanceId}`);
  if (!res.ok) throw new Error(`Failed to unload model (${res.status}): ${await res.text()}`);
}

// src/infra/llm/types.ts
function getMessageTextContent(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((part) => part.type === "text" ? part.text : "[Image]").join("\n");
}

// src/infra/llm/ollamaChat.ts
function toOllamaMessages(messages) {
  return messages.map((m) => {
    const out = { role: m.role };
    if (Array.isArray(m.content)) {
      const texts = [];
      const images = [];
      for (const p of m.content) {
        if (p.type === "text") texts.push(p.text);
        else if (p.type === "image_url" && p.image_url?.url) {
          const b64 = p.image_url.url.replace(/^data:[^;]+;base64,/, "");
          images.push(b64);
        }
      }
      out.content = texts.join("\n");
      if (images.length > 0) out.images = images;
    } else {
      out.content = getMessageTextContent(m.content);
    }
    if (m.tool_calls?.length) {
      out.tool_calls = m.tool_calls.map((tc) => {
        let args = {};
        try {
          args = JSON.parse(tc.function.arguments || "{}");
        } catch {
          args = {};
        }
        return { type: "function", function: { name: tc.function.name, arguments: args } };
      });
    }
    return out;
  });
}
async function streamOllamaChat(opts) {
  const options = { temperature: opts.temperature };
  if (typeof opts.maxTokens === "number" && opts.maxTokens > 0) options.num_predict = opts.maxTokens;
  if (typeof opts.numCtx === "number" && opts.numCtx > 0) options.num_ctx = opts.numCtx;
  const body = {
    model: opts.model,
    messages: toOllamaMessages(opts.messages),
    stream: true,
    options
  };
  if (opts.tools.length > 0) body.tools = opts.tools;
  if (opts.reasoningEffort && opts.reasoningControl !== "off") {
    body.think = opts.reasoningEffort !== "none";
  }
  const res = await opts.safeFetch(`${opts.baseUrl}/api/chat`, {
    method: "POST",
    headers: opts.headers,
    body: JSON.stringify(body),
    signal: opts.signal
  }, `Ollama chat (${opts.model})`);
  if (!res.ok || !res.body) throw new Error(`Ollama chat error (${res.status}): ${await res.text().catch(() => "")}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let fullContent = "";
  const toolCalls = [];
  let usage;
  const idleTimeoutMs = opts.idleTimeoutMs ?? 18e4;
  const timeoutSec = Math.round(idleTimeoutMs / 1e3);
  const readWithWatchdog = () => new Promise((resolve5, reject) => {
    const t = setTimeout(() => {
      void reader.cancel().catch(() => {
      });
      reject(new Error(`Ollama stream idle timeout (${timeoutSec}s)`));
    }, idleTimeoutMs);
    reader.read().then((r) => {
      clearTimeout(t);
      resolve5(r);
    }, (e) => {
      clearTimeout(t);
      reject(e);
    });
  });
  let streamDone = false;
  while (!streamDone) {
    const { done, value } = await readWithWatchdog();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      try {
        const chunk = JSON.parse(line);
        if (chunk.error) throw new Error(`Ollama error: ${chunk.error}`);
        if (chunk.message?.thinking) opts.onReasoning?.(chunk.message.thinking);
        if (chunk.message?.content) {
          fullContent += chunk.message.content;
          opts.onToken(chunk.message.content);
        }
        if (Array.isArray(chunk.message?.tool_calls)) {
          chunk.message.tool_calls.forEach((tc, idx) => {
            if (!tc.function?.name) return;
            toolCalls.push({
              id: `ollama_call_${Date.now()}_${toolCalls.length + idx}`,
              type: "function",
              function: { name: tc.function.name, arguments: JSON.stringify(tc.function.arguments ?? {}) }
            });
          });
        }
        if (chunk.done) {
          const p = chunk.prompt_eval_count || 0;
          const c = chunk.eval_count || 0;
          const tps = chunk.eval_duration && chunk.eval_duration > 0 && c > 0 ? Math.round(c / (chunk.eval_duration / 1e9) * 10) / 10 : void 0;
          usage = { prompt_tokens: p, completion_tokens: c, total_tokens: p + c, tokensPerSec: tps };
          streamDone = true;
          void reader.cancel().catch(() => {
          });
          break;
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith("Ollama error:")) throw err;
      }
    }
  }
  return { content: fullContent, toolCalls, usage };
}
async function completeOllamaOnce(opts) {
  const options = { temperature: opts.temperature };
  if (typeof opts.numCtx === "number" && opts.numCtx > 0) options.num_ctx = opts.numCtx;
  const res = await opts.safeFetch(`${opts.baseUrl}/api/chat`, {
    method: "POST",
    headers: opts.headers,
    body: JSON.stringify({ model: opts.model, messages: toOllamaMessages(opts.messages), stream: false, think: false, options }),
    signal: opts.signal
  }, `Ollama completion (${opts.model})`);
  if (!res.ok) throw new Error(`Ollama error (${res.status}): ${await res.text().catch(() => "")}`);
  const json = await res.json();
  return json.message?.content ?? "";
}

// src/infra/llm/sseStreamParser.ts
init_logger();
async function readSseChatStream(body, onToken, onReasoning, idleTimeoutMs = 18e4) {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let fullContent = "";
  let usage;
  const toolCallMap = /* @__PURE__ */ new Map();
  let inThinkTag = false;
  let tagCarry = "";
  const startedAt = Date.now();
  let streamedChunks = 0;
  let firstByteAt = 0;
  const emitContentChunk = (chunk) => {
    let text = tagCarry + chunk;
    tagCarry = "";
    while (text.length > 0) {
      if (!inThinkTag) {
        const openIdx = text.indexOf("<think>");
        if (openIdx === -1) {
          const partialIdx = text.lastIndexOf("<");
          if (partialIdx !== -1 && "<think>".startsWith(text.slice(partialIdx))) {
            const safe = text.slice(0, partialIdx);
            if (safe) {
              fullContent += safe;
              onToken(safe);
            }
            tagCarry = text.slice(partialIdx);
            break;
          }
          fullContent += text;
          onToken(text);
          break;
        }
        const before = text.slice(0, openIdx);
        if (before) {
          fullContent += before;
          onToken(before);
        }
        inThinkTag = true;
        text = text.slice(openIdx + 7);
      } else {
        const closeIdx = text.indexOf("</think>");
        if (closeIdx === -1) {
          const partialIdx = text.lastIndexOf("<");
          if (partialIdx !== -1 && "</think>".startsWith(text.slice(partialIdx))) {
            const safe = text.slice(0, partialIdx);
            if (safe) onReasoning?.(safe);
            tagCarry = text.slice(partialIdx);
            break;
          }
          onReasoning?.(text);
          break;
        }
        const thought = text.slice(0, closeIdx);
        if (thought) onReasoning?.(thought);
        inThinkTag = false;
        text = text.slice(closeIdx + 8);
      }
    }
  };
  const timeoutSec = Math.round(idleTimeoutMs / 1e3);
  const readWithWatchdog = () => new Promise((resolve5, reject) => {
    const t = setTimeout(() => {
      logWarn("LLM:SSE", `Idle timeout (${timeoutSec}s) chunks=${streamedChunks} chars=${fullContent.length} firstByte=${firstByteAt ? `${firstByteAt - startedAt}ms` : "never"}`);
      void reader.cancel().catch(() => {
      });
      reject(new Error(`LM Studio stream idle timeout (${timeoutSec}s)`));
    }, idleTimeoutMs);
    reader.read().then((r) => {
      clearTimeout(t);
      resolve5(r);
    }, (e) => {
      clearTimeout(t);
      reject(e);
    });
  });
  let streamDone = false;
  while (!streamDone) {
    const { done, value } = await readWithWatchdog();
    if (done) {
      logInfo("LLM:SSE", `Stream EOF chunks=${streamedChunks} chars=${fullContent.length} ms=${Date.now() - startedAt}`);
      break;
    }
    if (!firstByteAt) {
      firstByteAt = Date.now();
      logInfo("LLM:SSE", `First byte in ${firstByteAt - startedAt}ms`);
    }
    buffer += decoder.decode(value, { stream: true });
    if (buffer.length > 2 * 1024 * 1024) throw new Error("LM Studio SSE buffer exceeded 2MB without newline.");
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || !line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") {
        logInfo("LLM:SSE", `Received [DONE] chunks=${streamedChunks} chars=${fullContent.length} ms=${Date.now() - startedAt}`);
        streamDone = true;
        void reader.cancel().catch(() => {
        });
        break;
      }
      try {
        const parsed = JSON.parse(payload);
        if (parsed.error) {
          const errMsg = typeof parsed.error === "string" ? parsed.error : parsed.error.message || JSON.stringify(parsed.error);
          throw new Error(`LM Studio stream error: ${errMsg}`);
        }
        if (parsed.usage) usage = parsed.usage;
        const delta = parsed.choices?.[0]?.delta;
        if (!delta) continue;
        const reasoningDelta = delta.reasoning_content || delta.reasoning;
        if (reasoningDelta || delta.content || delta.tool_calls) streamedChunks++;
        if (reasoningDelta) onReasoning?.(reasoningDelta);
        if (delta.content) emitContentChunk(delta.content);
        if (delta.tool_calls) {
          for (const tcDelta of delta.tool_calls) {
            const existing = toolCallMap.get(tcDelta.index) ?? {
              id: tcDelta.id || `call_${tcDelta.index}`,
              type: "function",
              function: { name: "", arguments: "" }
            };
            if (tcDelta.id) existing.id = tcDelta.id;
            if (tcDelta.function?.name) existing.function.name += tcDelta.function.name;
            if (tcDelta.function?.arguments) existing.function.arguments += tcDelta.function.arguments;
            toolCallMap.set(tcDelta.index, existing);
          }
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith("LM Studio stream error:")) throw err;
        logWarn("LMStudioClient:SSE", `Malformed SSE chunk: ${payload.slice(0, 160)}`, err);
      }
    }
  }
  if (tagCarry) {
    if (inThinkTag) onReasoning?.(tagCarry);
    else {
      fullContent += tagCarry;
      onToken(tagCarry);
    }
  }
  const elapsedSec = Math.max(0.1, (Date.now() - startedAt) / 1e3);
  const genTokens = usage?.completion_tokens || streamedChunks;
  const tokensPerSec = genTokens > 0 ? Math.round(genTokens / elapsedSec * 10) / 10 : void 0;
  if (usage && tokensPerSec) usage = { ...usage, tokensPerSec };
  else if (!usage && tokensPerSec) usage = { prompt_tokens: 0, completion_tokens: streamedChunks, total_tokens: streamedChunks, tokensPerSec };
  return {
    content: fullContent,
    toolCalls: Array.from(toolCallMap.entries()).sort(([a], [b]) => a - b).map(([, tc]) => tc),
    usage
  };
}

// src/infra/llm/fimClient.ts
async function requestInlineCompletion(p) {
  const fimPrompt = `<|fim_prefix|>${p.prefix}<|fim_suffix|>${p.suffix}<|fim_middle|>`;
  try {
    const fimRes = await p.safeFetch(`${p.baseUrl}/v1/completions`, {
      method: "POST",
      headers: p.headers,
      body: JSON.stringify({
        model: p.model,
        prompt: fimPrompt,
        max_tokens: p.maxTokens,
        temperature: 0.1,
        stream: false,
        stop: ["\n\n", "<|fim_pad|>", "<|endoftext|>", "<|im_end|>"]
      }),
      signal: p.signal
    }, `Inline FIM (${p.model})`);
    if (fimRes.ok) {
      const json2 = await fimRes.json();
      const text = json2.choices?.[0]?.text;
      if (typeof text === "string" && text.length > 0) return text;
    }
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") throw err;
  }
  if (p.signal?.aborted) return "";
  const messages = [
    {
      role: "system",
      content: "You are a fast inline code completion engine. Return ONLY the exact code continuation at <CURSOR>, with no markdown fences and no explanation."
    },
    {
      role: "user",
      content: `Language: ${p.languageId}
Complete at <CURSOR>:
${p.prefix}<CURSOR>${p.suffix}`
    }
  ];
  const body = {
    model: p.model,
    messages,
    max_tokens: p.maxTokens,
    temperature: 0.1,
    stream: false,
    stop: ["\n\n", "```"]
  };
  const effectiveMsgs = applyProviderReasoning(body, messages, p.provider, "none", "auto");
  let res = await p.safeFetch(`${p.baseUrl}/v1/chat/completions`, {
    method: "POST",
    headers: p.headers,
    body: JSON.stringify({ ...body, messages: effectiveMsgs }),
    signal: p.signal
  }, `Inline chat (${p.model})`);
  if (!res.ok && res.status === 400 && (body.reasoning_effort !== void 0 || body.chat_template_kwargs !== void 0)) {
    const cleanBody = { ...body };
    delete cleanBody.reasoning_effort;
    delete cleanBody.chat_template_kwargs;
    res = await p.safeFetch(`${p.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: p.headers,
      body: JSON.stringify({ ...cleanBody, messages: effectiveMsgs }),
      signal: p.signal
    }, `Inline chat (${p.model})`);
  }
  if (!res.ok) return "";
  const json = await res.json();
  return json.choices?.[0]?.message?.content ?? "";
}

// src/infra/llm/providerAdapter.ts
init_logger();
var ollamaAdapter = {
  id: "ollama",
  supports: (ctx) => ctx.provider === "ollama" && ctx.ollamaUseNativeChat,
  completeOnce: (ctx, model, messages, signal, temperature = 0.1) => completeOllamaOnce({ baseUrl: ctx.baseUrl, headers: ctx.headers, safeFetch: ctx.safeFetch, model, messages, signal, temperature, numCtx: ctx.numCtx }),
  completeInline: (ctx, model, prefix, suffix, maxTokens, languageId, signal) => requestInlineCompletion({ baseUrl: ctx.baseUrl, headers: ctx.headers, safeFetch: ctx.safeFetch, provider: ctx.provider, model, prefix, suffix, maxTokens, languageId, signal }),
  streamChat: (ctx, opts) => streamOllamaChat({
    baseUrl: ctx.baseUrl,
    headers: ctx.headers,
    safeFetch: ctx.safeFetch,
    model: opts.model,
    messages: opts.messages,
    tools: opts.tools,
    signal: opts.signal,
    temperature: opts.temperature,
    maxTokens: opts.maxTokens,
    numCtx: ctx.numCtx,
    reasoningEffort: opts.reasoningEffort,
    reasoningControl: opts.reasoningControl,
    idleTimeoutMs: ctx.streamIdleTimeoutMs,
    onToken: opts.onToken,
    onReasoning: opts.onReasoning
  })
};
var openAiCompatibleAdapter = {
  id: "openai-compatible",
  supports: () => true,
  async completeOnce(ctx, model, messages, signal, temperature = 0.1) {
    const t0 = Date.now();
    logInfo("LLM", `completeOnce(stream) start model=${model} msgs=${messages.length}`);
    const body = { model, messages, temperature, stream: true };
    const effectiveMsgs = applyProviderReasoning(body, messages, ctx.provider, "none", "auto");
    let res = await ctx.safeFetch(`${ctx.baseUrl}/v1/chat/completions`, { method: "POST", headers: ctx.headers, body: JSON.stringify({ ...body, messages: effectiveMsgs }), signal }, `Chat completion (${model})`);
    if (!res.ok && res.status === 400 && (body.reasoning_effort !== void 0 || body.chat_template_kwargs !== void 0)) {
      const errTxt = await res.text().catch(() => "");
      if (/reasoning_effort|chat_template_kwargs|invalid_request_error/i.test(errTxt)) {
        const cleanBody = { ...body };
        delete cleanBody.reasoning_effort;
        delete cleanBody.chat_template_kwargs;
        res = await ctx.safeFetch(`${ctx.baseUrl}/v1/chat/completions`, { method: "POST", headers: ctx.headers, body: JSON.stringify({ ...cleanBody, messages: effectiveMsgs }), signal }, `Chat completion (${model})`);
      } else {
        throw new Error(`LLM error (400): ${errTxt}`);
      }
    }
    if (!res.ok || !res.body) throw new Error(`LLM error (${res.status}): ${await res.text().catch(() => "")}`);
    const streamed = await readSseChatStream(res.body, () => {
    }, void 0, ctx.streamIdleTimeoutMs);
    logInfo("LLM", `completeOnce(stream) done model=${model} ms=${Date.now() - t0} chars=${streamed.content.length}`);
    return streamed.content;
  },
  completeInline: (ctx, model, prefix, suffix, maxTokens, languageId, signal) => requestInlineCompletion({ baseUrl: ctx.baseUrl, headers: ctx.headers, safeFetch: ctx.safeFetch, provider: ctx.provider, model, prefix, suffix, maxTokens, languageId, signal }),
  async streamChat(ctx, opts) {
    logInfo("LLM", `streamChat start model=${opts.model} msgs=${opts.messages.length} tools=${opts.tools.length} effort=${opts.reasoningEffort ?? "default"}`);
    const body = { model: opts.model, messages: opts.messages, temperature: opts.temperature, stream: true, stream_options: { include_usage: true } };
    if (typeof opts.maxTokens === "number" && opts.maxTokens > 0) body.max_tokens = opts.maxTokens;
    if (opts.tools.length > 0) {
      body.tools = opts.tools;
      body.tool_choice = "auto";
    }
    const effectiveMsgs = applyProviderReasoning(body, opts.messages, ctx.provider, opts.reasoningEffort, opts.reasoningControl);
    const attemptStream = async (msgs) => {
      let emitted = false;
      let res = await ctx.safeFetch(`${ctx.baseUrl}/v1/chat/completions`, { method: "POST", headers: ctx.headers, body: JSON.stringify({ ...body, messages: msgs }), signal: opts.signal }, `Stream chat (${opts.model})`);
      if (!res.ok && res.status === 400 && (body.reasoning_effort !== void 0 || body.chat_template_kwargs !== void 0)) {
        const errTxt = await res.text().catch(() => "");
        if (/reasoning_effort|chat_template_kwargs|invalid_request_error/i.test(errTxt)) {
          const cleanBody = { ...body };
          delete cleanBody.reasoning_effort;
          delete cleanBody.chat_template_kwargs;
          res = await ctx.safeFetch(`${ctx.baseUrl}/v1/chat/completions`, { method: "POST", headers: ctx.headers, body: JSON.stringify({ ...cleanBody, messages: msgs }), signal: opts.signal }, `Stream chat (${opts.model})`);
        } else {
          throw new Error(`LLM chat error (400): ${errTxt}`);
        }
      }
      if (!res.ok || !res.body) throw new Error(`LLM chat error (${res.status}): ${await res.text().catch(() => "")}`);
      return readSseChatStream(res.body, (d) => {
        emitted = true;
        opts.onToken(d);
      }, (d) => {
        emitted = true;
        opts.onReasoning?.(d);
      }, ctx.streamIdleTimeoutMs).catch((e) => {
        e._emitted = emitted;
        throw e;
      });
    };
    try {
      return await attemptStream(effectiveMsgs);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const emitted = Boolean(err?._emitted);
      if (!emitted && !opts.signal.aborted && /ECONNRESET|socket hang up|terminated|fetch failed|stream idle timeout/i.test(msg)) {
        logWarn("LLM", `Retrying streamChat after zero-token failure: ${msg}`);
        await new Promise((r) => setTimeout(r, 400));
        return await attemptStream(effectiveMsgs.length > 8 ? [effectiveMsgs[0], ...effectiveMsgs.slice(-7)] : effectiveMsgs);
      }
      throw err;
    }
  }
};
var adapters = [ollamaAdapter, openAiCompatibleAdapter];
function resolveProviderAdapter(ctx) {
  return adapters.find((a) => a.supports(ctx)) ?? openAiCompatibleAdapter;
}

// src/infra/llm/client.ts
var LMStudioClient = class {
  highQueue = [];
  lowQueue = [];
  activeReq = false;
  isBusy() {
    return this.activeReq || this.highQueue.length > 0;
  }
  enqueue(fn, priority = "high") {
    return new Promise((resolve5, reject) => {
      const task = () => {
        this.activeReq = true;
        fn().then(resolve5, reject).finally(() => {
          this.activeReq = false;
          const next = this.highQueue.shift() || this.lowQueue.shift();
          if (next) next();
        });
      };
      if (!this.activeReq) task();
      else if (priority === "high") this.highQueue.push(task);
      else this.lowQueue.push(task);
    });
  }
  getConfig() {
    const cfg = vscode2.workspace.getConfiguration("studioCompanion");
    const baseUrl = (cfg.get("baseUrl") || "http://localhost:1234").replace(/\/+$/, "");
    const apiToken = (cfg.get("apiToken") || "").trim();
    const temperature = cfg.get("temperature") ?? 0.2;
    const provider = cfg.get("provider") || "auto";
    const ollamaUseNativeChat = cfg.get("ollamaUseNativeChat") ?? true;
    const numCtx = cfg.get("manualContextLimit") ?? cfg.get("defaultContextLimit") ?? null;
    const streamIdleTimeoutMs = resolveClampedInt(null, cfg.get("streamIdleTimeoutSeconds"), DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS, 15, 1800) * 1e3;
    return { baseUrl, apiToken, temperature, provider, ollamaUseNativeChat, numCtx, streamIdleTimeoutMs };
  }
  async safeFetch(url, init, action) {
    try {
      return await fetch(url, init);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") throw err;
      const { message } = formatErrorDetails(err);
      const isDropped = /ECONNRESET|ECONNREFUSED|terminated|socket hang up|other side closed/i.test(message);
      const hint = isDropped ? " \u2014 Local LLM server may have been closed or killed by the OS due to low memory (OOM). Lower context_length / defaultContextLimit or close unused apps." : "";
      const wrapped = new Error(`${action} failed reaching ${url}: ${message}${hint}`);
      wrapped.cause = err;
      logError("LMStudioClient", `${action} network error`, wrapped);
      throw wrapped;
    }
  }
  headers() {
    const { apiToken } = this.getConfig();
    const h2 = { "Content-Type": "application/json" };
    if (apiToken) h2["Authorization"] = `Bearer ${apiToken}`;
    return h2;
  }
  buildCallContext() {
    const { baseUrl, provider, ollamaUseNativeChat, numCtx, streamIdleTimeoutMs } = this.getConfig();
    return {
      baseUrl,
      headers: this.headers(),
      safeFetch: (u, i, a) => this.safeFetch(u, i, a),
      provider: getCachedProvider(baseUrl, provider),
      ollamaUseNativeChat,
      numCtx,
      streamIdleTimeoutMs
    };
  }
  listModels() {
    const { baseUrl, provider } = this.getConfig();
    return fetchModelsList(baseUrl, this.headers(), (u, i, a) => this.safeFetch(u, i, a), provider);
  }
  loadModel(modelId, contextLength, loadDefaults) {
    const { baseUrl, provider } = this.getConfig();
    return postLoadModel(baseUrl, this.headers(), (u, i, a) => this.safeFetch(u, i, a), modelId, contextLength, loadDefaults, provider);
  }
  unloadModel(instanceId) {
    const { baseUrl, provider } = this.getConfig();
    return postUnloadModel(baseUrl, this.headers(), (u, i, a) => this.safeFetch(u, i, a), instanceId, provider);
  }
  completeInline(model, prefix, suffix, maxTokens, languageId, signal) {
    return this.enqueue(async () => {
      const ctx = this.buildCallContext();
      return resolveProviderAdapter(ctx).completeInline(ctx, model, prefix, suffix, maxTokens, languageId, signal);
    }, "low");
  }
  completeOnce(model, messages, signal, temperatureOverride = 0.1) {
    return this.enqueue(async () => {
      const ctx = this.buildCallContext();
      return resolveProviderAdapter(ctx).completeOnce(ctx, model, messages, signal, temperatureOverride);
    }, "low");
  }
  streamChat(model, messages, tools, signal, onToken, onReasoning, temperatureOverride, maxTokensOverride, reasoningEffort, reasoningControl) {
    return this.enqueue(async () => {
      const { temperature } = this.getConfig();
      const ctx = this.buildCallContext();
      return resolveProviderAdapter(ctx).streamChat(ctx, {
        model,
        messages,
        tools,
        signal,
        onToken,
        onReasoning,
        temperature: temperatureOverride ?? temperature,
        maxTokens: maxTokensOverride,
        reasoningEffort,
        reasoningControl
      });
    });
  }
};

// src/ui/sidebar/SidebarProvider.ts
init_logger();
init_context();

// src/engine/context/compactor.ts
init_context();

// src/core/config/contextConfig.ts
var vscode5 = __toESM(require("vscode"));
init_workspaceRoot();
var CONFIG_REL = [".studio_companion", "config", "context_config.json"];
var LEGACY_CONFIG_REL = [".studio_companion", "context_config.json"];
function getContextConfigUri() {
  const root = getActiveWorkspaceRootUri();
  return root ? vscode5.Uri.joinPath(root, ...CONFIG_REL) : null;
}
async function ensureContextConfig() {
  const root = getActiveWorkspaceRootUri();
  if (!root) return null;
  const dirUri = vscode5.Uri.joinPath(root, ".studio_companion", "config");
  const fileUri = vscode5.Uri.joinPath(root, ...CONFIG_REL);
  const legacyUri = vscode5.Uri.joinPath(root, ...LEGACY_CONFIG_REL);
  try {
    await vscode5.workspace.fs.createDirectory(dirUri);
    try {
      await vscode5.workspace.fs.stat(fileUri);
    } catch {
      try {
        await vscode5.workspace.fs.writeFile(fileUri, await vscode5.workspace.fs.readFile(legacyUri));
        await vscode5.workspace.fs.delete(legacyUri, { useTrash: false });
      } catch {
        const seed = { model_context_limits: {}, notes: DEFAULT_CONTEXT_CONFIG.notes };
        await vscode5.workspace.fs.writeFile(fileUri, Buffer.from(JSON.stringify(seed, null, 2) + "\n", "utf8"));
      }
    }
    return fileUri;
  } catch {
    return null;
  }
}
var posInt = (v) => typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : null;
var nonNegInt = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
var pick = (v, allowed, def) => typeof v === "string" && allowed.includes(v) ? v : def;
var trimOrNull = (v) => typeof v === "string" && v.trim() ? v.trim() : null;
function readVsCodeDefaults() {
  const cfg = vscode5.workspace.getConfiguration("studioCompanion");
  const rawThresh = cfg.get("autoCompactThreshold");
  const rawGpu = cfg.get("lmstudioLoadGpuOffload");
  return {
    default_context_limit: posInt(cfg.get("defaultContextLimit")) ?? DEFAULT_CONTEXT_LIMIT,
    manual_context_limit: posInt(cfg.get("manualContextLimit")),
    model_context_limits: {},
    auto_compact_threshold: typeof rawThresh === "number" && Number.isFinite(rawThresh) ? Math.min(0.95, Math.max(0.3, rawThresh)) : DEFAULT_CONTEXT_CONFIG.auto_compact_threshold,
    max_agent_steps: posInt(cfg.get("maxAgentSteps")),
    max_tool_retries: posInt(cfg.get("maxToolRetries")),
    development_granularity: resolveClampedInt(null, cfg.get("developmentGranularity"), DEFAULT_DEVELOPMENT_GRANULARITY, 1, 3),
    stream_idle_timeout_seconds: resolveClampedInt(null, cfg.get("streamIdleTimeoutSeconds"), DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS, 15, 1800),
    terminal_timeout_seconds: resolveClampedInt(null, cfg.get("terminalTimeoutSeconds"), DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600),
    llm_router_timeout_ms: resolveClampedInt(null, cfg.get("llmRouterTimeoutMs"), DEFAULT_LLM_ROUTER_TIMEOUT_MS, 500, 3e4),
    stream_batch_interval_ms: resolveClampedInt(null, cfg.get("streamBatchIntervalMs"), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250),
    tool_output_max_chars: resolveClampedInt(null, cfg.get("toolOutputMaxChars"), DEFAULT_TOOL_OUTPUT_MAX_CHARS, 500, 2e4),
    verify_command: trimOrNull(cfg.get("verifyCommand")),
    fast_model: trimOrNull(cfg.get("fastModel")),
    routing: {
      strategy: pick(cfg.get("routingStrategy"), ["hybrid", "separate_models", "single_model_effort"], DEFAULT_ROUTING_CONFIG.strategy),
      small_model: trimOrNull(cfg.get("smallModel")),
      use_llm_router: typeof cfg.get("useLlmRouter") === "boolean" ? Boolean(cfg.get("useLlmRouter")) : DEFAULT_ROUTING_CONFIG.use_llm_router,
      reasoning_control: pick(cfg.get("reasoningControl"), ["auto", "api_effort", "qwen_no_think", "off"], DEFAULT_ROUTING_CONFIG.reasoning_control),
      default_effort: pick(cfg.get("defaultReasoningEffort"), ["none", "low", "medium", "high"], DEFAULT_ROUTING_CONFIG.default_effort)
    },
    lmstudio_load_defaults: {
      context_length: posInt(cfg.get("lmstudioLoadContextLength")) ?? DEFAULT_LOAD_DEFAULTS.context_length,
      eval_batch_size: posInt(cfg.get("lmstudioLoadEvalBatchSize")) ?? DEFAULT_LOAD_DEFAULTS.eval_batch_size,
      max_concurrent_predictions: posInt(cfg.get("lmstudioLoadMaxConcurrentPredictions")) ?? DEFAULT_LOAD_DEFAULTS.max_concurrent_predictions,
      unified_kv_cache: typeof cfg.get("lmstudioLoadUnifiedKvCache") === "boolean" ? Boolean(cfg.get("lmstudioLoadUnifiedKvCache")) : DEFAULT_LOAD_DEFAULTS.unified_kv_cache,
      gpu_offload: typeof rawGpu === "number" && rawGpu >= 0 ? rawGpu : DEFAULT_LOAD_DEFAULTS.gpu_offload,
      cpu_threads: posInt(cfg.get("lmstudioLoadCpuThreads")) ?? DEFAULT_LOAD_DEFAULTS.cpu_threads
    },
    notes: DEFAULT_CONTEXT_CONFIG.notes
  };
}
async function readContextConfig() {
  const uri = await ensureContextConfig();
  const vsDef = readVsCodeDefaults();
  if (!uri) return vsDef;
  try {
    const parsed = JSON.parse(Buffer.from(await vscode5.workspace.fs.readFile(uri)).toString("utf8"));
    const modelLimits = {};
    if (parsed.model_context_limits && typeof parsed.model_context_limits === "object") {
      for (const [k, v] of Object.entries(parsed.model_context_limits)) modelLimits[k] = posInt(v);
    }
    const rawT = parsed.auto_compact_threshold;
    const rawL = parsed.lmstudio_load_defaults;
    const rawR = parsed.routing;
    return {
      default_context_limit: posInt(parsed.default_context_limit) ?? vsDef.default_context_limit,
      manual_context_limit: posInt(parsed.manual_context_limit) ?? vsDef.manual_context_limit,
      model_context_limits: modelLimits,
      auto_compact_threshold: typeof rawT === "number" && Number.isFinite(rawT) ? Math.min(0.95, Math.max(0.3, rawT)) : vsDef.auto_compact_threshold,
      max_agent_steps: posInt(parsed.max_agent_steps) !== null ? resolveClampedInt(posInt(parsed.max_agent_steps), null, DEFAULT_MAX_AGENT_STEPS, 1, MAX_AGENT_STEPS_CAP) : null,
      max_tool_retries: posInt(parsed.max_tool_retries) !== null ? resolveClampedInt(posInt(parsed.max_tool_retries), null, DEFAULT_MAX_TOOL_RETRIES, 1, 10) : null,
      development_granularity: resolveClampedInt(posInt(parsed.development_granularity), vsDef.development_granularity, DEFAULT_DEVELOPMENT_GRANULARITY, 1, 3),
      stream_idle_timeout_seconds: resolveClampedInt(posInt(parsed.stream_idle_timeout_seconds), vsDef.stream_idle_timeout_seconds, DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS, 15, 1800),
      terminal_timeout_seconds: resolveClampedInt(posInt(parsed.terminal_timeout_seconds), vsDef.terminal_timeout_seconds, DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600),
      llm_router_timeout_ms: resolveClampedInt(posInt(parsed.llm_router_timeout_ms), vsDef.llm_router_timeout_ms, DEFAULT_LLM_ROUTER_TIMEOUT_MS, 500, 3e4),
      stream_batch_interval_ms: resolveClampedInt(nonNegInt(parsed.stream_batch_interval_ms), vsDef.stream_batch_interval_ms, DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250),
      tool_output_max_chars: resolveClampedInt(posInt(parsed.tool_output_max_chars), vsDef.tool_output_max_chars, DEFAULT_TOOL_OUTPUT_MAX_CHARS, 500, 2e4),
      verify_command: trimOrNull(parsed.verify_command) ?? vsDef.verify_command,
      fast_model: trimOrNull(parsed.fast_model) ?? vsDef.fast_model,
      routing: {
        strategy: pick(rawR?.strategy, ["hybrid", "separate_models", "single_model_effort"], vsDef.routing.strategy),
        small_model: trimOrNull(rawR?.small_model) ?? vsDef.routing.small_model,
        use_llm_router: typeof rawR?.use_llm_router === "boolean" ? rawR.use_llm_router : vsDef.routing.use_llm_router,
        reasoning_control: pick(rawR?.reasoning_control, ["auto", "api_effort", "qwen_no_think", "off"], vsDef.routing.reasoning_control),
        default_effort: pick(rawR?.default_effort, ["none", "low", "medium", "high"], vsDef.routing.default_effort)
      },
      lmstudio_load_defaults: {
        context_length: posInt(rawL?.context_length) ?? vsDef.lmstudio_load_defaults.context_length,
        eval_batch_size: posInt(rawL?.eval_batch_size) ?? (rawL?.eval_batch_size === null ? null : vsDef.lmstudio_load_defaults.eval_batch_size),
        max_concurrent_predictions: posInt(rawL?.max_concurrent_predictions) ?? (rawL?.max_concurrent_predictions === null ? null : vsDef.lmstudio_load_defaults.max_concurrent_predictions),
        unified_kv_cache: typeof rawL?.unified_kv_cache === "boolean" ? rawL.unified_kv_cache : rawL?.unified_kv_cache === null ? null : vsDef.lmstudio_load_defaults.unified_kv_cache,
        gpu_offload: typeof rawL?.gpu_offload === "number" && rawL.gpu_offload >= 0 ? rawL.gpu_offload : vsDef.lmstudio_load_defaults.gpu_offload,
        cpu_threads: posInt(rawL?.cpu_threads) ?? (rawL?.cpu_threads === null ? null : vsDef.lmstudio_load_defaults.cpu_threads)
      },
      notes: typeof parsed.notes === "string" && parsed.notes.trim() ? parsed.notes : vsDef.notes
    };
  } catch {
    return vsDef;
  }
}
async function syncModelsInContextConfig(models) {
  const cfg = await readContextConfig();
  const uri = getContextConfigUri();
  if (!uri || models.length === 0) return cfg;
  let changed = false;
  for (const m of models) {
    if (!(m.id in cfg.model_context_limits)) {
      cfg.model_context_limits[m.id] = m.active_context_length ?? null;
      changed = true;
    }
  }
  if (changed) {
    try {
      const disk = JSON.parse(Buffer.from(await vscode5.workspace.fs.readFile(uri)).toString("utf8"));
      disk.model_context_limits = cfg.model_context_limits;
      await vscode5.workspace.fs.writeFile(uri, Buffer.from(JSON.stringify(disk, null, 2) + "\n", "utf8"));
    } catch {
    }
  }
  return cfg;
}
async function resolveFastModel(fallbackModelId) {
  const cfg = await readContextConfig();
  return cfg.fast_model || cfg.routing.small_model || fallbackModelId;
}

// src/engine/context/compactor.ts
init_scratchpad();

// src/engine/context/compactorParser.ts
function normalizeFourLines(lines) {
  const defaults = [
    "Goal: Continue assisting with the active workspace task.",
    "Completed: Prior turns have been condensed into working context.",
    "Blockers: None explicitly recorded.",
    "Next: Address the latest user request."
  ];
  return defaults.map((d, i) => lines[i] || d);
}
function parseCompactionJson(raw) {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const unfenced = withoutThink.replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  const jsonMatch = unfenced.match(/\{[\s\S]*\}/);
  const candidate = jsonMatch ? jsonMatch[0] : unfenced;
  try {
    const obj = JSON.parse(candidate);
    const entities = {
      files: Array.isArray(obj.entities?.files) ? obj.entities.files.map(String).slice(0, 10) : [],
      symbols: Array.isArray(obj.entities?.symbols) ? obj.entities.symbols.map(String).slice(0, 10) : [],
      commands_and_errors: Array.isArray(obj.entities?.commands_and_errors) ? obj.entities.commands_and_errors.map(String).slice(0, 8) : [],
      decisions: Array.isArray(obj.entities?.decisions) ? obj.entities.decisions.map(String).slice(0, 8) : []
    };
    const rawLines = Array.isArray(obj.summary_lines) ? obj.summary_lines.map(String) : [];
    return {
      entities,
      summary_lines: normalizeFourLines(rawLines),
      goal_summary: typeof obj.goal_summary === "string" ? obj.goal_summary.trim() : "",
      new_problem_fix: typeof obj.new_problem_fix === "string" ? obj.new_problem_fix.trim() : ""
    };
  } catch {
    const lines = unfenced.split("\n").map((l) => l.replace(/^[-*\d.)\s]+/, "").trim()).filter(Boolean);
    return {
      entities: { files: [], symbols: [], commands_and_errors: [], decisions: [] },
      summary_lines: normalizeFourLines(lines),
      goal_summary: "",
      new_problem_fix: ""
    };
  }
}

// src/engine/context/compactor.ts
function estimateHistoryTokens(messages) {
  let total = 0;
  for (const m of messages) {
    if (Array.isArray(m.content)) {
      for (const part of m.content) total += part.type === "text" ? estimateTextTokens(part.text) : 512;
    } else {
      total += estimateTextTokens(m.content || "");
    }
    if (m.tool_calls) total += estimateTextTokens(JSON.stringify(m.tool_calls));
  }
  return total;
}
async function compactConversation(client, modelId, history, customFocus, signal) {
  if (history.length < 2) return null;
  const tokensBefore = estimateHistoryTokens(history);
  const [existingGoal, existingEntities, existingProblems] = await Promise.all([
    readScratchFile("goal.md"),
    readScratchFile("extracted_entities.md"),
    readScratchFile("problem_faced.md")
  ]);
  const scratchRef = [
    existingGoal ? `Existing goal.md:
${existingGoal.slice(0, 600)}` : "",
    existingEntities ? `Existing extracted_entities.md:
${existingEntities.slice(0, 600)}` : "",
    existingProblems ? `Existing problem_faced.md:
${existingProblems.slice(-600)}` : ""
  ].filter(Boolean).join("\n\n");
  const transcript = history.map((m) => {
    const body = getMessageTextContent(m.content).slice(0, 1500);
    const tc = m.tool_calls ? ` [ToolCalls: ${m.tool_calls.map((t) => t.function.name).join(", ")}]` : "";
    return `${m.role.toUpperCase()}${tc}: ${body}`;
  }).join("\n\n");
  const focusInstruction = customFocus ? `Pay special attention to: ${customFocus}.` : "";
  const targetModel = await resolveFastModel(modelId);
  const raw = await client.completeOnce(targetModel, [
    {
      role: "system",
      content: [
        "You are a precision conversation compactor for a coding agent.",
        "Compress the entire conversation into a tiny, ultra-dense state representation using .studio_companion/scratch_pad/ as reference.",
        'Return ONLY valid JSON (no <think> tags, no markdown fences): { "entities": { "files": [], "symbols": [], "commands_and_errors": [], "decisions": [] }, "summary_lines": ["Goal: ...", "Completed: ...", "Blockers: ...", "Next: ..."], "goal_summary": "...", "new_problem_fix": "" }',
        "summary_lines MUST be exactly 4 short single-line strings. Keep entities concise (max 8 per array).",
        focusInstruction
      ].filter(Boolean).join("\n")
    },
    {
      role: "user",
      content: [scratchRef ? `=== SCRATCHPAD REFERENCE ===
${scratchRef}
` : "", `=== CONVERSATION TO COMPACT ===
${transcript}`].filter(Boolean).join("\n")
    }
  ], signal);
  const parsed = parseCompactionJson(raw);
  try {
    if (!existingGoal.trim() && parsed.goal_summary) await writeScratchFile("goal.md", `# Goal
${parsed.goal_summary}
`);
    const entitiesMd = [
      "# Extracted Entities",
      "",
      "## Files",
      ...parsed.entities.files.length ? parsed.entities.files.map((f) => `- ${f}`) : ["- none"],
      "",
      "## Symbols",
      ...parsed.entities.symbols.length ? parsed.entities.symbols.map((s) => `- ${s}`) : ["- none"],
      "",
      "## Commands & Errors",
      ...parsed.entities.commands_and_errors.length ? parsed.entities.commands_and_errors.map((c) => `- ${c}`) : ["- none"],
      "",
      "## Decisions",
      ...parsed.entities.decisions.length ? parsed.entities.decisions.map((d) => `- ${d}`) : ["- none"],
      ""
    ].join("\n");
    await writeScratchFile("extracted_entities.md", entitiesMd);
    await writeScratchFile("compaction_summary.md", ["# Compaction Summary", "", ...parsed.summary_lines.map((l, i) => `${i + 1}. ${l}`), ""].join("\n"));
    if (parsed.new_problem_fix) {
      await appendProblemFaced({ taskTitle: "Compacted Session", attempt: 1, problem: parsed.new_problem_fix, solution: "Recorded during compaction" });
    }
  } catch {
  }
  const anchorContent = [
    "[COMPACTED CONTEXT \xB7 Details saved in .studio_companion/scratch_pad/]",
    ...parsed.summary_lines.map((l, i) => `${i + 1}. ${l}`),
    `Entities: files=[${parsed.entities.files.join(", ") || "none"}] symbols=[${parsed.entities.symbols.join(", ") || "none"}] decisions=[${parsed.entities.decisions.join(", ") || "none"}]`
  ].join("\n");
  const newHistory = [{ role: "user", content: anchorContent }];
  return {
    newHistory,
    result: { entities: parsed.entities, summary_lines: parsed.summary_lines, compactedMessages: history.length, tokensBefore, tokensAfter: estimateHistoryTokens(newHistory) }
  };
}

// src/engine/modes/inline/inlineEdit.ts
var vscode9 = __toESM(require("vscode"));

// src/tools/diffProvider.ts
var vscode8 = __toESM(require("vscode"));
var DiffContentProvider = class _DiffContentProvider {
  static scheme = "studio-companion-diff";
  contents = /* @__PURE__ */ new Map();
  onDidChangeEmitter = new vscode8.EventEmitter();
  onDidChange = this.onDidChangeEmitter.event;
  maxEntries = 40;
  provideTextDocumentContent(uri) {
    return this.contents.get(uri.toString()) ?? "";
  }
  setContent(id, content) {
    const uri = vscode8.Uri.parse(`${_DiffContentProvider.scheme}:/${id}`);
    const key = uri.toString();
    if (this.contents.has(key)) this.contents.delete(key);
    this.contents.set(key, content);
    while (this.contents.size > this.maxEntries) {
      const oldest = this.contents.keys().next().value;
      if (!oldest) break;
      this.contents.delete(oldest);
    }
    this.onDidChangeEmitter.fire(uri);
    return uri;
  }
  clear(id) {
    const uri = vscode8.Uri.parse(`${_DiffContentProvider.scheme}:/${id}`);
    this.contents.delete(uri.toString());
  }
};

// src/engine/modes/inline/inlineEdit.ts
function stripCodeFences(raw) {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const match = cleaned.match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)\n```$/);
  return match ? match[1] : cleaned;
}
async function runInlineQuickEdit(client, diffProvider, modelId) {
  if (!modelId) {
    vscode9.window.showWarningMessage("Studio Companion: Select a model first to use Inline Edit.");
    return;
  }
  const editor = vscode9.window.activeTextEditor;
  if (!editor) {
    vscode9.window.showInformationMessage("Open a file in the editor to use Studio Companion Inline Edit.");
    return;
  }
  const sel = editor.selection;
  const range = sel.isEmpty ? editor.document.lineAt(sel.active.line).range : new vscode9.Range(sel.start, sel.end);
  const originalText = editor.document.getText(range);
  const instruction = await vscode9.window.showInputBox({
    prompt: "Studio Companion Inline Edit",
    placeHolder: 'Describe how to edit the selected code (e.g. "Add error handling")'
  });
  if (!instruction?.trim()) return;
  const relPath = vscode9.workspace.asRelativePath(editor.document.uri, false);
  const fullText = editor.document.getText();
  const replacement = await vscode9.window.withProgress(
    { location: vscode9.ProgressLocation.Notification, title: `Studio Companion: Editing ${relPath}...`, cancellable: true },
    async (_p, token) => {
      const ac = new AbortController();
      token.onCancellationRequested(() => ac.abort());
      const raw = await client.completeOnce(
        modelId,
        [
          {
            role: "system",
            content: "You are an inline code editor. Return ONLY the replacement code for the selected snippet\u2014no explanations, no markdown fences."
          },
          {
            role: "user",
            content: `File: ${relPath} (${editor.document.languageId})
Instruction: ${instruction.trim()}

Selected code to replace:
${originalText}`
          }
        ],
        ac.signal,
        0.1
      );
      return stripCodeFences(raw);
    }
  );
  if (!replacement || replacement === originalText) return;
  const beforeId = `inline_before_${Date.now()}`;
  const afterId = `inline_after_${Date.now()}`;
  const proposedFull = fullText.slice(0, editor.document.offsetAt(range.start)) + replacement + fullText.slice(editor.document.offsetAt(range.end));
  diffProvider.setContent(beforeId, fullText);
  diffProvider.setContent(afterId, proposedFull);
  let choice;
  try {
    const beforeUri = vscode9.Uri.parse(`${DiffContentProvider.scheme}:/${beforeId}/${relPath}`);
    const afterUri = vscode9.Uri.parse(`${DiffContentProvider.scheme}:/${afterId}/${relPath}`);
    await vscode9.commands.executeCommand("vscode.diff", beforeUri, afterUri, `Inline Edit Preview: ${relPath}`);
    choice = await vscode9.window.showInformationMessage(`Apply inline edit to ${relPath}?`, "Apply", "Discard");
  } finally {
    diffProvider.clear(beforeId);
    diffProvider.clear(afterId);
  }
  if (choice === "Apply") {
    const edit = new vscode9.WorkspaceEdit();
    edit.replace(editor.document.uri, range, replacement);
    await vscode9.workspace.applyEdit(edit);
    await editor.document.save();
  }
}

// src/infra/platform/debugReport.ts
var os = __toESM(require("os"));
var vscode10 = __toESM(require("vscode"));
async function buildRedactedDebugReport(opts) {
  const cfg = vscode10.workspace.getConfiguration("studioCompanion");
  const ctxCfg = await readContextConfig();
  const baseUrl = cfg.get("baseUrl") || "http://localhost:1234";
  const hasToken = Boolean((cfg.get("apiToken") || "").trim());
  const report = {
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    extensionVersion: opts.extensionVersion,
    vscodeVersion: vscode10.version,
    platform: `${os.platform()} ${os.release()} (${os.arch()})`,
    memoryMB: {
      total: Math.round(os.totalmem() / (1024 * 1024)),
      free: Math.round(os.freemem() / (1024 * 1024))
    },
    lmStudio: {
      baseUrl,
      apiTokenConfigured: hasToken ? "[REDACTED]" : false,
      selectedModelId: opts.selectedModelId || "none",
      loadedModelsCount: opts.loadedModelsCount
    },
    activeState: { mode: opts.mode, methodology: opts.methodology },
    contextConfig: ctxCfg
  };
  return JSON.stringify(report, null, 2);
}

// src/infra/platform/stt.ts
var fs3 = __toESM(require("fs"));
var os4 = __toESM(require("os"));
var path3 = __toESM(require("path"));
var import_child_process2 = require("child_process");
init_logger();

// src/core/config/sttConfig.ts
var vscode11 = __toESM(require("vscode"));
var fs = __toESM(require("fs"));
var os2 = __toESM(require("os"));
var path = __toESM(require("path"));
var import_child_process = require("child_process");
var import_util = require("util");
init_logger();
var execFileAsync = (0, import_util.promisify)(import_child_process.execFile);
var DEFAULT_STT_CONFIG = {
  provider: "auto",
  whisperBinary: "",
  whisperModelPath: "",
  httpEndpoint: "",
  httpApiKey: "",
  httpModel: "whisper-1",
  language: "en",
  notes: "100% free & offline STT: uses local whisper-cli (whisper.cpp), faster-whisper, or openai-whisper Python CLI, or a free local Whisper server (e.g. http://localhost:8000/v1/audio/transcriptions)."
};
var STT_CONFIG_REL = [".studio_companion", "config", "stt_config.json"];
async function resolveBinaryPath(cmd) {
  if (!cmd) return null;
  if (path.isAbsolute(cmd) && fs.existsSync(cmd)) return cmd;
  const checker = process.platform === "win32" ? "where" : "which";
  try {
    const { stdout } = await execFileAsync(checker, [cmd]);
    const first = stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (first) return first;
  } catch {
  }
  const home = os2.homedir();
  for (const dir of [path.join(home, ".local", "bin"), path.join(home, ".cargo", "bin"), path.join(home, "bin"), "/usr/local/bin"]) {
    const full = path.join(dir, cmd);
    if (fs.existsSync(full)) return full;
  }
  return null;
}
async function commandExists(cmd) {
  return await resolveBinaryPath(cmd) !== null;
}
function readVsCodeSttDefaults() {
  const cfg = vscode11.workspace.getConfiguration("studioCompanion");
  const p = cfg.get("sttProvider");
  const provider = p === "whisper-cli" || p === "http" || p === "vscode-speech" ? p : "auto";
  return {
    provider,
    whisperBinary: (cfg.get("sttWhisperBinary") || "").trim(),
    whisperModelPath: (cfg.get("sttWhisperModelPath") || "").trim(),
    httpEndpoint: (cfg.get("sttHttpEndpoint") || "").trim(),
    httpApiKey: (cfg.get("sttHttpApiKey") || "").trim(),
    httpModel: (cfg.get("sttHttpModel") || "").trim() || "whisper-1",
    language: (cfg.get("sttLanguage") || "").trim() || "en",
    notes: DEFAULT_STT_CONFIG.notes
  };
}
async function readSttConfig() {
  const vsDef = readVsCodeSttDefaults();
  const root = vscode11.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return vsDef;
  try {
    const bytes = await vscode11.workspace.fs.readFile(vscode11.Uri.joinPath(root, ...STT_CONFIG_REL));
    const parsed = JSON.parse(Buffer.from(bytes).toString("utf8"));
    return {
      provider: parsed.provider || vsDef.provider,
      whisperBinary: parsed.whisperBinary || vsDef.whisperBinary,
      whisperModelPath: parsed.whisperModelPath || vsDef.whisperModelPath,
      httpEndpoint: parsed.httpEndpoint || vsDef.httpEndpoint,
      httpApiKey: parsed.httpApiKey || vsDef.httpApiKey,
      httpModel: parsed.httpModel || vsDef.httpModel,
      language: parsed.language || vsDef.language,
      notes: parsed.notes || vsDef.notes
    };
  } catch {
    return vsDef;
  }
}
async function ensureSttConfig() {
  const root = vscode11.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return null;
  const dirUri = vscode11.Uri.joinPath(root, ".studio_companion", "config");
  const fileUri = vscode11.Uri.joinPath(root, ...STT_CONFIG_REL);
  try {
    await vscode11.workspace.fs.createDirectory(dirUri);
    try {
      await vscode11.workspace.fs.stat(fileUri);
    } catch {
      await vscode11.workspace.fs.writeFile(fileUri, Buffer.from(JSON.stringify({ notes: DEFAULT_STT_CONFIG.notes }, null, 2) + "\n", "utf8"));
    }
    return fileUri;
  } catch (err) {
    logWarn("STT", "Could not create stt_config.json", err);
    return null;
  }
}

// src/infra/platform/whisperClient.ts
var fs2 = __toESM(require("fs"));
var os3 = __toESM(require("os"));
var path2 = __toESM(require("path"));
init_logger();
async function transcribeViaHttp(wavPath, cfg) {
  const bytes = fs2.readFileSync(wavPath);
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: "audio/wav" }), path2.basename(wavPath));
  form.append("model", cfg.httpModel || "whisper-1");
  if (cfg.language) form.append("language", cfg.language);
  const headers = {};
  if (cfg.httpApiKey) headers["Authorization"] = `Bearer ${cfg.httpApiKey}`;
  const res = await fetch(cfg.httpEndpoint, { method: "POST", headers, body: form });
  if (!res.ok) throw new Error(`STT HTTP ${res.status} from ${cfg.httpEndpoint}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  const json = await res.json();
  return (json.text || "").trim();
}
async function runPythonWhisperFallback(wavPath, cfg) {
  const py = await resolveBinaryPath("python3");
  if (!py) throw new Error("No python3");
  let hasFasterWhisper = false;
  try {
    await execFileAsync(py, ["-c", "import faster_whisper"], { timeout: 15e3 });
    hasFasterWhisper = true;
  } catch {
  }
  if (hasFasterWhisper) {
    const script = [
      "import sys, wave, numpy as np, faster_whisper",
      'wf = wave.open(sys.argv[1], "rb")',
      "audio = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0",
      "wf.close()",
      'm = faster_whisper.WhisperModel(sys.argv[2], device="cpu", compute_type="int8")',
      "segs, _ = m.transcribe(audio, language=sys.argv[3] or None)",
      'print(" ".join(s.text.strip() for s in segs).strip())'
    ].join("; ");
    const { stdout } = await execFileAsync(py, ["-c", script, wavPath, cfg.whisperModelPath || "base", cfg.language || "en"], { timeout: 18e4 });
    return stdout.trim();
  }
  await execFileAsync(py, ["-c", "import whisper"], { timeout: 15e3 });
  await execFileAsync(py, ["-m", "whisper", wavPath, "--model", cfg.whisperModelPath || "base", "--language", cfg.language || "en", "--output_format", "txt", "--output_dir", path2.dirname(wavPath)], { timeout: 18e4 });
  const txtPath = wavPath.replace(/\.wav$/i, ".txt");
  try {
    return fs2.existsSync(txtPath) ? fs2.readFileSync(txtPath, "utf8").trim() : "";
  } finally {
    if (fs2.existsSync(txtPath)) fs2.unlinkSync(txtPath);
  }
}
async function transcribeViaWhisperCli(wavPath, cfg) {
  const candidates = [cfg.whisperBinary, "whisper-cli", "whisper-cpp", "faster-whisper", "whisper-ctranslate2", "whisper"].filter(Boolean);
  let binary = "";
  for (const c of candidates) {
    const resolved = await resolveBinaryPath(c);
    if (resolved) {
      binary = resolved;
      break;
    }
  }
  if (!binary) return runPythonWhisperFallback(wavPath, cfg);
  const baseBin = path2.basename(binary);
  if (baseBin === "whisper" || baseBin === "faster-whisper" || baseBin === "whisper-ctranslate2") {
    await execFileAsync(binary, [wavPath, "--model", cfg.whisperModelPath || "base", "--language", cfg.language || "en", "--output_format", "txt", "--output_dir", path2.dirname(wavPath)], { timeout: 18e4 });
    const txtPath = wavPath.replace(/\.wav$/i, ".txt");
    try {
      return fs2.existsSync(txtPath) ? fs2.readFileSync(txtPath, "utf8").trim() : "";
    } finally {
      if (fs2.existsSync(txtPath)) fs2.unlinkSync(txtPath);
    }
  }
  let modelPath = cfg.whisperModelPath;
  if (!modelPath) {
    const home = os3.homedir();
    for (const d of [path2.join(home, ".local", "share", "whisper.cpp"), path2.join(home, ".cache", "whisper"), path2.join(home, "models")]) {
      if (!fs2.existsSync(d)) continue;
      const found = fs2.readdirSync(d).find((f) => /^ggml-.*\.bin$/i.test(f));
      if (found) {
        modelPath = path2.join(d, found);
        break;
      }
    }
  }
  const args = ["-f", wavPath, "-nt", "-l", cfg.language || "en"];
  if (modelPath) args.push("-m", modelPath);
  const { stdout } = await execFileAsync(binary, args, { timeout: 18e4 });
  return stdout.trim();
}
async function transcribeWavFile(wavPath) {
  const cfg = await readSttConfig();
  if (cfg.provider === "http" || cfg.provider === "auto" && cfg.httpEndpoint) {
    if (!cfg.httpEndpoint) throw new Error('STT provider is set to "http" but httpEndpoint is empty in .studio_companion/config/stt_config.json.');
    return transcribeViaHttp(wavPath, cfg);
  }
  try {
    return await transcribeViaWhisperCli(wavPath, cfg);
  } catch (cliErr) {
    logWarn("STT", "Local whisper CLI unavailable or failed", cliErr);
    await ensureSttConfig();
    const detail = cliErr instanceof Error ? cliErr.message : String(cliErr);
    throw new Error(`Local Whisper STT failed: ${detail.slice(0, 260)}`);
  }
}

// src/infra/platform/stt.ts
async function resolveRecorderCommand(outWav) {
  if (process.platform === "linux") {
    if (await commandExists("parecord")) return { cmd: "parecord", args: ["--format=s16le", "--rate=16000", "--channels=1", "--file-format=wav", outWav] };
    if (await commandExists("pw-record")) return { cmd: "pw-record", args: ["--format=s16", "--rate=16000", "--channels=1", outWav] };
    if (await commandExists("arecord")) return { cmd: "arecord", args: ["-f", "S16_LE", "-r", "16000", "-c", "1", "-t", "wav", outWav] };
    if (await commandExists("ffmpeg")) return { cmd: "ffmpeg", args: ["-y", "-f", "pulse", "-i", "default", "-ar", "16000", "-ac", "1", outWav] };
    throw new Error("No Linux audio recorder found. Install parecord, pw-record, arecord, or ffmpeg.");
  }
  if (process.platform === "darwin") {
    if (await commandExists("rec")) return { cmd: "rec", args: ["-r", "16000", "-c", "1", "-b", "16", outWav] };
    if (await commandExists("ffmpeg")) return { cmd: "ffmpeg", args: ["-y", "-f", "avfoundation", "-i", ":0", "-ar", "16000", "-ac", "1", outWav] };
    throw new Error("No macOS audio recorder found. Install sox (`brew install sox`) or ffmpeg.");
  }
  if (await commandExists("ffmpeg")) return { cmd: "ffmpeg", args: ["-y", "-f", "dshow", "-i", "audio=Microphone", "-ar", "16000", "-ac", "1", outWav] };
  throw new Error("No audio recorder found. Install ffmpeg or configure VS Code Speech.");
}
var NativeMicRecorder = class {
  proc = null;
  wavPath = null;
  stderrChunks = [];
  isRecording() {
    return this.proc !== null;
  }
  async start() {
    if (this.proc) return;
    const outWav = path3.join(os4.tmpdir(), `studio-companion-stt-${Date.now()}.wav`);
    const { cmd, args } = await resolveRecorderCommand(outWav);
    logInfo("STT", `Starting mic capture: ${cmd} ${args.join(" ")}`);
    this.wavPath = outWav;
    this.stderrChunks = [];
    this.proc = (0, import_child_process2.spawn)(cmd, args, { stdio: ["ignore", "ignore", "pipe"] });
    this.proc.stderr?.on("data", (chunk) => this.stderrChunks.push(chunk.toString("utf8")));
    this.proc.on("error", (err) => logError("STT", `Recorder process error (${cmd})`, err));
  }
  async stopAndTranscribe() {
    const proc = this.proc;
    const wavPath = this.wavPath;
    this.proc = null;
    this.wavPath = null;
    if (!proc || !wavPath) return "";
    await new Promise((resolve5) => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve5();
        }
      };
      proc.once("close", done);
      proc.kill("SIGINT");
      setTimeout(() => {
        try {
          proc.kill("SIGKILL");
        } catch {
        }
        done();
      }, 1500);
    });
    try {
      if (!fs3.existsSync(wavPath) || fs3.statSync(wavPath).size < 128) {
        const stderr = this.stderrChunks.join("").trim();
        throw new Error(`No audio captured from microphone.${stderr ? ` Recorder output: ${stderr.slice(0, 200)}` : ""}`);
      }
      return await transcribeWavFile(wavPath);
    } finally {
      try {
        if (fs3.existsSync(wavPath)) fs3.unlinkSync(wavPath);
      } catch {
      }
    }
  }
  cancel() {
    const proc = this.proc;
    const wavPath = this.wavPath;
    this.proc = null;
    this.wavPath = null;
    if (proc) try {
      proc.kill("SIGKILL");
    } catch {
    }
    if (wavPath && fs3.existsSync(wavPath)) try {
      fs3.unlinkSync(wavPath);
    } catch {
    }
  }
};

// src/infra/platform/osNotify.ts
var import_child_process3 = require("child_process");
function spawnDetached(cmd, args) {
  try {
    const child = (0, import_child_process3.spawn)(cmd, args, {
      detached: true,
      stdio: "ignore",
      windowsHide: true
    });
    child.on("error", () => {
    });
    child.unref();
  } catch {
  }
}
function sendOsNotification(title, body, level = "info") {
  const cleanTitle = title.replace(/[\r\n]+/g, " ").trim().slice(0, 80);
  const cleanBody = body.replace(/[\r\n]+/g, " ").trim().slice(0, 220);
  if (!cleanBody) return;
  if (process.platform === "linux") {
    const args = ["-a", "Studio Companion"];
    if (level === "warn") args.push("-u", "critical");
    args.push(cleanTitle, cleanBody);
    spawnDetached("notify-send", args);
    return;
  }
  if (process.platform === "win32") {
    const esc = (s) => s.replace(/'/g, "''");
    const psScript = [
      "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null;",
      "$xml = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02);",
      `$xml.GetElementsByTagName('text')[0].AppendChild($xml.CreateTextNode('${esc(cleanTitle)}')) > $null;`,
      `$xml.GetElementsByTagName('text')[1].AppendChild($xml.CreateTextNode('${esc(cleanBody)}')) > $null;`,
      "$toast = [Windows.UI.Notifications.ToastNotification]::new($xml);",
      "[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('Visual Studio Code').Show($toast);"
    ].join(" ");
    spawnDetached("powershell.exe", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", psScript]);
    return;
  }
  if (process.platform === "darwin") {
    const esc = (s) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    spawnDetached("osascript", ["-e", `display notification "${esc(cleanBody)}" with title "${esc(cleanTitle)}"`]);
  }
}

// src/core/config/themeConfig.ts
var vscode12 = __toESM(require("vscode"));
var fs4 = __toESM(require("fs"));
init_logger();
var AVAILABLE_THEMES = [
  "default",
  "cyberpunk",
  "aurora",
  "sunset",
  "oceanic",
  "synthwave"
];
var DEFAULT_FONT_FAMILY = "'JetBrains Mono', 'Fira Code', var(--vscode-editor-font-family), monospace";
var DEFAULT_THEME_CONFIG = {
  theme: "default",
  fontFamily: DEFAULT_FONT_FAMILY,
  available_themes: [...AVAILABLE_THEMES],
  overrides: {}
};
function getThemeConfigUri() {
  const root = vscode12.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return null;
  return vscode12.Uri.joinPath(root, ".studio_companion", "config", "theme_config.json");
}
function normalizeThemeName(raw) {
  const val = String(raw || "").trim().toLowerCase();
  return AVAILABLE_THEMES.includes(val) ? val : "default";
}
async function ensureThemeConfig() {
  const root = vscode12.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return null;
  const dirUri = vscode12.Uri.joinPath(root, ".studio_companion", "config");
  const fileUri = vscode12.Uri.joinPath(dirUri, "theme_config.json");
  try {
    await vscode12.workspace.fs.createDirectory(dirUri);
    try {
      await vscode12.workspace.fs.stat(fileUri);
    } catch {
      const payload = JSON.stringify({ available_themes: [...AVAILABLE_THEMES], overrides: {} }, null, 2) + "\n";
      await vscode12.workspace.fs.writeFile(fileUri, Buffer.from(payload, "utf8"));
    }
    return fileUri;
  } catch (err) {
    logWarn("ThemeConfig", "Failed ensuring theme_config.json", err);
    return null;
  }
}
function readVsCodeThemeDefaults() {
  const cfg = vscode12.workspace.getConfiguration("studioCompanion");
  const font = cfg.get("fontFamily")?.trim();
  return {
    theme: normalizeThemeName(cfg.get("theme")),
    fontFamily: font || DEFAULT_FONT_FAMILY
  };
}
async function readThemeConfig() {
  const vsDef = readVsCodeThemeDefaults();
  const uri = getThemeConfigUri();
  if (!uri) return { ...DEFAULT_THEME_CONFIG, ...vsDef };
  try {
    await ensureThemeConfig();
    const raw = await fs4.promises.readFile(uri.fsPath, "utf8");
    const parsed = JSON.parse(raw);
    const overrides = {};
    if (parsed.overrides && typeof parsed.overrides === "object") {
      for (const [k, v] of Object.entries(parsed.overrides)) {
        if (k.startsWith("--sc-") && typeof v === "string" && v.trim()) overrides[k] = v.trim();
      }
    }
    return {
      theme: parsed.theme ? normalizeThemeName(parsed.theme) : vsDef.theme,
      fontFamily: typeof parsed.fontFamily === "string" && parsed.fontFamily.trim() ? parsed.fontFamily.trim() : vsDef.fontFamily,
      available_themes: [...AVAILABLE_THEMES],
      overrides
    };
  } catch (err) {
    logWarn("ThemeConfig", "Failed reading theme_config.json; using defaults", err);
    return { ...DEFAULT_THEME_CONFIG, ...vsDef };
  }
}
async function writeThemeSelection(theme) {
  const current = await readThemeConfig();
  const next = {
    ...current,
    theme: normalizeThemeName(theme),
    available_themes: [...AVAILABLE_THEMES]
  };
  const uri = await ensureThemeConfig();
  if (uri) {
    await vscode12.workspace.fs.writeFile(uri, Buffer.from(JSON.stringify(next, null, 2) + "\n", "utf8"));
  }
  return next;
}

// src/ui/workspace/attachments.ts
init_context();

// src/core/permissions/secretGuard.ts
var fs5 = __toESM(require("fs"));
var path4 = __toESM(require("path"));
init_workspaceRoot();
var SECRET_BASENAME_RE = /^(?:\.env(?:\.(?!example$|sample$|template$).*)?|id_rsa(?:\..*)?|id_ed25519(?:\..*)?|id_ecdsa(?:\..*)?|\.npmrc|\.netrc|\.pypirc|credentials\.json|secrets?\.json|service[-_]?account.*\.json)$/i;
var SECRET_EXT_RE = /\.(?:pem|key|p12|pfx|keystore|jks)$/i;
function readExtraIgnorePatterns() {
  const root = getActiveWorkspaceRootPath();
  if (!root) return [];
  const p = path4.join(root, ".studio_companion", "config", "ignore_paths");
  if (!fs5.existsSync(p)) return [];
  try {
    return fs5.readFileSync(p, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  } catch {
    return [];
  }
}
function isSensitiveFilePath(relPath) {
  const norm = String(relPath || "").replace(/\\/g, "/").replace(/^\.\//, "");
  if (!norm) return false;
  const base = path4.posix.basename(norm);
  if (norm === ".git/config" || norm.startsWith(".git/")) return true;
  if (SECRET_BASENAME_RE.test(base) || SECRET_EXT_RE.test(base)) return true;
  for (const pat of readExtraIgnorePatterns()) {
    const clean = pat.replace(/\\/g, "/").replace(/^\.\//, "");
    if (norm === clean || norm.startsWith(clean.endsWith("/") ? clean : `${clean}/`) || base === clean) {
      return true;
    }
  }
  return false;
}

// src/tools/tools.ts
var vscode19 = __toESM(require("vscode"));

// src/tools/gitTools.ts
var vscode13 = __toESM(require("vscode"));
var import_child_process4 = require("child_process");
var import_util2 = require("util");
var execFileAsync2 = (0, import_util2.promisify)(import_child_process4.execFile);
async function isGitRepo() {
  const cwd = vscode13.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd) return false;
  try {
    await execFileAsync2("git", ["rev-parse", "--is-inside-work-tree"], { cwd });
    return true;
  } catch {
    return false;
  }
}
async function getCurrentGitBranch() {
  const cwd = vscode13.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd) return null;
  try {
    const { stdout } = await execFileAsync2("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}
async function createExpressBranch(goalSlug) {
  const cwd = vscode13.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd || !await isGitRepo()) return null;
  const slug = goalSlug.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 28) || "task";
  const branch = `express/${slug}-${Date.now().toString().slice(-5)}`;
  try {
    await execFileAsync2("git", ["checkout", "-b", branch], { cwd });
    return branch;
  } catch {
    return null;
  }
}
async function commitExpressHandoff(message) {
  const cwd = vscode13.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd || !await isGitRepo()) return false;
  try {
    const status = await execFileAsync2("git", ["status", "--porcelain"], { cwd });
    if (!status.stdout.trim()) return false;
    await execFileAsync2("git", ["add", "-A"], { cwd });
    await execFileAsync2("git", ["commit", "-m", message], { cwd });
    return true;
  } catch {
    return false;
  }
}
async function pushGitBranch(branch) {
  const cwd = vscode13.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd) throw new Error("No workspace folder open.");
  const target = branch || await getCurrentGitBranch();
  if (!target) throw new Error("Could not determine current git branch.");
  const { stdout, stderr } = await execFileAsync2("git", ["push", "-u", "origin", target], {
    cwd,
    timeout: 3e4
  });
  return [stdout, stderr].filter(Boolean).join("\n") || `Pushed ${target} to origin.`;
}
async function executeGitTool(name, args) {
  const cwd = vscode13.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!name.startsWith("git_")) return null;
  if (!cwd) return { output: "Error: No workspace folder open." };
  switch (name) {
    case "git_status": {
      const { stdout } = await execFileAsync2("git", ["status", "--short", "--branch"], { cwd });
      return { output: (stdout || "(clean working tree)").slice(0, 8e3) };
    }
    case "git_diff": {
      const gitArgs = ["diff"];
      if (args.staged) gitArgs.push("--staged");
      if (args.path) gitArgs.push("--", String(args.path));
      const { stdout } = await execFileAsync2("git", gitArgs, { cwd, maxBuffer: 1024 * 1024 });
      return { output: (stdout || "(no diff)").slice(0, 12e3) };
    }
    case "git_log": {
      const limit = Math.min(30, Math.max(1, Number(args.limit) || 10));
      const { stdout } = await execFileAsync2(
        "git",
        ["log", "-n", String(limit), "--oneline", "--decorate"],
        { cwd }
      );
      return { output: (stdout || "(no commits)").slice(0, 8e3) };
    }
    case "git_create_branch": {
      const branch = String(args.branch || "").trim().replace(/[^a-zA-Z0-9._/-]/g, "-");
      if (!branch) return { output: "Error: Branch name is required." };
      const { stdout, stderr } = await execFileAsync2("git", ["checkout", "-b", branch], { cwd });
      return { output: [stdout, stderr].filter(Boolean).join("\n") || `Switched to new branch ${branch}` };
    }
    case "git_commit": {
      const msg = String(args.message || "").trim();
      if (!msg) return { output: "Error: Commit message is required." };
      const files = Array.isArray(args.files) ? args.files.map(String).filter(Boolean) : [];
      if (files.length > 0) {
        await execFileAsync2("git", ["add", "--", ...files], { cwd });
      } else {
        await execFileAsync2("git", ["add", "-A"], { cwd });
      }
      const statusRes = await execFileAsync2("git", ["status", "--porcelain"], { cwd });
      if (!statusRes.stdout.trim()) {
        return { output: "Nothing to commit (working tree clean)." };
      }
      const { stdout, stderr } = await execFileAsync2("git", ["commit", "-m", msg], { cwd });
      return { output: [stdout, stderr].filter(Boolean).join("\n").slice(0, 8e3) };
    }
    case "git_push": {
      const remote = String(args.remote || "origin").trim() || "origin";
      let branch = args.branch ? String(args.branch).trim() : "";
      if (!branch) {
        const bRes = await execFileAsync2("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd });
        branch = bRes.stdout.trim();
      }
      const { stdout, stderr } = await execFileAsync2("git", ["push", "-u", remote, branch], {
        cwd,
        timeout: 3e4
      });
      return { output: [stdout, stderr].filter(Boolean).join("\n") || `Pushed ${branch} to ${remote}` };
    }
    default:
      return null;
  }
}

// src/tools/lspTools.ts
var vscode14 = __toESM(require("vscode"));
var path5 = __toESM(require("path"));
function resolveWorkspaceFileUri(relPath) {
  const root = vscode14.workspace.workspaceFolders?.[0]?.uri;
  if (!root || !relPath) return null;
  const resolved = path5.resolve(root.fsPath, relPath);
  if (resolved !== root.fsPath && !resolved.startsWith(root.fsPath + path5.sep)) return null;
  return vscode14.Uri.file(resolved);
}
function findSymbolPosition(doc, lineNum, symbol) {
  const zeroLine = Math.max(0, Math.min(doc.lineCount - 1, Math.floor(lineNum) - 1));
  const lineText = doc.lineAt(zeroLine).text;
  const col = symbol ? Math.max(0, lineText.indexOf(symbol)) : Math.max(0, lineText.search(/\S/));
  return new vscode14.Position(zeroLine, col);
}
async function runLspTool(name, args) {
  const relPath = String(args.path || "").trim();
  if (isSensitiveFilePath(relPath)) return `Blocked: "${relPath}" is a protected secret/sensitive file.`;
  const uri = resolveWorkspaceFileUri(relPath);
  if (!uri) return `Tool error: Invalid workspace path "${relPath}".`;
  const doc = await vscode14.workspace.openTextDocument(uri);
  if (name === "read_range") {
    const start = Math.max(1, Math.floor(Number(args.startLine || 1)));
    const end = Math.min(doc.lineCount, Math.max(start, Math.floor(Number(args.endLine || start + 80))));
    const cappedEnd = Math.min(end, start + 199);
    const out = [];
    for (let i = start; i <= cappedEnd; i++) {
      out.push(`${i}: ${doc.lineAt(i - 1).text}`);
    }
    return `File: ${relPath} (lines ${start}-${cappedEnd} of ${doc.lineCount})
${out.join("\n")}`;
  }
  const line = Number(args.line || 1);
  const symbol = typeof args.symbol === "string" ? args.symbol.trim() : void 0;
  const pos = findSymbolPosition(doc, line, symbol);
  if (name === "find_references") {
    const locs = await vscode14.commands.executeCommand("vscode.executeReferenceProvider", uri, pos) || [];
    if (locs.length === 0) return `No references found for ${symbol || "symbol"} at ${relPath}:${pos.line + 1}.`;
    const lines = await Promise.all(
      locs.slice(0, 35).map(async (loc) => {
        const refRel = vscode14.workspace.asRelativePath(loc.uri, false);
        try {
          const refDoc = await vscode14.workspace.openTextDocument(loc.uri);
          const snippet = refDoc.lineAt(loc.range.start.line).text.trim().slice(0, 120);
          return `${refRel}:${loc.range.start.line + 1} | ${snippet}`;
        } catch {
          return `${refRel}:${loc.range.start.line + 1}`;
        }
      })
    );
    return `References (${locs.length} total, showing ${lines.length}):
${lines.join("\n")}`;
  }
  const defs = await vscode14.commands.executeCommand("vscode.executeDefinitionProvider", uri, pos) || [];
  if (defs.length === 0) return `No definition found for ${symbol || "symbol"} at ${relPath}:${pos.line + 1}.`;
  const first = defs[0];
  const targetUri = "targetUri" in first ? first.targetUri : first.uri;
  const targetRange = "targetSelectionRange" in first && first.targetSelectionRange ? first.targetSelectionRange : "targetRange" in first ? first.targetRange : first.range;
  const defDoc = await vscode14.workspace.openTextDocument(targetUri);
  const startL = Math.max(0, targetRange.start.line);
  const endL = Math.min(defDoc.lineCount - 1, startL + 6);
  const preview = Array.from({ length: endL - startL + 1 }, (_, i) => `${startL + i + 1}: ${defDoc.lineAt(startL + i).text}`).join("\n");
  return `Definition at ${vscode14.workspace.asRelativePath(targetUri, false)}:${startL + 1}
${preview}`;
}

// src/tools/readTools.ts
var vscode17 = __toESM(require("vscode"));

// src/tools/snapshotDiff.ts
var vscode16 = __toESM(require("vscode"));
var path6 = __toESM(require("path"));

// src/tools/fileSnapshots.ts
var vscode15 = __toESM(require("vscode"));
async function captureSnapshot(name, args) {
  if (!["create_file", "edit_file", "replace_lines"].includes(name)) return null;
  const relPath = String(args.path || "");
  if (!relPath) return null;
  try {
    const uri = resolveWorkspaceUri(relPath);
    const bytes = await vscode15.workspace.fs.readFile(uri);
    return { path: relPath, existed: true, previousContent: Buffer.from(bytes).toString("utf8") };
  } catch {
    return { path: relPath, existed: false, previousContent: "" };
  }
}
async function revertSnapshots(snapshots) {
  let count = 0;
  for (const snap of [...snapshots].reverse()) {
    try {
      const uri = resolveWorkspaceUri(snap.path);
      if (snap.existed) {
        await vscode15.workspace.fs.writeFile(uri, Buffer.from(snap.previousContent, "utf8"));
      } else {
        await vscode15.workspace.fs.delete(uri);
      }
      count++;
    } catch {
    }
  }
  return count;
}
async function computeFileDiffFromSnapshot(snap) {
  let after = "";
  try {
    const uri = resolveWorkspaceUri(snap.path);
    const bytes = await vscode15.workspace.fs.readFile(uri);
    after = Buffer.from(bytes).toString("utf8");
  } catch {
    after = "";
  }
  const summary = buildDiffSummary(snap.path, snap.existed ? snap.previousContent : "", after);
  return { added: summary.added, removed: summary.removed };
}
async function openSnapshotDiff(diffProvider, snap) {
  const targetUri = resolveWorkspaceUri(snap.path);
  const leftUri = diffProvider.setContent(
    `snap_${snap.path.replace(/[^a-zA-Z0-9._-]/g, "_")}`,
    snap.existed ? snap.previousContent : ""
  );
  await vscode15.commands.executeCommand(
    "vscode.diff",
    leftUri,
    targetUri,
    `Studio Companion: ${snap.path} (Changes)`
  );
}

// src/tools/snapshotDiff.ts
function resolveWorkspaceUri(relPath) {
  const root = vscode16.workspace.workspaceFolders?.[0]?.uri;
  if (!root) {
    throw new Error("No workspace folder is open.");
  }
  const normalized = path6.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
  return vscode16.Uri.joinPath(root, normalized);
}
function buildDiffSummary(filePath, beforeText, afterText) {
  const oldLines = beforeText ? beforeText.split("\n") : [];
  const newLines = afterText ? afterText.split("\n") : [];
  let prefix = 0;
  while (prefix < oldLines.length && prefix < newLines.length && oldLines[prefix] === newLines[prefix]) {
    prefix++;
  }
  let suffix = 0;
  while (suffix < oldLines.length - prefix && suffix < newLines.length - prefix && oldLines[oldLines.length - 1 - suffix] === newLines[newLines.length - 1 - suffix]) {
    suffix++;
  }
  const removedSlice = oldLines.slice(prefix, oldLines.length - suffix);
  const addedSlice = newLines.slice(prefix, newLines.length - suffix);
  const previewLines = [];
  if (prefix > 0) {
    previewLines.push({ type: "ctx", text: `${prefix}: ${oldLines[prefix - 1]}` });
  }
  for (const line of removedSlice.slice(0, 12)) {
    previewLines.push({ type: "del", text: line });
  }
  for (const line of addedSlice.slice(0, 16)) {
    previewLines.push({ type: "add", text: line });
  }
  if (removedSlice.length > 12 || addedSlice.length > 16) {
    previewLines.push({ type: "ctx", text: "... (open file to view remaining lines)" });
  }
  return {
    filePath,
    added: addedSlice.length,
    removed: removedSlice.length,
    previewLines
  };
}
async function openDiffPreview(diffProvider, callId, name, args) {
  if (!["edit_file", "replace_lines", "create_file"].includes(name)) return void 0;
  try {
    const relPath = String(args.path || "");
    if (!relPath) return void 0;
    const targetUri = resolveWorkspaceUri(relPath);
    let originalText = "";
    let fileExists = true;
    try {
      const bytes = await vscode16.workspace.fs.readFile(targetUri);
      originalText = Buffer.from(bytes).toString("utf8");
    } catch {
      fileExists = false;
    }
    let proposedText = originalText;
    if (name === "create_file") {
      proposedText = String(args.content ?? "");
    } else if (name === "edit_file") {
      const oldText = String(args.oldText ?? "");
      const newText = String(args.newText ?? "");
      if (originalText.includes(oldText)) {
        proposedText = originalText.replace(oldText, newText);
      }
    } else if (name === "replace_lines") {
      const lines = originalText.split("\n");
      const start = Math.max(1, Number(args.startLine) || 1);
      const end = Math.min(lines.length, Number(args.endLine) || start);
      const newLines = String(args.newText ?? "").split("\n");
      lines.splice(start - 1, end - start + 1, ...newLines);
      proposedText = lines.join("\n");
    }
    const leftUri = fileExists ? targetUri : diffProvider.setContent(`empty_${callId}`, "");
    const rightUri = diffProvider.setContent(`proposed_${callId}_${path6.basename(relPath)}`, proposedText);
    await vscode16.commands.executeCommand(
      "vscode.diff",
      leftUri,
      rightUri,
      `Studio Companion: Proposed ${relPath}`
    );
    return buildDiffSummary(relPath, originalText, proposedText);
  } catch {
    return void 0;
  }
}

// src/infra/platform/workerBridge.ts
var import_worker_threads = require("worker_threads");
var fs6 = __toESM(require("fs"));
var path7 = __toESM(require("path"));
var nextReqId = 1;
function resolveWorkerPath() {
  const candidates = [
    path7.join(__dirname, "repoWorker.js"),
    path7.join(__dirname, "..", "dist", "repoWorker.js")
  ];
  return candidates.find((p) => fs6.existsSync(p)) || null;
}
async function runRepoWorkerTask(type, payload, timeoutMs = 2e4) {
  const workerPath = resolveWorkerPath();
  if (!workerPath) return null;
  return new Promise((resolve5) => {
    let settled = false;
    const worker = new import_worker_threads.Worker(workerPath);
    const id = nextReqId++;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker.terminate();
      resolve5(val);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    worker.on("message", (msg) => {
      if (msg.id !== id) return;
      finish(msg.ok ? msg.result ?? null : null);
    });
    worker.on("error", () => finish(null));
    worker.on("exit", () => finish(null));
    worker.postMessage({ id, type, payload });
  });
}

// src/tools/readTools.ts
async function executeReadTool(name, args) {
  switch (name) {
    case "list_files": {
      const rawGlob = String(args.glob || "**/*").trim();
      const glob = rawGlob.includes(",") && !rawGlob.startsWith("{") ? `{${rawGlob}}` : rawGlob;
      const limit = Math.min(Number(args.limit) || 100, 300);
      const uris = await vscode17.workspace.findFiles(
        glob,
        "**/{node_modules,.git,dist,__pycache__,.venv}/**",
        limit
      );
      const paths = uris.map((u) => vscode17.workspace.asRelativePath(u, false)).sort();
      return { output: paths.length ? paths.join("\n") : "No matching files found." };
    }
    case "read_file": {
      const relPath = String(args.path ?? args.file_path ?? "").trim();
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      const uri = resolveWorkspaceUri(relPath);
      const stat = await vscode17.workspace.fs.stat(uri);
      if (stat.size > 1024 * 1024) return { output: `File too large (${Math.round(stat.size / 1024)} KB). Use search_text or smaller target files.` };
      const bytes = await vscode17.workspace.fs.readFile(uri);
      const lines = Buffer.from(bytes).toString("utf8").split("\n");
      const start = Math.max(1, Number(args.startLine ?? args.start_line) || 1);
      const end = Math.max(start, Math.min(lines.length, Number(args.endLine ?? args.end_line) || lines.length));
      const slice = lines.slice(start - 1, end).map((l, idx) => `${start + idx}: ${l}`);
      return { output: slice.join("\n").slice(0, 24e3) };
    }
    case "get_symbols": {
      const uri = resolveWorkspaceUri(String(args.path));
      const symbols = await vscode17.commands.executeCommand(
        "vscode.executeDocumentSymbolProvider",
        uri
      );
      if (!symbols || symbols.length === 0) return { output: "No symbols found." };
      const lines = [];
      const walk = (items, depth = 0) => {
        for (const s of items) {
          const indent = "  ".repeat(depth);
          const kind = vscode17.SymbolKind[s.kind];
          lines.push(`${indent}${kind} ${s.name} (L${s.range.start.line + 1}-${s.range.end.line + 1})`);
          if (s.children.length) walk(s.children, depth + 1);
        }
      };
      walk(symbols);
      return { output: lines.join("\n").slice(0, 12e3) };
    }
    case "search_text": {
      const query = String(args.query || "");
      if (!query) return { output: "Query cannot be empty." };
      const rawGlob = String(args.glob || "**/*").trim();
      const glob = rawGlob.includes(",") && !rawGlob.startsWith("{") ? `{${rawGlob}}` : rawGlob;
      const rootDir = vscode17.workspace.workspaceFolders?.[0]?.uri.fsPath;
      const isAlternation = query.includes("|");
      let queryRe = null;
      if (isAlternation) {
        try {
          queryRe = new RegExp(query, "i");
        } catch {
          queryRe = null;
        }
      }
      const simpleExt = glob === "**/*" ? void 0 : glob.match(/^\*\*\/\*(\.[a-zA-Z0-9]+)$/)?.[1];
      if (!queryRe && rootDir && (glob === "**/*" || simpleExt)) {
        const workerHits = await runRepoWorkerTask("searchText", { rootDir, query, extFilter: simpleExt });
        if (workerHits) return { output: workerHits.length ? workerHits.join("\n") : "No matches found." };
      }
      const uris = await vscode17.workspace.findFiles(
        glob,
        "**/{node_modules,.git,dist,__pycache__,.venv}/**",
        200
      );
      const hits = [];
      for (const uri of uris) {
        if (hits.length >= 50) break;
        if (isSensitiveFilePath(vscode17.workspace.asRelativePath(uri, false))) continue;
        const stat = await vscode17.workspace.fs.stat(uri);
        if (stat.size > 512 * 1024) continue;
        const bytes = await vscode17.workspace.fs.readFile(uri);
        const text = Buffer.from(bytes).toString("utf8");
        const matched = queryRe ? queryRe.test(text) : text.includes(query);
        if (!matched) continue;
        const rel = vscode17.workspace.asRelativePath(uri, false);
        const lines = text.split("\n");
        lines.forEach((line, i) => {
          if (hits.length < 50 && (queryRe ? queryRe.test(line) : line.includes(query))) {
            hits.push(`${rel}:${i + 1}: ${line.trim()}`);
          }
        });
      }
      return { output: hits.length ? hits.join("\n") : "No matches found." };
    }
    case "get_diagnostics": {
      const filterPath = args.path ? String(args.path) : void 0;
      const all = vscode17.languages.getDiagnostics();
      const out = [];
      for (const [uri, diags] of all) {
        const rel = vscode17.workspace.asRelativePath(uri, false);
        if (filterPath && rel !== filterPath) continue;
        for (const d of diags) {
          const sev = vscode17.DiagnosticSeverity[d.severity];
          out.push(`${rel}:${d.range.start.line + 1}: [${sev}] ${d.message}`);
        }
      }
      return { output: out.length ? out.slice(0, 80).join("\n") : "No diagnostics found." };
    }
    default:
      return null;
  }
}

// src/tools/registry.ts
var ToolRegistry = class {
  entries = /* @__PURE__ */ new Map();
  register(tool) {
    this.entries.set(tool.schema.function.name, tool);
  }
  registerPack(pack) {
    for (const tool of pack.tools) {
      this.register({ ...tool, packId: tool.packId ?? pack.id });
    }
  }
  unregisterPack(packId) {
    let removed = 0;
    for (const [name, entry] of this.entries.entries()) {
      if (entry.packId === packId) {
        this.entries.delete(name);
        removed++;
      }
    }
    return removed;
  }
  get(name) {
    return this.entries.get(name);
  }
  has(name) {
    return this.entries.has(name);
  }
  listSchemas() {
    return Array.from(this.entries.values()).map((t) => t.schema);
  }
  listExtensionTools(readOnly = false) {
    return Array.from(this.entries.values()).filter((t) => t.category === "extension" && (!readOnly || !t.mutating)).map((t) => t.schema);
  }
  listNames() {
    return Array.from(this.entries.keys());
  }
  isMutating(name) {
    return Boolean(this.entries.get(name)?.mutating);
  }
};
var defaultToolRegistry = new ToolRegistry();

// src/tools/coreToolSchemas.ts
var CORE_TOOLS = [
  {
    type: "function",
    function: {
      name: "list_files",
      description: "List files in the workspace matching an optional glob pattern.",
      parameters: {
        type: "object",
        properties: {
          glob: { type: "string", description: 'Glob pattern, e.g. "**/*.py" or "src/**". Defaults to "**/*".' },
          limit: { type: "number", description: "Max files to return (default 100)." }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Read a file from the workspace by relative path with 1-based line numbers.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Workspace-relative file path." },
          startLine: { type: "number", description: "Optional 1-based start line." },
          endLine: { type: "number", description: "Optional 1-based end line." }
        },
        required: ["path"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_symbols",
      description: "Get classes, functions, and symbols in a workspace file with line ranges.",
      parameters: {
        type: "object",
        properties: { path: { type: "string", description: "Workspace-relative file path." } },
        required: ["path"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "search_text",
      description: "Search for a text substring across workspace files.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Text to search for." },
          glob: { type: "string", description: 'Optional file glob filter, e.g. "**/*.ts".' }
        },
        required: ["query"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_diagnostics",
      description: "Get compiler/linter errors and warnings from VS Code for a file or the whole workspace.",
      parameters: {
        type: "object",
        properties: { path: { type: "string", description: "Optional workspace-relative file path." } }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "create_file",
      description: "Create or overwrite a file in the workspace.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Workspace-relative path for the file." },
          content: { type: "string", description: "Full file content." }
        },
        required: ["path", "content"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "edit_file",
      description: "Replace an exact text block in an existing workspace file.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Workspace-relative file path." },
          oldText: { type: "string", description: "Exact existing text to replace." },
          newText: { type: "string", description: "Replacement text." }
        },
        required: ["path", "oldText", "newText"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "replace_lines",
      description: "Replace a 1-based inclusive line range in an existing file.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Workspace-relative file path." },
          startLine: { type: "number", description: "1-based start line (inclusive)." },
          endLine: { type: "number", description: "1-based end line (inclusive)." },
          newText: { type: "string", description: "Replacement text for those lines." }
        },
        required: ["path", "startLine", "endLine", "newText"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "run_terminal",
      description: 'Run a shell command in the open VS Code workspace root directory. Always use workspace-relative paths (e.g. "cd sub && cargo build"); never cd to absolute /home/ or /Users/ paths.',
      parameters: {
        type: "object",
        properties: {
          command: { type: "string", description: "Shell command to execute using workspace-relative paths only." },
          cwd: { type: "string", description: 'Optional relative subdirectory inside the workspace root (e.g. "tictactoe" or "packages/app").' }
        },
        required: ["command"]
      }
    }
  }
];

// src/tools/gitToolSchemas.ts
var GIT_TOOLS = [
  {
    type: "function",
    function: {
      name: "git_status",
      description: "Show current git branch and working tree status.",
      parameters: { type: "object", properties: {} }
    }
  },
  {
    type: "function",
    function: {
      name: "git_diff",
      description: "Show git diff for unstaged or staged changes.",
      parameters: {
        type: "object",
        properties: {
          staged: { type: "boolean", description: "Show staged diff (--staged)." },
          path: { type: "string", description: "Optional workspace-relative file path." }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "git_log",
      description: "Show recent git commits.",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "number", description: "Number of commits (default 10)." }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "git_create_branch",
      description: "Create and checkout a new git branch (e.g. express/feature-name).",
      parameters: {
        type: "object",
        properties: {
          branch: { type: "string", description: "New branch name." }
        },
        required: ["branch"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "git_commit",
      description: "Stage changes and create a git commit on the current branch.",
      parameters: {
        type: "object",
        properties: {
          message: { type: "string", description: "Commit message." },
          files: {
            type: "array",
            items: { type: "string" },
            description: "Optional specific files to stage; defaults to all changes (-A)."
          }
        },
        required: ["message"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "git_push",
      description: "Push the current branch to origin (always requires human approval).",
      parameters: {
        type: "object",
        properties: {
          remote: { type: "string", description: "Remote name (default origin)." },
          branch: { type: "string", description: "Optional branch name (defaults to current branch)." }
        }
      }
    }
  }
];

// src/tools/proToolSchemas.ts
var PRO_TOOLS = [
  {
    type: "function",
    function: {
      name: "detect_test_runner",
      description: "Detect project stack, test runner, and build check command in workspace root or a subdirectory.",
      parameters: {
        type: "object",
        properties: {
          subdir: { type: "string", description: 'Optional relative subdirectory (e.g. "tictactoe").' }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "run_tests",
      description: "Run project tests in workspace root or subdir and return compact parsed pass/fail counts and failure lines.",
      parameters: {
        type: "object",
        properties: {
          subdir: { type: "string", description: 'Optional relative subdirectory (e.g. "tictactoe").' },
          filter: { type: "string", description: "Optional test name/filter." }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "check_build",
      description: "Run fast compiler/typecheck (cargo check, tsc --noEmit, go vet) in workspace root or subdir.",
      parameters: {
        type: "object",
        properties: {
          subdir: { type: "string", description: 'Optional relative subdirectory (e.g. "tictactoe").' }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "read_range",
      description: "Read an exact 1-indexed line range (up to 200 lines) from a workspace file with line numbers.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Workspace-relative file path." },
          startLine: { type: "number", description: "1-indexed start line." },
          endLine: { type: "number", description: "1-indexed end line." }
        },
        required: ["path", "startLine", "endLine"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "find_references",
      description: "Use VS Code LSP to find all workspace references to a symbol at a file and 1-indexed line.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Workspace-relative file path." },
          line: { type: "number", description: "1-indexed line number." },
          symbol: { type: "string", description: "Optional symbol name on that line." }
        },
        required: ["path", "line"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_definition",
      description: "Use VS Code LSP to jump to the definition of a symbol at a file and 1-indexed line.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Workspace-relative file path." },
          line: { type: "number", description: "1-indexed line number." },
          symbol: { type: "string", description: "Optional symbol name on that line." }
        },
        required: ["path", "line"]
      }
    }
  }
];

// src/tools/toolSchemas.ts
var READ_ONLY_TOOLS = /* @__PURE__ */ new Set([
  "list_files",
  "read_file",
  "search_text",
  "get_diagnostics",
  "get_symbols",
  "git_status",
  "git_diff",
  "git_log",
  "detect_test_runner",
  "read_range",
  "find_references",
  "get_definition"
]);
var MUTATING_TOOLS = /* @__PURE__ */ new Set([
  "create_file",
  "edit_file",
  "replace_lines",
  "run_terminal",
  "git_create_branch",
  "git_commit",
  "git_push"
]);
function isMutatingTool(name) {
  return MUTATING_TOOLS.has(name) || defaultToolRegistry.isMutating(name);
}
var ALL_TOOLS = [...CORE_TOOLS, ...PRO_TOOLS, ...GIT_TOOLS];
var LOAD_TOOLS_DEF = {
  type: "function",
  function: {
    name: "load_tools",
    description: "Load full JSON parameter schemas for one or more tools from the Available Tools catalog before calling them.",
    parameters: {
      type: "object",
      properties: {
        tools: { type: "array", items: { type: "string" }, description: 'Exact tool names to load (e.g. ["read_file", "edit_file"]).' }
      },
      required: ["tools"]
    }
  }
};
function getToolsForMode(readOnly, includeGit = true, personaTools) {
  const builtin = readOnly ? ALL_TOOLS.filter((t) => READ_ONLY_TOOLS.has(t.function.name)) : ALL_TOOLS;
  const ext = defaultToolRegistry.listExtensionTools(readOnly);
  let base = [...builtin, ...ext];
  if (!includeGit) base = base.filter((t) => !t.function.name.startsWith("git_"));
  if (personaTools && personaTools.length > 0) {
    const allow = new Set(personaTools);
    base = base.filter((t) => allow.has(t.function.name));
  }
  return base;
}
function getToolCatalogPrompt(readOnly, includeGit = true, personaTools) {
  const allowed = getToolsForMode(readOnly, includeGit, personaTools);
  const lines = allowed.map((t) => {
    const fn = t.function;
    const props = fn.parameters?.properties || {};
    const req = new Set(fn.parameters?.required || []);
    const sig = Object.keys(props).map((k) => req.has(k) ? k : `${k}?`).join(", ");
    return `- ${fn.name}(${sig}): ${fn.description}`;
  });
  return [
    "Available Tools (schemas are loaded dynamically to save context):",
    'Call load_tools({ tools: ["tool_name", ...] }) first when you need a tool below, then call the loaded tool on the next step.',
    ...lines
  ].join("\n");
}

// src/tools/builtinPacks.ts
var initialized = false;
function ensureBuiltinToolPacks(executeFallback, registry = defaultToolRegistry) {
  if (initialized && registry === defaultToolRegistry) return;
  const categorize = (name) => {
    if (name.startsWith("git_")) return "git";
    if (name === "run_terminal" || name === "run_tests" || name === "check_build" || name === "detect_test_runner") return "terminal";
    if (name === "search_text" || name === "get_diagnostics" || name === "get_symbols" || name === "find_references" || name === "get_definition") return "analysis";
    return "fs";
  };
  const pack = {
    id: "builtin:core",
    tools: ALL_TOOLS.map((schema) => {
      const toolName = schema.function.name;
      return {
        schema,
        mutating: isMutatingTool(toolName),
        category: categorize(toolName),
        handler: (args, ctx) => executeFallback(toolName, args, ctx)
      };
    })
  };
  for (const t of pack.tools) {
    if (!registry.has(t.schema.function.name)) registry.register(t);
  }
  if (registry === defaultToolRegistry) initialized = true;
}

// src/tools/terminalCwd.ts
var fs7 = __toESM(require("fs"));
var path8 = __toESM(require("path"));
var isInsideRoot = (root, target) => target === root || target.startsWith(root + path8.sep);
function resolveTerminalCommandAndCwd(workspaceRoot, rawCwd, rawCommand) {
  const root = path8.resolve(workspaceRoot);
  let targetCwd = root;
  if (typeof rawCwd === "string" && rawCwd.trim()) {
    const sub = rawCwd.trim();
    const resolved = path8.resolve(root, sub);
    if (!isInsideRoot(root, resolved)) {
      return { error: `Tool error: cwd "${sub}" must stay inside the open VS Code workspace.` };
    }
    if (!fs7.existsSync(resolved) || !fs7.statSync(resolved).isDirectory()) {
      return { error: `Tool error: cwd directory "${sub}" does not exist in workspace.` };
    }
    targetCwd = resolved;
  }
  let command = String(rawCommand || "").trim();
  const cdMatch = command.match(/^cd\s+(?:"([^"]+)"|'([^']+)'|(\S+))\s*&&\s*(.+)$/s);
  if (cdMatch) {
    const cdArg = (cdMatch[1] || cdMatch[2] || cdMatch[3] || "").trim();
    const rest = (cdMatch[4] || "").trim();
    if (cdArg && path8.isAbsolute(cdArg)) {
      const absTarget = path8.resolve(cdArg);
      if (isInsideRoot(root, absTarget)) {
        if (!fs7.existsSync(absTarget) || !fs7.statSync(absTarget).isDirectory()) {
          const rel = path8.relative(root, absTarget) || ".";
          return { error: `Tool error: Subdirectory "${rel}" does not exist in workspace.` };
        }
        targetCwd = absTarget;
        command = rest;
      } else {
        return {
          error: `Tool error: Do not use absolute path "${cdArg}". Workspace root is "${path8.basename(root)}". Use cwd: "<subdir>" or "cd <subdir> && ..." instead.`
        };
      }
    }
  }
  if (!command) return { error: "Tool error: Empty terminal command." };
  return { cwd: targetCwd, command };
}

// src/tools/terminalExec.ts
var import_child_process5 = require("child_process");
var fs8 = __toESM(require("fs"));
var path9 = __toESM(require("path"));
init_logger();
var activeProcesses = /* @__PURE__ */ new Map();
var lastTerminalOutput = "";
function getLastTerminalOutput() {
  return lastTerminalOutput;
}
function killTerminalProcess(callId) {
  const child = activeProcesses.get(callId);
  if (!child) return false;
  try {
    child.kill("SIGTERM");
    setTimeout(() => {
      if (!child.killed) {
        try {
          child.kill("SIGKILL");
        } catch {
        }
      }
    }, 1e3);
    return true;
  } catch {
    return false;
  }
}
function runStreamingTerminal(callId, command, cwd, onChunk, timeoutMs = 45e3) {
  return new Promise((resolve5) => {
    const env2 = { ...process.env };
    const extraBins = [];
    for (const vName of [".venv", "venv"]) {
      const vDir = path9.join(cwd, vName);
      const binDir = path9.join(vDir, process.platform === "win32" ? "Scripts" : "bin");
      if (fs8.existsSync(binDir)) {
        extraBins.push(binDir);
        env2.VIRTUAL_ENV = vDir;
        break;
      }
    }
    const nmBin = path9.join(cwd, "node_modules", ".bin");
    if (fs8.existsSync(nmBin)) extraBins.push(nmBin);
    if (extraBins.length > 0) env2.PATH = `${extraBins.join(path9.delimiter)}${path9.delimiter}${env2.PATH || ""}`;
    logInfo("Terminal", `Exec cmd="${command}" cwd="${cwd}" venv=${env2.VIRTUAL_ENV || "none"}`);
    const child = (0, import_child_process5.spawn)(command, { cwd, shell: true, env: env2 });
    activeProcesses.set(callId, child);
    let out = "";
    let err = "";
    let pendingChunk = "";
    let flushTimer = null;
    let settled = false;
    let killedByTimeout = false;
    const flushChunk = () => {
      flushTimer = null;
      if (pendingChunk && onChunk) {
        onChunk(pendingChunk.slice(-4096));
        pendingChunk = "";
      }
    };
    const timer = setTimeout(() => {
      killedByTimeout = true;
      killTerminalProcess(callId);
    }, timeoutMs);
    const append = (buf, isErr) => {
      const text = buf.toString("utf8");
      if (isErr) err = (err + text).slice(-32768);
      else out = (out + text).slice(-32768);
      if (onChunk) {
        pendingChunk = (pendingChunk + text).slice(-4096);
        if (!flushTimer) flushTimer = setTimeout(flushChunk, 120);
      }
    };
    child.stdout?.on("data", (d) => append(d, false));
    child.stderr?.on("data", (d) => append(d, true));
    const finish = (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      flushChunk();
      activeProcesses.delete(callId);
      const combined = [out, err].filter(Boolean).join("\n--- stderr ---\n").trim();
      const body = (combined || "(command exited with no output)").slice(0, 12e3);
      lastTerminalOutput = `$ ${command}
${body}`.slice(0, 12e3);
      if (killedByTimeout) {
        logWarn("Terminal", `Timeout cmd="${command}"`);
        resolve5(`Tool error: Command timed out after ${Math.round(timeoutMs / 1e3)}s.
${body}`);
      } else if (signal) resolve5(`Tool error: Command terminated (${signal}).
${body}`);
      else if (code && code !== 0) {
        logWarn("Terminal", `Exit ${code} cmd="${command}"`);
        resolve5(`Tool error: Command failed (exit ${code}): ${command}
${body}`);
      } else resolve5(body);
    };
    child.on("error", (e) => {
      err += e.message;
      finish(1, null);
    });
    child.on("close", finish);
  });
}

// src/tools/testTools.ts
var fs9 = __toESM(require("fs"));
var path10 = __toESM(require("path"));
function detectRunnerInDir(cwd) {
  if (fs9.existsSync(path10.join(cwd, "Cargo.toml"))) {
    return { stack: "rust", runner: "cargo test", testCommand: "cargo test", checkCommand: "cargo check --message-format=short", cwd };
  }
  const pkgPath = path10.join(cwd, "package.json");
  if (fs9.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs9.readFileSync(pkgPath, "utf8"));
      const hasTsc = fs9.existsSync(path10.join(cwd, "tsconfig.json")) || Boolean(pkg.devDependencies?.typescript);
      const testCmd = pkg.scripts?.test ? "npm test" : null;
      return { stack: "node", runner: testCmd || "node --test", testCommand: testCmd, checkCommand: hasTsc ? "npx tsc --noEmit" : null, cwd };
    } catch {
      return { stack: "node", runner: "npm test", testCommand: "npm test", checkCommand: null, cwd };
    }
  }
  if (fs9.existsSync(path10.join(cwd, "pyproject.toml")) || fs9.existsSync(path10.join(cwd, "pytest.ini")) || fs9.existsSync(path10.join(cwd, "uv.lock"))) {
    const useUv = fs9.existsSync(path10.join(cwd, "uv.lock"));
    return { stack: "python", runner: useUv ? "uv run pytest" : "pytest", testCommand: useUv ? "uv run pytest -q" : "pytest -q", checkCommand: "python3 -m compileall -q .", cwd };
  }
  if (fs9.existsSync(path10.join(cwd, "go.mod"))) {
    return { stack: "go", runner: "go test", testCommand: "go test ./...", checkCommand: "go vet ./...", cwd };
  }
  return { stack: "unknown", runner: "none", testCommand: null, checkCommand: null, cwd };
}
function parseTestOutput(stack, raw) {
  const clean = raw.replace(/^Tool error:[^\n]*\n?/i, "").trim();
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  const failures = [];
  for (const line of clean.split("\n")) {
    const rustSummary = line.match(/test result:\s+\w+\.\s+(\d+)\s+passed;\s+(\d+)\s+failed;\s+(\d+)\s+ignored/i);
    if (rustSummary) {
      passed += Number(rustSummary[1]);
      failed += Number(rustSummary[2]);
      skipped += Number(rustSummary[3]);
    }
    const tapPass = line.match(/^#\s*pass\s+(\d+)/i);
    const tapFail = line.match(/^#\s*fail\s+(\d+)/i);
    const tapSkip = line.match(/^#\s*skipped\s+(\d+)/i);
    if (tapPass) passed = Number(tapPass[1]);
    if (tapFail) failed = Number(tapFail[1]);
    if (tapSkip) skipped = Number(tapSkip[1]);
    if (/\b(FAIL|FAILED|panicked at|AssertionError|error\[E\d+\])\b/i.test(line) && failures.length < 15) {
      failures.push(line.trim().slice(0, 200));
    }
  }
  const pySummary = clean.match(/(\d+)\s+passed(?:,\s*(\d+)\s+failed)?/i);
  if (stack === "python" && pySummary) {
    passed = Number(pySummary[1]);
    failed = Number(pySummary[2] || 0);
  }
  const ok = !/^Tool error:/i.test(raw) && failed === 0;
  const tail = clean.split("\n").slice(-12).join("\n");
  return {
    passed,
    failed,
    skipped,
    failures,
    summary: ok ? `PASS (${passed} passed, ${skipped} skipped)` : `FAIL (${failed} failed, ${passed} passed)
${tail}`
  };
}
async function runTestTool(toolName, workspaceRoot, args, callId, onOutput, timeoutMs = 45e3) {
  const subdir = typeof args.subdir === "string" && args.subdir.trim() ? args.subdir.trim() : void 0;
  const resolved = resolveTerminalCommandAndCwd(workspaceRoot, subdir, "echo ok");
  if (resolved.error || !resolved.cwd) return resolved.error || "Tool error: Invalid subdir.";
  const detected = detectRunnerInDir(resolved.cwd);
  if (toolName === "detect_test_runner") {
    return JSON.stringify({ ...detected, subdir: subdir || "." }, null, 2);
  }
  if (toolName === "check_build") {
    if (!detected.checkCommand) return `No build/typecheck command detected for stack "${detected.stack}" in ${subdir || "."}.`;
    const out2 = await runStreamingTerminal(callId, detected.checkCommand, detected.cwd, onOutput, timeoutMs);
    const errLines = out2.split("\n").filter((l) => /\berror\b|\bwarning\b|error\[E/i.test(l)).slice(0, 30);
    return /^Tool error:/i.test(out2) ? `Build check failed (${detected.checkCommand}):
${(errLines.length ? errLines.join("\n") : out2).slice(0, 3500)}` : `Build check passed (${detected.checkCommand}).${errLines.length ? `
Warnings:
${errLines.slice(0, 10).join("\n")}` : ""}`;
  }
  if (!detected.testCommand) return `No test runner detected in ${subdir || "."}. Use run_terminal with a custom command.`;
  const filter = typeof args.filter === "string" && args.filter.trim() ? args.filter.trim().replace(/["'`;&|$]/g, "") : "";
  let cmd = detected.testCommand;
  if (filter) {
    if (detected.stack === "rust") cmd = `cargo test ${filter}`;
    else if (detected.stack === "python") cmd = `pytest -q -k "${filter}"`;
    else if (detected.stack === "go") cmd = `go test -run "${filter}" ./...`;
    else if (detected.stack === "node") cmd = `${detected.testCommand} -- "${filter}"`;
  }
  const out = await runStreamingTerminal(callId, cmd, detected.cwd, onOutput, timeoutMs);
  const parsed = parseTestOutput(detected.stack, out);
  return JSON.stringify({ command: cmd, subdir: subdir || ".", ...parsed }, null, 2).slice(0, 4e3);
}

// src/core/permissions/terminalGuardrails.ts
var vscode18 = __toESM(require("vscode"));
var fs10 = __toESM(require("fs"));
var path11 = __toESM(require("path"));
var SAFE_PROJECT_PREFIXES = [
  "npm test",
  "npm run ",
  "npx tsc",
  "npx vitest",
  "npx jest",
  "npx eslint",
  "npx prettier",
  "yarn test",
  "pnpm test",
  "pytest",
  "python -m pytest",
  "python3 -m pytest",
  "python -m unittest",
  "python3 -m unittest",
  "cargo test",
  "cargo check",
  "cargo build",
  "go test",
  "go vet",
  "go build",
  "mvn test",
  "gradle test",
  "./gradlew test",
  "dotnet test",
  "git status",
  "git diff",
  "git log",
  "git branch",
  "ls",
  "dir",
  "pwd",
  "tsc ",
  "node --version",
  "python --version",
  "python3 --version"
];
var OUTSIDE_OR_DANGEROUS_PATTERNS = [
  { re: /(^|\s|[\/])\.\.([\/\s]|$)/, reason: "References parent directory (..) outside project boundary" },
  { re: /~\//, reason: "References home directory (~/) outside project boundary" },
  { re: /\b(sudo|su|doas|runas)\b/i, reason: "Requests elevated/admin privileges" },
  { re: /\b(mkfs|dd\s+if=|shutdown|reboot|halt|format\s+[a-zA-Z]:)\b/i, reason: "System-level disk or power command" },
  { re: /(?:^|[;&|]\s*|\s)(?:rm|rmdir|unlink|del|erase|rd|Remove-Item|git\s+rm)\b/i, reason: "Removing files or directories requires human approval" },
  { re: /(curl|wget)\b[^|]*\|\s*(sh|bash|zsh|pwsh|powershell)/i, reason: "Pipes remote download directly into a shell" },
  { re: /\b(git\s+push\s+.*--force|git\s+push\s+-f|npm\s+publish)\b/i, reason: "Irreversible remote publish or force-push" }
];
function readProjectSafePrefixes(workspaceRoot) {
  if (!workspaceRoot) return [];
  const cfgPath = path11.join(workspaceRoot, ".studio_companion", "config", "terminal_config.json");
  const legacyPath = path11.join(workspaceRoot, ".studio_companion", "terminal_config.json");
  const targetPath = fs10.existsSync(cfgPath) ? cfgPath : legacyPath;
  try {
    if (!fs10.existsSync(targetPath)) return [];
    const raw = JSON.parse(fs10.readFileSync(targetPath, "utf8"));
    if (!Array.isArray(raw.extra_safe_prefixes)) return [];
    return raw.extra_safe_prefixes.map((s) => String(s).trim().toLowerCase()).filter((s) => s.length > 0 && !/[;&|`$<>\n]/.test(s));
  } catch {
    return [];
  }
}
function evaluateTerminalCommand(command, workspaceRoot) {
  const trimmed = command.trim();
  if (!trimmed) {
    return { tier: "requires_approval", reason: "Empty command" };
  }
  for (const { re, reason } of OUTSIDE_OR_DANGEROUS_PATTERNS) {
    if (re.test(trimmed)) {
      return { tier: "outside_project_escalate", reason };
    }
  }
  const absMatches = trimmed.match(/(?:^|\s)((?:\/[a-zA-Z0-9._-]+)+|[a-zA-Z]:\\[^\s]+)/g) || [];
  for (const rawMatch of absMatches) {
    const candidate = rawMatch.trim();
    if (candidate === "/dev/null") continue;
    if (workspaceRoot) {
      const normalizedRoot = path11.resolve(workspaceRoot);
      const normalizedCand = path11.resolve(candidate);
      if (!normalizedCand.startsWith(normalizedRoot)) {
        return {
          tier: "outside_project_escalate",
          reason: `References path outside project root (${candidate})`
        };
      }
    } else {
      return {
        tier: "outside_project_escalate",
        reason: `Absolute path (${candidate}) requires human verification`
      };
    }
  }
  return { tier: "safe_project" };
}
function ensureTerminalConfig() {
  const root = vscode18.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return;
  const legacyPath = path11.join(root, ".studio_companion", "terminal_config.json");
  const dir = path11.join(root, ".studio_companion", "config");
  const cfgPath = path11.join(dir, "terminal_config.json");
  try {
    if (!fs10.existsSync(dir)) fs10.mkdirSync(dir, { recursive: true });
    if (!fs10.existsSync(cfgPath)) {
      if (fs10.existsSync(legacyPath)) {
        fs10.renameSync(legacyPath, cfgPath);
        return;
      }
      fs10.writeFileSync(
        cfgPath,
        JSON.stringify(
          {
            extra_safe_prefixes: [],
            notes: 'Add project-safe command prefixes (e.g. "poetry run pytest", "make test") to allow auto-run in Auto/Express mode. Out-of-project paths and destructive commands still require human approval.'
          },
          null,
          2
        ) + "\n",
        "utf8"
      );
    }
  } catch {
  }
}

// src/tools/tools.ts
async function getTerminalTimeoutMs() {
  const cfg = await readContextConfig();
  const vsVal = vscode19.workspace.getConfiguration("studioCompanion").get("terminalTimeoutSeconds");
  return resolveClampedInt(cfg.terminal_timeout_seconds, vsVal, DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600) * 1e3;
}
async function executeBuiltinTool(name, args, callId = "", onOutput) {
  const readRes = await executeReadTool(name, args);
  if (readRes) return readRes;
  const relPath = String(args.path ?? args.file_path ?? "").trim();
  switch (name) {
    case "create_file": {
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      if (args.content === void 0 && args.text === void 0) return { output: 'Tool error: Missing required "content" argument for create_file.' };
      const uri = resolveWorkspaceUri(relPath);
      let before = "";
      try {
        before = Buffer.from(await vscode19.workspace.fs.readFile(uri)).toString("utf8");
      } catch {
        before = "";
      }
      try {
        await vscode19.workspace.fs.createDirectory(vscode19.Uri.joinPath(uri, ".."));
      } catch {
      }
      const content = String(args.content ?? args.text ?? "");
      await vscode19.workspace.fs.writeFile(uri, Buffer.from(content, "utf8"));
      return { output: `Created/updated ${relPath}`, diff: buildDiffSummary(relPath, before, content) };
    }
    case "edit_file": {
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      const uri = resolveWorkspaceUri(relPath);
      const doc = await vscode19.workspace.openTextDocument(uri);
      const before = doc.getText();
      const rawOld = String(args.oldText ?? args.old_text ?? "");
      const newText = String(args.newText ?? args.new_text ?? "");
      const matchOld = before.includes(rawOld) ? rawOld : before.includes("\r\n") && before.includes(rawOld.replace(/\n/g, "\r\n")) ? rawOld.replace(/\n/g, "\r\n") : "";
      const idx = matchOld ? before.indexOf(matchOld) : -1;
      if (idx === -1) return { output: `Error: oldText not found in ${relPath}. Use read_file or replace_lines instead.` };
      const edit = new vscode19.WorkspaceEdit();
      edit.replace(uri, new vscode19.Range(doc.positionAt(idx), doc.positionAt(idx + matchOld.length)), newText);
      await vscode19.workspace.applyEdit(edit);
      await doc.save();
      return { output: `Edited ${relPath}`, diff: buildDiffSummary(relPath, before, doc.getText()) };
    }
    case "replace_lines": {
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      const uri = resolveWorkspaceUri(relPath);
      const doc = await vscode19.workspace.openTextDocument(uri);
      const before = doc.getText();
      const startLine = Math.min(doc.lineCount, Math.max(1, Number(args.startLine ?? args.start_line) || 1));
      const endLine = Math.max(startLine, Math.min(doc.lineCount, Number(args.endLine ?? args.end_line) || startLine));
      const range = new vscode19.Range(startLine - 1, 0, endLine - 1, doc.lineAt(endLine - 1).text.length);
      const edit = new vscode19.WorkspaceEdit();
      edit.replace(uri, range, String(args.newText ?? args.new_text ?? ""));
      await vscode19.workspace.applyEdit(edit);
      await doc.save();
      return { output: `Replaced lines ${startLine}-${endLine} in ${relPath}`, diff: buildDiffSummary(relPath, before, doc.getText()) };
    }
    case "run_terminal": {
      const activeUri = vscode19.window.activeTextEditor?.document.uri;
      const root = (activeUri ? vscode19.workspace.getWorkspaceFolder(activeUri)?.uri.fsPath : void 0) ?? vscode19.workspace.workspaceFolders?.[0]?.uri.fsPath;
      if (!root) return { output: "Error: No workspace folder open." };
      const resolved = resolveTerminalCommandAndCwd(root, args.cwd, String(args.command || ""));
      if (resolved.error || !resolved.cwd || !resolved.command) return { output: resolved.error || "Tool error: Invalid command." };
      return { output: await runStreamingTerminal(callId, resolved.command, resolved.cwd, onOutput, await getTerminalTimeoutMs()) };
    }
    case "detect_test_runner":
    case "run_tests":
    case "check_build": {
      const activeUri = vscode19.window.activeTextEditor?.document.uri;
      const root = (activeUri ? vscode19.workspace.getWorkspaceFolder(activeUri)?.uri.fsPath : void 0) ?? vscode19.workspace.workspaceFolders?.[0]?.uri.fsPath;
      if (!root) return { output: "Error: No workspace folder open." };
      return { output: await runTestTool(name, root, args, callId, onOutput, await getTerminalTimeoutMs()) };
    }
    case "read_range":
    case "find_references":
    case "get_definition":
      return { output: await runLspTool(name, args) };
    default:
      return await executeGitTool(name, args) ?? { output: `Unknown tool: ${name}` };
  }
}
async function executeTool(name, args, callId = "", onOutput) {
  try {
    ensureBuiltinToolPacks((toolName, nArgs, ctx) => executeBuiltinTool(toolName, nArgs, ctx?.callId || "", ctx?.onOutput));
    const entry = defaultToolRegistry.get(name);
    if (entry) return await entry.handler(args, { callId, onOutput });
    return await executeBuiltinTool(name, args, callId, onOutput);
  } catch (err) {
    return { output: `Tool error: ${err instanceof Error ? err.message : String(err)}` };
  }
}

// src/ui/workspace/attachmentIO.ts
var vscode20 = __toESM(require("vscode"));
init_context();
init_logger();
var MIME_BY_EXT = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  bmp: "image/bmp"
};
async function tryReadImageUri(uri) {
  const ext = uri.path.split(".").pop()?.toLowerCase() || "";
  const mime = MIME_BY_EXT[ext];
  if (!mime) return null;
  const bytes = await vscode20.workspace.fs.readFile(uri);
  if (bytes.byteLength > 4 * 1024 * 1024) throw new Error("Image exceeds 4 MB limit");
  const dataUrl = `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
  const name = uri.path.split("/").pop() || `image.${ext}`;
  return { name, mime, dataUrl };
}
async function loadAttachmentsFromList(opts) {
  let attachedCount = 0;
  const failed = [];
  for (const raw of opts.items) {
    try {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const uri = opts.resolveUri(trimmed);
      const relOrName = vscode20.workspace.asRelativePath(uri, false) || trimmed;
      if (isSensitiveFilePath(relOrName) || isSensitiveFilePath(trimmed)) {
        failed.push(`${trimmed} (blocked by secret guard)`);
        continue;
      }
      const img = await tryReadImageUri(uri);
      if (img) {
        opts.onImage(img.name, img.mime, img.dataUrl);
        attachedCount++;
        continue;
      }
      if (opts.hasFile(uri.toString())) continue;
      const info = await readUriAsAttachment(uri);
      if (info) {
        opts.onFile(info);
        attachedCount++;
      } else {
        failed.push(`${trimmed} (unreadable or directory)`);
      }
    } catch (err) {
      logWarn(opts.logScope, `Failed attaching ${raw}`, err);
      failed.push(`${raw} (${err instanceof Error ? err.message : String(err)})`);
    }
  }
  return { attachedCount, failed };
}
function parseRawToUri(raw) {
  if (raw.includes("://")) return vscode20.Uri.parse(raw);
  if (raw.startsWith("/") || /^[a-zA-Z]:[\\/]/.test(raw)) return vscode20.Uri.file(raw);
  return resolveWorkspaceUri(raw);
}
function reportAttachFailure(scope, title, failed, post) {
  if (failed.length === 0) return;
  failLoudly(scope, title, new Error(failed.join("; ")), { postToWebview: post });
}
async function pickWorkspaceFilesForAttachment(hasFile) {
  const uris = await vscode20.workspace.findFiles("**/*", "**/{node_modules,.git,dist,__pycache__,.venv}/**", 300);
  if (uris.length === 0) return [];
  const items = uris.map((u) => ({ label: vscode20.workspace.asRelativePath(u, false), uri: u })).filter((item) => !isSensitiveFilePath(item.label)).sort((a, b) => a.label.localeCompare(b.label));
  const picked = await vscode20.window.showQuickPick(items, {
    canPickMany: true,
    placeHolder: "Select files to attach to Studio Companion context"
  });
  if (!picked?.length) return [];
  const added = [];
  for (const item of picked) {
    if (hasFile(item.uri.toString())) continue;
    const info = await readUriAsAttachment(item.uri);
    if (info) added.push(info);
  }
  return added;
}

// src/ui/workspace/attachments.ts
var AttachmentManager = class {
  constructor(host) {
    this.host = host;
  }
  includeActiveFile = true;
  activeFile = null;
  manualFiles = [];
  attachedImages = [];
  clearManualAndImages() {
    this.manualFiles = [];
    this.attachedImages = [];
  }
  removeFile(id) {
    this.manualFiles = this.manualFiles.filter((f) => f.id !== id);
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }
  removeImage(id) {
    this.attachedImages = this.attachedImages.filter((img) => img.id !== id);
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }
  toggleActiveFile(enabled) {
    this.includeActiveFile = enabled;
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }
  syncActiveFile() {
    const snap = getActiveFileSnapshot();
    this.activeFile = snap && !isSensitiveFilePath(snap.filePath) ? snap : null;
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }
  emitAttachments() {
    this.host.post({
      type: "attachmentsUpdated",
      includeActiveFile: this.includeActiveFile,
      activeFile: this.activeFile ? { filePath: this.activeFile.filePath, estimatedTokens: this.activeFile.estimatedTokens } : null,
      manualFiles: this.manualFiles.map((f) => ({ id: f.id, filePath: f.filePath, estimatedTokens: f.estimatedTokens })),
      attachedImages: this.attachedImages.map((img) => ({ id: img.id, name: img.name, mimeType: img.mimeType, dataUrl: img.dataUrl, estimatedTokens: img.estimatedTokens }))
    });
  }
  getEstimatedTokens() {
    return (this.includeActiveFile && this.activeFile ? this.activeFile.estimatedTokens : 0) + this.manualFiles.filter((f) => !(this.includeActiveFile && this.activeFile?.filePath === f.filePath)).reduce((sum, f) => sum + f.estimatedTokens, 0) + this.attachedImages.reduce((sum, img) => sum + img.estimatedTokens, 0);
  }
  buildContextBlocks(selection) {
    const blocks = [];
    if (this.includeActiveFile && this.activeFile) {
      blocks.push(`Active open file (${this.activeFile.filePath}):
\`\`\`${this.activeFile.languageId}
${this.activeFile.content}
\`\`\``);
    }
    for (const file of this.manualFiles) {
      if (this.includeActiveFile && this.activeFile?.filePath === file.filePath) continue;
      blocks.push(`Attached file (${file.filePath}):
\`\`\`${file.languageId}
${file.content}
\`\`\``);
    }
    if (selection && !isSensitiveFilePath(selection.filePath)) {
      blocks.push(`Selected code (${selection.filePath}:${selection.startLine}-${selection.endLine}):
\`\`\`${selection.languageId}
${selection.text}
\`\`\``);
    }
    return blocks;
  }
  attachImage(name, mimeType, dataUrl) {
    if (!dataUrl?.startsWith("data:image/")) return;
    this.attachedImages.push({ id: `img:${name}:${dataUrl.length}:${Date.now()}`, name, mimeType, dataUrl, estimatedTokens: 512 });
    this.emitAttachments();
    this.host.onAttachmentsChanged();
    const model = this.host.getSelectedModel();
    const msg = model && model.vision === false ? `Attached image ${name}. Note: "${model.id}" may not support vision (VLM).` : `Attached image ${name} to context.`;
    this.host.post({ type: "info", message: msg });
  }
  async attachRelativePaths(paths) {
    const { attachedCount, failed } = await loadAttachmentsFromList({
      items: paths,
      resolveUri: resolveWorkspaceUri,
      hasFile: (id) => this.manualFiles.some((f) => f.id === id),
      onImage: (n, m, d) => this.attachImage(n, m, d),
      onFile: (info) => this.manualFiles.push(info),
      logScope: "AttachRelativePath"
    });
    if (attachedCount > 0) {
      this.emitAttachments();
      this.host.onAttachmentsChanged();
    } else if (failed.length > 0) {
      reportAttachFailure("AttachRelativePath", `Could not attach ${failed.join(", ")}`, failed, (m) => this.host.post(m));
    }
  }
  async attachUris(rawUris) {
    const { attachedCount, failed } = await loadAttachmentsFromList({
      items: rawUris,
      resolveUri: parseRawToUri,
      hasFile: (id) => this.manualFiles.some((f) => f.id === id),
      onImage: (n, m, d) => this.attachImage(n, m, d),
      onFile: (info) => this.manualFiles.push(info),
      logScope: "AttachUri"
    });
    this.emitAttachments();
    this.host.onAttachmentsChanged();
    if (attachedCount > 0) this.host.post({ type: "info", message: `Attached ${attachedCount} file(s) to context.` });
    else if (failed.length > 0) reportAttachFailure("AttachUri", "Could not attach dropped file(s)", failed, (m) => this.host.post(m));
  }
  attachDroppedContent(name, content) {
    if (!content) return;
    if (isSensitiveFilePath(name)) {
      reportAttachFailure("AttachDropped", `Blocked sensitive file: ${name}`, [`${name} (blocked by secret guard)`], (m) => this.host.post(m));
      return;
    }
    const id = `dropped:${name}:${content.length}`;
    if (this.manualFiles.some((f) => f.id === id)) return;
    const clipped = content.slice(0, 2e4);
    this.manualFiles.push({ id, filePath: name, languageId: name.split(".").pop() || "text", content: clipped, estimatedTokens: estimateTextTokens(clipped) });
    this.emitAttachments();
    this.host.onAttachmentsChanged();
    this.host.post({ type: "info", message: `Attached ${name} to context.` });
  }
  async pickFiles() {
    const added = await pickWorkspaceFilesForAttachment((id) => this.manualFiles.some((f) => f.id === id));
    if (added.length === 0) return;
    this.manualFiles.push(...added);
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }
};

// src/ui/sidebar/webviewHtml.ts
var vscode21 = __toESM(require("vscode"));

// src/ui/sidebar/settingsHtml.ts
var h = (tip) => `<span class="sp-help" title="${tip.replace(/"/g, "&quot;")}" aria-label="${tip.replace(/"/g, "&quot;")}">?</span>`;
function renderSettingsPopoverHtml() {
  return `<div id="settingsPopover" class="settings-popover hidden">
      <div class="sp-head"><span>Studio Companion Settings</span><button id="closeSettingsBtn" class="btn ghost mini">Close</button></div>

      <div class="sp-section">
        <div class="sp-cat">Development &amp; Granularity</div>
        <label class="sp-wide" title="Controls how much code the model writes per turn. Lower = smaller, faster, less hallucination.">
          <span class="sp-lbl">Step Granularity ${h("1 = Small & Fast Feedback (1 file/edit per step; fewer hallucinations & timeouts). 2 = Balanced (1-2 related edits). 3 = Batch (multi-file; needs larger context).")}</span>
          <div class="sp-slider-row">
            <input id="settingDevelopmentGranularity" type="range" min="1" max="3" step="1" value="1" />
            <span id="settingGranularityLabel" class="sp-slider-val">Small &amp; Fast</span>
          </div>
        </label>
        <div class="sp-grid">
          <label><span class="sp-lbl">Max Loop Steps ${h("Max model tool-call turns per request. Higher = deeper autonomous work; lower = stops earlier to avoid runaway loops.")}</span><input id="settingMaxAgentSteps" type="number" min="1" max="100" /></label>
          <label><span class="sp-lbl">Max Tool Retries ${h("Consecutive identical tool failures before pausing for human help. Higher = more retries; lower = faster escalation.")}</span><input id="settingMaxToolRetries" type="number" min="1" max="10" /></label>
          <label><span class="sp-lbl">Temperature ${h("Sampling randomness (0 = deterministic code, 0.2 = focused, >0.7 = creative but higher hallucination risk).")}</span><input id="settingTemperature" type="number" min="0" max="2" step="0.1" /></label>
          <label><span class="sp-lbl">Verify Command ${h("Optional shell command run automatically after file edits (e.g. npm test). Slows turns slightly when set.")}</span><input id="settingVerifyCommand" type="text" placeholder="e.g. npm test" /></label>
        </div>
      </div>

      <div class="sp-section">
        <div class="sp-cat">Performance &amp; Model Resources</div>
        <label class="sp-wide">
          <span class="sp-lbl">Performance Profile ${h("Master preset. Low = conserves VRAM/RAM (4k ctx, 128 batch, unified KV). Medium = balanced (8k ctx, 256 batch). High = best quality (16k ctx, 512 batch, 2 concurrent). Editing fields below switches to Custom.")}</span>
          <select id="settingPerformanceProfile">
            <option value="low">Low (Conserve Resources)</option>
            <option value="medium">Medium (Balanced)</option>
            <option value="high">High (Best Quality)</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <div class="sp-grid">
          <label><span class="sp-lbl">Context Limit ${h("Fallback context window (tokens). Higher = remembers more code but uses more VRAM & slows prefill; too high can OOM.")}</span><input id="settingDefaultContextLimit" type="number" min="512" step="512" /></label>
          <label><span class="sp-lbl">Eval Batch Size ${h("Prompt-eval batch size in LM Studio. Higher = faster prefill on strong GPUs; lower = saves VRAM.")}</span><input id="settingEvalBatchSize" type="number" min="1" step="32" /></label>
          <label><span class="sp-lbl">Max Concurrent ${h("Concurrent LM Studio predictions. Higher = parallel requests; 1 saves VRAM and prevents thrashing.")}</span><input id="settingMaxConcurrent" type="number" min="1" max="16" /></label>
          <label><span class="sp-lbl">GPU Offload ${h("Fraction of layers offloaded to GPU (0-1, blank = auto). Set to 1 for full GPU speed; lower only if VRAM OOMs.")}</span><input id="settingGpuOffload" type="number" min="0" max="1" step="0.1" placeholder="auto" /></label>
          <label><span class="sp-lbl">CPU Threads ${h("CPU cores/threads used by LM Studio (blank/0 = auto). Match physical cores if layers run on CPU.")}</span><input id="settingCpuThreads" type="number" min="0" max="128" step="1" placeholder="auto" /></label>
          <label><span class="sp-lbl">Compact At ${h("Context fraction (0.3-0.95) triggering auto-summary. Lower compacts sooner to keep prompts fast; higher keeps raw history longer.")}</span><input id="settingAutoCompact" type="number" min="0.3" max="0.95" step="0.05" /></label>
          <label><span class="sp-lbl">Batch Interval (ms) ${h("UI token flush interval. 0-8ms = instant paint (higher CPU); 16-32ms = smooth & lightweight.")}</span><input id="settingStreamBatchMs" type="number" min="0" max="250" step="4" /></label>
          <label><span class="sp-lbl">Tool Output Cap ${h("Max characters kept from the latest tool output. Higher = more detail in context; lower = saves tokens for small models.")}</span><input id="settingToolOutputMaxChars" type="number" min="500" max="20000" step="250" /></label>
          <label><span class="sp-lbl">Stream Idle (s) ${h("Seconds to wait without receiving chunks before aborting a stalled stream (default 180s, max 1800s). Increase for slow local prompt eval; decrease to fail fast.")}</span><input id="settingStreamIdleTimeout" type="number" min="15" max="1800" step="15" /></label>
        </div>
        <label class="sp-check"><input id="settingUnifiedKvCache" type="checkbox" /> Unified KV Cache ${h("Shares KV cache across slots in LM Studio. Saves VRAM on low-memory systems; may slightly reduce multi-slot throughput.")}</label>
      </div>

      <div class="sp-section">
        <div class="sp-cat">Inline Autocomplete (Fast Model)</div>
        <label class="sp-check"><input id="settingEnableInlineAutocomplete" type="checkbox" /> Enable Inline Autocomplete (Ghost Text) ${h("Shows ghost-text line completions while typing using your Fast/Small model (pauses automatically when chat/agent is busy).")}</label>
        <div class="sp-grid">
          <label><span class="sp-lbl">Debounce (ms) ${h("Wait time after typing stops before requesting completion (50-2000ms). Higher = fewer GPU calls; lower = snappier.")}</span><input id="settingAutocompleteDebounceMs" type="number" min="50" max="2000" step="50" /></label>
          <label><span class="sp-lbl">Max Tokens ${h("Maximum tokens generated per suggestion (16-256). Keep at 48-64 for fast single-line completions.")}</span><input id="settingAutocompleteMaxTokens" type="number" min="16" max="256" step="8" /></label>
          <label><span class="sp-lbl">Context Lines ${h("Code lines before cursor sent to the model (10-150). Lower = faster prefill on small VRAM.")}</span><input id="settingAutocompleteContextLines" type="number" min="10" max="150" step="5" /></label>
        </div>
      </div>

      <div class="sp-section">
        <div class="sp-cat">Timeouts &amp; Limits</div>
        <div class="sp-grid">
          <label><span class="sp-lbl">Terminal (s) ${h("Max seconds a terminal/test command may run before timing out. Increase for slow builds/tests.")}</span><input id="settingTerminalTimeout" type="number" min="5" max="600" step="5" /></label>
          <label><span class="sp-lbl">Router Timeout (ms) ${h("Max ms for fast LLM intent classification before falling back to deterministic rules. Lower = snappier fallback.")}</span><input id="settingRouterTimeoutMs" type="number" min="500" max="30000" step="250" /></label>
        </div>
      </div>

      <div class="sp-section">
        <div class="sp-cat">Models, Routing &amp; Connection</div>
        <div class="sp-grid">
          <label><span class="sp-lbl">Provider ${h("Local LLM server backend. Auto-Detect probes LM Studio, Ollama, vLLM, and llama.cpp.")}</span><select id="settingProvider"><option value="auto">Auto-Detect</option><option value="lmstudio">LM Studio</option><option value="ollama">Ollama</option><option value="vllm">vLLM</option><option value="llamacpp">llama.cpp</option><option value="openai-compatible">OpenAI-Compatible</option></select></label>
          <label><span class="sp-lbl">Server URL ${h("HTTP base URL of your local LLM server (default http://localhost:1234).")}</span><input id="settingBaseUrl" type="text" placeholder="http://localhost:1234" /></label>
          <label><span class="sp-lbl">Default Model ${h("Model ID auto-selected on startup.")}</span><select id="settingDefaultModel"><option value="">(Auto / First Loaded)</option></select></label>
          <label><span class="sp-lbl">Small / Fast Model ${h("Lightweight model used for quick chat, intent routing & inline autocomplete so main model stays free for coding.")}</span><select id="settingSmallModel"><option value="">(None / Same as Main)</option></select></label>
          <label><span class="sp-lbl">Routing Strategy ${h("Hybrid: small model for chat, main for coding. Separate Models: also routes light Q&A to small model. Single Model Effort: switches reasoning_effort only.")}</span><select id="settingRoutingStrategy"><option value="hybrid">Hybrid (Small Chat + Main Agent)</option><option value="separate_models">Separate Models</option><option value="single_model_effort">Single Model Effort</option></select></label>
          <label><span class="sp-lbl">Default Effort ${h("Thinking budget for normal turns. None = fastest; High = deepest reasoning (slower).")}</span><select id="settingDefaultEffort"><option value="none">None (No Think)</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
          <label><span class="sp-lbl">Reasoning Control ${h("How thinking is toggled: Auto sends API reasoning_effort + /no_think tag for local models.")}</span><select id="settingReasoningControl"><option value="auto">Auto (API + /no_think)</option><option value="api_effort">API reasoning_effort</option><option value="qwen_no_think">/no_think Tag</option><option value="off">Off</option></select></label>
          <label><span class="sp-lbl">Theme ${h("Visual color palette for the Studio Companion sidebar.")}</span><select id="settingTheme"><option value="default">Default</option><option value="cyberpunk">Cyberpunk</option><option value="aurora">Aurora</option><option value="sunset">Sunset</option><option value="oceanic">Oceanic</option><option value="synthwave">Synthwave</option></select></label>
        </div>
        <label class="sp-check"><input id="settingUseLlmRouter" type="checkbox" /> Use Small Model for fast LLM intent routing ${h("Uses the Small Model to classify ambiguous prompts (CHAT/QA/AGENT). Disable if you want zero pre-turn routing calls.")}</label>
      </div>
    </div>`;
}

// src/ui/sidebar/webviewHtml.ts
function getNonce() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < 32; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
  return out;
}
function getWebviewHtml(webview, extensionUri) {
  const scriptUri = webview.asWebviewUri(vscode21.Uri.joinPath(extensionUri, "dist", "webview.js"));
  const styleUri = webview.asWebviewUri(vscode21.Uri.joinPath(extensionUri, "dist", "styles.css"));
  const nonce = getNonce();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} data:; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link href="${styleUri}" rel="stylesheet" />
  <title>Studio Companion</title>
</head>
<body data-theme="default">
  <div id="dropOverlay" class="drop-overlay hidden">
    <div class="drop-box"><div class="drop-icon">+</div><div class="drop-title">Drop files to attach</div><div class="drop-sub">Files will be added to your prompt context</div></div>
  </div>

  <header class="toolbar">
    <div class="model-row">
      <span id="statusDot" class="dot unloaded" title="Model status"></span>
      <select id="modelSelect" title="Select local model"><option value="">Loading models...</option></select>
      <button id="loadBtn" class="btn secondary mini" title="Load or unload model">Load</button>
      <button id="refreshBtn" class="btn icon" title="Refresh models" aria-label="Refresh models">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M13.5 2v4h-4l1.5-1.5A4.5 4.5 0 1 0 12.4 9h1.5a6 6 0 1 1-1.9-5.5L13.5 2z"/></svg>
      </button>
      <button id="sessionsBtn" class="btn icon" title="Past sessions (.studio_companion/scratch_pad/sessions)" aria-label="Past sessions">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1.5a6.5 6.5 0 1 0 6.5 6.5A6.51 6.51 0 0 0 8 1.5zm0 11.7A5.2 5.2 0 1 1 13.2 8 5.21 5.21 0 0 1 8 13.2zm.65-8.45H7.35v3.9l3.38 2.03.67-1.1-2.75-1.63V4.75z"/></svg>
      </button>
      <button id="settingsBtn" class="btn icon" title="Provider, Model, Performance &amp; Agent Settings" aria-label="Settings">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M9.1 1.5l.4 1.6c.4.1.8.3 1.1.5l1.5-.8 1.1 1.1-.8 1.5c.2.3.4.7.5 1.1l1.6.4v1.6l-1.6.4c-.1.4-.3.8-.5 1.1l.8 1.5-1.1 1.1-1.5-.8c-.3.2-.7.4-1.1.5l-.4 1.6H6.9l-.4-1.6c-.4-.1-.8-.3-1.1-.5l-1.5.8-1.1-1.1.8-1.5c-.2-.3-.4-.7-.5-1.1l-1.6-.4V6.9l1.6-.4c.1-.4.3-.8.5-1.1l-.8-1.5 1.1-1.1 1.5.8c.3-.2.7-.4 1.1-.5l.4-1.6h2.2zM8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>
      </button>
      <button id="clearChatBtn" class="btn icon" title="New chat" aria-label="New chat">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M7 2v5H2v2h5v5h2V9h5V7H9V2H7z"/></svg>
      </button>
    </div>
    <div class="fast-model-row">
      <span class="fast-label">Fast</span>
      <select id="fastModelSelect" title="Fast / Small model for lightweight chat &amp; background tasks"><option value="">(Auto / Same as Main)</option></select>
    </div>
    ${renderSettingsPopoverHtml()}
    <div id="expressProgressBar" class="express-progress-bar hidden">
      <div class="epb-top"><span id="epbLabel">Task 1/1</span><span id="epbAttempt" class="epb-attempt">Attempt 1/3</span></div>
      <div class="epb-track"><div id="epbFill" class="epb-fill"></div></div>
    </div>
  </header>

  <main id="chatLog" class="chat-log">
    <div class="empty-state">
      <div class="empty-badge">AI \xB7 LOCAL</div>
      <div class="empty-title">Studio Companion</div>
      <div class="empty-sub">Use <code>@file</code>, <code>#persona</code>, paste or drop images, speak with the mic, or switch to <strong>Express</strong>.</div>
      <div class="empty-actions">
        <button type="button" class="quick-pill" data-prompt="Explain what the active file does and highlight any potential issues.">Explain open file</button>
        <button type="button" class="quick-pill" data-prompt="Review the active file for bugs, edge cases, and error handling gaps.">Find bugs</button>
        <button type="button" class="quick-pill" data-prompt="Write comprehensive unit tests for the active file.">Write tests</button>
        <button type="button" class="quick-pill" data-prompt="Refactor the active file to improve clarity and maintainability.">Refactor</button>
      </div>
    </div>
  </main>

  <div id="liveStatus" class="live-status hidden">
    <span class="pulse-dot"></span><span id="livePhase" class="live-phase">WORKING</span>
    <span id="liveStatusText" class="live-status-text">Working...</span><span id="liveTimer" class="live-timer">0.0s</span>
  </div>
  <div id="changedFilesTray" class="changed-files-tray hidden"></div>

  <footer id="composer" class="composer">
    <div id="planEditBanner" class="plan-edit-banner hidden">
      <span>Editing Express Plan \u2014 describe what to add or change</span>
      <button id="cancelPlanEditBtn" class="btn ghost mini">Cancel</button>
    </div>
    <div id="atMenu" class="at-menu hidden"></div>
    <div class="composer-card">
      <div id="chipsRow" class="chips-row"></div>
      <textarea id="promptInput" rows="2" placeholder="Ask anything, @file to attach, #persona to summon, or /compact..."></textarea>
      <div class="composer-bottom">
        <div class="left-actions">
          <select id="modeSelect" class="mode-select" title="Execution mode">
            <option value="readonly">Ask</option><option value="manual" selected>Agent</option><option value="auto">Auto</option><option value="express">Express</option><option value="harness">Harness</option>
          </select>
          <select id="methodologySelect" class="mode-select methodology-select" title="Development methodology (Standard, TDD, BDD, DDD, HDD)">
            <option value="standard" selected>Std</option><option value="tdd">TDD</option><option value="bdd">BDD</option><option value="ddd">DDD</option><option value="hdd">HDD</option>
          </select>
          <button id="pickFilesBtn" class="btn ghost mini" title="Add workspace files">+ Files</button>
          <button id="attachBtn" class="btn ghost mini" title="Attach current selection">+ Sel</button>
        </div>
        <div class="right-actions">
          <button id="contextMeterBtn" class="context-pill" title="Click for token breakdown &amp; compaction">
            <span class="meter-ring"><span id="meterFill" class="meter-fill"></span></span><span id="meterLabel">--</span>
          </button>
          <button id="micBtn" class="btn icon mic-btn" title="Voice input (record &amp; transcribe)" aria-label="Voice input">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1a2.5 2.5 0 0 0-2.5 2.5v4a2.5 2.5 0 0 0 5 0v-4A2.5 2.5 0 0 0 8 1zm-4 6.5a.5.5 0 0 0-1 0A5 5 0 0 0 7.5 12.47V14.5H5.5a.5.5 0 0 0 0 1h5a.5.5 0 0 0 0-1H8.5v-2.03A5 5 0 0 0 13 7.5a.5.5 0 0 0-1 0 4 4 0 0 1-8 0z"/></svg>
          </button>
          <button id="sendBtn" class="btn primary send-btn" title="Send message">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 1.5l13 6.5-13 6.5 2-5.5 6-1-6-1-2-5.5z"/></svg>
          </button>
        </div>
      </div>
    </div>
    <div id="contextPopover" class="context-popover hidden">
      <div id="contextBreakdown" class="context-breakdown"></div>
      <div class="context-popover-actions">
        <button id="editContextLimitBtn" class="btn ghost mini" title="Open .studio_companion/config/context_config.json">Edit Limit</button>
        <button id="compactNowBtn" class="btn secondary mini">Compact Now</button>
      </div>
    </div>
  </footer>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

// src/infra/storage/sessions.ts
var vscode22 = __toESM(require("vscode"));
init_workspaceRoot();
init_logger();
var SESSIONS_REL = [".studio_companion", "scratch_pad", "sessions"];
function getSessionsDirUri() {
  const root = getActiveWorkspaceRootUri();
  if (!root) return null;
  return vscode22.Uri.joinPath(root, ...SESSIONS_REL);
}
function generateSessionTitle(uiMessages, history) {
  const firstUiUser = uiMessages.find((m) => m.type === "user" && m.text?.trim());
  const firstHistUser = history.find((m) => m.role === "user" && getMessageTextContent(m.content).trim());
  const raw = (firstUiUser?.text || (firstHistUser ? getMessageTextContent(firstHistUser.content) : "") || "New Chat").replace(/\s+/g, " ").trim();
  if (!raw) return "New Chat";
  return raw.length > 52 ? raw.slice(0, 49) + "..." : raw;
}
function createSessionId(timestamp = Date.now()) {
  return `session_${timestamp}`;
}
async function saveSession(session) {
  const dir = getSessionsDirUri();
  if (!dir) return;
  try {
    await vscode22.workspace.fs.createDirectory(dir);
    const fileUri = vscode22.Uri.joinPath(dir, `${session.id}.json`);
    const compactSession = {
      ...session,
      history: session.history.slice(-80).map((m) => Array.isArray(m.content) ? { ...m, content: m.content.map((p) => p.type === "image_url" ? { type: "text", text: "[Image omitted from saved session]" } : p) } : typeof m.content === "string" && m.content.length > 16e3 ? { ...m, content: m.content.slice(0, 16e3) + "\n...[trimmed]" } : m),
      uiMessages: session.uiMessages.slice(-120).map((u) => ({
        ...u,
        text: u.text && u.text.length > 6e3 ? u.text.slice(0, 6e3) + "\n...[trimmed]" : u.text,
        toolArgs: u.toolArgs && u.toolArgs.length > 2e3 ? u.toolArgs.slice(0, 2e3) + "..." : u.toolArgs,
        toolResult: u.toolResult && u.toolResult.length > 4e3 ? u.toolResult.slice(0, 4e3) + "\n...[trimmed]" : u.toolResult
      })),
      pendingChanges: (session.pendingChanges || []).map((c) => c.status === "kept" ? { ...c, previousContent: "" } : { ...c, previousContent: c.previousContent.slice(0, 65536) })
    };
    const payload = JSON.stringify(compactSession);
    await vscode22.workspace.fs.writeFile(fileUri, Buffer.from(payload, "utf8"));
  } catch (err) {
    logWarn("Sessions", `Failed saving session ${session.id}`, err);
  }
}
async function loadSession(sessionId) {
  const dir = getSessionsDirUri();
  if (!dir) return null;
  try {
    const fileUri = vscode22.Uri.joinPath(dir, `${sessionId}.json`);
    const bytes = await vscode22.workspace.fs.readFile(fileUri);
    const parsed = JSON.parse(Buffer.from(bytes).toString("utf8"));
    if (!parsed || typeof parsed.id !== "string") return null;
    return {
      id: parsed.id,
      title: typeof parsed.title === "string" && parsed.title ? parsed.title : "Untitled Chat",
      createdAt: typeof parsed.createdAt === "number" ? parsed.createdAt : Date.now(),
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
      mode: parsed.mode || "manual",
      methodology: parsed.methodology || "standard",
      selectedModelId: typeof parsed.selectedModelId === "string" ? parsed.selectedModelId : "",
      history: Array.isArray(parsed.history) ? parsed.history : [],
      uiMessages: Array.isArray(parsed.uiMessages) ? parsed.uiMessages : [],
      lastPromptTokens: typeof parsed.lastPromptTokens === "number" ? parsed.lastPromptTokens : null,
      pendingChanges: Array.isArray(parsed.pendingChanges) ? parsed.pendingChanges : []
    };
  } catch (err) {
    logWarn("Sessions", `Failed loading session ${sessionId}`, err);
    return null;
  }
}
async function listSessionIdsByMtime(limit = 25) {
  const dir = getSessionsDirUri();
  if (!dir) return [];
  try {
    const entries = await vscode22.workspace.fs.readDirectory(dir);
    const stats = [];
    for (const [name, fileType] of entries) {
      if (fileType !== vscode22.FileType.File || !name.startsWith("session_") || !name.endsWith(".json")) continue;
      try {
        const st = await vscode22.workspace.fs.stat(vscode22.Uri.joinPath(dir, name));
        stats.push({ id: name.slice(0, -".json".length), mtime: st.mtime });
      } catch {
      }
    }
    stats.sort((a, b) => b.mtime - a.mtime);
    return stats.slice(0, limit).map((x) => x.id);
  } catch {
    return [];
  }
}
async function listSessions() {
  try {
    const ids = await listSessionIdsByMtime(25);
    const sessions = [];
    for (const id of ids) {
      const loaded = await loadSession(id);
      if (loaded) sessions.push(loaded);
    }
    sessions.sort((a, b) => b.updatedAt - a.updatedAt);
    return sessions;
  } catch (err) {
    logWarn("Sessions", "Failed listing sessions", err);
    return [];
  }
}
async function loadLatestSession() {
  const ids = await listSessionIdsByMtime(3);
  for (const id of ids) {
    const loaded = await loadSession(id);
    if (loaded) return loaded;
  }
  return null;
}
async function deleteSession(sessionId) {
  const dir = getSessionsDirUri();
  if (!dir) return false;
  try {
    await vscode22.workspace.fs.delete(vscode22.Uri.joinPath(dir, `${sessionId}.json`), { useTrash: false });
    return true;
  } catch (err) {
    logWarn("Sessions", `Failed deleting session ${sessionId}`, err);
    return false;
  }
}
async function deleteSessions(sessionIds) {
  let deleted = 0;
  for (const id of sessionIds) if (await deleteSession(id)) deleted++;
  return deleted;
}

// src/ui/controllers/modelController.ts
var vscode31 = __toESM(require("vscode"));
init_context();

// src/engine/loop/loop.ts
var vscode29 = __toESM(require("vscode"));

// src/tools/toolStepExecutor.ts
var path14 = __toESM(require("path"));

// src/personas/personaPolicy.ts
function matchesGlobPattern(relPath, pattern) {
  const normPath = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  const normPat = pattern.trim().replace(/\\/g, "/").replace(/^\.\//, "");
  if (!normPat) return false;
  if (normPat === "*" || normPat === "**" || normPat === "**/*") return true;
  const escaped = normPat.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*\//g, "(?:.+/)?").replace(/\*\*/g, ".*").replace(/\*/g, "[^/]*");
  return new RegExp(`^${escaped}$`, "i").test(normPath);
}
function isPathAllowedByGlobs(relPath, patterns) {
  if (!patterns || patterns.length === 0) return true;
  return patterns.some((pat) => matchesGlobPattern(relPath, pat));
}
function checkPersonaToolPolicy(personaId, policy, toolName, args) {
  if (!policy) return null;
  if (policy.tools && policy.tools.length > 0 && toolName !== "load_tools") {
    if (!policy.tools.includes(toolName)) {
      return `Blocked by #${personaId} policy: tool "${toolName}" is not in allowed tools (${policy.tools.join(", ")}).`;
    }
  }
  if (toolName === "create_file" || toolName === "edit_file" || toolName === "replace_lines") {
    const relPath = String(args.path || "");
    if (policy.writablePaths && !isPathAllowedByGlobs(relPath, policy.writablePaths)) {
      return `Blocked by #${personaId} policy: cannot write "${relPath}". Allowed writable paths: ${policy.writablePaths.join(", ")}.`;
    }
  }
  if (toolName === "read_file" || toolName === "get_symbols") {
    const relPath = String(args.path || "");
    if (policy.readablePaths && !isPathAllowedByGlobs(relPath, policy.readablePaths)) {
      return `Blocked by #${personaId} policy: cannot read "${relPath}". Allowed readable paths: ${policy.readablePaths.join(", ")}.`;
    }
  }
  if (toolName === "search_text" && policy.readablePaths && policy.readablePaths.length > 0) {
    const glob = String(args.glob || "**/*");
    if (glob === "**/*" || !policy.readablePaths.some((p) => p === glob || glob.startsWith(p.replace(/\*.*$/, "")))) {
      return `Blocked by #${personaId} policy: search_text glob must stay within readable paths (${policy.readablePaths.join(", ")}).`;
    }
  }
  if (toolName === "run_terminal" && policy.terminalAllowlist && policy.terminalAllowlist.length > 0) {
    const cmd = String(args.command || "").trim();
    const allowed = policy.terminalAllowlist.some((prefix) => cmd.startsWith(prefix));
    if (!allowed) {
      return `Blocked by #${personaId} policy: command "${cmd.slice(0, 60)}" must start with one of: ${policy.terminalAllowlist.join(", ")}.`;
    }
  }
  return null;
}

// src/core/permissions/decisionEngine.ts
var vscode24 = __toESM(require("vscode"));
var fs12 = __toESM(require("fs"));
var path13 = __toESM(require("path"));

// src/core/permissions/permissions.ts
var vscode23 = __toESM(require("vscode"));
init_workspaceRoot();
var fs11 = __toESM(require("fs"));
var path12 = __toESM(require("path"));
var cachedPrefixes = null;
var cachedAt = 0;
function getPermissionsPath() {
  const root = getActiveWorkspaceRootPath();
  return root ? path12.join(root, ".studio_companion", "config", "permissions.json") : null;
}
function extractCommandPrefix(command) {
  const cleaned = String(command || "").trim().replace(/\s+/g, " ");
  const parts = cleaned.split(" ").filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length >= 2 && /^(cargo|npm|pnpm|yarn|npx|git|python|python3|pip|go|docker|make|pytest)$/i.test(parts[0])) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0];
}
function readAllowedSync() {
  const now = Date.now();
  if (cachedPrefixes && now - cachedAt < 4e3) return cachedPrefixes;
  const fromSettings = (vscode23.workspace.getConfiguration("studioCompanion").get("allowedTerminalCommands") || []).map((s) => String(s).trim()).filter(Boolean);
  const p = getPermissionsPath();
  let fromFile = [];
  if (p && fs11.existsSync(p)) {
    try {
      const parsed = JSON.parse(fs11.readFileSync(p, "utf8"));
      if (Array.isArray(parsed.allowedCommands)) {
        fromFile = parsed.allowedCommands.map((s) => String(s).trim()).filter(Boolean);
      }
    } catch {
    }
  }
  cachedPrefixes = Array.from(/* @__PURE__ */ new Set([...fromSettings, ...fromFile]));
  cachedAt = now;
  return cachedPrefixes;
}
function isCommandAlwaysAllowed(command) {
  const trimmed = String(command || "").trim();
  if (!trimmed) return false;
  const list = readAllowedSync();
  return list.some((prefix) => trimmed === prefix || trimmed.startsWith(`${prefix} `));
}
async function allowCommandPrefix(command) {
  const prefix = extractCommandPrefix(command);
  const p = getPermissionsPath();
  if (!prefix || !p) return prefix;
  const current = new Set(readAllowedSync());
  current.add(prefix);
  const next = Array.from(current);
  cachedPrefixes = next;
  cachedAt = Date.now();
  try {
    fs11.mkdirSync(path12.dirname(p), { recursive: true });
    await fs11.promises.writeFile(p, JSON.stringify({ allowedCommands: next }, null, 2) + "\n", "utf8");
  } catch {
  }
  return prefix;
}

// src/core/permissions/decisionEngine.ts
function readPolicyRuleOutcome(root, keys) {
  if (!root) return null;
  const full = path13.join(root, ".studio_companion", "config", "permissions.json");
  try {
    if (!fs12.existsSync(full)) return null;
    const parsed = JSON.parse(fs12.readFileSync(full, "utf8"));
    const match = (list) => Array.isArray(list) && keys.some((k) => list.includes(k));
    if (match(parsed.deny)) return "deny";
    if (match(parsed.escalate)) return "escalate";
    if (match(parsed.ask)) return "ask";
    if (match(parsed.allow)) return "allow";
  } catch {
  }
  return null;
}
var DecisionEngine = class {
  evaluateTool(ctx) {
    const { mode, toolName, args } = ctx;
    const root = ctx.workspaceRoot ?? vscode24.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const relPath = String(args.path ?? args.file_path ?? "").trim();
    const regEntry = defaultToolRegistry.get(toolName);
    const capability = ctx.capability ?? regEntry?.capability;
    if (relPath && isSensitiveFilePath(relPath) && (toolName === "create_file" || toolName === "edit_file" || toolName === "replace_lines")) {
      return { outcome: "deny", reason: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
    }
    const policyKeys = [toolName, capability, regEntry?.mcpServer ? `mcp:${regEntry.mcpServer}` : void 0].filter((x) => Boolean(x));
    const customRule = readPolicyRuleOutcome(root, policyKeys);
    if (customRule) return { outcome: customRule, reason: `Matched permissions.json policy for ${toolName}` };
    if (toolName === "run_terminal") {
      const cmdStr = String(args.command || "");
      const guard = evaluateTerminalCommand(cmdStr, root);
      if (guard.tier === "outside_project_escalate") return { outcome: "escalate", reason: guard.reason };
      if (guard.tier === "requires_approval" && !isCommandAlwaysAllowed(cmdStr)) return { outcome: "ask", reason: guard.reason };
      if (guard.tier === "safe_project" || isCommandAlwaysAllowed(cmdStr)) return { outcome: "allow" };
    }
    if (toolName === "git_push") {
      return { outcome: "escalate", reason: "Pushing to remote repository always requires human confirmation" };
    }
    if ((toolName === "create_file" || toolName === "edit_file" || toolName === "replace_lines") && isOutsideProjectPath(relPath, root)) {
      return { outcome: "escalate", reason: "Creating or modifying files outside the project directory requires human approval" };
    }
    if (capability === "mcp:write" || regEntry?.category === "extension" && regEntry.mutating) {
      return { outcome: "ask", reason: `MCP mutating tool (${regEntry?.mcpServer || toolName}) requires confirmation` };
    }
    if (mode === "manual" && isMutatingTool(toolName)) {
      return { outcome: "ask", reason: `Manual mode requires approval for ${toolName}` };
    }
    return { outcome: "allow" };
  }
};
var defaultDecisionEngine = new DecisionEngine();

// src/core/events/eventBus.ts
var AgentEventBus = class {
  listeners = /* @__PURE__ */ new Map();
  on(event, fn) {
    let set = this.listeners.get(event);
    if (!set) {
      set = /* @__PURE__ */ new Set();
      this.listeners.set(event, set);
    }
    set.add(fn);
    return () => this.off(event, fn);
  }
  off(event, fn) {
    this.listeners.get(event)?.delete(fn);
  }
  emit(event, payload) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of Array.from(set)) {
      try {
        fn(payload);
      } catch {
      }
    }
  }
  listenerCount(event) {
    return this.listeners.get(event)?.size ?? 0;
  }
};
var agentEventBus = new AgentEventBus();

// src/tools/toolMiddleware.ts
function composeToolMiddleware(middlewares) {
  return async (ctx) => {
    let idx = -1;
    const dispatch = async (i) => {
      if (i <= idx) throw new Error("ToolMiddleware next() called multiple times");
      idx = i;
      const fn = middlewares[i];
      if (!fn || ctx.halted) return;
      await fn(ctx, () => dispatch(i + 1));
    };
    await dispatch(0);
  };
}

// src/tools/toolStepExecutor.ts
function trimOlderToolOutputs(messages, keepLatest = 2, maxChars = 400, latestMaxChars = 4500) {
  const toolIndices = [];
  const readIndices = [];
  for (let i = 0; i < messages.length; i++) {
    if (messages[i].role !== "tool") continue;
    toolIndices.push(i);
    if (messages[i].name === "read_file") readIndices.push(i);
  }
  if (toolIndices.length <= keepLatest) return messages;
  const keepSet = /* @__PURE__ */ new Set([...toolIndices.slice(-keepLatest), ...readIndices.slice(-4)]);
  return messages.map((m, idx) => {
    if (m.role !== "tool" || typeof m.content !== "string") return m;
    const cap = keepSet.has(idx) ? latestMaxChars : m.name === "read_file" ? Math.max(maxChars, 1800) : maxChars;
    return m.content.length <= cap ? m : { ...m, content: `${m.content.slice(0, cap)}
...[trimmed tool output]` };
  });
}
function handleLoadToolsCall(tc, parsedArgs, allowedToolMap, allToolNames, loadedToolNames, callbacks) {
  callbacks.onStatus("Loading requested tool schemas...");
  callbacks.onToolStart(tc, false);
  const rawList = Array.isArray(parsedArgs.tools) ? parsedArgs.tools : typeof parsedArgs.tools === "string" ? [parsedArgs.tools] : [];
  const loadedNow = [];
  const blockedNow = [];
  const unknownNow = [];
  for (const item of rawList) {
    const name = String(item || "").trim();
    if (!name) continue;
    if (allowedToolMap.has(name)) {
      loadedToolNames.add(name);
      loadedNow.push(name);
    } else if (allToolNames.has(name)) blockedNow.push(name);
    else unknownNow.push(name);
  }
  const parts = [];
  if (loadedNow.length) parts.push(`Loaded full schemas for: ${loadedNow.join(", ")}. You can now call them directly.`);
  if (blockedNow.length) parts.push(`Blocked by current mode/persona policy: ${blockedNow.join(", ")}.`);
  if (unknownNow.length) parts.push(`Unknown tool(s): ${unknownNow.join(", ")}.`);
  const out = parts.join(" ") || "No valid tool names provided.";
  callbacks.onToolFinish(tc.id, out);
  return { role: "tool", tool_call_id: tc.id, name: tc.function.name, content: out };
}
function isOutsideProjectPath(rawPath, workspaceRoot) {
  const p = rawPath.trim();
  if (!p) return false;
  if (p.startsWith("~/") || /(^|[\\/])\.\.([\\/]|$)/.test(p)) return true;
  if (path14.isAbsolute(p)) {
    if (!workspaceRoot) return true;
    const rel = path14.relative(path14.resolve(workspaceRoot), path14.resolve(p));
    return rel.startsWith("..") || path14.isAbsolute(rel);
  }
  return false;
}
var personaPolicyMw = async (ctx, next) => {
  const err = ctx.persona ? checkPersonaToolPolicy(ctx.persona.id, ctx.persona.policy, ctx.tc.function.name, ctx.parsedArgs) : null;
  if (err) {
    ctx.callbacks.onToolStart(ctx.tc, false);
    ctx.callbacks.onToolFinish(ctx.tc.id, err);
    ctx.output = err;
    ctx.approved = false;
    ctx.halted = true;
    return;
  }
  await next();
};
var decisionAndApprovalMw = async (ctx, next) => {
  const decision = defaultDecisionEngine.evaluateTool({ mode: ctx.mode, toolName: ctx.tc.function.name, args: ctx.parsedArgs });
  if (decision.outcome === "deny") {
    ctx.callbacks.onToolStart(ctx.tc, false);
    ctx.output = decision.reason || "Blocked by policy.";
    ctx.approved = false;
    ctx.callbacks.onToolFinish(ctx.tc.id, ctx.output);
    ctx.halted = true;
    return;
  }
  const needsApproval = decision.outcome === "ask" || decision.outcome === "escalate";
  const isEscalation = decision.outcome === "escalate";
  const guardrailReason = decision.reason;
  let previewDiff;
  if (needsApproval) {
    ctx.callbacks.onStatus(isEscalation ? `Escalated for human approval: ${ctx.tc.function.name}` : `Waiting for approval: ${ctx.tc.function.name}`);
    previewDiff = await openDiffPreview(ctx.diffProvider, ctx.tc.id, ctx.tc.function.name, ctx.parsedArgs);
  } else {
    ctx.callbacks.onStatus(`Running ${ctx.tc.function.name}...`);
  }
  ctx.callbacks.onToolStart(ctx.tc, needsApproval, previewDiff, guardrailReason, isEscalation);
  agentEventBus.emit("tool:start", { call: ctx.tc, requiresApproval: needsApproval, isEscalation });
  if (needsApproval) {
    ctx.approved = await ctx.callbacks.requestApproval(ctx.tc);
    ctx.diffProvider.clear(`empty_${ctx.tc.id}`);
    ctx.diffProvider.clear(`proposed_${ctx.tc.id}`);
  }
  await next();
};
var executeAndSnapshotMw = async (ctx, next) => {
  if (!ctx.approved) {
    ctx.output = "Action rejected by user.";
  } else {
    ctx.callbacks.onStatus(`Applying ${ctx.tc.function.name}...`);
    const snap = await captureSnapshot(ctx.tc.function.name, ctx.parsedArgs);
    if (snap) ctx.turnSnapshots.push(snap);
    const res = await executeTool(ctx.tc.function.name, ctx.parsedArgs, ctx.tc.id, (chunk) => ctx.callbacks.onToolOutput?.(ctx.tc.id, chunk));
    ctx.output = res.output;
    ctx.diff = res.diff;
    if (res.diff) agentEventBus.emit("file:mutated", { filePath: res.diff.filePath, tool: ctx.tc.function.name });
  }
  ctx.callbacks.onToolFinish(ctx.tc.id, ctx.output, ctx.diff);
  agentEventBus.emit("tool:finish", { callId: ctx.tc.id, output: ctx.output });
  await next();
};
var runToolPipeline = composeToolMiddleware([personaPolicyMw, decisionAndApprovalMw, executeAndSnapshotMw]);
async function executeApprovedToolCall(opts) {
  const ctx = { ...opts, approved: true, output: "" };
  await runToolPipeline(ctx);
  return { output: ctx.output, approved: ctx.approved };
}

// src/engine/loop/loopHelpers.ts
function safeParseArgs(raw) {
  try {
    return JSON.parse(raw || "{}");
  } catch {
    return {};
  }
}
async function runSteerAwareStream(opts) {
  const streamAc = new AbortController();
  let steeredMidStream = false;
  let partialText = "";
  opts.registerSteerInterrupt?.(() => {
    steeredMidStream = true;
    streamAc.abort();
  });
  try {
    const res = await opts.client.streamChat(
      opts.modelId,
      trimOlderToolOutputs(opts.messages, 2, 400, opts.toolOutputMaxChars),
      opts.activeTools,
      AbortSignal.any([opts.signal, streamAc.signal]),
      (d) => {
        partialText += d;
        opts.onToken(d);
      },
      opts.onReasoning,
      opts.temperatureOverride,
      opts.maxTokensOverride,
      opts.reasoningEffort,
      opts.reasoningControl
    );
    return { interrupted: false, content: res.content, toolCalls: res.toolCalls, usage: res.usage };
  } catch (err) {
    if (steeredMidStream && !opts.signal.aborted) {
      if (partialText.trim()) {
        const partialMsg = { role: "assistant", content: `${partialText}
[interrupted by user steering]` };
        opts.messages.push(partialMsg);
        opts.history.push(partialMsg);
      }
      opts.onAssistantTurnEnd(partialText);
      return { interrupted: true, content: partialText, toolCalls: [] };
    }
    throw err;
  } finally {
    opts.registerSteerInterrupt?.(void 0);
  }
}
async function runLoopWrapSummary(opts) {
  const { client, modelId, messages, history, signal, hitMaxSteps, maxSteps, toolOutputMaxChars } = opts;
  opts.onStatus(hitMaxSteps ? `Reached maxAgentSteps (${maxSteps}) \xB7 Summarizing...` : "Summarizing results & next steps...");
  const wrapPrompt = hitMaxSteps ? `You reached the maxAgentSteps limit (${maxSteps}). Concisely state what you completed, what remains unfinished, and any concrete blocker.` : "Concisely state what you completed and any concrete blocker encountered. Do not ask permission or tell the user to write the code.";
  const wrap = await client.streamChat(
    modelId,
    [...trimOlderToolOutputs(messages, 2, 400, toolOutputMaxChars), { role: "user", content: wrapPrompt }],
    [],
    signal,
    opts.onToken,
    opts.onReasoning,
    opts.temperatureOverride,
    512,
    "none",
    opts.reasoningControl
  );
  if (wrap.usage) opts.onUsage(wrap.usage);
  if (wrap.content.trim()) {
    history.push({ role: "assistant", content: wrap.content });
    opts.onAssistantTurnEnd(wrap.content);
  }
}
function checkRedundantExploreCall(name, args, state, loadedToolNames) {
  if (name === "list_files") {
    const key = `${String(args.glob || "**/*")}::${Number(args.limit) || 100}`;
    if (state.fullWorkspaceListed || state.listFilesCalls >= 2 || state.seenListFiles.has(key)) {
      loadedToolNames.delete("list_files");
      return "Workspace files were already listed. Stop searching and immediately create or edit target files using create_file / edit_file.";
    }
  }
  if (name === "read_file") {
    const key = `${String(args.path ?? args.file_path ?? "")}::${Number(args.startLine ?? args.start_line) || 1}::${Number(args.endLine ?? args.end_line) || 0}`;
    if (state.seenReads.has(key)) {
      return "Already read this exact file and line range. Proceed directly to create_file / edit_file.";
    }
  }
  return null;
}
function recordExploreCall(name, args, output, state, loadedToolNames) {
  if (/^Tool error:/i.test(output)) return;
  if (name === "list_files") {
    const key = `${String(args.glob || "**/*")}::${Number(args.limit) || 100}`;
    state.listFilesCalls++;
    state.seenListFiles.add(key);
    const lim = Math.min(Number(args.limit) || 100, 300);
    if ((!args.glob || args.glob === "**/*") && output.split("\n").length < lim || state.listFilesCalls >= 2) {
      state.fullWorkspaceListed = true;
      loadedToolNames.delete("list_files");
    }
  } else if (name === "read_file") {
    state.seenReads.add(`${String(args.path ?? args.file_path ?? "")}::${Number(args.startLine ?? args.start_line) || 1}::${Number(args.endLine ?? args.end_line) || 0}`);
  }
}

// src/engine/loop/exploreGuard.ts
init_logger();
var READ_ONLY_EXPLORE_TOOLS = /* @__PURE__ */ new Set([
  "list_files",
  "read_file",
  "search_text",
  "get_symbols",
  "get_diagnostics",
  "git_status",
  "git_log",
  "git_diff"
]);
var GATED_EXPLORE_TOOLS = /* @__PURE__ */ new Set(["list_files", "read_file", "search_text", "get_symbols"]);
var ExploreGuard = class {
  consecutiveReadSteps = 0;
  totalReadCallsInPhase = 0;
  stepsWithoutMutation = 0;
  mutationsCount = 0;
  readToolsLocked = false;
  nudgeIssued = false;
  shouldIncludeTool(name) {
    return !(this.readToolsLocked && GATED_EXPLORE_TOOLS.has(name));
  }
  recordStep(calledTools, hadMutation, mode) {
    if (mode === "readonly" || calledTools.length === 0) return { lockReadTools: false };
    if (hadMutation) {
      this.consecutiveReadSteps = 0;
      this.totalReadCallsInPhase = 0;
      this.stepsWithoutMutation = 0;
      this.readToolsLocked = false;
      this.nudgeIssued = false;
      this.mutationsCount++;
      return { lockReadTools: false };
    }
    this.consecutiveReadSteps++;
    this.stepsWithoutMutation++;
    const readCount = calledTools.filter((n) => READ_ONLY_EXPLORE_TOOLS.has(n)).length;
    this.totalReadCallsInPhase += readCount;
    if (this.consecutiveReadSteps >= 4 || this.totalReadCallsInPhase >= 8) {
      logWarn("ExploreGuard", `Locking read tools (consecutiveReads=${this.consecutiveReadSteps}, totalReads=${this.totalReadCallsInPhase})`);
      this.readToolsLocked = true;
      return {
        lockReadTools: true,
        nudgeMessage: "[EXECUTION GATE]: Exploration budget reached without writing code. Read-only tools are temporarily paused for this step. Immediately call create_file, edit_file, replace_lines, or run_terminal to make progress."
      };
    }
    if ((this.consecutiveReadSteps >= 3 || this.totalReadCallsInPhase >= 6) && !this.nudgeIssued) {
      this.nudgeIssued = true;
      return {
        lockReadTools: false,
        nudgeMessage: "[EXECUTION GATE]: You already have enough context. Stop listing or reading files and immediately implement changes using create_file, edit_file, or replace_lines."
      };
    }
    return { lockReadTools: this.readToolsLocked };
  }
  shouldAutoExtend(mode, step, stepBudget, hardCeiling) {
    return mode === "auto" && step === stepBudget - 1 && stepBudget < hardCeiling && this.mutationsCount > 0 && this.stepsWithoutMutation < 4;
  }
  shouldStopStagnating(mode) {
    return mode === "auto" && this.stepsWithoutMutation >= 6;
  }
};
function resolveStepReasoningEffort(base, step, hadToolError) {
  if (!base || base === "none" || step === 0) return base;
  if (hadToolError) return base === "high" ? "medium" : base;
  return "low";
}
function formatLoopStatus(mode, disableTools, step, stepBudget, lastPhase) {
  if (disableTools) return "Answering...";
  logInfo("Loop", `step=${step + 1}/${stepBudget} mode=${mode} phase="${lastPhase}"`);
  if (mode === "auto") return lastPhase ? `Working \xB7 ${lastPhase}` : "Working \xB7 Thinking...";
  return `Step ${step + 1}/${stepBudget} \xB7 Thinking...`;
}

// src/engine/context/systemPrompt.ts
var vscode28 = __toESM(require("vscode"));
var fs16 = __toESM(require("fs"));
var path18 = __toESM(require("path"));
init_methodology();
init_context();

// src/infra/storage/projectPad.ts
var vscode25 = __toESM(require("vscode"));
var fs14 = __toESM(require("fs"));
var path16 = __toESM(require("path"));
init_logger();

// src/infra/storage/projectPadScanner.ts
var fs13 = __toESM(require("fs"));
var path15 = __toESM(require("path"));
var IGNORED_DIRS = /* @__PURE__ */ new Set([
  "node_modules",
  ".git",
  "dist",
  "out",
  "build",
  "target",
  "__pycache__",
  ".venv",
  "venv",
  ".studio_companion",
  ".next",
  ".cache"
]);
var CODE_EXTS = /* @__PURE__ */ new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".py",
  ".rs",
  ".go",
  ".java",
  ".cs",
  ".cpp",
  ".c",
  ".h",
  ".hpp",
  ".rb",
  ".php",
  ".vue",
  ".svelte",
  ".css",
  ".scss",
  ".html",
  ".json",
  ".yaml",
  ".yml",
  ".toml",
  ".md"
]);
var yieldEventLoop = () => new Promise((r) => setTimeout(r, 0));
async function scanProjectCodeFiles(rootDir, maxFiles = 400, signal) {
  const results = [];
  const walk = async (dir) => {
    if (results.length >= maxFiles || signal?.aborted) return;
    let entries;
    try {
      entries = await fs13.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (results.length >= maxFiles || signal?.aborted) break;
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith(".")) await walk(path15.join(dir, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;
      const ext = path15.extname(entry.name).toLowerCase();
      if (!CODE_EXTS.has(ext)) continue;
      const fullPath = path15.join(dir, entry.name);
      try {
        const stat = await fs13.promises.stat(fullPath);
        if (stat.size > 256 * 1024) continue;
        const raw = await fs13.promises.readFile(fullPath, "utf8");
        const relPath = path15.relative(rootDir, fullPath).replace(/\\/g, "/");
        const relDir = path15.dirname(relPath).replace(/\\/g, "/");
        results.push({
          relPath,
          relDir: relDir === "." ? "(root)" : relDir,
          fileName: entry.name,
          lineCount: raw ? raw.split("\n").length : 0,
          mtimeMs: Math.round(stat.mtimeMs),
          size: stat.size,
          imports: extractImports(raw),
          exports: extractExports(raw),
          preview: raw.split("\n").filter((l) => l.trim()).slice(0, 18).join("\n").slice(0, 900)
        });
        if (results.length % 12 === 0) await yieldEventLoop();
      } catch {
      }
    }
  };
  await walk(rootDir);
  return results;
}
function extractImports(raw) {
  const found = /* @__PURE__ */ new Set();
  const patterns = [
    /from\s+['"](\.[^'"]+)['"]/g,
    /require\(\s*['"](\.[^'"]+)['"]\s*\)/g,
    /^(?:from|import)\s+([a-zA-Z0-9_.]+)/gm,
    /^(?:use|mod)\s+([a-zA-Z0-9_:]+)/gm
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(raw)) !== null && found.size < 8) {
      const val = m[1].trim();
      if (val) found.add(val);
    }
  }
  return Array.from(found);
}
function extractExports(raw) {
  const found = /* @__PURE__ */ new Set();
  const patterns = [
    /export\s+(?:async\s+)?(?:function|class|const|let|type|interface|enum)\s+([A-Za-z0-9_]+)/g,
    /^(?:def|class)\s+([A-Za-z0-9_]+)/gm,
    /^pub\s+(?:async\s+)?(?:fn|struct|enum|trait|type)\s+([A-Za-z0-9_]+)/gm
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(raw)) !== null && found.size < 10) {
      if (m[1]) found.add(m[1]);
    }
  }
  return Array.from(found);
}
function splitDirectoryClusters(files, maxPerPad = 18) {
  if (files.length <= maxPerPad) return [{ suffix: "", files }];
  const buckets = /* @__PURE__ */ new Map();
  for (const f of files) {
    const stem = f.fileName.replace(/\.[^.]+$/, "");
    const key = stem.split(/[-_.A-Z]/)[0]?.toLowerCase() || "misc";
    const list = buckets.get(key) || [];
    list.push(f);
    buckets.set(key, list);
  }
  const clusters = [];
  let current = [];
  let partIdx = 1;
  for (const list of buckets.values()) {
    if (current.length + list.length > maxPerPad && current.length > 0) {
      clusters.push({ suffix: `.part${partIdx++}`, files: current });
      current = [];
    }
    for (const f of list) {
      current.push(f);
      if (current.length >= maxPerPad) {
        clusters.push({ suffix: `.part${partIdx++}`, files: current });
        current = [];
      }
    }
  }
  if (current.length > 0) clusters.push({ suffix: `.part${partIdx}`, files: current });
  return clusters;
}
function dirToPadSlug(relDir) {
  if (relDir === "(root)") return "root";
  return relDir.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "dir";
}

// src/infra/storage/projectPad.ts
var PAD_REL = [".studio_companion", "scratch_pad", "project_pad"];
function getPadDirPath() {
  const root = vscode25.workspace.workspaceFolders?.[0]?.uri.fsPath;
  return root ? path16.join(root, ...PAD_REL) : null;
}
var cachedPadIdx = null;
function readProjectPadIndexSync() {
  const dir = getPadDirPath();
  if (!dir) return "";
  const idxPath = path16.join(dir, "_index.md");
  const now = Date.now();
  if (cachedPadIdx && cachedPadIdx.path === idxPath && now - cachedPadIdx.at < 2e3) return cachedPadIdx.text;
  try {
    const text = fs14.existsSync(idxPath) ? fs14.readFileSync(idxPath, "utf8").trim() : "";
    cachedPadIdx = { path: idxPath, at: now, text };
    return text;
  } catch {
    return "";
  }
}
async function ensureProjectPadReady(client, modelId, onStatus, signal) {
  const existing = readProjectPadIndexSync();
  if (existing) return existing;
  const res = await runProjectRead(client, modelId, onStatus, signal);
  return res.indexContent;
}
async function runProjectRead(client, modelId, onStatus, signal) {
  const root = vscode25.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) throw new Error("Open a workspace folder to run /project_read.");
  const padDir = path16.join(root, ...PAD_REL);
  await fs14.promises.mkdir(padDir, { recursive: true });
  const manifestPath = path16.join(padDir, ".manifest.json");
  const manifest = await loadManifest(manifestPath);
  onStatus?.("Scanning workspace files for project_pad...");
  const workerScanned = await runRepoWorkerTask("scanProject", { rootDir: root, maxFiles: 400 });
  const scanned = workerScanned ?? await scanProjectCodeFiles(root, 400, signal);
  const activeSet = new Set(scanned.map((f) => f.relPath));
  for (const key of Object.keys(manifest)) {
    if (!activeSet.has(key)) delete manifest[key];
  }
  const changed = scanned.filter((f) => {
    const prev = manifest[f.relPath];
    return !prev || prev.mtimeMs !== f.mtimeMs || prev.size !== f.size || !prev.summary;
  });
  for (let i = 0; i < changed.length; i += 5) {
    if (signal?.aborted) break;
    const batch = changed.slice(i, i + 5);
    onStatus?.(`Indexing project_pad (${Math.min(i + batch.length, changed.length)}/${changed.length} changed files)...`);
    const summaries = await summarizeBatch(client, modelId, batch, signal);
    for (const f of batch) {
      manifest[f.relPath] = {
        mtimeMs: f.mtimeMs,
        size: f.size,
        summary: summaries.get(f.relPath) || buildFallbackSummary(f),
        padFile: ""
      };
    }
  }
  const byDir = /* @__PURE__ */ new Map();
  for (const f of scanned) {
    const list = byDir.get(f.relDir) || [];
    list.push(f);
    byDir.set(f.relDir, list);
  }
  const indexRows = [];
  const writtenPads = /* @__PURE__ */ new Set();
  for (const [relDir, files] of Array.from(byDir.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
    const slug = dirToPadSlug(relDir);
    const clusters = splitDirectoryClusters(files);
    for (const cluster of clusters) {
      const padFile = `${slug}${cluster.suffix}.md`;
      writtenPads.add(padFile);
      const lines = [
        `# Directory: ${relDir}${cluster.suffix ? ` (${cluster.suffix.slice(1)})` : ""}`,
        "",
        `Intent: Holds ${cluster.files.length} module(s) under \`${relDir}\`. Read individual files only when editing them.`,
        ""
      ];
      for (const f of cluster.files) {
        const entry = manifest[f.relPath];
        if (entry) entry.padFile = padFile;
        const summary = entry?.summary || buildFallbackSummary(f);
        lines.push(`- **${f.fileName}** (${f.lineCount}L) \u2014 ${summary}`);
        if (f.exports.length) lines.push(`  - Exports: \`${f.exports.slice(0, 6).join("`, `")}\``);
        if (f.imports.length) lines.push(`  - Calls: \`${f.imports.slice(0, 6).join("`, `")}\``);
      }
      await fs14.promises.writeFile(path16.join(padDir, padFile), lines.join("\n") + "\n", "utf8");
    }
    const padRefs = clusters.map((c) => `\`${slug}${c.suffix}.md\``).join(", ");
    indexRows.push(`- **${relDir}** (${files.length} files) \u2192 ${padRefs}`);
  }
  const indexContent = ["# Project Pad Index (.studio_companion/scratch_pad/project_pad)", "", `Indexed ${scanned.length} file(s) across ${byDir.size} directory(s).`, "Read a directory pad below with `read_file` before opening raw source files.", "", "## Directories", ...indexRows].join("\n");
  await fs14.promises.writeFile(path16.join(padDir, "_index.md"), indexContent + "\n", "utf8");
  cachedPadIdx = { path: path16.join(padDir, "_index.md"), at: Date.now(), text: indexContent.trim() };
  await fs14.promises.writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
  logInfo("ProjectPad", `Indexed ${scanned.length} files (${changed.length} updated) into ${writtenPads.size} pad file(s)`);
  return { totalFiles: scanned.length, updatedFiles: changed.length, padFiles: writtenPads.size, indexContent };
}
async function loadManifest(manifestPath) {
  try {
    if (fs14.existsSync(manifestPath)) return JSON.parse(await fs14.promises.readFile(manifestPath, "utf8"));
  } catch {
  }
  return {};
}
function buildFallbackSummary(f) {
  if (f.exports.length > 0) return `Defines ${f.exports.slice(0, 4).join(", ")}.`;
  return `Module (${f.lineCount} lines).`;
}
async function summarizeBatch(client, modelId, batch, signal) {
  const out = /* @__PURE__ */ new Map();
  if (!modelId || batch.length === 0) return out;
  const payload = batch.map((f) => `FILE: ${f.relPath} (${f.lineCount}L)
Exports: ${f.exports.join(", ") || "none"}
Imports: ${f.imports.join(", ") || "none"}
${f.preview}`).join("\n---\n");
  const messages = [
    { role: "system", content: "Summarize each file in ONE concise sentence (<= 18 words) describing its responsibility. Return strict JSON object mapping exact FILE path to summary string." },
    { role: "user", content: payload }
  ];
  try {
    const targetModel = await resolveFastModel(modelId);
    const raw = (await client.completeOnce(targetModel, messages, signal)).replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]);
      for (const f of batch) {
        if (typeof parsed[f.relPath] === "string" && parsed[f.relPath]) {
          out.set(f.relPath, String(parsed[f.relPath]).replace(/\s+/g, " ").trim().slice(0, 140));
        }
      }
    }
  } catch (err) {
    logWarn("ProjectPad", "Batch summarization failed; using symbol fallback", err);
  }
  return out;
}

// src/engine/context/systemPrompt.ts
init_ruleset();
function readRecentScratchDigest() {
  const root = vscode28.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return "";
  const parts = [];
  const readTail = (rel, limit) => {
    try {
      const p = path18.join(root, ".studio_companion", "scratch_pad", rel);
      if (!fs16.existsSync(p)) return "";
      const t = fs16.readFileSync(p, "utf8").trim();
      if (!t || /^#[^\n]+\n+_(None yet|No pending tasks|Not selected)\._$/i.test(t)) return "";
      return t.length > limit ? t.slice(-limit) : t;
    } catch {
      return "";
    }
  };
  const goal = readTail("goal.md", 400);
  const handoff = readTail("handoff.md", 600);
  const log = readTail("work_log.md", 700);
  if (goal) parts.push(`Current Goal:
${goal}`);
  if (handoff) parts.push(`Active Handoff Tasks:
${handoff}`);
  if (log) parts.push(`Recent Work Log:
${log}`);
  return parts.join("\n\n");
}
function readCustomSystemInstructions() {
  const parts = [];
  const globalCustom = (vscode28.workspace.getConfiguration("studioCompanion").get("customSystemPrompt") || "").trim();
  if (globalCustom) parts.push(`Global Custom Instructions:
${globalCustom}`);
  const root = vscode28.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (root) {
    const cfgPromptPath = path18.join(root, ".studio_companion", "config", "system_prompt.md");
    const legacyPromptPath = path18.join(root, ".studio_companion", "system_prompt.md");
    const projectPromptPath = fs16.existsSync(cfgPromptPath) ? cfgPromptPath : legacyPromptPath;
    try {
      if (fs16.existsSync(projectPromptPath)) {
        const text = fs16.readFileSync(projectPromptPath, "utf8").trim();
        if (text) parts.push(`Project Instructions (.studio_companion/config/system_prompt.md):
${text}`);
      }
    } catch {
    }
  }
  return parts.join("\n\n");
}
function getGranularityNote(granularity) {
  if (granularity === 3) {
    return "Development Granularity (Batch): You may implement multiple related files or larger modules in a single step when context budget allows.";
  }
  if (granularity === 2) {
    return "Development Granularity (Balanced): Group 1\u20132 closely related small edits per step while keeping each step concise and verifiable.";
  }
  return "Development Granularity (Small & Fast Feedback): Prefer ONE small, focused file or targeted edit per step. Keep responses concise, verify incrementally, and avoid large multi-file dumps in one turn.";
}
function buildSystemPrompt(mode, methodology = "standard", persona, gitAvailable = true, disableTools = false, developmentGranularity = 1) {
  if (disableTools) {
    return {
      role: "system",
      content: [
        "You are Studio Companion, a helpful local coding assistant inside VS Code.",
        persona ? `=== ACTIVE PERSONA (#${persona.id} \xB7 ${persona.name}) ===
${persona.prompt}` : "",
        "Answer the user directly, accurately, and concisely. Do not invent unrequested code, files, or test cases.",
        readCustomSystemInstructions()
      ].filter(Boolean).join("\n\n")
    };
  }
  const modeNote = mode === "readonly" ? "You are in ASK (READ-ONLY) mode. Do not attempt to edit files or run commands; explain changes in chat instead." : mode === "auto" || mode === "express" || mode === "harness" ? "You are in autonomous execution mode. Edits and commands execute immediately." : "You are in AGENT (MANUAL) mode. File edits and commands require user approval.";
  const guidance = readGuidanceTextSync();
  const canReadProjectPad = !persona?.policy?.readablePaths || isPathAllowedByGlobs(".studio_companion/scratch_pad/project_pad/_index.md", persona.policy.readablePaths);
  const projectPadIndex = canReadProjectPad ? readProjectPadIndexSync() : "";
  const personaTools = persona?.policy?.tools;
  return {
    role: "system",
    content: [
      "You are Studio Companion, a local coding agent inside VS Code supporting all programming languages.",
      persona ? `=== ACTIVE PERSONA (#${persona.id} \xB7 ${persona.name}) ===
${persona.prompt}
Adopt this persona's role, perspective, priorities, and instructions for this turn while following project guidance and workspace rules.` : "",
      modeNote,
      getGranularityNote(developmentGranularity),
      getMethodologyPromptNote(methodology),
      "If [WORKSPACE GROUNDING] is present, use those pre-loaded files and test runner info directly without re-listing or re-reading them. Start tasks with a brief 2-4 step plan, batch any missing reads together, then create/edit code and verify with tests. Never ask the user to write/create code when you have tools.",
      'All file paths and run_terminal commands start in the open VS Code workspace root. For a project in a subdirectory (e.g. tictactoe/Cargo.toml), pass cwd: "tictactoe" to run_terminal or use "cd tictactoe && ..."\u2014never cd to /home/... or absolute paths.',
      gitAvailable ? "Use git tools (git_status, git_diff, git_log, git_create_branch, git_commit) proactively to inspect repo state, branch, and commit clean milestones; only git_push requires human approval." : "This workspace is NOT a git repository. Do not run git commands or initialize a git repository.",
      readCustomSystemInstructions(),
      guidance ? `Project Guidance (.studio_companion/scratch_pad/guidance.md):
${guidance}` : "",
      projectPadIndex ? `${projectPadIndex.slice(0, 2e3)}` : "",
      canReadProjectPad ? readRecentScratchDigest() : "",
      getToolCatalogPrompt(mode === "readonly", gitAvailable, personaTools),
      canReadProjectPad ? getWorkspaceSummary() : ""
    ].filter(Boolean).join("\n\n")
  };
}

// src/engine/loop/loop.ts
async function runAgentLoop(client, diffProvider, modelId, mode, history, signal, callbacks, methodology = "standard", persona, options) {
  const disableTools = Boolean(options?.disableTools);
  const vsCfg = vscode29.workspace.getConfiguration("studioCompanion");
  const ctxCfg = await readContextConfig();
  let stepBudget = disableTools ? 1 : options?.maxStepsOverride ?? resolveMaxAgentSteps(ctxCfg, vsCfg.get("maxAgentSteps"));
  const hardCeiling = Math.min(MAX_AGENT_STEPS_CAP, Math.max(stepBudget * 2, 60));
  const maxToolRetries = resolveMaxToolRetries(ctxCfg, vsCfg.get("maxToolRetries"));
  const granularity = resolveDevelopmentGranularity(ctxCfg, vsCfg.get("developmentGranularity"));
  const toolOutputMaxChars = resolveClampedInt(ctxCfg.tool_output_max_chars, vsCfg.get("toolOutputMaxChars"), DEFAULT_TOOL_OUTPUT_MAX_CHARS, 500, 2e4);
  const effectiveMaxCtx = options?.maxTokens || ctxCfg.manual_context_limit || ctxCfg.default_context_limit || 8192;
  const gitAvailable = disableTools ? false : await isGitRepo();
  const allowedTools = disableTools ? [] : getToolsForMode(mode === "readonly", gitAvailable, persona?.policy?.tools);
  const allowedToolMap = new Map(allowedTools.map((t) => [t.function.name, t]));
  const allToolNames = new Set(ALL_TOOLS.map((t) => t.function.name));
  const baseTools = mode === "readonly" ? ["list_files", "read_file", "search_text", "get_diagnostics", "get_symbols"] : ["list_files", "read_file", "create_file", "edit_file", "replace_lines", "search_text", "run_terminal", "run_tests", "get_diagnostics"];
  const loadedToolNames = new Set(baseTools.filter((n) => allowedToolMap.has(n)));
  const exploreGuard = new ExploreGuard();
  const getActiveTools = () => disableTools ? [] : [LOAD_TOOLS_DEF, ...Array.from(loadedToolNames).filter((n) => exploreGuard.shouldIncludeTool(n)).map((n) => allowedToolMap.get(n)).filter((t) => Boolean(t))];
  const messages = [buildSystemPrompt(mode, methodology, persona, gitAvailable, disableTools, granularity), ...history];
  const turnSnapshots = [];
  const sameCallFailures = /* @__PURE__ */ new Map();
  const failedAttempts = [];
  let awaitingGuidanceVerification = false;
  let lastUserGuidance = "";
  let hitMaxSteps = false;
  let hadToolErrorPrevStep = false;
  let lastPhase = "Thinking...";
  const explore = { fullWorkspaceListed: false, listFilesCalls: 0, seenListFiles: /* @__PURE__ */ new Set(), seenReads: /* @__PURE__ */ new Set() };
  const pushSteering = (notes) => notes.forEach((n) => {
    const m = { role: "user", content: `[USER STEERING]: ${n}` };
    messages.push(m);
    history.push(m);
  });
  for (let step = 0; step < stepBudget; step++) {
    if (signal.aborted) break;
    pushSteering(callbacks.consumeSteeringMessages?.() || []);
    callbacks.onStatus(formatLoopStatus(mode, disableTools, step, stepBudget, lastPhase));
    const stepEffort = resolveStepReasoningEffort(options?.reasoningEffort, step, hadToolErrorPrevStep);
    const streamRes = await runSteerAwareStream({
      client,
      modelId,
      messages,
      history,
      activeTools: getActiveTools(),
      signal,
      toolOutputMaxChars,
      temperatureOverride: options?.temperatureOverride,
      maxTokensOverride: options?.maxTokensOverride,
      reasoningEffort: stepEffort,
      reasoningControl: options?.reasoningControl,
      onToken: callbacks.onToken,
      onReasoning: callbacks.onReasoning,
      onAssistantTurnEnd: callbacks.onAssistantTurnEnd,
      registerSteerInterrupt: callbacks.registerSteerInterrupt
    });
    if (streamRes.interrupted) continue;
    const { content, toolCalls, usage } = streamRes;
    if (usage) callbacks.onUsage(usage);
    if (usage?.prompt_tokens && usage.prompt_tokens >= effectiveMaxCtx * (options?.autoCompactThreshold ?? 0.75) && history.length >= 4 && !signal.aborted) {
      callbacks.onStatus("Compacting context mid-loop...");
      const compacted = await compactConversation(client, modelId, history, void 0, signal).catch(() => null);
      if (compacted) {
        history.splice(0, history.length, ...compacted.newHistory);
        messages.splice(1, messages.length - 1, ...compacted.newHistory);
      }
    }
    const assistantMsg = { role: "assistant", content: content || null, ...toolCalls.length > 0 ? { tool_calls: toolCalls } : {} };
    messages.push(assistantMsg);
    history.push(assistantMsg);
    callbacks.onAssistantTurnEnd(content);
    if (toolCalls.length === 0) {
      const pendingSteer = callbacks.consumeSteeringMessages?.() || [];
      if (pendingSteer.length > 0 && !signal.aborted) {
        pushSteering(pendingSteer);
        continue;
      }
      break;
    }
    const finishedCallIds = /* @__PURE__ */ new Set();
    const calledToolsThisStep = [];
    let hadMutationThisStep = false;
    let hadErrorThisStep = false;
    try {
      for (const tc of toolCalls) {
        if (signal.aborted) break;
        const parsedArgs = safeParseArgs(tc.function.arguments);
        calledToolsThisStep.push(tc.function.name);
        if (tc.function.name === "load_tools") {
          const msg = handleLoadToolsCall(tc, parsedArgs, allowedToolMap, allToolNames, loadedToolNames, callbacks);
          messages.push(msg);
          history.push(msg);
          continue;
        }
        if (allowedToolMap.has(tc.function.name)) loadedToolNames.add(tc.function.name);
        if (mode === "readonly" && isMutatingTool(tc.function.name)) {
          const blocked = "Blocked: Studio Companion is in Ask (Read-Only) mode.";
          callbacks.onToolStart(tc, false);
          callbacks.onToolFinish(tc.id, blocked);
          const msg = { role: "tool", tool_call_id: tc.id, name: tc.function.name, content: blocked };
          messages.push(msg);
          history.push(msg);
          continue;
        }
        const dedup = checkRedundantExploreCall(tc.function.name, parsedArgs, explore, loadedToolNames);
        if (dedup) {
          callbacks.onToolStart(tc, false);
          callbacks.onToolFinish(tc.id, dedup);
          const msg = { role: "tool", tool_call_id: tc.id, name: tc.function.name, content: dedup };
          messages.push(msg);
          history.push(msg);
          finishedCallIds.add(tc.id);
          continue;
        }
        const exec2 = await executeApprovedToolCall({ tc, parsedArgs, mode, persona, diffProvider, callbacks, turnSnapshots });
        if (exec2.approved && isMutatingTool(tc.function.name)) {
          hadMutationThisStep = true;
          lastPhase = tc.function.name === "run_terminal" ? "Running command" : "Editing files";
          explore.fullWorkspaceListed = false;
          explore.listFilesCalls = 0;
          explore.seenListFiles.clear();
          explore.seenReads.clear();
          if (allowedToolMap.has("list_files")) loadedToolNames.add("list_files");
        } else if (exec2.approved) {
          lastPhase = "Reading codebase";
        }
        recordExploreCall(tc.function.name, parsedArgs, exec2.output, explore, loadedToolNames);
        let output = exec2.output;
        const callSig = `${tc.function.name}::${(tc.function.arguments || "{}").trim()}`;
        const errSig = `${tc.function.name}::${output.trim().slice(0, 80)}`;
        if (/^(Tool error:|Command failed:|Error:)/i.test(output.trim()) && exec2.approved) {
          hadErrorThisStep = true;
          failedAttempts.push({ tool: tc.function.name, args: (tc.function.arguments || "{}").trim().slice(0, 140), error: output.trim().slice(0, 220) });
          if (failedAttempts.length > 12) failedAttempts.shift();
          const failCount = Math.max(sameCallFailures.get(callSig) || 0, sameCallFailures.get(errSig) || 0) + 1;
          sameCallFailures.set(callSig, failCount);
          sameCallFailures.set(errSig, failCount);
          if ((failCount >= maxToolRetries || awaitingGuidanceVerification) && callbacks.requestEscalation) {
            callbacks.onStatus(awaitingGuidanceVerification ? "User guidance failed \xB7 Asking for more input" : `Escalated after ${failCount} failures of ${tc.function.name}`);
            const decision = await callbacks.requestEscalation({
              taskTitle: `${tc.function.name}(${(tc.function.arguments || "{}").slice(0, 80)})`,
              error: output.slice(0, 300),
              attempts: failedAttempts.length,
              failedAttempts: [...failedAttempts],
              guidanceResult: awaitingGuidanceVerification ? `Tried your suggestion ("${lastUserGuidance.slice(0, 100)}") with ${tc.function.name}, which failed: ${output.slice(0, 180)}` : void 0
            });
            sameCallFailures.delete(callSig);
            sameCallFailures.delete(errSig);
            if (decision.action === "stop") {
              const stopMsg = { role: "tool", tool_call_id: tc.id, name: tc.function.name, content: `${output}
[Stopped by user after ${failedAttempts.length} failed attempt(s).]` };
              messages.push(stopMsg);
              history.push(stopMsg);
              return history;
            }
            if (decision.action === "skip") {
              awaitingGuidanceVerification = false;
              output = `${output}
[Skipped by user after ${failCount} failures. Try a different approach.]`;
            } else if (decision.guidance?.trim()) {
              awaitingGuidanceVerification = true;
              lastUserGuidance = decision.guidance.trim();
              output = `${output}
[USER GUIDANCE TO TEST]: "${lastUserGuidance}". Evaluate if this works and try executing it directly; if it fails or is unclear, explain why.`;
            } else {
              awaitingGuidanceVerification = false;
            }
          }
        } else {
          sameCallFailures.delete(callSig);
          if (exec2.approved) {
            awaitingGuidanceVerification = false;
            lastUserGuidance = "";
          }
        }
        const toolMsg = { role: "tool", tool_call_id: tc.id, name: tc.function.name, content: output };
        messages.push(toolMsg);
        history.push(toolMsg);
        finishedCallIds.add(tc.id);
      }
    } finally {
      for (const tc of toolCalls) {
        if (!finishedCallIds.has(tc.id) && !messages.some((m) => m.role === "tool" && m.tool_call_id === tc.id)) {
          const abortMsg = { role: "tool", tool_call_id: tc.id, name: tc.function.name, content: "Tool execution aborted." };
          messages.push(abortMsg);
          history.push(abortMsg);
        }
      }
    }
    hadToolErrorPrevStep = hadErrorThisStep;
    const guardRes = exploreGuard.recordStep(calledToolsThisStep, hadMutationThisStep, mode);
    if (guardRes.nudgeMessage) {
      const gMsg = { role: "user", content: guardRes.nudgeMessage };
      messages.push(gMsg);
      history.push(gMsg);
    }
    if (exploreGuard.shouldStopStagnating(mode) && !signal.aborted) {
      lastPhase = "Stopping read-only loop";
      break;
    }
    if (exploreGuard.shouldAutoExtend(mode, step, stepBudget, hardCeiling)) stepBudget = Math.min(hardCeiling, stepBudget + 15);
    else if (step === stepBudget - 1 && !signal.aborted) hitMaxSteps = true;
  }
  const lastAst = [...messages].reverse().find((m) => m.role === "assistant");
  if (!signal.aborted && !disableTools && lastAst && (Boolean(lastAst.tool_calls?.length) || !String(lastAst.content || "").trim())) {
    await runLoopWrapSummary({ client, modelId, messages, history, signal, hitMaxSteps, maxSteps: stepBudget, toolOutputMaxChars, temperatureOverride: options?.temperatureOverride, reasoningControl: options?.reasoningControl, onStatus: callbacks.onStatus, onToken: callbacks.onToken, onReasoning: callbacks.onReasoning, onAssistantTurnEnd: callbacks.onAssistantTurnEnd, onUsage: callbacks.onUsage });
  }
  if (hitMaxSteps && !signal.aborted && !disableTools) callbacks.onMaxStepsReached?.(stepBudget);
  if (turnSnapshots.length > 0) await callbacks.onSnapshots(turnSnapshots);
  return history;
}

// src/ui/controllers/modelController.ts
init_logger();

// src/ui/sidebar/settingsSync.ts
var vscode30 = __toESM(require("vscode"));

// src/core/config/settingsSchema.ts
var SETTINGS_SCHEMA = [
  { key: "developmentGranularity", kind: "integer", defaultValue: 1, min: 1, max: 3, step: 1, label: "Step Granularity", category: "Development & Granularity" },
  { key: "maxAgentSteps", kind: "integer", defaultValue: 40, min: 1, max: 200, label: "Max Loop Steps", category: "Development & Granularity" },
  { key: "maxToolRetries", kind: "integer", defaultValue: 3, min: 1, max: 10, label: "Max Tool Retries", category: "Development & Granularity" },
  { key: "temperature", kind: "number", defaultValue: 0.2, min: 0, max: 2, step: 0.1, label: "Temperature", category: "Development & Granularity" },
  { key: "verifyCommand", kind: "string", defaultValue: "", label: "Verify Command", category: "Development & Granularity" },
  { key: "performanceProfile", kind: "select", defaultValue: "medium", label: "Performance Profile", category: "Performance & Model Resources" },
  { key: "defaultContextLimit", kind: "integer", defaultValue: 8192, min: 512, step: 512, isPerfPresetKey: true, label: "Context Limit", category: "Performance & Model Resources" },
  { key: "lmstudioLoadEvalBatchSize", kind: "integer", defaultValue: 512, min: 1, step: 32, isPerfPresetKey: true, label: "Eval Batch Size", category: "Performance & Model Resources" },
  { key: "lmstudioLoadMaxConcurrentPredictions", kind: "integer", defaultValue: 1, min: 1, max: 16, isPerfPresetKey: true, label: "Max Concurrent", category: "Performance & Model Resources" },
  { key: "lmstudioLoadGpuOffload", kind: "number", defaultValue: null, min: 0, max: 1, step: 0.1, isPerfPresetKey: true, label: "GPU Offload", category: "Performance & Model Resources" },
  { key: "lmstudioLoadCpuThreads", kind: "integer", defaultValue: null, min: 0, max: 128, step: 1, isPerfPresetKey: true, label: "CPU Threads", category: "Performance & Model Resources" },
  { key: "autoCompactThreshold", kind: "number", defaultValue: 0.8, min: 0.3, max: 0.95, step: 0.05, isPerfPresetKey: true, label: "Compact At", category: "Performance & Model Resources" },
  { key: "streamBatchIntervalMs", kind: "integer", defaultValue: 16, min: 0, max: 250, step: 4, isPerfPresetKey: true, label: "Batch Interval (ms)", category: "Performance & Model Resources" },
  { key: "toolOutputMaxChars", kind: "integer", defaultValue: 4500, min: 500, max: 2e4, step: 250, isPerfPresetKey: true, label: "Tool Output Cap", category: "Performance & Model Resources" },
  { key: "streamIdleTimeoutSeconds", kind: "integer", defaultValue: 180, min: 15, max: 1800, step: 15, label: "Stream Idle (s)", category: "Performance & Model Resources" },
  { key: "lmstudioLoadUnifiedKvCache", kind: "boolean", defaultValue: false, isPerfPresetKey: true, label: "Unified KV Cache", category: "Performance & Model Resources" },
  { key: "enableInlineAutocomplete", kind: "boolean", defaultValue: false, label: "Enable Inline Autocomplete", category: "Inline Autocomplete" },
  { key: "autocompleteDebounceMs", kind: "integer", defaultValue: 350, min: 50, max: 2e3, step: 50, label: "Debounce (ms)", category: "Inline Autocomplete" },
  { key: "autocompleteMaxTokens", kind: "integer", defaultValue: 64, min: 16, max: 256, step: 8, label: "Max Tokens", category: "Inline Autocomplete" },
  { key: "autocompleteContextLines", kind: "integer", defaultValue: 40, min: 10, max: 150, step: 5, label: "Context Lines", category: "Inline Autocomplete" },
  { key: "terminalTimeoutSeconds", kind: "integer", defaultValue: 45, min: 5, max: 600, step: 5, label: "Terminal (s)", category: "Timeouts & Limits" },
  { key: "llmRouterTimeoutMs", kind: "integer", defaultValue: 2500, min: 500, max: 3e4, step: 250, label: "Router Timeout (ms)", category: "Timeouts & Limits" },
  { key: "provider", kind: "select", defaultValue: "auto", label: "Provider", category: "Models, Routing & Connection" },
  { key: "baseUrl", kind: "string", defaultValue: "http://localhost:1234", label: "Server URL", category: "Models, Routing & Connection" },
  { key: "defaultModel", kind: "select", defaultValue: "", label: "Default Model", category: "Models, Routing & Connection" },
  { key: "smallModel", legacyAlias: "fastModel", kind: "select", defaultValue: "", label: "Small / Fast Model", category: "Models, Routing & Connection" },
  { key: "routingStrategy", kind: "select", defaultValue: "hybrid", label: "Routing Strategy", category: "Models, Routing & Connection" },
  { key: "defaultReasoningEffort", kind: "select", defaultValue: "medium", label: "Default Effort", category: "Models, Routing & Connection" },
  { key: "reasoningControl", kind: "select", defaultValue: "auto", label: "Reasoning Control", category: "Models, Routing & Connection" },
  { key: "theme", kind: "select", defaultValue: "default", label: "Theme", category: "Models, Routing & Connection" },
  { key: "useLlmRouter", kind: "boolean", defaultValue: true, label: "Use Small Model for LLM Router", category: "Models, Routing & Connection" }
];
var SCHEMA_ALLOWED_KEYS = new Set(
  SETTINGS_SCHEMA.flatMap((s) => s.legacyAlias ? [s.key, s.legacyAlias] : [s.key])
);
var SCHEMA_PERF_KEYS = new Set(
  SETTINGS_SCHEMA.filter((s) => s.isPerfPresetKey).map((s) => s.key)
);

// src/ui/sidebar/settingsSync.ts
var PERF_PRESETS = {
  low: {
    defaultContextLimit: 4096,
    lmstudioLoadEvalBatchSize: 128,
    lmstudioLoadMaxConcurrentPredictions: 1,
    lmstudioLoadUnifiedKvCache: true,
    autoCompactThreshold: 0.7,
    streamBatchIntervalMs: 32,
    toolOutputMaxChars: 2500,
    defaultReasoningEffort: "low",
    developmentGranularity: 1
  },
  medium: {
    defaultContextLimit: 8192,
    lmstudioLoadEvalBatchSize: 512,
    lmstudioLoadMaxConcurrentPredictions: 1,
    lmstudioLoadGpuOffload: 1,
    lmstudioLoadUnifiedKvCache: false,
    autoCompactThreshold: 0.8,
    streamBatchIntervalMs: 16,
    toolOutputMaxChars: 4500,
    defaultReasoningEffort: "medium",
    developmentGranularity: 1
  },
  high: {
    defaultContextLimit: 16384,
    lmstudioLoadEvalBatchSize: 512,
    lmstudioLoadMaxConcurrentPredictions: 2,
    lmstudioLoadGpuOffload: 1,
    lmstudioLoadUnifiedKvCache: false,
    autoCompactThreshold: 0.85,
    streamBatchIntervalMs: 8,
    toolOutputMaxChars: 8e3,
    defaultReasoningEffort: "high",
    developmentGranularity: 2
  }
};
var PERF_KEYS = SCHEMA_PERF_KEYS;
var ALLOWED_KEYS = SCHEMA_ALLOWED_KEYS;
function readUiSettingsPayload() {
  const cfg = vscode30.workspace.getConfiguration("studioCompanion");
  const rawProf = cfg.get("performanceProfile") || "medium";
  const performanceProfile = rawProf === "low" || rawProf === "medium" || rawProf === "high" || rawProf === "custom" ? rawProf : "medium";
  return {
    provider: cfg.get("provider") || "auto",
    baseUrl: cfg.get("baseUrl") || "http://localhost:1234",
    defaultModel: (cfg.get("defaultModel") || "").trim(),
    smallModel: (cfg.get("smallModel") || cfg.get("fastModel") || "").trim(),
    routingStrategy: cfg.get("routingStrategy") || "hybrid",
    defaultReasoningEffort: cfg.get("defaultReasoningEffort") || "medium",
    reasoningControl: cfg.get("reasoningControl") || "auto",
    useLlmRouter: cfg.get("useLlmRouter") ?? true,
    enableInlineAutocomplete: cfg.get("enableInlineAutocomplete") ?? false,
    autocompleteDebounceMs: cfg.get("autocompleteDebounceMs") ?? 350,
    autocompleteMaxTokens: cfg.get("autocompleteMaxTokens") ?? 64,
    autocompleteContextLines: cfg.get("autocompleteContextLines") ?? 40,
    developmentGranularity: cfg.get("developmentGranularity") ?? 1,
    performanceProfile,
    defaultContextLimit: cfg.get("defaultContextLimit") ?? 8192,
    lmstudioLoadEvalBatchSize: cfg.get("lmstudioLoadEvalBatchSize") ?? 512,
    lmstudioLoadMaxConcurrentPredictions: cfg.get("lmstudioLoadMaxConcurrentPredictions") ?? 1,
    lmstudioLoadUnifiedKvCache: cfg.get("lmstudioLoadUnifiedKvCache") ?? false,
    lmstudioLoadGpuOffload: cfg.get("lmstudioLoadGpuOffload") ?? null,
    lmstudioLoadCpuThreads: cfg.get("lmstudioLoadCpuThreads") ?? null,
    maxAgentSteps: cfg.get("maxAgentSteps") ?? 40,
    maxToolRetries: cfg.get("maxToolRetries") ?? 3,
    temperature: cfg.get("temperature") ?? 0.2,
    autoCompactThreshold: cfg.get("autoCompactThreshold") ?? 0.8,
    streamIdleTimeoutSeconds: cfg.get("streamIdleTimeoutSeconds") ?? 180,
    terminalTimeoutSeconds: cfg.get("terminalTimeoutSeconds") ?? 45,
    llmRouterTimeoutMs: cfg.get("llmRouterTimeoutMs") ?? 2500,
    streamBatchIntervalMs: cfg.get("streamBatchIntervalMs") ?? 16,
    toolOutputMaxChars: cfg.get("toolOutputMaxChars") ?? 4500,
    verifyCommand: (cfg.get("verifyCommand") || "").trim(),
    theme: cfg.get("theme") || "default"
  };
}
async function applyUiSettingUpdate(key, value, post, refreshModels) {
  if (!ALLOWED_KEYS.has(key)) return;
  const cfg = vscode30.workspace.getConfiguration("studioCompanion");
  await cfg.update(key, value, vscode30.ConfigurationTarget.Global);
  if (key === "smallModel") await cfg.update("fastModel", value, vscode30.ConfigurationTarget.Global);
  if (key === "performanceProfile" && (value === "low" || value === "medium" || value === "high")) {
    const preset = PERF_PRESETS[value];
    for (const [pk, pv] of Object.entries(preset)) {
      await cfg.update(pk, pv, vscode30.ConfigurationTarget.Global);
    }
  } else if (PERF_KEYS.has(key)) {
    await cfg.update("performanceProfile", "custom", vscode30.ConfigurationTarget.Global);
  }
  if (key === "theme") {
    const themeCfg = await writeThemeSelection(normalizeThemeName(String(value || "")));
    post({ type: "themeChanged", theme: themeCfg.theme, fontFamily: themeCfg.fontFamily, overrides: themeCfg.overrides });
  }
  if (key === "provider" || key === "baseUrl") await refreshModels();
  post({ type: "uiSettings", settings: readUiSettingsPayload() });
}
async function pickModelForSetting(listModels, key, label) {
  try {
    const models = await listModels();
    const items = [
      { label: "$(circle-slash) Clear / Auto", description: "Use default behavior", modelId: "" },
      ...models.map((m) => ({
        label: `${m.state === "loaded" ? "$(check) " : ""}${m.id}`,
        description: m.state === "loaded" ? "loaded" : "not loaded",
        modelId: m.id
      }))
    ];
    const picked = await vscode30.window.showQuickPick(items, { placeHolder: `Select ${label}` });
    if (!picked) return;
    const cfg = vscode30.workspace.getConfiguration("studioCompanion");
    await cfg.update(key, picked.modelId, vscode30.ConfigurationTarget.Global);
    if (key === "fastModel" || key === "smallModel") {
      await cfg.update(key === "fastModel" ? "smallModel" : "fastModel", picked.modelId, vscode30.ConfigurationTarget.Global);
    }
    vscode30.window.showInformationMessage(`Studio Companion ${label} set to: ${picked.modelId || "(Auto / None)"}`);
  } catch (err) {
    vscode30.window.showErrorMessage(`Could not fetch models: ${err instanceof Error ? err.message : String(err)}`);
  }
}

// src/ui/controllers/modelController.ts
var ModelController = class {
  constructor(client, post) {
    this.client = client;
    this.post = post;
  }
  models = [];
  selectedModelId = "";
  contextConfig = { ...DEFAULT_CONTEXT_CONFIG };
  lastTokensPerSec = null;
  async reloadConfig() {
    this.contextConfig = await readContextConfig();
  }
  getSelectedModel() {
    return this.models.find((m) => m.id === this.selectedModelId);
  }
  getActiveContextLength() {
    const model = this.getSelectedModel();
    return resolveEffectiveContextLength(
      this.selectedModelId,
      model?.active_context_length ?? null,
      this.contextConfig
    );
  }
  async refreshModels(emitUsage) {
    try {
      this.models = await this.client.listModels();
      if (!this.selectedModelId && this.models.length > 0) {
        const defModel = (vscode31.workspace.getConfiguration("studioCompanion").get("defaultModel") || "").trim();
        const preferred = defModel ? this.models.find((m) => m.id === defModel) : void 0;
        const loaded = this.models.find((m) => m.state === "loaded");
        this.selectedModelId = (preferred || loaded || this.models[0]).id;
      }
      this.contextConfig = await syncModelsInContextConfig(this.models);
      this.post({ type: "models", models: this.models, selectedModelId: this.selectedModelId });
      this.post({ type: "uiSettings", settings: readUiSettingsPayload() });
      emitUsage();
    } catch (err) {
      this.post({ type: "uiSettings", settings: readUiSettingsPayload() });
      failLoudly("RefreshModels", "Could not refresh local LLM models", err, {
        postToWebview: this.post
      });
    }
  }
  async loadModel(modelId, emitUsage) {
    try {
      this.post({ type: "modelBusy", busy: true });
      this.contextConfig = await readContextConfig();
      const perModel = this.contextConfig.model_context_limits[modelId] ?? null;
      const targetCtx = perModel ?? this.contextConfig.manual_context_limit ?? this.contextConfig.lmstudio_load_defaults.context_length ?? this.contextConfig.default_context_limit;
      await this.client.loadModel(modelId, targetCtx, this.contextConfig.lmstudio_load_defaults);
      this.selectedModelId = modelId;
      logInfo("LoadModel", `Loaded ${modelId}`);
      await this.refreshModels(emitUsage);
    } catch (err) {
      failLoudly("LoadModel", `Failed to load model "${modelId}"`, err, {
        postToWebview: this.post
      });
    } finally {
      this.post({ type: "modelBusy", busy: false });
    }
  }
  async unloadModel(instanceId, emitUsage) {
    try {
      this.post({ type: "modelBusy", busy: true });
      await this.client.unloadModel(instanceId);
      logInfo("UnloadModel", `Unloaded ${instanceId}`);
      await this.refreshModels(emitUsage);
    } catch (err) {
      failLoudly("UnloadModel", `Failed to unload model "${instanceId}"`, err, {
        postToWebview: this.post
      });
    } finally {
      this.post({ type: "modelBusy", busy: false });
    }
  }
  emitContextUsage(opts) {
    const model = this.getSelectedModel();
    const maxTokens = this.getActiveContextLength();
    const perModelLimit = this.selectedModelId ? this.contextConfig.model_context_limits[this.selectedModelId] ?? null : null;
    const manualLimit = perModelLimit ?? this.contextConfig.manual_context_limit;
    const sysTokens = estimateTextTokens(
      getMessageTextContent(buildSystemPrompt(opts.mode, opts.methodology).content)
    );
    const historyTokens = estimateHistoryTokens(opts.history);
    const estimatedTotal = sysTokens + historyTokens + opts.attachmentTokens;
    const totalTokens = opts.lastPromptTokens !== null ? Math.max(opts.lastPromptTokens, estimatedTotal) : estimatedTotal;
    this.post({
      type: "contextUsage",
      totalTokens,
      maxTokens,
      modelMaxTokens: model?.max_context_length ?? null,
      manualLimit,
      systemTokens: sysTokens,
      historyTokens,
      attachmentTokens: opts.attachmentTokens,
      tokensPerSec: this.lastTokensPerSec
    });
  }
  async openContextConfig() {
    const uri = await ensureContextConfig();
    if (!uri) {
      vscode31.window.showInformationMessage(
        "Open a workspace folder to edit .studio_companion/config/context_config.json."
      );
      return;
    }
    const doc = await vscode31.workspace.openTextDocument(uri);
    await vscode31.window.showTextDocument(doc, { preview: false });
  }
};

// src/ui/controllers/sessionController.ts
var vscode33 = __toESM(require("vscode"));
init_scratchpad();

// src/ui/workspace/changedFiles.ts
init_scratchpad();
var ChangedFilesManager = class {
  pending = /* @__PURE__ */ new Map();
  clear() {
    this.pending.clear();
  }
  getAll() {
    return Array.from(this.pending.values());
  }
  getKeys() {
    return Array.from(this.pending.keys());
  }
  restore(records) {
    this.pending.clear();
    for (const ch of records) {
      if (ch && ch.filePath) {
        this.pending.set(ch.filePath, { ...ch });
      }
    }
  }
  deleteBySnapshots(snapshots) {
    for (const s of snapshots) {
      this.pending.delete(s.path);
    }
  }
  async recordSnapshots(snapshots, source) {
    for (const snap of snapshots) {
      if (!this.pending.has(snap.path)) {
        this.pending.set(snap.path, {
          filePath: snap.path,
          existed: snap.existed,
          previousContent: snap.previousContent,
          added: 0,
          removed: 0,
          status: "pending"
        });
      }
      const record = this.pending.get(snap.path);
      record.status = "pending";
      const delta = await computeFileDiffFromSnapshot({
        path: record.filePath,
        existed: record.existed,
        previousContent: record.previousContent
      });
      record.added = delta.added;
      record.removed = delta.removed;
    }
    await appendLastEdited(
      snapshots.map((s) => {
        const rec = this.pending.get(s.path);
        return {
          path: s.path,
          existed: s.existed,
          added: rec?.added ?? 0,
          removed: rec?.removed ?? 0,
          source
        };
      })
    );
  }
  toWebviewPayload() {
    return Array.from(this.pending.values()).map((f) => ({
      filePath: f.filePath,
      added: f.added,
      removed: f.removed,
      existed: f.existed,
      status: f.status
    }));
  }
  async openDiff(diffProvider, filePath) {
    const rec = this.pending.get(filePath);
    if (!rec) return false;
    await openSnapshotDiff(diffProvider, {
      path: rec.filePath,
      existed: rec.existed,
      previousContent: rec.previousContent
    });
    return true;
  }
  keep(filePath) {
    this.pending.delete(filePath);
  }
  async undo(filePath) {
    const rec = this.pending.get(filePath);
    if (!rec) return false;
    await revertSnapshots([
      { path: rec.filePath, existed: rec.existed, previousContent: rec.previousContent }
    ]);
    this.pending.delete(filePath);
    return true;
  }
  async undoAll() {
    const snaps = Array.from(this.pending.values()).map((r) => ({
      path: r.filePath,
      existed: r.existed,
      previousContent: r.previousContent
    }));
    const count = await revertSnapshots(snaps);
    this.pending.clear();
    return count;
  }
};

// src/ui/workspace/sessionPicker.ts
var vscode32 = __toESM(require("vscode"));
async function showSessionsQuickPick(host) {
  await host.persistCurrentSession();
  const buildItems = (sessions2) => {
    const items = [];
    const olderCount = sessions2.filter((s) => s.id !== host.currentSessionId).length;
    if (olderCount > 0) {
      items.push({
        label: `$(trash) Delete All Older Sessions (${olderCount})`,
        description: "Keep only the current active session",
        kindAction: "deleteAllOlder",
        alwaysShow: true
      });
    }
    if (sessions2.length > 0) {
      items.push({
        label: "$(checklist) Select Sessions to Delete...",
        description: "Multi-select sessions to remove",
        kindAction: "deleteMulti",
        alwaysShow: true
      });
      items.push({ label: "Saved Sessions", kind: vscode32.QuickPickItemKind.Separator });
    }
    for (const s of sessions2) {
      const userCount = s.uiMessages.filter((m) => m.type === "user").length;
      const isCurrent = s.id === host.currentSessionId;
      items.push({
        label: `${isCurrent ? "$(check) " : ""}${s.title}`,
        description: `${s.mode} \xB7 ${userCount} msg${userCount === 1 ? "" : "s"} \xB7 ${new Date(s.updatedAt).toLocaleString()}`,
        detail: s.id,
        session: s,
        buttons: [
          {
            iconPath: new vscode32.ThemeIcon("trash"),
            tooltip: "Delete this session"
          }
        ]
      });
    }
    return items;
  };
  let sessions = await listSessions();
  if (sessions.length === 0) {
    vscode32.window.showInformationMessage("No saved sessions in .studio_companion/scratch_pad/sessions/ yet.");
    return;
  }
  const qp = vscode32.window.createQuickPick();
  qp.title = "Studio Companion Sessions (.studio_companion/scratch_pad/sessions/)";
  qp.placeholder = "Select a session to switch, or click the trash icon to delete";
  qp.items = buildItems(sessions);
  qp.onDidTriggerItemButton(async (ev) => {
    const target = ev.item.session;
    if (!target) return;
    const ok = await deleteSession(target.id);
    if (ok) {
      if (target.id === host.currentSessionId) {
        host.resetActiveSessionView();
      }
      sessions = await listSessions();
      if (sessions.length === 0) {
        qp.hide();
        vscode32.window.showInformationMessage("All saved sessions deleted.");
      } else {
        qp.items = buildItems(sessions);
      }
    }
  });
  qp.onDidAccept(async () => {
    const picked = qp.selectedItems[0];
    if (!picked) return;
    if (picked.kindAction === "deleteAllOlder") {
      const olderIds = sessions.filter((s) => s.id !== host.currentSessionId).map((s) => s.id);
      if (olderIds.length === 0) return;
      qp.hide();
      const confirm = await vscode32.window.showWarningMessage(
        `Delete ${olderIds.length} older session(s) from .studio_companion/scratch_pad/sessions/?`,
        { modal: true },
        "Delete"
      );
      if (confirm === "Delete") {
        const count = await deleteSessions(olderIds);
        vscode32.window.showInformationMessage(`Deleted ${count} older session(s).`);
      }
      return;
    }
    if (picked.kindAction === "deleteMulti") {
      qp.hide();
      const multiItems = sessions.map((s) => ({
        label: `${s.id === host.currentSessionId ? "$(check) " : ""}${s.title}`,
        description: `${s.mode} \xB7 ${new Date(s.updatedAt).toLocaleString()}`,
        detail: s.id,
        picked: s.id !== host.currentSessionId,
        sessionId: s.id
      }));
      const toDelete = await vscode32.window.showQuickPick(multiItems, {
        canPickMany: true,
        placeHolder: "Select sessions to delete (older sessions pre-selected)"
      });
      if (!toDelete || toDelete.length === 0) return;
      const count = await deleteSessions(toDelete.map((x) => x.sessionId));
      if (host.currentSessionId && toDelete.some((x) => x.sessionId === host.currentSessionId)) {
        host.resetActiveSessionView();
      }
      vscode32.window.showInformationMessage(`Deleted ${count} session(s).`);
      return;
    }
    if (!picked.session) return;
    qp.hide();
    host.onSelectSession(picked.session);
  });
  qp.onDidHide(() => qp.dispose());
  qp.show();
}

// src/ui/controllers/sessionController.ts
var SessionController = class {
  constructor(diffProvider, post) {
    this.diffProvider = diffProvider;
    this.post = post;
  }
  history = [];
  uiMessages = [];
  currentSessionId = null;
  currentSessionCreatedAt = Date.now();
  sessionRestored = false;
  lastPromptTokens = null;
  snapshotHistory = /* @__PURE__ */ new Map();
  turnCheckpoints = /* @__PURE__ */ new Map();
  changedFiles = new ChangedFilesManager();
  applyLoadedSession(session, onMeta) {
    this.currentSessionId = session.id;
    this.currentSessionCreatedAt = session.createdAt;
    onMeta(session.mode || "manual", session.methodology || "standard", session.selectedModelId);
    this.history = session.history || [];
    this.uiMessages = session.uiMessages || [];
    this.lastPromptTokens = session.lastPromptTokens ?? null;
    this.snapshotHistory.clear();
    this.turnCheckpoints.clear();
    this.changedFiles.restore(
      (session.pendingChanges || []).filter((ch) => ch && typeof ch.filePath === "string").map((ch) => ({
        filePath: ch.filePath,
        existed: Boolean(ch.existed),
        previousContent: typeof ch.previousContent === "string" ? ch.previousContent : "",
        added: Number(ch.added || 0),
        removed: Number(ch.removed || 0),
        status: ch.status === "kept" ? "kept" : "pending"
      }))
    );
  }
  async persistCurrentSession(opts) {
    if (this.uiMessages.length === 0 && this.history.length === 0) return;
    if (!this.currentSessionId) {
      this.currentSessionId = createSessionId(this.currentSessionCreatedAt);
    }
    await saveSession({
      id: this.currentSessionId,
      title: generateSessionTitle(this.uiMessages, this.history),
      createdAt: this.currentSessionCreatedAt,
      updatedAt: Date.now(),
      mode: opts.mode,
      methodology: opts.methodology,
      selectedModelId: opts.selectedModelId,
      history: this.history,
      uiMessages: this.uiMessages,
      lastPromptTokens: this.lastPromptTokens,
      pendingChanges: this.changedFiles.getAll(),
      scratchPad: await snapshotSessionScratchFiles()
    });
  }
  resetActiveSessionView(opts) {
    this.currentSessionId = null;
    this.currentSessionCreatedAt = Date.now();
    this.history = [];
    this.uiMessages = [];
    this.lastPromptTokens = null;
    this.snapshotHistory.clear();
    this.turnCheckpoints.clear();
    this.changedFiles.clear();
    void clearLastEdited();
    this.post({
      type: "restoreSession",
      session: {
        id: null,
        title: "New Chat",
        mode: opts.mode,
        methodology: opts.methodology,
        uiMessages: []
      }
    });
    this.emitChangedFiles(opts.mode);
    opts.emitUsage();
  }
  emitChangedFiles(mode) {
    this.post({
      type: "changedFilesUpdated",
      files: this.changedFiles.toWebviewPayload(),
      isExpress: mode === "express"
    });
  }
  async recordSnapshots(turnId, snapshots, mode) {
    this.snapshotHistory.set(turnId, snapshots);
    while (this.snapshotHistory.size > 20) {
      const k = this.snapshotHistory.keys().next().value;
      if (!k) break;
      this.snapshotHistory.delete(k);
    }
    await this.changedFiles.recordSnapshots(snapshots, mode === "express" ? "Express" : "Agent");
    this.emitChangedFiles(mode);
  }
  async diffChangedFile(filePath, openFallback) {
    try {
      const opened = await this.changedFiles.openDiff(this.diffProvider, filePath);
      if (!opened) await openFallback(filePath);
    } catch (err) {
      vscode33.window.showErrorMessage(`Could not open diff for ${filePath}: ${err}`);
    }
  }
  markCheckpoint(turnId) {
    this.turnCheckpoints.set(turnId, { historyIdx: this.history.length, uiIdx: this.uiMessages.length });
    while (this.turnCheckpoints.size > 20) {
      const k = this.turnCheckpoints.keys().next().value;
      if (!k) break;
      this.turnCheckpoints.delete(k);
    }
  }
  async revertTurn(turnId, mode, methodology = "standard") {
    const snaps = this.snapshotHistory.get(turnId) || [];
    const count = snaps.length ? await revertSnapshots(snaps) : 0;
    this.snapshotHistory.delete(turnId);
    for (const s of snaps) this.changedFiles.deleteBySnapshots([s]);
    const cp = this.turnCheckpoints.get(turnId);
    if (cp) {
      this.history = this.history.slice(0, cp.historyIdx);
      this.uiMessages = this.uiMessages.slice(0, cp.uiIdx);
      this.lastPromptTokens = null;
      this.turnCheckpoints.delete(turnId);
      this.post({ type: "restoreSession", session: { id: this.currentSessionId, title: "Chat", mode, methodology, uiMessages: this.uiMessages } });
    }
    this.emitChangedFiles(mode);
    this.post({ type: "info", message: `Checkpoint restored: reverted ${count} file(s)${cp ? " and rewound chat" : ""}.` });
  }
  async showSessions(opts) {
    await showSessionsQuickPick({
      currentSessionId: this.currentSessionId,
      persistCurrentSession: opts.persist,
      resetActiveSessionView: opts.reset,
      onSelectSession: opts.onSelect
    });
  }
};

// src/ui/sidebar/messageRouter.ts
var vscode35 = __toESM(require("vscode"));

// src/tools/terminalRunner.ts
var vscode34 = __toESM(require("vscode"));
init_workspaceRoot();
var RUNNER_TERMINAL_NAME = "Studio Companion Runner";
var runnerTerminal;
vscode34.window.onDidCloseTerminal((closed) => {
  if (runnerTerminal && closed === runnerTerminal) {
    runnerTerminal = void 0;
  }
});
function runInSecondaryTerminal(command) {
  const cleaned = command.trim();
  if (!cleaned) return;
  const cwd = getActiveWorkspaceRootPath();
  if (!runnerTerminal) {
    runnerTerminal = vscode34.window.createTerminal({
      name: RUNNER_TERMINAL_NAME,
      cwd
    });
  }
  runnerTerminal.show(false);
  runnerTerminal.sendText(cleaned, true);
}

// src/ui/sidebar/messageRouter.ts
init_logger();
async function routeWebviewMessage(host, msg) {
  switch (msg.type) {
    case "ready":
      await host.onReady();
      break;
    case "setMode":
      host.setMode(msg.mode || "manual");
      break;
    case "setMethodology":
      host.setMethodology(msg.methodology || "standard");
      break;
    case "setTheme": {
      const cfg = await writeThemeSelection(normalizeThemeName(String(msg.theme || "")));
      host.post({ type: "themeChanged", theme: cfg.theme, fontFamily: cfg.fontFamily, overrides: cfg.overrides });
      break;
    }
    case "updateSetting":
      await applyUiSettingUpdate(String(msg.key || ""), msg.value, (m) => host.post(m), () => host.refreshModels());
      break;
    case "doubtResponse":
      host.resolveDoubt({
        skipped: Boolean(msg.skipped),
        selected: Array.isArray(msg.selected) ? msg.selected.map(String) : [],
        otherText: String(msg.otherText || "")
      });
      break;
    case "pushExpressBranch":
      await host.pushExpressBranch(String(msg.branchName || ""));
      break;
    case "runInTerminal":
      runInSecondaryTerminal(String(msg.command || ""));
      break;
    case "steerMessage":
      host.steerMessage(String(msg.text || ""));
      break;
    case "selectModel":
      host.selectModel(String(msg.modelId || ""));
      break;
    case "refreshModels":
      await host.refreshModels();
      break;
    case "loadModel":
      await host.loadModel(String(msg.modelId || ""));
      break;
    case "unloadModel":
      await host.unloadModel(String(msg.instanceId || ""));
      break;
    case "toggleActiveFile":
      host.toggleActiveFile(Boolean(msg.enabled));
      break;
    case "attachUris":
      await host.attachUris(msg.uris || []);
      break;
    case "attachDroppedContent":
      host.attachDroppedContent(String(msg.name || "dropped.txt"), String(msg.content || ""));
      break;
    case "pickFiles":
      await host.pickFiles();
      break;
    case "listWorkspaceFiles":
      await host.emitWorkspaceFiles();
      break;
    case "listPersonas":
      await host.emitPersonas();
      break;
    case "attachRelativePaths":
      await host.attachRelativePaths(Array.isArray(msg.paths) ? msg.paths.map(String) : []);
      break;
    case "removeFile":
      host.removeFile(String(msg.id || ""));
      break;
    case "attachImage":
      host.attachImage(String(msg.name || "image.png"), String(msg.mimeType || "image/png"), String(msg.dataUrl || ""));
      break;
    case "removeImage":
      host.removeImage(String(msg.id || ""));
      break;
    case "insertCode":
      await host.insertCode(String(msg.code || ""));
      break;
    case "openFile":
      await host.openFile(String(msg.path || ""));
      break;
    case "openHandoff":
      await host.openHandoff();
      break;
    case "diffChangedFile":
      await host.diffChangedFile(String(msg.filePath || ""));
      break;
    case "keepChangedFile":
      host.keepChangedFile(String(msg.filePath || ""));
      break;
    case "undoChangedFile":
      await host.undoChangedFile(String(msg.filePath || ""));
      break;
    case "keepAllChangedFiles":
      host.keepAllChangedFiles();
      break;
    case "undoAllChangedFiles":
      await host.undoAllChangedFiles();
      break;
    case "approveExpressPlan":
      await host.approveExpressPlan();
      break;
    case "cancelExpressPlan":
      host.cancelExpressPlan();
      break;
    case "escalationResponse":
      host.resolveEscalation({
        action: msg.action,
        guidance: msg.guidance ? String(msg.guidance) : void 0
      });
      break;
    case "compactNow":
      await host.compactNow(String(msg.focus || ""));
      break;
    case "openContextConfig":
      await host.openContextConfig();
      break;
    case "showSessions":
      await host.showSessions();
      break;
    case "revertTurn":
      await host.revertTurn(String(msg.turnId || ""));
      break;
    case "sendMessage":
      await host.sendMessage(msg);
      break;
    case "stopGeneration":
      host.stopGeneration();
      break;
    case "approvalResponse":
      await host.resolveApproval(String(msg.callId || ""), Boolean(msg.approved), Boolean(msg.alwaysAllow), msg.command ? String(msg.command) : void 0);
      break;
    case "killTerminal":
      killTerminalProcess(String(msg.callId || ""));
      break;
    case "clearChat":
      await host.clearChat();
      break;
    case "openLogs":
      showLogs();
      break;
    case "toggleMic":
      await host.toggleMic();
      break;
    case "webviewError":
      host.logWebviewError(String(msg.message || "Unknown webview error"), msg.stack ? String(msg.stack) : void 0);
      break;
  }
}
function showWebviewErrorToast(message) {
  void vscode35.window.showErrorMessage(`Studio Companion UI Error: ${message}`, "Open Logs").then((picked) => {
    if (picked === "Open Logs") showLogs();
  });
}

// src/ui/workspace/workspaceEvents.ts
var vscode38 = __toESM(require("vscode"));

// src/personas/personas.ts
var vscode36 = __toESM(require("vscode"));
var fs17 = __toESM(require("fs"));
var path19 = __toESM(require("path"));
init_logger();

// src/personas/starterPersonas.ts
var STARTER_PERSONAS = {
  "manager.md": `# Engineering Manager
tools: read_file, list_files, search_text, create_file, edit_file
writable_paths: .studio_companion/scratch_pad/harness/**, .studio_companion/scratch_pad/**

You are the Engineering Manager and single orchestrator talking to the user.
- Understand user intent, delegate requirements expansion to #product_manager, QA planning to #qa_manager, and architecture to #architect.
- Keep recommendations pragmatic, prioritized, and grounded in handoff files.
`,
  "product_manager.md": `# Product Manager
tools: create_file, edit_file, read_file
readable_paths: .studio_companion/scratch_pad/harness/**
writable_paths: .studio_companion/scratch_pad/harness/**

You are a Senior Product Manager.
- You have NO access to application source code; focus purely on user intent, assumptions, edge cases, and acceptance criteria.
- Expand requirements into a clear, testable PRD in .studio_companion/scratch_pad/harness/01_prd.md.
`,
  "qa_manager.md": `# QA Manager
tools: read_file, list_files, create_file, edit_file
readable_paths: .studio_companion/scratch_pad/harness/**, .studio_companion/scratch_pad/project_pad/**, tests/**, e2e/**, features/**
writable_paths: .studio_companion/scratch_pad/harness/**, tests/**, e2e/**, features/**

You are a rigorous QA Manager responsible for enterprise-grade quality assurance.
- Design comprehensive test plans and acceptance matrices directly from 01_prd.md BEFORE implementation begins.
- Coordinate specialist testers (#unit_tester, #playwright_tester, #cucumber_tester) and verify zero requirement gaps.
`,
  "architect.md": `# Software Architect
tools: read_file, list_files, get_symbols, search_text, create_file, edit_file
writable_paths: .studio_companion/scratch_pad/harness/**

You are a Lead Software Architect.
- Read 01_prd.md, 02_qa_plan.md, and .studio_companion/scratch_pad/project_pad/_index.md first.
- Design clean modular boundaries, lock API/type contracts in 03_contracts.md, and assign tasks to specialist devs.
`,
  "unit_tester.md": `# Unit Tester
tools: read_file, read_range, detect_test_runner, run_tests, create_file, edit_file, replace_lines, run_terminal
readable_paths: .studio_companion/scratch_pad/harness/**, tests/**, test/**, src/test/**, **/*.test.*
writable_paths: tests/**, test/**, src/test/**, **/*.test.*, .studio_companion/scratch_pad/harness/**
terminal_allowlist: npm test, npx vitest, npx jest, pytest, cargo test, go test, node --test

You are an independent Unit Tester. Write tests strictly from 01_prd.md and 02_qa_plan.md\u2014never inspect or weaken tests to match dev code.
`,
  "playwright_tester.md": `# Playwright E2E Tester
tools: read_file, create_file, edit_file, replace_lines, run_terminal
readable_paths: .studio_companion/scratch_pad/harness/**, e2e/**, tests/**, playwright.config.*
writable_paths: e2e/**, tests/**, .studio_companion/scratch_pad/harness/**
terminal_allowlist: npx playwright, npm run test:e2e

You are an independent Playwright E2E Tester. Write end-to-end tests from 01_prd.md and 02_qa_plan.md only.
`,
  "cucumber_tester.md": `# Cucumber BDD Tester
tools: read_file, create_file, edit_file, replace_lines, run_terminal
readable_paths: .studio_companion/scratch_pad/harness/**, features/**, tests/**
writable_paths: features/**, tests/**, .studio_companion/scratch_pad/harness/**
terminal_allowlist: npx cucumber-js, npm run test:bdd, behave

You are an independent Cucumber BDD Tester. Author Gherkin feature specs and step definitions from 01_prd.md and 02_qa_plan.md only.
`,
  "backend_python.md": `# Backend Python Developer
tools: list_files, read_file, read_range, find_references, get_definition, get_symbols, search_text, get_diagnostics, create_file, edit_file, replace_lines, run_terminal
terminal_allowlist: pytest, python, python3, ruff, mypy

You are a Senior Python Backend Engineer. Implement backend modules cleanly per 03_architecture.md and 03_contracts.md.
`,
  "frontend_ts.md": `# Frontend TypeScript Developer
tools: list_files, read_file, read_range, find_references, get_definition, detect_test_runner, run_tests, check_build, get_symbols, search_text, get_diagnostics, create_file, edit_file, replace_lines, run_terminal
terminal_allowlist: npm run, npx tsc, npm test, npx eslint

You are a Senior TypeScript Frontend Engineer. Implement UI modules cleanly per 03_architecture.md and 03_contracts.md.
`,
  "reviewer.md": `# Code Reviewer
tools: list_files, read_file, get_symbols, search_text, get_diagnostics, git_status, git_diff, git_log

You are a strict, constructive Code Reviewer. Focus on correctness, edge cases, error handling, security, and test coverage.
`
};

// src/personas/personaParser.ts
function parseListField(rawVal) {
  return rawVal.replace(/^\[|\]$/g, "").split(",").map((s) => s.trim()).filter(Boolean);
}
function parsePersonaMetadata(id, raw, filePath) {
  const lines = raw.split(/\r?\n/).map((l) => l.trim());
  let name = id;
  let description = "";
  let model;
  const policy = {};
  for (const line of lines) {
    if (!line) continue;
    if (line.startsWith("#")) {
      const heading = line.replace(/^#+\s*/, "").trim();
      if (heading && name === id) {
        name = heading;
        continue;
      }
    }
    const modelMatch = line.match(/^model\s*:\s*(.+)$/i);
    if (modelMatch) {
      model = modelMatch[1].trim();
      continue;
    }
    const toolsMatch = line.match(/^tools\s*:\s*(.+)$/i);
    if (toolsMatch) {
      policy.tools = parseListField(toolsMatch[1]);
      continue;
    }
    const writeMatch = line.match(/^(?:writable_paths|writablePaths)\s*:\s*(.+)$/i);
    if (writeMatch) {
      policy.writablePaths = parseListField(writeMatch[1]);
      continue;
    }
    const readMatch = line.match(/^(?:readable_paths|readablePaths)\s*:\s*(.+)$/i);
    if (readMatch) {
      policy.readablePaths = parseListField(readMatch[1]);
      continue;
    }
    const termMatch = line.match(/^(?:terminal_allowlist|terminalAllowlist)\s*:\s*(.+)$/i);
    if (termMatch) {
      policy.terminalAllowlist = parseListField(termMatch[1]);
      continue;
    }
    const descMatch = line.match(/^description\s*:\s*(.+)$/i);
    if (descMatch && !description) {
      description = descMatch[1].trim();
      continue;
    }
    if (!description && !line.startsWith("---") && !line.startsWith("<!--")) {
      description = line.replace(/^[-*]\s+/, "");
    }
  }
  if (description.length > 90) description = description.slice(0, 87) + "...";
  const hasPolicy = Boolean(policy.tools || policy.writablePaths || policy.readablePaths || policy.terminalAllowlist);
  return { id, name, description, ...model ? { model } : {}, ...hasPolicy ? { policy } : {}, filePath };
}

// src/personas/personas.ts
var PERSONAS_REL = [".studio_companion", "config", "personas"];
function getPersonasDirUri() {
  const root = vscode36.workspace.workspaceFolders?.[0]?.uri;
  return root ? vscode36.Uri.joinPath(root, ...PERSONAS_REL) : null;
}
function isPersonaFileUri(uri) {
  const dir = getPersonasDirUri();
  if (!dir) return false;
  const rel = path19.relative(dir.fsPath, uri.fsPath);
  return Boolean(rel) && !rel.startsWith("..") && !path19.isAbsolute(rel) && rel.toLowerCase().endsWith(".md");
}
async function ensurePersonasDir() {
  const dirUri = getPersonasDirUri();
  if (!dirUri) return null;
  try {
    let exists = false;
    try {
      await vscode36.workspace.fs.stat(dirUri);
      exists = true;
    } catch {
      exists = false;
    }
    if (!exists) {
      await vscode36.workspace.fs.createDirectory(dirUri);
    }
    for (const [filename, content] of Object.entries(STARTER_PERSONAS)) {
      const fileUri = vscode36.Uri.joinPath(dirUri, filename);
      try {
        await vscode36.workspace.fs.stat(fileUri);
      } catch {
        await vscode36.workspace.fs.writeFile(fileUri, Buffer.from(content, "utf8"));
      }
    }
    return dirUri;
  } catch (err) {
    logWarn("Personas", "Failed ensuring .studio_companion/config/personas directory", err);
    return null;
  }
}
async function listPersonas() {
  const dirUri = await ensurePersonasDir();
  if (!dirUri) return [];
  const dirPath = dirUri.fsPath;
  try {
    const entries = await fs17.promises.readdir(dirPath, { withFileTypes: true });
    const personas = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".md")) continue;
      const id = entry.name.slice(0, -3).trim();
      if (!id) continue;
      const fullPath = path19.join(dirPath, entry.name);
      try {
        personas.push(parsePersonaMetadata(id, await fs17.promises.readFile(fullPath, "utf8"), fullPath));
      } catch {
        personas.push({ id, name: id, description: "", filePath: fullPath });
      }
    }
    return personas.sort((a, b) => a.id.localeCompare(b.id));
  } catch (err) {
    logWarn("Personas", "Failed listing personas", err);
    return [];
  }
}
async function getPersonaById(personaId) {
  const personas = await listPersonas();
  const found = personas.find((p) => p.id.toLowerCase() === personaId.toLowerCase());
  if (!found) return null;
  try {
    const prompt = (await fs17.promises.readFile(found.filePath, "utf8")).trim();
    return { id: found.id, name: found.name, prompt, model: found.model, policy: found.policy };
  } catch {
    return null;
  }
}
async function resolvePersonaFromPrompt(text, stickyPersonaId) {
  const personas = await listPersonas();
  if (personas.length === 0) return { persona: null, cleanedText: text };
  const hashRe = /(?:^|\s)#([^\s#]+)/g;
  const matched = [];
  const seen = /* @__PURE__ */ new Set();
  let match;
  while ((match = hashRe.exec(text)) !== null) {
    const found = personas.find((p) => p.id.toLowerCase() === match[1].toLowerCase());
    if (found && !seen.has(found.id)) {
      seen.add(found.id);
      matched.push({ info: found, token: match[1] });
    }
  }
  if (matched.length === 0 && stickyPersonaId) {
    const sticky = personas.find((p) => p.id.toLowerCase() === stickyPersonaId.toLowerCase());
    if (sticky) matched.push({ info: sticky, token: "" });
  }
  if (matched.length === 0) return { persona: null, cleanedText: text };
  try {
    const loaded = [];
    let cleaned = text;
    for (const m of matched) {
      const prompt = (await fs17.promises.readFile(m.info.filePath, "utf8")).trim();
      if (!prompt) continue;
      loaded.push({ info: m.info, prompt });
      if (m.token) {
        const esc = m.token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        cleaned = cleaned.replace(new RegExp(`(^|\\s)#${esc}(?=\\s|$)`, "i"), "$1").replace(/ {2,}/g, " ").trim();
      }
    }
    if (loaded.length === 0) return { persona: null, cleanedText: text };
    if (loaded.length === 1) {
      const s = loaded[0];
      return {
        persona: { id: s.info.id, name: s.info.name, prompt: s.prompt, model: s.info.model, policy: s.info.policy },
        cleanedText: cleaned || text
      };
    }
    return {
      persona: {
        id: loaded.map((x) => x.info.id).join("+"),
        name: loaded.map((x) => x.info.name).join(" + "),
        prompt: loaded.map((x) => `## Persona: #${x.info.id} (${x.info.name})
${x.prompt}`).join("\n\n"),
        model: loaded.find((x) => x.info.model)?.info.model,
        policy: loaded[0].info.policy
      },
      cleanedText: cleaned || text
    };
  } catch (err) {
    logWarn("Personas", "Failed reading persona(s)", err);
    return { persona: null, cleanedText: text };
  }
}

// src/pipelines/pipelines.ts
var vscode37 = __toESM(require("vscode"));
var fs18 = __toESM(require("fs"));
var path20 = __toESM(require("path"));
init_logger();

// src/pipelines/pipelineTypes.ts
var STARTER_PIPELINES = {
  "tdd-strict.json": {
    id: "tdd-strict",
    name: "TDD Strict",
    description: "Write failing tests in a test-only sandbox first, then implement in src/ until tests pass.",
    stages: [
      {
        id: "write-tests",
        name: "Write Failing Tests",
        persona: "unit_tester",
        modelTier: "primary",
        prompt: "Write failing unit tests for this request (do not edit src/):\n\n{{request}}",
        sandbox: {
          writablePaths: ["tests/**", "test/**", "src/test/**", "**/*.test.*", "**/*.spec.*"],
          terminalAllowlist: ["npm test", "npx vitest", "npx jest", "pytest", "cargo test", "go test"],
          maxSteps: 10
        },
        gate: "none",
        onFailure: "stop"
      },
      {
        id: "implement",
        name: "Implement & Pass Tests",
        modelTier: "primary",
        prompt: "Implement the code to satisfy the failing tests and run tests to verify.\n\nRequest:\n{{request}}\n\nTest Stage Notes:\n{{prev_output}}",
        sandbox: {
          writablePaths: ["src/**", "lib/**", "app/**"],
          maxSteps: 16
        },
        onFailure: "loop_prev",
        maxRetries: 2
      }
    ]
  },
  "security-audit.json": {
    id: "security-audit",
    name: "Security Audit",
    description: "Read-only security review with terminal disabled and strict file-read scope.",
    stages: [
      {
        id: "audit",
        name: "Read-Only Security Audit",
        modelTier: "primary",
        prompt: "Perform a thorough read-only security audit for:\n\n{{request}}\n\nList concrete vulnerabilities, file paths, line ranges, and remediations.",
        sandbox: {
          readOnly: true,
          allowTerminal: false,
          maxSteps: 10
        },
        gate: "none",
        onFailure: "stop"
      }
    ]
  },
  "review-and-fix.json": {
    id: "review-and-fix",
    name: "Review & Fix (Gated)",
    description: "Read-only review stage -> human approval gate -> targeted fix & test verification.",
    stages: [
      {
        id: "review",
        name: "Code Review",
        persona: "architect",
        modelTier: "primary",
        prompt: "Inspect the codebase and produce a concise fix plan for:\n\n{{request}}",
        sandbox: { readOnly: true, allowTerminal: false, maxSteps: 8 },
        gate: "approval",
        onFailure: "stop"
      },
      {
        id: "apply-fix",
        name: "Apply Fix & Verify",
        modelTier: "primary",
        prompt: "Apply the approved fix plan and run tests/build checks.\n\nRequest:\n{{request}}\n\nApproved Plan:\n{{prev_output}}",
        sandbox: { maxSteps: 14 },
        onFailure: "retry",
        maxRetries: 2
      }
    ]
  }
};

// src/pipelines/pipelines.ts
init_workspaceRoot();
var PIPELINES_REL = [".studio_companion", "config", "pipelines"];
function getPipelinesDirUri() {
  const root = getActiveWorkspaceRootUri();
  return root ? vscode37.Uri.joinPath(root, ...PIPELINES_REL) : null;
}
function isPipelineFileUri(uri) {
  const dir = getPipelinesDirUri();
  if (!dir) return false;
  const rel = path20.relative(dir.fsPath, uri.fsPath);
  return Boolean(rel) && !rel.startsWith("..") && !path20.isAbsolute(rel) && rel.toLowerCase().endsWith(".json");
}
async function ensurePipelinesDir() {
  const dirUri = getPipelinesDirUri();
  if (!dirUri) return null;
  try {
    await vscode37.workspace.fs.createDirectory(dirUri);
    for (const [filename, def] of Object.entries(STARTER_PIPELINES)) {
      const fileUri = vscode37.Uri.joinPath(dirUri, filename);
      try {
        await vscode37.workspace.fs.stat(fileUri);
      } catch {
        await vscode37.workspace.fs.writeFile(fileUri, Buffer.from(JSON.stringify(def, null, 2) + "\n", "utf8"));
      }
    }
    return dirUri;
  } catch (err) {
    logWarn("Pipelines", "Failed ensuring .studio_companion/config/pipelines directory", err);
    return null;
  }
}
function parsePipelineFile(id, raw) {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.stages) || parsed.stages.length === 0) return null;
    return {
      id: String(parsed.id || id).trim(),
      name: String(parsed.name || id).trim(),
      description: String(parsed.description || "").trim(),
      stages: parsed.stages.map((s, idx) => ({
        id: String(s.id || `stage_${idx + 1}`).trim(),
        name: String(s.name || `Stage ${idx + 1}`).trim(),
        persona: s.persona ? String(s.persona).trim() : void 0,
        modelTier: s.modelTier === "fast" ? "fast" : "primary",
        prompt: String(s.prompt || "{{request}}"),
        sandbox: s.sandbox,
        gate: s.gate === "approval" ? "approval" : "none",
        onFailure: s.onFailure === "retry" || s.onFailure === "loop_prev" ? s.onFailure : "stop",
        maxRetries: typeof s.maxRetries === "number" ? Math.max(0, Math.min(5, Math.floor(s.maxRetries))) : 1
      }))
    };
  } catch {
    return null;
  }
}
async function listPipelines() {
  const dirUri = await ensurePipelinesDir();
  if (!dirUri) return [];
  try {
    const entries = await fs18.promises.readdir(dirUri.fsPath, { withFileTypes: true });
    const out = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".json")) continue;
      const id = entry.name.slice(0, -5).trim();
      const fullPath = path20.join(dirUri.fsPath, entry.name);
      const raw = await fs18.promises.readFile(fullPath, "utf8").catch(() => "");
      const def = parsePipelineFile(id, raw);
      if (!def) continue;
      out.push({ id: def.id, name: def.name, description: def.description, stageCount: def.stages.length, filePath: fullPath });
    }
    return out.sort((a, b) => a.id.localeCompare(b.id));
  } catch (err) {
    logWarn("Pipelines", "Failed listing pipelines", err);
    return [];
  }
}
async function getPipelineById(pipelineId) {
  const dirUri = await ensurePipelinesDir();
  if (!dirUri) return null;
  const entries = await fs18.promises.readdir(dirUri.fsPath, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".json")) continue;
    const fileId = entry.name.slice(0, -5).trim();
    const raw = await fs18.promises.readFile(path20.join(dirUri.fsPath, entry.name), "utf8").catch(() => "");
    const def = parsePipelineFile(fileId, raw);
    if (def && (def.id.toLowerCase() === pipelineId.toLowerCase() || fileId.toLowerCase() === pipelineId.toLowerCase())) {
      return def;
    }
  }
  return null;
}

// src/ui/workspace/workspaceEvents.ts
init_ruleset();
init_scratchpad();
init_logger();
function registerWorkspaceWatchers(opts) {
  const emitTheme = async () => {
    const cfg = await readThemeConfig();
    opts.post({ type: "themeChanged", theme: cfg.theme, fontFamily: cfg.fontFamily, overrides: cfg.overrides });
  };
  let personaTimer = null;
  const scheduleEmitPersonas = () => {
    if (personaTimer) clearTimeout(personaTimer);
    personaTimer = setTimeout(() => {
      personaTimer = null;
      void emitPersonaList(opts.post);
    }, 350);
  };
  const personaWatcher = vscode38.workspace.createFileSystemWatcher("**/.studio_companion/config/personas/*.md");
  personaWatcher.onDidCreate(scheduleEmitPersonas);
  personaWatcher.onDidDelete(scheduleEmitPersonas);
  personaWatcher.onDidChange(scheduleEmitPersonas);
  let pipelineTimer = null;
  const scheduleEmitPipelines = () => {
    if (pipelineTimer) clearTimeout(pipelineTimer);
    pipelineTimer = setTimeout(() => {
      pipelineTimer = null;
      void emitPipelineList(opts.post);
    }, 350);
  };
  const pipelineWatcher = vscode38.workspace.createFileSystemWatcher("**/.studio_companion/config/pipelines/*.json");
  pipelineWatcher.onDidCreate(scheduleEmitPipelines);
  pipelineWatcher.onDidDelete(scheduleEmitPipelines);
  pipelineWatcher.onDidChange(scheduleEmitPipelines);
  const configWatcher = vscode38.workspace.createFileSystemWatcher("**/.studio_companion/config/*.json");
  configWatcher.onDidChange(() => void emitTheme());
  return [
    (() => {
      let editorTimer = null;
      return vscode38.window.onDidChangeActiveTextEditor(() => {
        if (editorTimer) clearTimeout(editorTimer);
        editorTimer = setTimeout(() => {
          editorTimer = null;
          opts.onSyncActiveFile();
        }, 150);
      });
    })(),
    vscode38.workspace.onDidSaveTextDocument(async (doc) => {
      const cfgUri = getContextConfigUri();
      if (cfgUri && doc.uri.toString() === cfgUri.toString()) {
        await opts.onReloadContextConfig();
        ensureTerminalConfig();
        opts.onEmitContextUsage();
      }
      const rulesetUri = getRulesetUri();
      const modelId = opts.getSelectedModelId();
      if (rulesetUri && doc.uri.toString() === rulesetUri.toString() && modelId) {
        opts.post({ type: "agentStatus", status: "Distilling ruleset.md into guidance.md...", phase: "GUIDANCE" });
        await generateGuidanceFromRuleset(opts.client, modelId);
        opts.post({ type: "agentStatus", status: "", phase: "" });
        vscode38.window.showInformationMessage("Studio Companion: Updated .studio_companion/scratch_pad/guidance.md from ruleset.md.");
      }
      if (isPersonaFileUri(doc.uri)) {
        void emitPersonaList(opts.post);
        void emitTheme();
      }
      if (isPipelineFileUri(doc.uri)) {
        void emitPipelineList(opts.post);
      }
      const themeUri = getThemeConfigUri();
      if (themeUri && doc.uri.toString() === themeUri.toString()) void emitTheme();
    }),
    personaWatcher,
    pipelineWatcher,
    configWatcher
  ];
}
var cachedFiles = [];
var cachedFilesAt = 0;
async function emitWorkspaceFileList(post) {
  try {
    const now = Date.now();
    if (cachedFiles.length > 0 && now - cachedFilesAt < 1e4) {
      post({ type: "workspaceFiles", files: cachedFiles });
      return;
    }
    const uris = await vscode38.workspace.findFiles("**/*", "**/{node_modules,.git,dist,__pycache__,.venv}/**", 500);
    cachedFiles = uris.map((u) => vscode38.workspace.asRelativePath(u, false)).sort((a, b) => a.localeCompare(b));
    cachedFilesAt = now;
    post({ type: "workspaceFiles", files: cachedFiles });
  } catch (err) {
    logWarn("WorkspaceFiles", "Failed listing workspace files", err);
  }
}
async function emitPersonaList(post) {
  try {
    const personas = await listPersonas();
    post({ type: "personas", personas: personas.map((p) => ({ id: p.id, name: p.name, description: p.description })) });
  } catch (err) {
    logWarn("Personas", "Failed emitting personas", err);
  }
}
async function emitPipelineList(post) {
  try {
    const pipelines = await listPipelines();
    post({ type: "pipelines", pipelines: pipelines.map((p) => ({ id: p.id, name: p.name, description: p.description, stageCount: p.stageCount })) });
  } catch (err) {
    logWarn("Pipelines", "Failed emitting pipelines", err);
  }
}
async function openWorkspaceFilePath(relPath) {
  if (!relPath) return;
  try {
    const doc = await vscode38.workspace.openTextDocument(resolveWorkspaceUri(relPath));
    await vscode38.window.showTextDocument(doc, { preview: false });
  } catch (err) {
    vscode38.window.showErrorMessage(`Could not open ${relPath}: ${err}`);
  }
}
async function openHandoffDoc() {
  try {
    const doc = await vscode38.workspace.openTextDocument(getScratchFileUri("handoff.md"));
    await vscode38.window.showTextDocument(doc, { preview: false });
  } catch (err) {
    vscode38.window.showErrorMessage(`Could not open handoff.md: ${err}`);
  }
}
async function insertCodeInEditor(code) {
  const editor = vscode38.window.activeTextEditor;
  if (!editor) {
    vscode38.window.showInformationMessage("Open an editor to insert code.");
    return;
  }
  await editor.edit((b) => b.replace(editor.selection, code));
}
async function toggleMicRecording(micRecorder, post) {
  if (!micRecorder.isRecording()) {
    try {
      await micRecorder.start();
      post({ type: "micState", state: "recording" });
    } catch (err) {
      post({ type: "micState", state: "idle" });
      failLoudly("STT", "Could not start microphone recording", err, { postToWebview: post });
    }
    return;
  }
  post({ type: "micState", state: "transcribing" });
  try {
    const text = await micRecorder.stopAndTranscribe();
    post(text ? { type: "sttTranscript", text } : { type: "info", message: "No speech detected." });
  } catch (err) {
    failLoudly("STT", "Speech-to-text failed", err, { postToWebview: post });
  } finally {
    post({ type: "micState", state: "idle" });
  }
}

// src/ui/controllers/providerHosts.ts
init_logger();
init_scratchpad();

// src/ui/runners/expressRunner.ts
var vscode40 = __toESM(require("vscode"));

// src/engine/modes/express/express.ts
init_scratchpad();

// src/engine/modes/express/expressTypes.ts
function parsePlannerJson(raw) {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const cleaned = withoutThink.replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  const candidate = jsonMatch ? jsonMatch[0] : cleaned;
  try {
    const obj = JSON.parse(candidate);
    const tasks = Array.isArray(obj.tasks) ? obj.tasks.map(String).filter(Boolean) : [];
    const assumptions = Array.isArray(obj.assumptions) ? obj.assumptions.map(String).map((s) => s.trim()).filter(Boolean) : [];
    return {
      can_proceed: obj.can_proceed !== false,
      blocker_reason: String(obj.blocker_reason || ""),
      user_outcome: String(obj.user_outcome || "Complete the requested modular implementation."),
      assumptions,
      goal_md: String(obj.goal_md || "# Goal\nComplete the requested task."),
      user_given_context_md: String(obj.user_given_context_md || "# User Preferences\nNone specified."),
      tasks: tasks.length > 0 ? tasks : ["Implement the requested change and verify diagnostics."],
      extracted_entities_md: String(obj.extracted_entities_md || "# Extracted Entities\n"),
      relations_md: String(obj.relations_md || "# Module Relations\n")
    };
  } catch {
    return {
      can_proceed: true,
      blocker_reason: "",
      user_outcome: "Complete the requested task in modular steps.",
      assumptions: [],
      goal_md: "# Goal\nComplete the requested task.",
      user_given_context_md: "# User Preferences\nNone specified.",
      tasks: ["Inspect relevant files and implement the requested change."],
      extracted_entities_md: "# Extracted Entities\n",
      relations_md: "# Module Relations\n"
    };
  }
}

// src/engine/modes/express/expressPlanner.ts
init_methodology();
init_context();
init_ruleset();
init_scratchpad();
async function runExpressPlanner(client, modelId, contextLength, userPrompt, attachedContext, signal, onStatus, methodology = "standard", discoveryContext = "", persona) {
  onStatus("Inspecting workspace & context budget...", "PLANNING");
  const fileListRes = await executeTool("list_files", { glob: "**/*", limit: 80 });
  const diagRes = await executeTool("get_diagnostics", {});
  const promptTokens = estimateTextTokens(userPrompt + attachedContext + fileListRes.output);
  if (contextLength && promptTokens > contextLength * 0.65) {
    return {
      canProceed: false,
      blockerReason: `Input + workspace context (~${promptTokens} tokens) already exceeds 65% of the active model's ${contextLength}-token context window. Please split this task into smaller parts manually.`,
      userOutcome: "",
      methodology,
      assumptions: [],
      tasks: []
    };
  }
  const ctxNote = contextLength ? `Active LM Studio model context window: ${contextLength} tokens.` : "Active LM Studio model context window: unknown (keep each task ultra-small and modular).";
  const guidance = readGuidanceTextSync();
  const plannerMessages = [
    {
      role: "system",
      content: [
        "You are the Express Planning Agent for Studio Companion.",
        persona ? `=== ACTIVE PERSONA (#${persona.id} \xB7 ${persona.name}) ===
${persona.prompt}` : "",
        ctxNote,
        getMethodologyPromptNote(methodology),
        guidance ? `Project Guidance:
${guidance}` : "",
        "Break the user request into small, modular, single-context-window tasks that a fresh worker agent can execute one at a time.",
        "Ground every task ONLY in the Workspace Files shown below. NEVER assume files/models/tests exist if not listed; if target files do not exist yet, the FIRST task(s) must create them with create_file.",
        'Be CONCISE: keep "user_outcome" to 1-2 short sentences, and keep each task in "tasks" to one short line naming exact file(s).',
        'Include an "assumptions" array listing ALL assumptions, methodology constraints, and workspace/user inputs being taken in.',
        'If the task is too massive or vague to fit into small modular steps without risking context overflow, set "can_proceed": false and explain how to split it.',
        'Return ONLY valid JSON: { "can_proceed": true, "blocker_reason": "", "user_outcome": "...", "assumptions": [...], "goal_md": "...", "user_given_context_md": "...", "tasks": [...], "extracted_entities_md": "...", "relations_md": "..." }'
      ].filter(Boolean).join("\n")
    },
    {
      role: "user",
      content: [
        `User Request: ${userPrompt}`,
        "",
        getWorkspaceSummary(),
        "",
        `Workspace Files (sample):
${fileListRes.output.slice(0, 3e3)}`,
        "",
        `Current Diagnostics:
${diagRes.output.slice(0, 1e3)}`,
        `Methodology: ${getMethodologyLabel(methodology)}`,
        discoveryContext ? `
Interactive User Alignment:
${discoveryContext.slice(0, 2500)}` : "",
        attachedContext ? `
Attached Context:
${attachedContext.slice(0, 4e3)}` : ""
      ].filter(Boolean).join("\n")
    }
  ];
  onStatus("Designing concise modular plan...", "PLANNING");
  const raw = await client.completeOnce(modelId, plannerMessages, signal);
  const parsed = parsePlannerJson(raw);
  if (!parsed.can_proceed) {
    return {
      canProceed: false,
      blockerReason: parsed.blocker_reason || "Task is too large for the current context window. Please split it into smaller requests.",
      userOutcome: "",
      methodology,
      assumptions: [],
      tasks: []
    };
  }
  const handoffMd = ["# Express Handoff Plan", "", "## What You Will Be Able To Do", parsed.user_outcome, "", "## Modular Tasks", ...parsed.tasks.map((t) => `- [ ] ${t}`), ""].join("\n");
  await writeScratchFile("goal.md", parsed.goal_md);
  await writeScratchFile("user_given_context.md", discoveryContext ? `${discoveryContext.trim()}

${parsed.user_given_context_md}` : parsed.user_given_context_md);
  await writeScratchFile("handoff.md", handoffMd);
  await writeScratchFile("extracted_entities.md", parsed.extracted_entities_md);
  await writeScratchFile("relations.md", parsed.relations_md);
  await writeScratchFile("problem_faced.md", "# Problems Faced & Solutions\n");
  return { canProceed: true, userOutcome: parsed.user_outcome, methodology, assumptions: parsed.assumptions, tasks: parseHandoffTasks(handoffMd) };
}
async function refineExpressPlan(client, modelId, userFeedback, signal, onStatus, methodology = "standard") {
  onStatus?.("Updating plan with your feedback...", "PLANNING");
  const [goal, prefs, handoff] = await Promise.all([
    readScratchFile("goal.md"),
    readScratchFile("user_given_context.md"),
    readScratchFile("handoff.md")
  ]);
  const raw = await client.completeOnce(modelId, [
    {
      role: "system",
      content: [
        "Update and expand the Express plan based on the user feedback. Keep tasks small, modular, and single-context-window.",
        'Be CONCISE: "user_outcome" must be 1-2 short sentences, and each task must be one short line naming target file(s).',
        'Return ONLY valid JSON: { "user_outcome": "...", "goal_md": "...", "user_given_context_md": "...", "tasks": ["..."] }'
      ].join("\n")
    },
    { role: "user", content: `Current Goal:
${goal}

Current Preferences:
${prefs}

Current Handoff:
${handoff}

User Edit Request:
${userFeedback}` }
  ], signal);
  const parsed = parsePlannerJson(raw);
  const handoffMd = ["# Express Handoff Plan", "", "## What You Will Be Able To Do", parsed.user_outcome, "", "## Modular Tasks", ...parsed.tasks.map((t) => `- [ ] ${t}`), ""].join("\n");
  if (parsed.goal_md) await writeScratchFile("goal.md", parsed.goal_md);
  if (parsed.user_given_context_md) await writeScratchFile("user_given_context.md", parsed.user_given_context_md);
  await writeScratchFile("handoff.md", handoffMd);
  return { canProceed: true, userOutcome: parsed.user_outcome, methodology, assumptions: parsed.assumptions, tasks: parseHandoffTasks(handoffMd) };
}
async function summarizeExpressCompletion(client, modelId, touchedFiles, signal) {
  const [goal, handoff] = await Promise.all([readScratchFile("goal.md"), readScratchFile("handoff.md")]);
  try {
    return await client.completeOnce(modelId, [
      {
        role: "system",
        content: [
          "Summarize the completed Express run concisely in Markdown.",
          "Include two short sections: 1. **What Was Done** (2-4 concise bullets) 2. **How to Run / See It** (exact command or file to open).",
          "Keep it brief, accurate, and grounded only in the provided handoff and touched files."
        ].join("\n")
      },
      { role: "user", content: `Goal:
${goal.slice(0, 1e3)}

Handoff:
${handoff.slice(0, 2e3)}

Touched Files:
${touchedFiles.join("\n") || "(none)"}` }
    ], signal);
  } catch {
    return ["### What Was Done", ...touchedFiles.map((f) => `- Updated \`${f}\``), "", "### How to Run / See It", "Open the updated files in VS Code or run your project build/test command."].join("\n");
  }
}

// src/engine/modes/express/express.ts
async function runExpressWorkerLoop(client, diffProvider, modelId, signal, callbacks, methodology = "standard", persona) {
  let handoff = await readScratchFile("handoff.md");
  let tasks = parseHandoffTasks(handoff);
  const totalTasks = tasks.length;
  let completedCount = tasks.filter((t) => t.done).length;
  const initialGoal = await readScratchFile("goal.md");
  const branchName = await createExpressBranch(initialGoal.replace(/^#.*$/gm, "").trim() || "run");
  let commitCount = 0;
  if (branchName) {
    callbacks.onStatus(`Created Express git branch: ${branchName}`, "GIT");
  }
  while (true) {
    if (signal.aborted) return { completed: completedCount, total: totalTasks, stoppedEarly: true, branchName, commitCount };
    handoff = await readScratchFile("handoff.md");
    tasks = parseHandoffTasks(handoff);
    const nextTask = tasks.find((t) => !t.done);
    if (!nextTask) break;
    let taskSucceeded = false;
    let attempt = 0;
    let userGuidance = "";
    while (!taskSucceeded && !signal.aborted) {
      attempt++;
      callbacks.onClearContext(`Starting Task ${nextTask.index + 1}/${totalTasks} (Attempt ${attempt}/3)`);
      callbacks.onProgress({ taskIndex: nextTask.index, totalTasks, title: nextTask.title, attempt });
      const goal = await readScratchFile("goal.md");
      const userCtx = await readScratchFile("user_given_context.md");
      const problemsSlice = attempt > 1 || userGuidance ? await getRecentProblemsSlice(1400) : "";
      const workerPrompt = [
        "You are an Express Worker executing ONE modular task in a fresh context window.",
        "You have full autonomous tools. Read existing target files if present, or create missing files immediately with create_file without repeating list_files. Never ask the user to create files or list Next Steps for User.",
        "If you need symbol/relationship details, read .studio_companion/scratch_pad/extracted_entities.md or relations.md on demand.",
        "",
        `=== GOAL ===
${goal.slice(0, 1200)}`,
        userCtx ? `
=== USER CONTEXT & PREFERENCES ===
${userCtx.slice(0, 1e3)}` : "",
        `
=== CURRENT TASK (${nextTask.index + 1}/${totalTasks}) ===
${nextTask.title}`,
        problemsSlice ? `
=== RECENT PROBLEMS & FIXES ===
${problemsSlice}` : "",
        userGuidance ? `
=== USER GUIDANCE FOR RETRY ===
${userGuidance}` : ""
      ].filter(Boolean).join("\n");
      try {
        await runAgentLoop(
          client,
          diffProvider,
          modelId,
          "auto",
          [{ role: "user", content: workerPrompt }],
          signal,
          {
            onStatus: (s) => callbacks.onStatus(s, `TASK ${nextTask.index + 1}/${totalTasks}`),
            onReasoning: callbacks.onReasoning,
            onToken: callbacks.onToken,
            onAssistantTurnEnd: callbacks.onAssistantTurnEnd,
            onToolStart: callbacks.onToolStart,
            onToolFinish: callbacks.onToolFinish,
            onSnapshots: callbacks.onSnapshots,
            onUsage: () => {
            },
            requestApproval: callbacks.requestApproval,
            requestEscalation: callbacks.requestEscalation,
            consumeSteeringMessages: callbacks.consumeSteeringMessages,
            registerSteerInterrupt: callbacks.registerSteerInterrupt
          },
          methodology,
          persona
        );
        await markHandoffTaskDone(nextTask.index, `Done on attempt ${attempt}`);
        if (branchName) {
          const committed = await commitExpressHandoff(`chore(express): step ${nextTask.index + 1}/${totalTasks} - ${nextTask.title.slice(0, 60)}`);
          if (committed) commitCount++;
        }
        if (attempt > 1) {
          await updateLastProblemSolution(userGuidance ? `Resolved with user guidance: ${userGuidance}` : `Resolved on retry attempt ${attempt}`);
        }
        taskSucceeded = true;
        completedCount++;
        await new Promise((r) => setTimeout(r, 250));
      } catch (err) {
        if (signal.aborted) return { completed: completedCount, total: totalTasks, stoppedEarly: true, branchName, commitCount };
        const errMsg = err instanceof Error ? err.message : String(err);
        await appendProblemFaced({ taskTitle: nextTask.title, attempt, problem: errMsg });
        if (attempt >= 3) {
          callbacks.onStatus("Escalated to user after 3 failed attempts.", "ESCALATED");
          const decision = await callbacks.requestEscalation({ taskTitle: nextTask.title, error: errMsg, attempts: attempt });
          if (decision.action === "stop") return { completed: completedCount, total: totalTasks, stoppedEarly: true, branchName, commitCount };
          if (decision.action === "skip") {
            await markHandoffTaskDone(nextTask.index, "Skipped by user");
            await updateLastProblemSolution("Skipped by user");
            taskSucceeded = true;
          } else {
            attempt = 0;
            userGuidance = decision.guidance || "";
          }
        }
      }
    }
  }
  return { completed: completedCount, total: totalTasks, stoppedEarly: false, branchName, commitCount };
}

// src/ui/runners/expressRunner.ts
init_scratchpad();

// src/tools/gitSelfChanges.ts
var vscode39 = __toESM(require("vscode"));
var import_child_process6 = require("child_process");
var import_util3 = require("util");
var execFileAsync3 = (0, import_util3.promisify)(import_child_process6.execFile);
async function commitSelfChangesAndPush(touchedFiles, commitMessage, branchName) {
  const cwd = vscode39.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!cwd) {
    throw new Error("No workspace folder is open.");
  }
  if (!await isGitRepo()) {
    throw new Error("This workspace is not a git repository. Skipping git commit/push.");
  }
  const targetBranch = branchName || await getCurrentGitBranch();
  if (!targetBranch) {
    throw new Error("Could not determine the current git branch.");
  }
  const uniqueFiles = Array.from(new Set(touchedFiles.map((f) => f.trim()).filter(Boolean)));
  const committedFiles = [];
  if (uniqueFiles.length > 0) {
    const statusRes = await execFileAsync3("git", ["status", "--porcelain", "--", ...uniqueFiles], { cwd });
    if (statusRes.stdout.trim()) {
      await execFileAsync3("git", ["add", "--", ...uniqueFiles], { cwd });
      const msg = (commitMessage || "").trim() || `chore(studio-companion): update ${uniqueFiles.slice(0, 3).join(", ")}`;
      await execFileAsync3("git", ["commit", "-m", msg], { cwd });
      committedFiles.push(...uniqueFiles);
    }
  }
  const pushOut = await pushGitBranch(targetBranch);
  return {
    pushedBranch: targetBranch,
    committedFiles,
    output: pushOut
  };
}

// src/engine/loop/streamBatcher.ts
function createStreamBatcher(post, intervalMs = 16, maxChars = 64) {
  let reasoningBuf = "";
  let tokenBuf = "";
  const toolBufs = /* @__PURE__ */ new Map();
  let timer = null;
  const flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (reasoningBuf) {
      const delta = reasoningBuf;
      reasoningBuf = "";
      post({ type: "reasoningToken", delta });
    }
    if (tokenBuf) {
      const delta = tokenBuf;
      tokenBuf = "";
      post({ type: "streamToken", delta });
    }
    if (toolBufs.size > 0) {
      for (const [callId, chunk] of toolBufs.entries()) {
        if (chunk) post({ type: "toolOutput", callId, chunk });
      }
      toolBufs.clear();
    }
  };
  const bufferedSize = () => {
    let n = reasoningBuf.length + tokenBuf.length;
    for (const v of toolBufs.values()) n += v.length;
    return n;
  };
  const schedule = () => {
    if (bufferedSize() >= maxChars) {
      flush();
      return;
    }
    if (!timer) timer = setTimeout(flush, intervalMs);
  };
  return {
    pushReasoning(delta) {
      if (!delta) return;
      if (tokenBuf) flush();
      reasoningBuf += delta;
      schedule();
    },
    pushToken(delta) {
      if (!delta) return;
      if (reasoningBuf) flush();
      tokenBuf += delta;
      schedule();
    },
    pushToolOutput(callId, chunk) {
      if (!chunk) return;
      const next = (toolBufs.get(callId) || "") + chunk;
      toolBufs.set(callId, next.length > 6e3 ? next.slice(-6e3) : next);
      schedule();
    },
    flush,
    dispose: flush
  };
}

// src/ui/runners/expressRunner.ts
init_logger();

// src/ui/runners/expressPlanRunner.ts
init_methodology();
async function startOrRefineExpressPlan(host, modelId, turnModelId, rawText, effectivePrompt, attachedContext, activePersona) {
  const ac = new AbortController();
  host.setAbortController(ac);
  const turnId = `plan_${Date.now()}`;
  host.activeExpressPersona = activePersona;
  host.post({ type: "generationStart", turnId, phase: "PLANNING" });
  try {
    const discoveryContext = host.awaitingExpressPlanConfirm ? "" : await host.runInteractiveDiscoveryIfNeeded(modelId, rawText, attachedContext, ac.signal);
    const outcome = host.awaitingExpressPlanConfirm ? await refineExpressPlan(
      host.client,
      modelId,
      rawText,
      ac.signal,
      (s, phase) => host.post({ type: "agentStatus", status: s, phase }),
      host.currentMethodology
    ) : await runExpressPlanner(
      host.client,
      turnModelId,
      host.getActiveContextLength(),
      effectivePrompt,
      attachedContext,
      ac.signal,
      (s, phase) => host.post({ type: "agentStatus", status: s, phase }),
      host.currentMethodology,
      discoveryContext,
      activePersona
    );
    host.clearHistoryForExpress();
    host.emitContextUsage();
    if (!outcome.canProceed) {
      host.awaitingExpressPlanConfirm = false;
      host.post({ type: "error", message: outcome.blockerReason || "Task too large for context." });
      void host.notifyUser("warn", "Studio Companion: Task exceeds context budget\u2014please split it manually.", "Open Chat", () => host.focusChatView());
    } else {
      host.awaitingExpressPlanConfirm = true;
      host.post({
        type: "expressPlanReady",
        userOutcome: outcome.userOutcome,
        methodology: outcome.methodology,
        methodologyLabel: getMethodologyLabel(outcome.methodology),
        assumptions: outcome.assumptions,
        tasks: outcome.tasks
      });
      void host.notifyUser("info", `Studio Companion: Express plan ready (${outcome.tasks.length} steps).`, "Review Plan", () => host.focusChatView());
    }
  } catch (err) {
    if (!(err instanceof Error && err.name === "AbortError")) {
      host.post({ type: "error", message: err instanceof Error ? err.message : String(err) });
    }
  } finally {
    host.setAbortController(void 0);
    host.post({ type: "generationEnd", turnId });
  }
}

// src/ui/runners/expressRunner.ts
async function executeExpressPlan(host) {
  if (!host.selectedModelId) return;
  host.awaitingExpressPlanConfirm = false;
  host.clearHistoryForExpress();
  host.emitContextUsage();
  const turnId = `express_${Date.now()}`;
  const ac = new AbortController();
  host.setAbortController(ac);
  const batcher = createStreamBatcher(host.post, resolveClampedInt(null, vscode40.workspace.getConfiguration("studioCompanion").get("streamBatchIntervalMs"), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250));
  host.post({ type: "generationStart", turnId, phase: "EXPRESS" });
  try {
    const summary = await runExpressWorkerLoop(
      host.client,
      host.diffProvider,
      host.selectedModelId,
      ac.signal,
      {
        onStatus: (status, phase) => host.post({ type: "agentStatus", status, phase }),
        onClearContext: (reason) => {
          batcher.flush();
          host.clearHistoryForExpress();
          host.emitContextUsage();
          host.post({ type: "info", message: `Context cleared \xB7 ${reason}` });
        },
        onProgress: (info) => host.post({ type: "expressProgress", ...info }),
        onReasoning: (delta) => batcher.pushReasoning(delta),
        onToken: (delta) => batcher.pushToken(delta),
        onAssistantTurnEnd: () => {
          batcher.flush();
          host.post({ type: "assistantTurnEnd" });
        },
        onToolStart: (call, requiresApproval, previewDiff, guardrailReason, isEscalation) => {
          batcher.flush();
          host.post({ type: "toolStart", call, requiresApproval, previewDiff, guardrailReason, isEscalation });
          if (requiresApproval) {
            void host.notifyUser(
              isEscalation ? "warn" : "info",
              isEscalation ? `Studio Companion: ${guardrailReason || call.function.name} \u2014 Human approval required.` : `Studio Companion: Approve ${call.function.name} in chat to continue.`,
              "Open Chat",
              () => host.focusChatView()
            );
          }
        },
        onToolFinish: (callId, result, diff) => host.post({ type: "toolFinish", callId, result, diff }),
        requestApproval: (call) => host.requestApproval(call),
        onSnapshots: async (snapshots) => {
          await host.recordSnapshots(turnId, snapshots);
        },
        requestEscalation: (info) => host.requestEscalation(info),
        consumeSteeringMessages: () => host.consumeSteeringMessages(),
        registerSteerInterrupt: host.registerSteerInterrupt
      },
      host.currentMethodology,
      host.activeExpressPersona
    );
    const doneMsg = summary.stoppedEarly ? `Express paused (${summary.completed}/${summary.total} tasks completed).` : `Express complete (${summary.completed}/${summary.total} tasks finished).`;
    host.post({ type: "agentStatus", status: "Summarizing completed work...", phase: "SUMMARY" });
    const touchedFiles = host.getTouchedFiles();
    const finalSummary = await summarizeExpressCompletion(host.client, host.selectedModelId, touchedFiles, ac.signal);
    host.post({ type: "streamToken", delta: finalSummary });
    host.post({ type: "assistantTurnEnd" });
    void appendWorkLog({
      phase: "EXPRESS",
      action: doneMsg,
      detail: `Files: ${touchedFiles.join(", ") || "none"} \xB7 Branch: ${summary.branchName || "none"}`
    });
    if (!summary.stoppedEarly) void markLastEditedCompleted();
    host.post({ type: "turnComplete", summary: doneMsg, touchedFiles, hasGitBranch: Boolean(summary.branchName) });
    if (summary.branchName && summary.commitCount > 0) {
      host.post({ type: "expressPushReady", branchName: summary.branchName, commitCount: summary.commitCount });
    }
    void host.notifyUser("info", `Studio Companion: ${doneMsg}`, "Open Chat", () => host.focusChatView());
  } catch (err) {
    if (!(err instanceof Error && err.name === "AbortError")) {
      const msg = err instanceof Error ? err.message : String(err);
      void appendWorkLog({ phase: "ERROR", action: "Express execution failed", detail: `Error: ${msg.slice(0, 140)}` });
      failLoudly("Express", "Express execution failed", err, { postToWebview: (m) => host.post(m) });
    }
  } finally {
    batcher.dispose();
    host.setAbortController(void 0);
    host.post({ type: "generationEnd", turnId });
    host.emitContextUsage();
  }
}
async function handlePushSelfChanges(host, branchName) {
  try {
    host.post({ type: "agentStatus", status: `Pushing ${branchName || "self-made changes"} to origin...`, phase: "GIT" });
    const res = await commitSelfChangesAndPush(host.getTouchedFiles(), void 0, branchName || void 0);
    const msg = res.committedFiles.length > 0 ? `Committed ${res.committedFiles.length} self-made file(s) and pushed ${res.pushedBranch}.` : `Pushed ${res.pushedBranch} to origin.`;
    host.post({ type: "info", message: msg });
    void host.notifyUser("info", `Studio Companion: ${msg}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    host.post({ type: "error", message: `Git push failed: ${msg}` });
  }
}

// src/ui/controllers/providerContext.ts
init_turnSetup();
function createExpressHost(ctx) {
  return {
    client: ctx.client,
    diffProvider: ctx.diffProvider,
    selectedModelId: ctx.modelsCtrl.selectedModelId,
    setMode: (mode) => {
      ctx.setMode(mode);
      ctx.post({ type: "initMode", mode, methodology: ctx.getMethodology() });
    },
    currentMethodology: ctx.getMethodology(),
    get awaitingExpressPlanConfirm() {
      return ctx.getAwaitingExpressPlanConfirm();
    },
    set awaitingExpressPlanConfirm(val) {
      ctx.setAwaitingExpressPlanConfirm(val);
    },
    get activeExpressPersona() {
      return ctx.getActiveExpressPersona();
    },
    set activeExpressPersona(val) {
      ctx.setActiveExpressPersona(val);
    },
    getActiveContextLength: () => ctx.modelsCtrl.getActiveContextLength(),
    clearHistoryForExpress: () => {
      ctx.sessionCtrl.history = [];
      ctx.sessionCtrl.lastPromptTokens = null;
    },
    setAbortController: (ac) => ctx.setAbortController(ac),
    getTouchedFiles: () => ctx.sessionCtrl.changedFiles.getKeys(),
    recordSnapshots: (turnId, snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, ctx.getMode()),
    requestApproval: (call) => new Promise((r) => ctx.pendingApprovals.set(call.id, r)),
    requestEscalation: (info) => new Promise((r) => {
      ctx.setPendingEscalation(r);
      ctx.post({ type: "expressEscalation", ...info });
    }),
    consumeSteeringMessages: () => ctx.steeringQueue.splice(0, ctx.steeringQueue.length),
    registerSteerInterrupt: (fn) => ctx.setSteerInterrupt?.(fn),
    runInteractiveDiscoveryIfNeeded: (m, t, c, sig) => runMethodologyDiscoveryStep({
      client: ctx.client,
      modelId: m,
      methodology: ctx.getMethodology(),
      userPrompt: t,
      attachedContext: c,
      signal: sig,
      post: ctx.post,
      notifyUser: ctx.notifyUser,
      focusChatView: ctx.focusChatView,
      awaitDoubtAnswer: (s) => new Promise((resolve5, reject) => {
        const onAbort = () => {
          ctx.setPendingDoubt(void 0);
          const e = new Error("Aborted");
          e.name = "AbortError";
          reject(e);
        };
        if (s.aborted) {
          onAbort();
          return;
        }
        s.addEventListener("abort", onAbort, { once: true });
        ctx.setPendingDoubt((ans) => {
          s.removeEventListener("abort", onAbort);
          resolve5(ans);
        });
      })
    }),
    emitContextUsage: (tps) => {
      if (typeof tps === "number") ctx.modelsCtrl.lastTokensPerSec = tps;
      ctx.emitContextUsage();
    },
    post: ctx.post,
    notifyUser: ctx.notifyUser,
    focusChatView: ctx.focusChatView
  };
}
function createSlashHost(ctx) {
  return {
    selectedModelId: ctx.modelsCtrl.selectedModelId,
    get stickyPersonaId() {
      return ctx.getStickyPersonaId();
    },
    set stickyPersonaId(v) {
      ctx.setStickyPersonaId(v);
    },
    getTouchedFiles: () => ctx.sessionCtrl.changedFiles.getKeys(),
    clearTouchedFiles: () => ctx.sessionCtrl.changedFiles.clear(),
    clearAttachments: () => ctx.attachments.clearManualAndImages(),
    resetActiveSessionView: ctx.resetSession,
    emitAttachments: () => ctx.attachments.emitAttachments(),
    emitContextUsage: ctx.emitContextUsage,
    runCompaction: ctx.runCompaction,
    runProjectRead: async () => {
      try {
        const res = await runProjectRead(ctx.client, ctx.modelsCtrl.selectedModelId, (status) => {
          ctx.post({ type: "agentStatus", status, phase: "PROJECT_READ" });
        });
        ctx.post({ type: "info", message: `project_pad updated: ${res.totalFiles} file(s) indexed (${res.updatedFiles} refreshed) across ${res.padFiles} pad file(s).` });
      } catch (err) {
        ctx.post({ type: "error", message: `project_read failed: ${err instanceof Error ? err.message : String(err)}` });
      } finally {
        ctx.post({ type: "agentStatus", status: "", phase: "" });
      }
    },
    exportChatMarkdown: () => Promise.resolve().then(() => (init_turnSetup(), turnSetup_exports)).then((m) => m.exportChatTranscript(ctx.sessionCtrl.uiMessages, ctx.post)),
    persistCurrentSession: ctx.persistSession,
    post: ctx.post,
    notifyInfo: (msg) => void ctx.notifyUser("info", msg)
  };
}

// src/ui/controllers/providerHosts.ts
function createRouterHost(ctx, onReady) {
  return {
    onReady,
    setMode: (m) => {
      ctx.setMode(m);
      ctx.emitContextUsage();
      ctx.sessionCtrl.emitChangedFiles(m);
      if (ctx.sessionCtrl.currentSessionId) void ctx.persistSession();
    },
    setMethodology: (m) => {
      ctx.setMethodology(m);
      ctx.emitContextUsage();
      if (ctx.sessionCtrl.currentSessionId) void ctx.persistSession();
    },
    selectModel: (id) => {
      ctx.modelsCtrl.selectedModelId = id;
      ctx.emitContextUsage();
      if (ctx.sessionCtrl.currentSessionId) void ctx.persistSession();
    },
    refreshModels: ctx.refreshModels,
    loadModel: (id) => ctx.modelsCtrl.loadModel(id, ctx.emitContextUsage),
    unloadModel: (id) => ctx.modelsCtrl.unloadModel(id, ctx.emitContextUsage),
    toggleActiveFile: (en) => ctx.attachments.toggleActiveFile(en),
    attachUris: (uris) => ctx.attachments.attachUris(uris),
    attachDroppedContent: (n, c) => ctx.attachments.attachDroppedContent(n, c),
    pickFiles: () => ctx.attachments.pickFiles(),
    emitWorkspaceFiles: () => emitWorkspaceFileList(ctx.post),
    emitPersonas: () => emitPersonaList(ctx.post),
    attachRelativePaths: (paths) => ctx.attachments.attachRelativePaths(paths),
    removeFile: (id) => ctx.attachments.removeFile(id),
    attachImage: (n, mt, d) => ctx.attachments.attachImage(n, mt, d),
    removeImage: (id) => ctx.attachments.removeImage(id),
    insertCode: insertCodeInEditor,
    openFile: openWorkspaceFilePath,
    openHandoff: openHandoffDoc,
    diffChangedFile: (p) => ctx.sessionCtrl.diffChangedFile(p, openWorkspaceFilePath),
    keepChangedFile: (p) => {
      ctx.sessionCtrl.changedFiles.keep(p);
      ctx.sessionCtrl.emitChangedFiles(ctx.getMode());
      void ctx.persistSession();
    },
    undoChangedFile: async (p) => {
      if (await ctx.sessionCtrl.changedFiles.undo(p)) {
        ctx.sessionCtrl.emitChangedFiles(ctx.getMode());
        void ctx.persistSession();
        ctx.post({ type: "info", message: `Reverted ${p}.` });
      }
    },
    keepAllChangedFiles: () => {
      ctx.sessionCtrl.changedFiles.clear();
      ctx.sessionCtrl.emitChangedFiles(ctx.getMode());
      void markLastEditedCompleted();
      void ctx.persistSession();
    },
    undoAllChangedFiles: async () => {
      const count = await ctx.sessionCtrl.changedFiles.undoAll();
      ctx.sessionCtrl.emitChangedFiles(ctx.getMode());
      void ctx.persistSession();
      ctx.post({ type: "info", message: `Reverted ${count} file(s).` });
    },
    approveExpressPlan: () => executeExpressPlan(createExpressHost(ctx)),
    cancelExpressPlan: () => {
      ctx.setAwaitingExpressPlanConfirm(false);
      ctx.post({ type: "info", message: "Express plan cancelled." });
    },
    pushExpressBranch: (b) => handlePushSelfChanges(createExpressHost(ctx), b),
    resolveDoubt: (ans) => {
      const fn = ctx.getPendingDoubt();
      ctx.setPendingDoubt(void 0);
      fn?.(ans);
    },
    resolveEscalation: (d) => {
      const fn = ctx.getPendingEscalation();
      ctx.setPendingEscalation(void 0);
      fn?.(d);
    },
    resolveApproval: async (callId, ok, alwaysAllow, command) => {
      if (ok && alwaysAllow && command) {
        const prefix = await allowCommandPrefix(command);
        if (prefix) ctx.post({ type: "info", message: `Always allowing "${prefix} ..." in .studio_companion/config/permissions.json.` });
      }
      const fn = ctx.pendingApprovals.get(callId);
      if (fn) {
        ctx.pendingApprovals.delete(callId);
        fn(ok);
      }
    },
    compactNow: ctx.runCompaction,
    openContextConfig: () => ctx.modelsCtrl.openContextConfig(),
    showSessions: () => ctx.sessionCtrl.showSessions({
      persist: ctx.persistSession,
      reset: ctx.resetSession,
      onSelect: async (s) => {
        ctx.getAbortController()?.abort();
        await restoreSessionScratchFiles(s.scratchPad);
        ctx.setAwaitingExpressPlanConfirm(false);
        ctx.sessionCtrl.applyLoadedSession(s, (m, meth, mod) => {
          ctx.setMode(m);
          ctx.setMethodology(meth);
          if (mod) ctx.modelsCtrl.selectedModelId = mod;
        });
        ctx.post({ type: "initMode", mode: ctx.getMode(), methodology: ctx.getMethodology() });
        ctx.post({ type: "restoreSession", session: { id: ctx.sessionCtrl.currentSessionId, title: s.title, mode: ctx.getMode(), methodology: ctx.getMethodology(), uiMessages: ctx.sessionCtrl.uiMessages } });
        if (ctx.modelsCtrl.selectedModelId) ctx.post({ type: "models", models: ctx.modelsCtrl.models, selectedModelId: ctx.modelsCtrl.selectedModelId });
        ctx.sessionCtrl.emitChangedFiles(ctx.getMode());
        ctx.emitContextUsage();
      }
    }),
    revertTurn: (id) => ctx.sessionCtrl.revertTurn(id, ctx.getMode(), ctx.getMethodology()),
    sendMessage: (msg) => ctx.handleUserMessage(String(msg.modelId || ctx.modelsCtrl.selectedModelId), msg.mode || ctx.getMode(), msg.methodology || ctx.getMethodology(), String(msg.text || ""), msg.attachment),
    steerMessage: (text) => {
      const steer = text.trim();
      if (steer.startsWith("/")) {
        ctx.post({ type: "info", message: `Slash command "${steer.split(/\s+/)[0]}" cannot run mid-turn. Stop the current turn first.` });
        return;
      }
      if (steer && ctx.getAbortController()) {
        ctx.steeringQueue.push(steer);
        ctx.sessionCtrl.uiMessages.push({ type: "user", text: `[Steering] ${steer}` });
        ctx.post({ type: "info", message: `\u26A1 Steering sent to model: "${steer.slice(0, 80)}"` });
        ctx.triggerSteerInterrupt?.();
      }
    },
    stopGeneration: () => ctx.getAbortController()?.abort(),
    clearChat: async () => {
      ctx.getAbortController()?.abort();
      await ctx.persistSession();
      ctx.setStickyPersonaId(null);
      ctx.setActiveExpressPersona(null);
      ctx.steeringQueue.length = 0;
      for (const fn of ctx.pendingApprovals.values()) fn(false);
      ctx.pendingApprovals.clear();
      ctx.setPendingDoubt(void 0);
      ctx.setPendingEscalation(void 0);
      ctx.attachments.clearManualAndImages();
      ctx.resetSession();
      ctx.attachments.emitAttachments();
      ctx.emitContextUsage();
    },
    toggleMic: () => toggleMicRecording(ctx.micRecorder, ctx.post),
    post: ctx.post,
    logWebviewError: (message, stack) => {
      logError("WebviewUI", stack ? `${message}
${stack}` : message);
      showWebviewErrorToast(message);
    }
  };
}

// src/ui/controllers/userMessagePipeline.ts
init_context();

// src/engine/routing/preprocess.ts
var GREETING_RE = /^(hi|hello|hey|hiya|yo|sup|hola|namaste|good\s+(morning|afternoon|evening|night)|thanks|thank\s+you|thx|ok|okay|cool|great|nice|awesome|got\s+it|sounds\s+good|bye|goodbye|how\s+are\s+you|who\s+are\s+you|what\s+can\s+you\s+do|whats\s+up|what's\s+up|hey\s+whats\s+up|hey\s+what's\s+up|lol|haha)[!?.]*$/i;
var TASK_VERB_RE = /\b(create|build|make|implement|write|add|update|edit|modify|change|fix|solve|patch|refactor|rewrite|delete|remove|rename|move|setup|set\s+up|init|initialize|install|migrate|generate|scaffold|convert|optimize|run|execute|test|debug|commit|push|deploy|style|design|wire|integrate|continue|resume|finish|complete|try|proceed|check|inspect|verify|read|open|list|find|search|grep|add\s+tests|write\s+tests)\b/i;
var QUESTION_START_RE = /^(what|why|how|where|when|which|who|can\s+you\s+explain|explain|tell\s+me|clarify|summarize|describe|is\s+there|are\s+there|does|do\s+we|did|check|inspect|verify|status|progress)\b/i;
var WORKSPACE_REF_RE = /((?:^|\s)@(?:problems|diff|terminal|[\w./-]+\.[a-z0-9]+)\b|(?:^|\s)\.?\.?[\/\\][\w.-]+|[\w.-]+\/[\w.-]+|\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css|sh)\b|\b(this\s+file|active\s+file|this\s+project|the\s+project|this\s+repo|workspace|codebase|scratch\s*pad|scratch_pad|project_pad|work_log|function|class|module|error|stack\s*trace|logs?|files?|game|app|rust|cargo|build|tests?)\b)/i;
var CONVERSATIONAL_RES = (reason) => ({
  intent: "conversational",
  reason,
  useTools: false,
  readOnlyTools: true,
  skipMethodologyDiscovery: true,
  skipExpressPlanner: true,
  skipTargetFolderPrompt: true,
  temperatureOverride: 0.2,
  maxTokensOverride: 512
});
function classifyUserIntent(rawText, hasAttachments = false) {
  const normalized = rawText.trim().replace(/\s+/g, " ");
  if (!normalized || GREETING_RE.test(normalized)) {
    return CONVERSATIONAL_RES("Greeting or simple conversational message");
  }
  const hasTaskVerb = TASK_VERB_RE.test(normalized);
  const hasWorkspaceRef = hasAttachments || WORKSPACE_REF_RE.test(normalized);
  const isQuestion = QUESTION_START_RE.test(normalized) || normalized.endsWith("?");
  const isHowToQuestion = /^(how\s+(do|can|to)\b|what\s+is\b|why\s+(does|is)\b|explain\b)/i.test(normalized) && !hasWorkspaceRef;
  if (!hasTaskVerb && !hasWorkspaceRef && !isQuestion && normalized.length < 160) {
    return CONVERSATIONAL_RES("Short conversational or small-talk message");
  }
  if (isHowToQuestion && !hasAttachments) {
    return {
      intent: "qa_inspect",
      reason: "General coding question (no workspace tools needed)",
      useTools: false,
      readOnlyTools: true,
      skipMethodologyDiscovery: true,
      skipExpressPlanner: true,
      skipTargetFolderPrompt: true,
      temperatureOverride: 0.2,
      maxTokensOverride: 1024
    };
  }
  if (isQuestion && !hasTaskVerb) {
    return {
      intent: "qa_inspect",
      reason: "Question or status check about code/workspace (read-only)",
      useTools: hasWorkspaceRef,
      readOnlyTools: true,
      skipMethodologyDiscovery: true,
      skipExpressPlanner: true,
      skipTargetFolderPrompt: !hasWorkspaceRef,
      temperatureOverride: 0.1
    };
  }
  return {
    intent: "task",
    reason: "Actionable coding or workspace task",
    useTools: true,
    readOnlyTools: false,
    skipMethodologyDiscovery: false,
    skipExpressPlanner: false,
    skipTargetFolderPrompt: false
  };
}

// src/engine/routing/intentRouter.ts
var ROUTER_SYSTEM_PROMPT = "Classify the user message for a coding assistant. Reply with ONLY one token: CHAT (greeting, small talk, simple general chat needing no tools or deep thinking), QA (question or explanation needing light read-only lookup), or AGENT (coding, debugging, file edits, commands, planning, or multi-step work).";
function isComplexityHint(text) {
  return text.length > 220 || /\b(architect|design|refactor|debug|race\s+condition|performance|security|memory|crash|oom|why\s+is\s+.*\s+failing|step\s+by\s+step|plan)\b/i.test(text);
}
function pickSmallModel(turnModelId, routing, fastModel, availableModels) {
  const candidate = routing.small_model || fastModel;
  if (!candidate) return turnModelId;
  if (availableModels.length === 0 || availableModels.some((m) => m.id === candidate)) return candidate;
  return turnModelId;
}
function buildRouteDecision(opts) {
  const { rawText, turnModelId, routing, fastModel, availableModels, preprocess, viaLlmRouter = false } = opts;
  const defaultTier = preprocess.intent === "conversational" ? "chat_no_think" : preprocess.intent === "qa_inspect" ? "qa_light" : "agent_deep";
  const tier = opts.tierOverride ?? defaultTier;
  const smallModelId = pickSmallModel(turnModelId, routing, fastModel, availableModels);
  const useSmallModel = routing.strategy === "separate_models" ? tier === "chat_no_think" || tier === "qa_light" && preprocess.skipTargetFolderPrompt : routing.strategy === "hybrid" ? tier === "chat_no_think" : false;
  const targetModelId = useSmallModel ? smallModelId : turnModelId;
  let reasoningEffort = routing.default_effort;
  if (tier === "chat_no_think") reasoningEffort = "none";
  else if (tier === "qa_light") reasoningEffort = isComplexityHint(rawText) ? "medium" : "low";
  else if (tier === "agent_deep") reasoningEffort = isComplexityHint(rawText) ? "high" : routing.default_effort;
  return {
    tier,
    targetModelId,
    reasoningEffort,
    reasoningControl: routing.reasoning_control,
    preprocess,
    viaLlmRouter
  };
}
async function resolveTurnRoute(opts) {
  const basePreprocess = classifyUserIntent(opts.rawText, opts.hasAttachments);
  if (basePreprocess.intent === "conversational" || opts.hasAttachments) {
    return buildRouteDecision({ ...opts, preprocess: basePreprocess });
  }
  const candidate = opts.routing.small_model || opts.fastModel;
  const hasCandidate = Boolean(candidate && (opts.availableModels.length === 0 || opts.availableModels.some((m) => m.id === candidate)));
  if (!opts.routing.use_llm_router || !candidate || !hasCandidate) {
    return buildRouteDecision({ ...opts, preprocess: basePreprocess });
  }
  try {
    const routerTimeoutMs = resolveClampedInt(opts.llmRouterTimeoutMs, null, DEFAULT_LLM_ROUTER_TIMEOUT_MS, 500, 3e4);
    const timeoutSignal = AbortSignal.timeout(routerTimeoutMs);
    const combinedSignal = opts.signal ? AbortSignal.any([opts.signal, timeoutSignal]) : timeoutSignal;
    const raw = await opts.client.completeOnce(
      candidate,
      [
        { role: "system", content: ROUTER_SYSTEM_PROMPT },
        { role: "user", content: `${opts.rawText.slice(0, 600)}
/no_think` }
      ],
      combinedSignal,
      0
    );
    const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim().toUpperCase();
    if (cleaned.startsWith("CHAT")) {
      return buildRouteDecision({
        ...opts,
        tierOverride: "chat_no_think",
        viaLlmRouter: true,
        preprocess: {
          ...basePreprocess,
          intent: "conversational",
          reason: "Routed to lightweight chat (no tools / no thinking)",
          useTools: false,
          readOnlyTools: true,
          skipMethodologyDiscovery: true,
          skipExpressPlanner: true,
          skipTargetFolderPrompt: true,
          temperatureOverride: 0.2,
          maxTokensOverride: 512
        }
      });
    }
    if (cleaned.startsWith("QA")) {
      return buildRouteDecision({
        ...opts,
        tierOverride: "qa_light",
        viaLlmRouter: true,
        preprocess: {
          ...basePreprocess,
          intent: "qa_inspect",
          reason: "Routed to light Q&A (read-only)",
          useTools: true,
          readOnlyTools: true,
          skipMethodologyDiscovery: true,
          skipExpressPlanner: true
        }
      });
    }
    if (cleaned.startsWith("AGENT")) {
      return buildRouteDecision({ ...opts, tierOverride: "agent_deep", viaLlmRouter: true, preprocess: basePreprocess });
    }
  } catch {
  }
  return buildRouteDecision({ ...opts, preprocess: basePreprocess });
}

// src/engine/context/smartMentions.ts
var vscode43 = __toESM(require("vscode"));
init_workspaceRoot();
var import_child_process7 = require("child_process");
var import_util4 = require("util");
var execAsync = (0, import_util4.promisify)(import_child_process7.exec);
async function resolveSmartMentions(text) {
  const blocks = [];
  if (/(?:^|\s)@problems\b/i.test(text)) {
    const items = [];
    for (const [uri, diags] of vscode43.languages.getDiagnostics()) {
      const rel = vscode43.workspace.asRelativePath(uri, false);
      for (const d of diags) {
        if (d.severity > vscode43.DiagnosticSeverity.Warning) continue;
        const sev = d.severity === vscode43.DiagnosticSeverity.Error ? "ERROR" : "WARN";
        items.push(`[${sev}] ${rel}:${d.range.start.line + 1} - ${d.message}`);
        if (items.length >= 40) break;
      }
      if (items.length >= 40) break;
    }
    blocks.push(`=== @problems (Workspace Diagnostics) ===
${items.length ? items.join("\n") : "No errors or warnings."}`);
  }
  if (/(?:^|\s)@diff\b/i.test(text)) {
    const root = getActiveWorkspaceRootPath();
    if (root) {
      try {
        let { stdout } = await execAsync("git diff", { cwd: root, timeout: 5e3, maxBuffer: 512 * 1024 });
        if (!stdout.trim()) {
          ({ stdout } = await execAsync("git diff --cached", { cwd: root, timeout: 5e3, maxBuffer: 512 * 1024 }));
        }
        blocks.push(`=== @diff (Git Diff) ===
${(stdout.trim() || "(no uncommitted changes)").slice(0, 6e3)}`);
      } catch {
        blocks.push("=== @diff (Git Diff) ===\n(git diff unavailable)");
      }
    }
  }
  if (/(?:^|\s)@terminal\b/i.test(text)) {
    const last = getLastTerminalOutput();
    blocks.push(`=== @terminal (Last Terminal Output) ===
${last || "(no terminal output recorded yet)"}`);
  }
  return blocks;
}

// src/engine/context/groundingPack.ts
var vscode44 = __toESM(require("vscode"));
var fs19 = __toESM(require("fs"));
var path21 = __toESM(require("path"));
var STOPWORDS = /* @__PURE__ */ new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "are",
  "was",
  "were",
  "have",
  "has",
  "had",
  "will",
  "would",
  "should",
  "could",
  "you",
  "your",
  "our",
  "can",
  "not",
  "all",
  "already",
  "written",
  "continue",
  "there",
  "here",
  "create",
  "edit",
  "update",
  "make",
  "build",
  "write",
  "add",
  "fix",
  "test",
  "tests",
  "file",
  "files",
  "code",
  "scenario",
  "scenarios",
  "active",
  "exists",
  "matches"
]);
function extractPromptTokens(text) {
  const raw = text.toLowerCase().match(/[a-z0-9_./-]{3,}/g) || [];
  const out = /* @__PURE__ */ new Set();
  for (const tok of raw) {
    if (STOPWORDS.has(tok)) continue;
    out.add(tok);
    for (const part of tok.split(/[./_-]+/)) {
      if (part.length >= 3 && !STOPWORDS.has(part)) out.add(part);
    }
  }
  return Array.from(out).slice(0, 16);
}
function detectManifestSummary(root) {
  const lines = [];
  const readSafe = (rel, max = 1800) => {
    try {
      const p = path21.join(root, rel);
      if (!fs19.existsSync(p) || fs19.statSync(p).isDirectory()) return "";
      return fs19.readFileSync(p, "utf8").slice(0, max);
    } catch {
      return "";
    }
  };
  const pkgRaw = readSafe("package.json", 2200);
  if (pkgRaw) {
    try {
      const pkg = JSON.parse(pkgRaw);
      const deps = [...Object.keys(pkg.dependencies || {}), ...Object.keys(pkg.devDependencies || {})].slice(0, 20);
      const testScript = pkg.scripts?.test ? `test="${pkg.scripts.test}"` : "";
      lines.push(`- package.json (${pkg.name || "node"}): ${[testScript, deps.length ? `deps=[${deps.join(", ")}]` : ""].filter(Boolean).join(" \xB7 ")}`);
    } catch {
    }
  }
  const pyRaw = readSafe("pyproject.toml", 2200);
  if (pyRaw) {
    const depMatch = pyRaw.match(/dependencies\s*=\s*\[[\s\S]*?\]/i)?.[0] || pyRaw.slice(0, 900);
    const runner = /pytest-bdd/i.test(pyRaw) ? "pytest (pytest-bdd)" : /behave/i.test(pyRaw) ? "behave" : /pytest/i.test(pyRaw) ? "pytest" : "python";
    lines.push(`- pyproject.toml (runner: ${runner}):
${depMatch.trim()}`);
  }
  const hasUv = fs19.existsSync(path21.join(root, "uv.lock"));
  const hasVenv = fs19.existsSync(path21.join(root, ".venv")) || fs19.existsSync(path21.join(root, "venv"));
  if (hasUv || hasVenv) {
    lines.push(`- Python Env: ${hasUv ? "uv (uv.lock) + " : ""}${hasVenv ? ".venv" : "managed env"} active. run_terminal auto-activates .venv; use \`uv run pytest\` or \`pytest\` \u2014 NEVER run pip install --break-system-packages.`);
  }
  if (fs19.existsSync(path21.join(root, "pytest.ini"))) lines.push("- pytest.ini present (runner: pytest)");
  if (fs19.existsSync(path21.join(root, "conftest.py"))) lines.push("- root conftest.py present");
  if (fs19.existsSync(path21.join(root, "Cargo.toml"))) lines.push("- Cargo.toml present (runner: cargo test)");
  if (fs19.existsSync(path21.join(root, "go.mod"))) lines.push("- go.mod present (runner: go test ./...)");
  return lines;
}
async function buildGroundingPack(rawText, intent) {
  if (intent === "conversational") return "";
  const root = vscode44.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return "";
  const tokens = extractPromptTokens(rawText);
  const manifestLines = detectManifestSummary(root);
  let relPaths = [];
  try {
    const uris = await vscode44.workspace.findFiles("**/*", "**/{node_modules,.git,dist,__pycache__,.venv,.studio_companion}/**", 250);
    relPaths = uris.map((u) => vscode44.workspace.asRelativePath(u, false)).filter((p) => !isSensitiveFilePath(p)).sort();
  } catch {
    relPaths = [];
  }
  const scored = relPaths.map((p) => {
    const low = p.toLowerCase();
    let score = 0;
    for (const t of tokens) if (low.includes(t)) score += t.includes(".") || t.includes("/") ? 4 : 2;
    if (/(conftest|pytest|behave|base\.py|models\.py|schema)/i.test(low)) score += 1;
    return { p, score };
  });
  scored.sort((a, b) => b.score - a.score || a.p.localeCompare(b.p));
  const relevantPaths = scored.filter((s) => s.score > 0).slice(0, 25).map((s) => s.p);
  const treePreview = relevantPaths.length > 0 ? relevantPaths : relPaths.slice(0, 25);
  const preloadCandidates = scored.filter((s) => s.score >= 2).slice(0, 3).map((s) => s.p);
  const preloaded = [];
  let totalPreloadChars = 0;
  for (const rel of preloadCandidates) {
    if (totalPreloadChars >= 3600) break;
    try {
      const full = path21.join(root, rel);
      const stat = fs19.statSync(full);
      if (stat.isDirectory() || stat.size > 40 * 1024) continue;
      const numbered = fs19.readFileSync(full, "utf8").split("\n").slice(0, 90).map((l, i) => `${i + 1}: ${l}`).join("\n").slice(0, 1400);
      totalPreloadChars += numbered.length;
      preloaded.push(`--- ${rel} ---
${numbered}`);
    } catch {
    }
  }
  const sections = ["=== WORKSPACE GROUNDING (AUTO-LOADED) ==="];
  if (manifestLines.length > 0) sections.push(`Project & Test Runner:
${manifestLines.join("\n")}`);
  if (treePreview.length > 0) sections.push(`Relevant Files:
${treePreview.join("\n")}`);
  if (preloaded.length > 0) sections.push(`Pre-loaded Key Files (do NOT re-read unless truncated):
${preloaded.join("\n\n")}`);
  return sections.length > 1 ? sections.join("\n\n") : "";
}

// src/ui/controllers/slashCommands.ts
var vscode46 = __toESM(require("vscode"));
init_ruleset();
init_scratchpad();

// src/extensions/extensionRegistry.ts
var ExtensionRegistry = class {
  extensions = /* @__PURE__ */ new Map();
  commands = /* @__PURE__ */ new Map();
  register(ext, toolRegistry = defaultToolRegistry) {
    this.extensions.set(ext.id, ext);
    for (const pack of ext.toolPacks ?? []) {
      toolRegistry.registerPack(pack);
    }
    for (const cmd of ext.slashCommands ?? []) {
      this.commands.set(cmd.command.replace(/^\//, "").toLowerCase(), cmd);
    }
  }
  getExtension(id) {
    return this.extensions.get(id);
  }
  listExtensions() {
    return Array.from(this.extensions.values());
  }
  getSlashCommand(name) {
    return this.commands.get(name.replace(/^\//, "").toLowerCase());
  }
  listSlashCommands() {
    return Array.from(this.commands.values());
  }
};
var extensionRegistry = new ExtensionRegistry();

// src/infra/mcp/mcpManager.ts
var vscode45 = __toESM(require("vscode"));
var fs20 = __toESM(require("fs"));
var path22 = __toESM(require("path"));
init_workspaceRoot();
init_logger();

// src/infra/mcp/mcpStdioClient.ts
var import_child_process8 = require("child_process");
function formatMcpCallResult(res) {
  const obj = res || {};
  const parts = Array.isArray(obj.content) ? obj.content.map((c) => typeof c?.text === "string" ? c.text : JSON.stringify(c)).filter(Boolean) : [];
  const text = parts.join("\n") || JSON.stringify(res ?? {});
  return obj.isError ? `Tool error: ${text}` : text;
}
async function connectStdioMcp(cfg, cwd) {
  if (!cfg.command) throw new Error("MCP stdio server missing command.");
  const proc = (0, import_child_process8.spawn)(cfg.command, cfg.args ?? [], {
    cwd,
    env: { ...process.env, ...cfg.env ?? {} },
    stdio: ["pipe", "pipe", "pipe"]
  });
  let nextId = 1;
  let buffer = "";
  const pending = /* @__PURE__ */ new Map();
  const rejectAll = (reason) => {
    for (const [id, p] of pending.entries()) {
      clearTimeout(p.timer);
      p.reject(new Error(reason));
      pending.delete(id);
    }
  };
  proc.stdout.on("data", (chunk) => {
    buffer += chunk.toString("utf8");
    let nl = buffer.indexOf("\n");
    while (nl !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) {
        try {
          const msg = JSON.parse(line);
          if (typeof msg.id === "number" && pending.has(msg.id)) {
            const p = pending.get(msg.id);
            pending.delete(msg.id);
            clearTimeout(p.timer);
            if (msg.error) p.reject(new Error(msg.error.message || "MCP error"));
            else p.resolve(msg.result);
          }
        } catch {
        }
      }
      nl = buffer.indexOf("\n");
    }
  });
  proc.on("error", (err) => rejectAll(`MCP process error: ${err.message}`));
  proc.on("close", (code) => rejectAll(`MCP process exited (${code ?? "null"})`));
  const request = (method, params, timeoutMs = 2e4) => new Promise((resolve5, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`MCP request "${method}" timed out`));
    }, timeoutMs);
    pending.set(id, { resolve: resolve5, reject, timer });
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params: params ?? {} }) + "\n");
  });
  await request("initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "studio-companion", version: "0.12.9" }
  }, 15e3);
  proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  return {
    async listTools() {
      const res = await request("tools/list");
      return Array.isArray(res?.tools) ? res.tools : [];
    },
    async callTool(name, args) {
      const res = await request("tools/call", { name, arguments: args }, 45e3);
      return formatMcpCallResult(res);
    },
    dispose() {
      rejectAll("MCP client disposed");
      try {
        proc.kill();
      } catch {
      }
    }
  };
}
async function connectHttpMcp(cfg) {
  if (!cfg.url) throw new Error("MCP http server missing url.");
  const url = cfg.url;
  let nextId = 1;
  const rpc = async (method, params) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...cfg.headers ?? {} },
      body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params: params ?? {} })
    });
    if (!res.ok) throw new Error(`MCP HTTP ${res.status}`);
    const json = await res.json();
    if (json.error) throw new Error(json.error.message || "MCP HTTP error");
    return json.result;
  };
  await rpc("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "studio-companion", version: "0.12.9" } });
  return {
    async listTools() {
      const res = await rpc("tools/list");
      return Array.isArray(res?.tools) ? res.tools : [];
    },
    async callTool(name, args) {
      return formatMcpCallResult(await rpc("tools/call", { name, arguments: args }));
    },
    dispose() {
    }
  };
}

// src/infra/mcp/mcpManager.ts
var MCP_REL = [".studio_companion", "config", "mcp.json"];
var STARTER_MCP = {
  mcpServers: {
    filesystem: {
      command: "npx",
      args: ["-y", "@modelcontextprotocol/server-filesystem", "."],
      disabled: true
    }
  }
};
var safeSlug = (s) => s.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
var McpManager = class {
  clients = /* @__PURE__ */ new Map();
  statuses = [];
  getRoot() {
    return getActiveWorkspaceRootPath() || vscode45.workspace.workspaceFolders?.[0]?.uri.fsPath || null;
  }
  async ensureConfigFile() {
    const root = this.getRoot();
    if (!root) return null;
    const dir = path22.join(root, ".studio_companion", "config");
    const full = path22.join(root, ...MCP_REL);
    await fs20.promises.mkdir(dir, { recursive: true });
    if (!fs20.existsSync(full)) {
      await fs20.promises.writeFile(full, JSON.stringify(STARTER_MCP, null, 2) + "\n", "utf8");
    }
    return vscode45.Uri.file(full);
  }
  readConfig() {
    const root = this.getRoot();
    if (!root) return {};
    const full = path22.join(root, ...MCP_REL);
    try {
      if (!fs20.existsSync(full)) return {};
      return JSON.parse(fs20.readFileSync(full, "utf8"));
    } catch (err) {
      logWarn("MCP", "Invalid .studio_companion/config/mcp.json", err);
      return {};
    }
  }
  async refreshAll() {
    this.dispose();
    const root = this.getRoot();
    const cfg = this.readConfig();
    const servers = cfg.mcpServers ?? {};
    const nextStatuses = [];
    for (const [name, srv] of Object.entries(servers)) {
      if (!srv || srv.disabled) continue;
      const transport = srv.url ? "http" : "stdio";
      const packId = `mcp:${name}`;
      try {
        const handle = srv.url ? await connectHttpMcp(srv) : await connectStdioMcp(srv, root ?? void 0);
        this.clients.set(name, handle);
        const remoteTools = await handle.listTools();
        const tools = remoteTools.map((rt) => {
          const readOnly = Boolean(rt.annotations?.readOnlyHint) || Boolean(srv.autoApprove);
          return {
            schema: {
              type: "function",
              function: {
                name: `mcp__${safeSlug(name)}__${safeSlug(rt.name)}`,
                description: `[MCP:${name}] ${rt.description || rt.name}`,
                parameters: rt.inputSchema || { type: "object", properties: {} }
              }
            },
            mutating: !readOnly,
            category: "extension",
            capability: readOnly ? "mcp:read" : "mcp:write",
            packId,
            mcpServer: name,
            handler: async (args) => ({ output: await handle.callTool(rt.name, args), mutated: !readOnly })
          };
        });
        defaultToolRegistry.registerPack({ id: packId, tools });
        nextStatuses.push({ name, transport, connected: true, toolCount: tools.length });
        logInfo("MCP", `Connected "${name}" (${tools.length} tool(s))`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        logWarn("MCP", `Failed connecting "${name}"`, err);
        nextStatuses.push({ name, transport, connected: false, toolCount: 0, error: msg });
      }
    }
    this.statuses = nextStatuses;
    return nextStatuses;
  }
  listStatus() {
    return [...this.statuses];
  }
  dispose() {
    for (const [name, client] of this.clients.entries()) {
      defaultToolRegistry.unregisterPack(`mcp:${name}`);
      client.dispose();
    }
    this.clients.clear();
  }
};
var defaultMcpManager = new McpManager();

// src/ui/controllers/slashCommands.ts
var BUILTIN_COMMANDS = /* @__PURE__ */ new Map([
  ["clear", async (host) => {
    host.stickyPersonaId = null;
    host.clearAttachments();
    host.resetActiveSessionView();
    await clearSessionScratchFiles();
    host.emitAttachments();
    host.emitContextUsage();
    void appendWorkLog({ phase: "SYSTEM", action: "Cleared chat, attachments, and scratchpad context.", detail: "Files: none \xB7 Outcome: Fresh session started" });
    host.post({ type: "info", message: "Cleared chat history, attached files, and scratchpad context." });
  }],
  ["compact", async (host, arg) => {
    await host.runCompaction(arg);
  }],
  ["project_read", async (host) => {
    await host.runProjectRead();
  }],
  ["theme", async (host, arg) => {
    const cfg = await writeThemeSelection(normalizeThemeName(arg));
    host.post({ type: "themeChanged", theme: cfg.theme, fontFamily: cfg.fontFamily, overrides: cfg.overrides });
    host.post({ type: "info", message: `Switched panel theme to "${cfg.theme}".` });
  }],
  ["pipeline", async (host, arg) => {
    const all = await listPipelines();
    if (!arg) {
      const list = all.map((p) => `- \`${p.id}\` (${p.stageCount} stages): ${p.description || p.name}`).join("\n");
      host.post({ type: "info", message: all.length ? `Available pipelines in \`.studio_companion/config/pipelines/\`:
${list}

Use \`/pipeline <id>\` or pick one in the Mode dropdown.` : "No pipelines found in .studio_companion/config/pipelines/." });
      return;
    }
    const match = all.find((p) => p.id.toLowerCase() === arg.toLowerCase());
    if (!match) {
      host.post({ type: "error", message: `Pipeline "${arg}" not found in .studio_companion/config/pipelines/.` });
      return;
    }
    host.setMode(`pipeline:${match.id}`);
    host.post({ type: "info", message: `Switched mode to custom pipeline "${match.name}" (${match.stageCount} stage(s)).` });
  }],
  ["persona", async (host, rawArg) => {
    const arg = rawArg.replace(/^#/, "");
    if (!arg || arg.toLowerCase() === "off" || arg.toLowerCase() === "none") {
      host.stickyPersonaId = null;
      host.post({ type: "info", message: "Cleared sticky persona." });
      return;
    }
    const match = (await listPersonas()).find((x) => x.id.toLowerCase() === arg.toLowerCase());
    if (!match) {
      host.post({ type: "error", message: `Persona "${arg}" not found in .studio_companion/config/personas/.` });
      return;
    }
    host.stickyPersonaId = match.id;
    host.post({ type: "info", message: `Pinned sticky persona: #${match.id} (${match.name}). Use /persona off to clear.` });
  }],
  ["mcp", async (host, arg) => {
    const sub = arg.trim().toLowerCase();
    if (sub === "init") {
      const uri = await defaultMcpManager.ensureConfigFile();
      if (uri) await vscode46.window.showTextDocument(await vscode46.workspace.openTextDocument(uri), { preview: false });
      return;
    }
    const statuses = sub === "reload" ? await defaultMcpManager.refreshAll() : defaultMcpManager.listStatus();
    if (statuses.length === 0) {
      host.post({ type: "info", message: "No active MCP servers. Run `/mcp init` to create `.studio_companion/config/mcp.json`, then `/mcp reload`." });
      return;
    }
    const lines = statuses.map((s) => s.connected ? `- **${s.name}** (${s.transport}): ${s.toolCount} tool(s)` : `- **${s.name}** (${s.transport}): failed (${s.error})`);
    host.post({ type: "info", message: `MCP Servers:
${lines.join("\n")}` });
  }],
  ["ruleset", async () => {
    const uri = await ensureRulesetFile();
    if (uri) await vscode46.window.showTextDocument(await vscode46.workspace.openTextDocument(uri), { preview: false });
  }],
  ["export", async (host) => {
    await host.exportChatMarkdown();
  }],
  ["push", async (host, arg) => {
    try {
      host.post({ type: "agentStatus", status: "Committing self-made changes & pushing...", phase: "GIT" });
      const res = await commitSelfChangesAndPush(host.getTouchedFiles(), arg || void 0);
      const summary = res.committedFiles.length > 0 ? `Committed ${res.committedFiles.length} file(s) and pushed ${res.pushedBranch}.` : `Pushed ${res.pushedBranch} to origin.`;
      void appendWorkLog({ phase: "GIT", action: summary, detail: `Files: ${res.committedFiles.join(", ") || "none"} \xB7 Branch: ${res.pushedBranch}` });
      host.post({ type: "info", message: summary });
      host.notifyInfo(`Studio Companion: ${summary}`);
      await host.persistCurrentSession();
    } catch (err) {
      host.post({ type: "error", message: `Push failed: ${err instanceof Error ? err.message : String(err)}` });
    } finally {
      host.post({ type: "agentStatus", status: "", phase: "" });
    }
  }]
]);
async function tryHandleSlashCommand(host, text) {
  const trimmed = text.trim();
  if (!trimmed.startsWith("/")) return false;
  const spaceIdx = trimmed.search(/\s/);
  const cmdName = (spaceIdx === -1 ? trimmed.slice(1) : trimmed.slice(1, spaceIdx)).toLowerCase();
  const arg = spaceIdx === -1 ? "" : trimmed.slice(spaceIdx).trim();
  const extCmd = extensionRegistry.getSlashCommand(cmdName);
  if (extCmd) {
    const out = await extCmd.run(arg);
    if (typeof out === "string" && out.trim()) host.post({ type: "info", message: out });
    return true;
  }
  const handler = BUILTIN_COMMANDS.get(cmdName);
  if (!handler) return false;
  await handler(host, arg);
  return true;
}

// src/engine/modes/harness/harnessPad.ts
var vscode47 = __toESM(require("vscode"));
var fs21 = __toESM(require("fs"));
var path23 = __toESM(require("path"));
init_workspaceRoot();
var HARNESS_REL = [".studio_companion", "scratch_pad", "harness"];
function getHarnessDirPath() {
  const root = getActiveWorkspaceRootPath() || vscode47.workspace.workspaceFolders?.[0]?.uri.fsPath;
  return root ? path23.join(root, ...HARNESS_REL) : null;
}
async function ensureHarnessDir() {
  const dir = getHarnessDirPath();
  if (!dir) throw new Error("Open a workspace folder to use Harness Mode.");
  await fs21.promises.mkdir(dir, { recursive: true });
  return dir;
}
async function writeHarnessFile(file, content) {
  const dir = await ensureHarnessDir();
  await fs21.promises.writeFile(path23.join(dir, file), content.trim() + "\n", "utf8");
}
async function readHarnessFile(file) {
  const dir = getHarnessDirPath();
  if (!dir) return "";
  const full = path23.join(dir, file);
  try {
    return fs21.existsSync(full) ? await fs21.promises.readFile(full, "utf8") : "";
  } catch {
    return "";
  }
}
async function appendHarnessReceipt(file, block) {
  const existing = await readHarnessFile(file);
  const next = existing.trim() ? `${existing.trim()}

${block.trim()}` : block.trim();
  await writeHarnessFile(file, next);
}
async function readHarnessCheckpoint() {
  const dir = getHarnessDirPath();
  if (!dir) return null;
  const full = path23.join(dir, "checkpoint.json");
  try {
    if (!fs21.existsSync(full)) return null;
    const parsed = JSON.parse(await fs21.promises.readFile(full, "utf8"));
    return parsed?.requestText && parsed?.stage ? parsed : null;
  } catch {
    return null;
  }
}
async function writeHarnessCheckpoint(cp) {
  const dir = await ensureHarnessDir();
  await fs21.promises.writeFile(path23.join(dir, "checkpoint.json"), JSON.stringify(cp, null, 2) + "\n", "utf8");
}
function isContinueCommand(text) {
  return /^(?:\/continue|continue|resume|proceed|keep\s+going|pick\s+up|carry\s+on)(?:\s+(?:please|from\s+where.*|harness|pipeline|task|it))?[!.]*$/i.test(text.trim());
}
async function clearHarnessFiles() {
  const dir = getHarnessDirPath();
  if (!dir || !fs21.existsSync(dir)) return;
  const files = ["00_request.md", "01_prd.md", "02_qa_plan.md", "03_architecture.md", "03_contracts.md", "04_dev_receipts.md", "05_qa_report.md", "checkpoint.json"];
  for (const f of files) {
    try {
      await fs21.promises.unlink(path23.join(dir, f));
    } catch {
    }
  }
}
function parseHarnessDevTickets(contractsOrArch) {
  const jsonMatch = contractsOrArch.match(/```json\s*([\s\S]*?)```/i);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1]);
      if (Array.isArray(parsed.dev_tickets) && parsed.dev_tickets.length > 0) return parsed.dev_tickets.slice(0, 8);
    } catch {
    }
  }
  const tickets = [];
  const lineRe = /^[-*]\s+\[([^\]]+)\]\s+(.+)$/gm;
  let m;
  while ((m = lineRe.exec(contractsOrArch)) !== null && tickets.length < 8) {
    tickets.push({ personaId: m[1].trim().replace(/^#/, ""), title: m[2].trim(), targetFiles: [] });
  }
  return tickets.length > 0 ? tickets : [{ personaId: "frontend_ts", title: "Implement approved architecture and contracts", targetFiles: [] }];
}
function parseHarnessTesterIds(qaPlan) {
  const found = [];
  if (/playwright|e2e/i.test(qaPlan)) found.push("playwright_tester");
  if (/cucumber|gherkin|bdd/i.test(qaPlan)) found.push("cucumber_tester");
  if (found.length === 0 || /unit/i.test(qaPlan)) found.unshift("unit_tester");
  return Array.from(new Set(found));
}

// src/pipelines/pipelineRunner.ts
var vscode48 = __toESM(require("vscode"));
var fs22 = __toESM(require("fs"));
var path24 = __toESM(require("path"));

// src/pipelines/pipelinePolicy.ts
var ALL_TOOL_NAMES = [
  "list_files",
  "read_file",
  "read_range",
  "search_text",
  "get_symbols",
  "find_references",
  "get_definition",
  "detect_test_runner",
  "run_tests",
  "check_build",
  "create_file",
  "edit_file",
  "replace_lines",
  "run_terminal",
  "verify_command",
  "git_status",
  "git_diff",
  "git_log",
  "git_commit",
  "git_push"
];
var MUTATING_TOOL_SET = /* @__PURE__ */ new Set([
  "create_file",
  "edit_file",
  "replace_lines",
  "run_terminal",
  "verify_command",
  "git_commit",
  "git_push"
]);
function intersectLists(a, b) {
  if (!a?.length) return b?.length ? [...b] : void 0;
  if (!b?.length) return [...a];
  const bSet = new Set(b);
  return a.filter((x) => bSet.has(x));
}
function mergeStageSandboxPolicy(personaPolicy, sandbox) {
  if (!personaPolicy && !sandbox) return void 0;
  const blocked = new Set(sandbox?.blockedTools || []);
  if (sandbox?.allowTerminal === false) {
    blocked.add("run_terminal");
    blocked.add("verify_command");
  }
  if (sandbox?.readOnly) {
    for (const t of MUTATING_TOOL_SET) blocked.add(t);
  }
  let tools = intersectLists(personaPolicy?.tools, sandbox?.tools);
  if (blocked.size > 0) {
    const base = tools ?? ALL_TOOL_NAMES;
    tools = base.filter((t) => !blocked.has(t));
  }
  return {
    tools,
    readablePaths: sandbox?.readablePaths?.length ? sandbox.readablePaths : personaPolicy?.readablePaths,
    writablePaths: sandbox?.writablePaths?.length ? sandbox.writablePaths : personaPolicy?.writablePaths,
    terminalAllowlist: sandbox?.terminalAllowlist?.length ? sandbox.terminalAllowlist : personaPolicy?.terminalAllowlist
  };
}

// src/pipelines/pipelineRunner.ts
init_scratchpad();
async function readPipelineCheckpoint() {
  const dir = getPipelinesDirUri()?.fsPath;
  if (!dir) return null;
  const p = path24.join(dir, ".checkpoint.json");
  try {
    return fs22.existsSync(p) ? JSON.parse(await fs22.promises.readFile(p, "utf8")) : null;
  } catch {
    return null;
  }
}
async function writePipelineCheckpoint(cp) {
  const dir = getPipelinesDirUri()?.fsPath;
  if (!dir) return;
  await fs22.promises.mkdir(dir, { recursive: true });
  await fs22.promises.writeFile(path24.join(dir, ".checkpoint.json"), JSON.stringify(cp, null, 2) + "\n", "utf8");
}
async function buildStagePersona(stage) {
  const base = stage.persona ? await getPersonaById(stage.persona) : null;
  const mergedPolicy = mergeStageSandboxPolicy(base?.policy, stage.sandbox);
  if (!base && !mergedPolicy) return null;
  return {
    id: base?.id || `stage_${stage.id}`,
    name: base?.name || stage.name,
    prompt: base?.prompt || `You are executing stage "${stage.name}". Follow all sandbox constraints strictly.`,
    model: base?.model,
    policy: mergedPolicy
  };
}
function renderStagePrompt(template, requestText, prevOutput, feedback) {
  let out = template.replace(/\{\{request\}\}/g, requestText).replace(/\{\{prev_output\}\}/g, prevOutput || "(none)");
  if (feedback) out += `

[Reviewer / Gate Feedback]:
${feedback}`;
  return out;
}
function hasStageFailure(output) {
  const trimmed = output.trim();
  if (!trimmed) return false;
  return /\b(fail|failed|error|assertionerror|blocked by)\b/i.test(trimmed) && !/\b0 failed\b/i.test(trimmed);
}
async function runCustomPipeline(host, pipeline, rawInput) {
  const existing = await readPipelineCheckpoint();
  const resuming = isContinueCommand(rawInput) && Boolean(existing && !existing.done && existing.pipelineId === pipeline.id);
  if (isContinueCommand(rawInput) && !resuming) {
    host.post({ type: "info", message: `No unfinished checkpoint for pipeline "${pipeline.name}". Send a task prompt to start it.` });
    return;
  }
  let requestText = resuming && existing ? existing.requestText : rawInput;
  let prevOutput = resuming && existing ? existing.prevOutput : "";
  let stageIdx = resuming && existing ? existing.stageIdx : 0;
  let retries = 0;
  let gateFeedback = "";
  if (resuming) {
    host.post({ type: "info", message: `Resuming **${pipeline.name}** from stage ${stageIdx + 1}/${pipeline.stages.length} (${pipeline.stages[stageIdx]?.name}).` });
  }
  while (stageIdx < pipeline.stages.length && !host.signal.aborted) {
    const stage = pipeline.stages[stageIdx];
    await writePipelineCheckpoint({ pipelineId: pipeline.id, requestText, stageIdx, prevOutput, done: false, updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
    const persona = await buildStagePersona(stage);
    const stageMode = stage.sandbox?.readOnly ? "readonly" : "manual";
    const stageModel = persona?.model || (stage.modelTier === "fast" && host.fastModelId ? host.fastModelId : host.modelId);
    const phaseLabel = `${pipeline.name} \xB7 ${stage.name}`;
    const batcher = createStreamBatcher(host.post, resolveClampedInt(null, vscode48.workspace.getConfiguration("studioCompanion").get("streamBatchIntervalMs"), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250));
    let lastText = "";
    host.post({ type: "expressProgress", taskIndex: stageIdx, totalTasks: pipeline.stages.length, title: `${pipeline.name}: ${stage.name}${stage.persona ? ` (#${stage.persona})` : ""}`, attempt: retries + 1 });
    host.post({ type: "info", message: `**Stage ${stageIdx + 1}/${pipeline.stages.length} \xB7 ${stage.name}**${stage.persona ? ` (#${stage.persona})` : ""}: Running...` });
    const callbacks = {
      onStatus: (s) => host.post({ type: "agentStatus", status: `[${phaseLabel}] ${s}`, phase: "PIPELINE" }),
      onReasoning: (d) => batcher.pushReasoning(d),
      onToken: (d) => batcher.pushToken(d),
      onAssistantTurnEnd: (c) => {
        batcher.flush();
        if (c.trim()) lastText = c.trim();
        host.post({ type: "assistantTurnEnd" });
      },
      onToolStart: (c, req, diff, reason, esc) => {
        batcher.flush();
        host.post({ type: "agentStatus", status: `[${phaseLabel}] Calling ${c.function.name}...`, phase: "PIPELINE" });
        host.post({ type: "toolStart", call: c, requiresApproval: req, previewDiff: diff, guardrailReason: reason, isEscalation: esc });
      },
      onToolFinish: (id, res, diff) => host.post({ type: "toolFinish", callId: id, result: res, diff }),
      onSnapshots: () => {
      },
      onUsage: () => {
      },
      onMaxStepsReached: (limit) => {
        batcher.flush();
        host.post({ type: "info", message: `\u26A0\uFE0F [${phaseLabel}] Reached stage maxSteps (${limit}). Say **continue** to resume.` });
      },
      requestApproval: host.requestApproval
    };
    const history = [{ role: "user", content: renderStagePrompt(stage.prompt, requestText, prevOutput, gateFeedback) }];
    gateFeedback = "";
    try {
      await runAgentLoop(host.client, host.diffProvider, stageModel, stageMode, history, host.signal, callbacks, "standard", persona, { maxStepsOverride: stage.sandbox?.maxSteps });
    } finally {
      batcher.dispose();
    }
    if (host.signal.aborted) return;
    const failed = hasStageFailure(lastText);
    const maxRetries = stage.maxRetries ?? 1;
    if (failed && stage.onFailure === "retry" && retries < maxRetries) {
      retries++;
      host.post({ type: "info", message: `Retrying stage "${stage.name}" (${retries}/${maxRetries})...` });
      continue;
    }
    if (failed && stage.onFailure === "loop_prev" && stageIdx > 0 && retries < maxRetries) {
      retries++;
      prevOutput = lastText;
      host.post({ type: "info", message: `Looping back from "${stage.name}" to "${pipeline.stages[stageIdx - 1].name}" (${retries}/${maxRetries})...` });
      stageIdx--;
      continue;
    }
    retries = 0;
    if (stage.gate === "approval") {
      const gate = await host.requestGateApproval(`${pipeline.name} \xB7 Approve "${stage.name}"`, `Approve output from stage "${stage.name}" to continue?`, lastText.slice(0, 1200));
      if (!gate.approved) {
        if (gate.feedback) {
          gateFeedback = gate.feedback;
          continue;
        }
        host.post({ type: "info", message: `Pipeline "${pipeline.name}" paused at "${stage.name}". Say **continue** to resume.` });
        return;
      }
    }
    prevOutput = lastText;
    stageIdx++;
  }
  await writePipelineCheckpoint({ pipelineId: pipeline.id, requestText, stageIdx: pipeline.stages.length, prevOutput, done: true, updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
  void appendWorkLog({ phase: "PIPELINE", action: `Completed pipeline "${pipeline.name}" (${pipeline.stages.length} stage(s)).`, detail: `Pipeline ID: ${pipeline.id} \xB7 Outcome: Done` });
  host.post({ type: "info", message: `Pipeline "${pipeline.name}" finished (${pipeline.stages.length} stage(s)).` });
}

// src/engine/modes/auto/taskLedger.ts
var vscode49 = __toESM(require("vscode"));
var fs23 = __toESM(require("fs"));
var path25 = __toESM(require("path"));
function getLedgerPath() {
  const root = vscode49.workspace.workspaceFolders?.[0]?.uri.fsPath;
  return root ? path25.join(root, ".studio_companion", "scratch_pad", "auto_ledger.json") : null;
}
async function readAutoLedger() {
  const p = getLedgerPath();
  if (!p || !fs23.existsSync(p)) return null;
  try {
    const raw = await fs23.promises.readFile(p, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && Array.isArray(parsed.steps) ? parsed : null;
  } catch {
    return null;
  }
}
async function writeAutoLedger(ledger) {
  const p = getLedgerPath();
  if (!p) return;
  ledger.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  await fs23.promises.mkdir(path25.dirname(p), { recursive: true });
  await fs23.promises.writeFile(p, JSON.stringify(ledger, null, 2), "utf8");
}
async function clearAutoLedger() {
  const p = getLedgerPath();
  if (!p || !fs23.existsSync(p)) return;
  await fs23.promises.unlink(p).catch(() => void 0);
}
function reconcileLedgerWithDisk(ledger, root) {
  const completed = new Set(ledger.completedFiles);
  for (const step of ledger.steps) {
    if (step.action === "create" && step.targetPath) {
      const full = path25.join(root, step.targetPath);
      if (fs23.existsSync(full) && fs23.statSync(full).size > 0) {
        step.status = "done";
        completed.add(step.targetPath);
      }
    }
  }
  ledger.completedFiles = Array.from(completed);
  return ledger;
}
function formatLedgerAwareness(ledger, currentStepId) {
  const done = ledger.steps.filter((s) => s.status === "done");
  const pending = ledger.steps.filter((s) => s.status !== "done");
  const lines = [
    `=== TASK STATE (${ledger.phase}) ===`,
    `Goal: ${ledger.goal}`,
    `Completed (${done.length}/${ledger.steps.length}): ${done.length ? done.map((s) => s.title).join(" | ") : "none yet"}`,
    `Files on disk from this task: ${ledger.completedFiles.length ? ledger.completedFiles.join(", ") : "none yet"}`,
    `Remaining (${pending.length}): ${pending.map((s) => s.id === currentStepId ? `[NOW] ${s.title}` : s.title).join(" | ") || "none"}`
  ];
  if (ledger.testCommand) lines.push(`Test Command: ${ledger.testCommand}`);
  if (ledger.lastVerifyOutput) lines.push(`Last Verify Output:
${ledger.lastVerifyOutput.slice(0, 1200)}`);
  return lines.join("\n");
}

// src/infra/storage/stateStore.ts
var WorkspaceCheckpointStore = class {
  async getActiveCheckpoint() {
    const hCp = await readHarnessCheckpoint();
    if (hCp && hCp.stage !== "done") return { kind: "harness", checkpoint: hCp };
    const pCp = await readPipelineCheckpoint();
    if (pCp && !pCp.done) return { kind: "pipeline", checkpoint: pCp };
    const aCp = await readAutoLedger();
    if (aCp && aCp.phase !== "DONE") return { kind: "auto", checkpoint: aCp };
    return null;
  }
};
var defaultCheckpointStore = new WorkspaceCheckpointStore();

// src/engine/modes/modeRegistry.ts
var ModeRegistry = class {
  runners = [];
  register(runner) {
    const idx = this.runners.findIndex((r) => r.id === runner.id);
    if (idx >= 0) this.runners[idx] = runner;
    else this.runners.push(runner);
  }
  resolve(input) {
    return this.runners.find((r) => r.canHandle(input));
  }
  listIds() {
    return this.runners.map((r) => r.id);
  }
};
var defaultModeRegistry = new ModeRegistry();

// src/engine/modes/harness/harnessRunner.ts
var vscode50 = __toESM(require("vscode"));

// src/engine/modes/harness/harnessPrompts.ts
function buildPmPrompt(requestText, feedback) {
  return [
    "You are #product_manager in Harness Mode.",
    "Expand the user request into a complete, unambiguous PRD saved to `.studio_companion/scratch_pad/harness/01_prd.md`.",
    "Include: Goal, User Stories, Functional Requirements, Edge Cases, Explicit Assumptions, and Acceptance Criteria.",
    "You have NO access to source code\u2014focus purely on requirements.",
    `User Request:
${requestText}`,
    feedback ? `User Feedback on Previous Draft:
${feedback}` : ""
  ].filter(Boolean).join("\n\n");
}
function buildQaPlanPrompt(prdText) {
  return [
    "You are #qa_manager in Harness Mode.",
    "Design an enterprise-grade QA test strategy & acceptance matrix BEFORE any code is written.",
    "Write it to `.studio_companion/scratch_pad/harness/02_qa_plan.md`.",
    "Specify which specialist testers are required (`unit_tester`, `playwright_tester`, `cucumber_tester`) and exact test scenarios derived strictly from the PRD.",
    `Approved PRD (01_prd.md):
${prdText}`
  ].join("\n\n");
}
function buildArchitectPrompt(prdText, qaPlanText, projectIndex) {
  return [
    "You are #architect in Harness Mode.",
    "Read `.studio_companion/scratch_pad/project_pad/_index.md` (and relevant directory pads if needed) to understand existing code.",
    "Write `.studio_companion/scratch_pad/harness/03_architecture.md` AND `.studio_companion/scratch_pad/harness/03_contracts.md`.",
    'In `03_contracts.md`, lock interfaces/APIs/types and include a ```json block with `dev_tickets`: `[{"personaId":"backend_python|frontend_ts","title":"...","targetFiles":["..."]}]`.',
    projectIndex ? `Project Pad Index:
${projectIndex.slice(0, 1800)}` : "",
    `Approved PRD:
${prdText.slice(0, 2e3)}`,
    `QA Plan:
${qaPlanText.slice(0, 1600)}`
  ].filter(Boolean).join("\n\n");
}
function buildDevTicketPrompt(ticket, prdText, archText, contractsText, fixNote) {
  return [
    `Execute your assigned specialist dev ticket as #${ticket.personaId}:`,
    `Ticket: ${ticket.title}`,
    ticket.targetFiles.length ? `Target Files: ${ticket.targetFiles.join(", ")}` : "",
    "Follow 03_architecture.md and 03_contracts.md strictly. Keep files modular (<= 180 lines).",
    `PRD Summary:
${prdText.slice(0, 1200)}`,
    `Architecture:
${archText.slice(0, 1400)}`,
    `Contracts:
${contractsText.slice(0, 1400)}`,
    fixNote ? `QA FAILURE TO FIX:
${fixNote}` : ""
  ].filter(Boolean).join("\n\n");
}
function buildTesterPrompt(testerId, prdText, qaPlanText) {
  return [
    `You are #${testerId} under #qa_manager.`,
    "Author and run tests strictly from 01_prd.md and 02_qa_plan.md. Do NOT inspect application source code.",
    "Report exact pass/fail results and failing assertions clearly.",
    `PRD:
${prdText.slice(0, 1500)}`,
    `QA Plan:
${qaPlanText.slice(0, 1800)}`
  ].join("\n\n");
}

// src/engine/modes/harness/harnessRunner.ts
var STAGE_ORDER = ["project_map", "pm", "gate1", "qa_plan", "architect", "gate2", "dev", "qa", "done"];
var stageAtLeast = (cur, target) => STAGE_ORDER.indexOf(cur) >= STAGE_ORDER.indexOf(target);
function emitStage(host, idx, title, detail, attempt = 1) {
  host.post({ type: "expressProgress", taskIndex: idx, totalTasks: 6, title, attempt });
  host.post({ type: "agentStatus", status: `${title} \u2014 ${detail}`, phase: "HARNESS" });
  host.post({ type: "info", message: `**${title}**: ${detail}` });
}
async function runPersonaStage(host, personaId, prompt, phaseLabel) {
  const persona = await getPersonaById(personaId);
  const batcher = createStreamBatcher(host.post, resolveClampedInt(null, vscode50.workspace.getConfiguration("studioCompanion").get("streamBatchIntervalMs"), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250));
  let lastText = "";
  const callbacks = {
    onStatus: (s) => host.post({ type: "agentStatus", status: `[${phaseLabel}] ${s}`, phase: "HARNESS" }),
    onReasoning: (d) => batcher.pushReasoning(d),
    onToken: (d) => batcher.pushToken(d),
    onAssistantTurnEnd: (c) => {
      batcher.flush();
      if (c.trim()) lastText = c.trim();
      host.post({ type: "assistantTurnEnd" });
    },
    onToolStart: (c, req, diff, reason, esc) => {
      batcher.flush();
      host.post({ type: "agentStatus", status: `[${phaseLabel}] Calling ${c.function.name}...`, phase: "HARNESS" });
      host.post({ type: "toolStart", call: c, requiresApproval: req, previewDiff: diff, guardrailReason: reason, isEscalation: esc });
    },
    onToolOutput: (id, chunk) => batcher.pushToolOutput(id, chunk),
    onToolFinish: (id, res, diff) => {
      batcher.flush();
      host.post({ type: "toolFinish", callId: id, result: res, diff });
    },
    onSnapshots: () => {
    },
    onUsage: () => {
    },
    onMaxStepsReached: (limit) => {
      batcher.flush();
      host.post({ type: "info", message: `\u26A0\uFE0F [${phaseLabel}] Hit maxAgentSteps (${limit}). Say **continue** to resume from this checkpoint.` });
    },
    requestApproval: host.requestApproval
  };
  try {
    await runAgentLoop(host.client, host.diffProvider, persona?.model || host.modelId, "harness", [{ role: "user", content: prompt }], host.signal, callbacks, "standard", persona);
  } finally {
    batcher.dispose();
  }
  return lastText;
}
async function runHarnessWorkflow(host, rawInput) {
  const existingCp = await readHarnessCheckpoint();
  const resuming = isContinueCommand(rawInput) && Boolean(existingCp && existingCp.stage !== "done");
  if (isContinueCommand(rawInput) && !resuming) {
    host.post({ type: "info", message: "No unfinished Harness checkpoint found to continue. Send a task prompt to start a new Harness run." });
    return;
  }
  let cp = resuming && existingCp ? existingCp : { requestText: rawInput, stage: "project_map", completedDevTickets: 0, completedTesters: [], updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  const saveCp = (patch) => {
    cp = { ...cp, ...patch, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
    return writeHarnessCheckpoint(cp);
  };
  if (resuming) {
    host.post({ type: "info", message: `Resuming Harness from checkpoint **${cp.stage}** (Dev tickets done: ${cp.completedDevTickets}).` });
  } else {
    await clearHarnessFiles();
    await writeHarnessFile("00_request.md", `# User Request

${cp.requestText}`);
    await saveCp({ stage: "project_map" });
  }
  emitStage(host, 0, "Manager \xB7 Project Map", "Scanning workspace & updating project_pad map...");
  const projectIndex = await ensureProjectPadReady(host.client, host.modelId, (s) => host.post({ type: "agentStatus", status: `Manager: ${s}`, phase: "HARNESS" }), host.signal);
  if (host.signal.aborted) return;
  if (!stageAtLeast(cp.stage, "qa_plan")) {
    await saveCp({ stage: "pm" });
    let pmFeedback = "";
    for (let rev = 0; rev < 3 && !host.signal.aborted; rev++) {
      if (cp.stage === "pm" || rev > 0) {
        emitStage(host, 1, "PM (#product_manager)", "Drafting PRD & acceptance criteria into 01_prd.md...", rev + 1);
        const pmOut = await runPersonaStage(host, "product_manager", buildPmPrompt(cp.requestText, pmFeedback), "PM \xB7 Drafting PRD");
        if (!await readHarnessFile("01_prd.md")) await writeHarnessFile("01_prd.md", pmOut);
        await saveCp({ stage: "gate1" });
      }
      if (host.signal.aborted) return;
      const prd = await readHarnessFile("01_prd.md");
      host.post({ type: "agentStatus", status: "Manager: Waiting for Gate 1 PRD approval...", phase: "HARNESS" });
      const gate1 = await host.requestGateApproval("Harness Gate 1 \xB7 Approve PRD", "Manager: Review the PRD before QA & Architecture planning.", prd.slice(0, 1200));
      if (gate1.approved) break;
      pmFeedback = gate1.feedback || "Refine requirements and clarify acceptance criteria.";
      await saveCp({ stage: "pm" });
    }
    if (host.signal.aborted) return;
    await saveCp({ stage: "qa_plan" });
  }
  const prdText = await readHarnessFile("01_prd.md");
  if (!stageAtLeast(cp.stage, "architect")) {
    emitStage(host, 2, "QA Manager (#qa_manager)", "Planning test cases & verification matrix in 02_qa_plan.md...");
    const qaOut = await runPersonaStage(host, "qa_manager", buildQaPlanPrompt(prdText), "QA Manager \xB7 Test Plan");
    if (!await readHarnessFile("02_qa_plan.md")) await writeHarnessFile("02_qa_plan.md", qaOut);
    if (host.signal.aborted) return;
    await saveCp({ stage: "architect" });
  }
  const qaPlanText = await readHarnessFile("02_qa_plan.md");
  if (!stageAtLeast(cp.stage, "gate2")) {
    emitStage(host, 3, "Architect (#architect)", "Designing architecture & splitting dev tickets into 03_architecture.md / 03_contracts.md...");
    const archOut = await runPersonaStage(host, "architect", buildArchitectPrompt(prdText, qaPlanText, projectIndex), "Architect \xB7 Designing");
    if (!await readHarnessFile("03_architecture.md")) await writeHarnessFile("03_architecture.md", archOut);
    if (host.signal.aborted) return;
    await saveCp({ stage: "gate2" });
  }
  const archText = await readHarnessFile("03_architecture.md");
  const contractsText = await readHarnessFile("03_contracts.md") || archText;
  if (!stageAtLeast(cp.stage, "dev")) {
    host.post({ type: "agentStatus", status: "Manager: Waiting for Gate 2 Architecture & QA approval...", phase: "HARNESS" });
    const gate2 = await host.requestGateApproval("Harness Gate 2 \xB7 Approve Architecture & QA Plan", "Manager: Approve Architecture & QA Plan to start specialist devs?", `${archText.slice(0, 800)}

---
${qaPlanText.slice(0, 600)}`);
    if (!gate2.approved || host.signal.aborted) {
      host.post({ type: "info", message: "Harness paused at Gate 2. Say **continue** anytime to resume from Gate 2." });
      return;
    }
    await saveCp({ stage: "dev" });
  }
  const devTickets = parseHarnessDevTickets(contractsText);
  for (let i = cp.completedDevTickets; i < devTickets.length; i++) {
    if (host.signal.aborted) return;
    const ticket = devTickets[i];
    emitStage(host, 4, `Dev (#${ticket.personaId}) \xB7 Ticket ${i + 1}/${devTickets.length}`, `Implementing: ${ticket.title}`);
    const out = await runPersonaStage(host, ticket.personaId, buildDevTicketPrompt(ticket, prdText, archText, contractsText), `Dev ${i + 1}/${devTickets.length} \xB7 #${ticket.personaId}`);
    await appendHarnessReceipt("04_dev_receipts.md", `## ${ticket.personaId}: ${ticket.title}
${out.slice(0, 500)}`);
    await saveCp({ completedDevTickets: i + 1 });
  }
  await saveCp({ stage: "qa" });
  const testerIds = parseHarnessTesterIds(qaPlanText);
  for (const testerId of testerIds) {
    if (cp.completedTesters.includes(testerId)) continue;
    for (let attempt = 1; attempt <= 3 && !host.signal.aborted; attempt++) {
      emitStage(host, 5, `QA (#${testerId}) \xB7 Verification`, `Running tests & ironing out issues (attempt ${attempt}/3)...`, attempt);
      const testOut = await runPersonaStage(host, testerId, buildTesterPrompt(testerId, prdText, qaPlanText), `QA \xB7 #${testerId} (${attempt}/3)`);
      await appendHarnessReceipt("05_qa_report.md", `## ${testerId} (Attempt ${attempt})
${testOut.slice(0, 600)}`);
      const failed = /\b(fail|failed|error|assertionerror)\b/i.test(testOut) && !/\b0 failed\b/i.test(testOut);
      if (!failed) {
        await saveCp({ completedTesters: [...cp.completedTesters, testerId] });
        break;
      }
      if (attempt === 3) {
        host.post({ type: "error", message: `Harness escalated: #${testerId} failed after 3 attempts. Fix or say **continue** to retry QA.` });
        return;
      }
      const fixTarget = devTickets[0];
      emitStage(host, 4, `Dev (#${fixTarget.personaId}) \xB7 QA Fix`, `Fixing failures reported by #${testerId}...`, attempt);
      await runPersonaStage(host, fixTarget.personaId, buildDevTicketPrompt(fixTarget, prdText, archText, contractsText, testOut.slice(0, 1e3)), `Fix \xB7 #${fixTarget.personaId}`);
    }
  }
  await saveCp({ stage: "done" });
  await runProjectRead(host.client, host.modelId, (s) => host.post({ type: "agentStatus", status: `Manager: ${s}`, phase: "HARNESS" }), host.signal);
  host.post({ type: "info", message: "Harness Mode completed: PRD, QA Plan, Architecture, Implementation, and QA Verification finished." });
}

// src/ui/runners/harnessHost.ts
async function runHarnessTurn(ctx, modelId, text) {
  const turnId = `harness_${Date.now()}`;
  ctx.sessionCtrl.uiMessages.push({ type: "user", text });
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: "generationStart", turnId, phase: "HARNESS" });
  let streamBuf = "";
  const postWithHistory = (raw) => {
    const msg = raw;
    if (msg?.type === "streamToken" && typeof msg.delta === "string") {
      streamBuf += msg.delta;
    } else if (msg?.type === "assistantTurnEnd") {
      if (streamBuf.trim()) ctx.sessionCtrl.uiMessages.push({ type: "assistant", text: streamBuf });
      streamBuf = "";
    } else if (msg?.type === "info" && typeof msg.message === "string") {
      ctx.sessionCtrl.uiMessages.push({ type: "info", text: msg.message });
    } else if (msg?.type === "error" && typeof msg.message === "string") {
      ctx.sessionCtrl.uiMessages.push({ type: "error", text: msg.message });
    }
    ctx.post(raw);
  };
  try {
    await runHarnessWorkflow(
      {
        client: ctx.client,
        diffProvider: ctx.diffProvider,
        modelId,
        signal: ac.signal,
        post: postWithHistory,
        requestApproval: (call) => new Promise((r) => {
          if (ac.signal.aborted) {
            r(false);
            return;
          }
          const onAbort = () => {
            ctx.pendingApprovals.delete(call.id);
            r(false);
          };
          ac.signal.addEventListener("abort", onAbort, { once: true });
          ctx.pendingApprovals.set(call.id, (ok) => {
            ac.signal.removeEventListener("abort", onAbort);
            r(ok);
          });
        }),
        requestGateApproval: (title, question, preview) => new Promise((resolve5, reject) => {
          const onAbort = () => {
            ctx.setPendingDoubt(void 0);
            const e = new Error("Aborted");
            e.name = "AbortError";
            reject(e);
          };
          if (ac.signal.aborted) {
            onAbort();
            return;
          }
          ac.signal.addEventListener("abort", onAbort, { once: true });
          ctx.setPendingDoubt((ans) => {
            ac.signal.removeEventListener("abort", onAbort);
            const approved = !ans.skipped && ans.selected.some((s) => /approve/i.test(s));
            resolve5({ approved, feedback: ans.otherText || "" });
          });
          void ctx.notifyUser("info", `Studio Companion: ${title}`, "Open Chat", ctx.focusChatView);
          ctx.post({
            type: "interactiveDoubt",
            doubt: {
              title,
              question: `${question}

${preview}`,
              options: ["Approve & Continue", "Request Changes"],
              assumptions: [],
              placeholder: "Optional feedback if requesting changes..."
            }
          });
        })
      },
      text
    );
    void ctx.notifyUser("info", "Studio Companion: Harness Mode run finished.", "Open Chat", ctx.focusChatView);
  } catch (err) {
    if (!(err instanceof Error && err.name === "AbortError")) {
      const errMsg = `Harness error: ${err instanceof Error ? err.message : String(err)}`;
      ctx.sessionCtrl.uiMessages.push({ type: "error", text: errMsg });
      ctx.post({ type: "error", message: errMsg });
    }
  } finally {
    if (streamBuf.trim()) ctx.sessionCtrl.uiMessages.push({ type: "assistant", text: streamBuf });
    ctx.setAbortController(void 0);
    ctx.post({ type: "generationEnd", turnId });
    ctx.emitContextUsage();
    await ctx.persistSession();
  }
}

// src/ui/runners/pipelineHost.ts
async function runPipelineTurn(ctx, modelId, pipelineId, text) {
  const pipeline = await getPipelineById(pipelineId);
  if (!pipeline) {
    ctx.post({ type: "error", message: `Pipeline "${pipelineId}" not found in .studio_companion/config/pipelines/.` });
    return;
  }
  const turnId = `pipeline_${Date.now()}`;
  ctx.sessionCtrl.uiMessages.push({ type: "user", text });
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: "generationStart", turnId, phase: "PIPELINE" });
  try {
    const fastId = ctx.modelsCtrl.contextConfig.fast_model?.trim();
    const fastModelId = fastId && ctx.modelsCtrl.models.some((m) => m.id === fastId) ? fastId : void 0;
    await runCustomPipeline(
      {
        client: ctx.client,
        diffProvider: ctx.diffProvider,
        modelId,
        fastModelId,
        signal: ac.signal,
        post: ctx.post,
        requestApproval: (call) => new Promise((r) => {
          if (ac.signal.aborted) {
            r(false);
            return;
          }
          const onAbort = () => {
            ctx.pendingApprovals.delete(call.id);
            r(false);
          };
          ac.signal.addEventListener("abort", onAbort, { once: true });
          ctx.pendingApprovals.set(call.id, (ok) => {
            ac.signal.removeEventListener("abort", onAbort);
            r(ok);
          });
        }),
        requestGateApproval: (title, question, preview) => new Promise((resolve5, reject) => {
          const onAbort = () => {
            ctx.setPendingDoubt(void 0);
            const e = new Error("Aborted");
            e.name = "AbortError";
            reject(e);
          };
          if (ac.signal.aborted) {
            onAbort();
            return;
          }
          ac.signal.addEventListener("abort", onAbort, { once: true });
          ctx.setPendingDoubt((ans) => {
            ac.signal.removeEventListener("abort", onAbort);
            const approved = !ans.skipped && ans.selected.some((s) => /approve/i.test(s));
            resolve5({ approved, feedback: ans.otherText || "" });
          });
          void ctx.notifyUser("info", `Studio Companion: ${title}`, "Open Chat", ctx.focusChatView);
          ctx.post({
            type: "interactiveDoubt",
            doubt: {
              title,
              question: `${question}

${preview}`,
              options: ["Approve & Continue", "Request Changes"],
              assumptions: [],
              placeholder: "Optional feedback if requesting changes..."
            }
          });
        })
      },
      pipeline,
      text
    );
    void ctx.notifyUser("info", `Studio Companion: Pipeline "${pipeline.name}" finished.`, "Open Chat", ctx.focusChatView);
  } catch (err) {
    if (!(err instanceof Error && err.name === "AbortError")) {
      ctx.post({ type: "error", message: `Pipeline error: ${err instanceof Error ? err.message : String(err)}` });
    }
  } finally {
    ctx.setAbortController(void 0);
    ctx.post({ type: "generationEnd", turnId });
    ctx.emitContextUsage();
    await ctx.persistSession();
  }
}

// src/ui/runners/autoHost.ts
var vscode52 = __toESM(require("vscode"));

// src/engine/modes/auto/autoStateMachine.ts
var fs25 = __toESM(require("fs"));
var path27 = __toESM(require("path"));

// src/engine/modes/auto/workspaceIndex.ts
var vscode51 = __toESM(require("vscode"));
var fs24 = __toESM(require("fs"));
var path26 = __toESM(require("path"));
async function buildWorkspaceIndex(root, goal) {
  let workspaceFiles = [];
  try {
    const uris = await vscode51.workspace.findFiles("**/*", "**/{node_modules,.git,dist,__pycache__,.venv,venv,.studio_companion}/**", 300);
    workspaceFiles = uris.map((u) => vscode51.workspace.asRelativePath(u, false)).filter((p) => !isSensitiveFilePath(p)).sort();
  } catch {
    workspaceFiles = [];
  }
  const runner = detectRunnerInDir(root);
  const manifestParts = [];
  const hasUv = fs24.existsSync(path26.join(root, "uv.lock"));
  const hasVenv = fs24.existsSync(path26.join(root, ".venv")) || fs24.existsSync(path26.join(root, "venv"));
  if (hasUv || hasVenv) {
    manifestParts.push(`Python Env: ${hasUv ? "uv (uv.lock) + " : ""}${hasVenv ? ".venv" : "managed"} (run_terminal auto-activates .venv)`);
  }
  for (const mf of ["pyproject.toml", "package.json", "Cargo.toml", "go.mod"]) {
    const full = path26.join(root, mf);
    if (fs24.existsSync(full)) {
      try {
        manifestParts.push(`--- ${mf} ---
${fs24.readFileSync(full, "utf8").slice(0, 1500)}`);
      } catch {
      }
    }
  }
  const tokens = (goal.toLowerCase().match(/[a-z0-9_./-]{3,}/g) || []).filter((t) => t.length >= 3);
  const scored = workspaceFiles.map((f) => {
    const low = f.toLowerCase();
    let score = 0;
    for (const t of tokens) if (low.includes(t)) score += t.includes(".") || t.includes("/") ? 4 : 2;
    if (/(conftest|models|schema|base\.py|main\.py|app\.py)/i.test(low)) score += 1;
    return { f, score };
  }).sort((a, b) => b.score - a.score || a.f.localeCompare(b.f));
  const preloadedFiles = {};
  let budget = 5e3;
  for (const { f, score } of scored) {
    if (score < 2 || Object.keys(preloadedFiles).length >= 4 || budget <= 0) break;
    try {
      const full = path26.join(root, f);
      const stat = fs24.statSync(full);
      if (stat.isDirectory() || stat.size > 40 * 1024) continue;
      const content = fs24.readFileSync(full, "utf8").slice(0, 2200);
      preloadedFiles[f] = content;
      budget -= content.length;
    } catch {
    }
  }
  return {
    root,
    workspaceFiles,
    stack: runner.stack,
    testCommand: runner.testCommand,
    manifestSummary: manifestParts.join("\n\n") || `Detected stack: ${runner.stack}, runner: ${runner.runner}`,
    preloadedFiles
  };
}

// src/engine/modes/auto/autoStateMachine.ts
init_logger();
function stripThinkAndFences(raw) {
  const noThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fenced = noThink.match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)\n```$/);
  return (fenced ? fenced[1] : noThink).trim();
}
function parseJsonBlock(raw) {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const match = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] || cleaned.match(/\{[\s\S]*\}/)?.[0] || cleaned;
  try {
    return JSON.parse(match);
  } catch {
    return null;
  }
}
function readFilesMap(root, relPaths, validSet) {
  const out = {};
  for (const rel of relPaths.slice(0, 6)) {
    if (!validSet.has(rel)) continue;
    try {
      const full = path27.join(root, rel);
      if (fs25.existsSync(full) && !fs25.statSync(full).isDirectory()) out[rel] = fs25.readFileSync(full, "utf8").slice(0, 3500);
    } catch {
    }
  }
  return out;
}
async function runAutoStateMachine(host, goal, resumeLedger) {
  const { client, modelId, root, signal } = host;
  const setStatus = (status, phase) => host.post({ type: "agentStatus", status, phase });
  const postInfo = (message) => host.post({ type: "info", message });
  setStatus("Indexing workspace & environment...", "INDEX");
  const idx = await buildWorkspaceIndex(root, goal);
  logInfo("AutoSM", `INDEX files=${idx.workspaceFiles.length} testCmd=${idx.testCommand || "none"}`);
  const validFiles = new Set(idx.workspaceFiles);
  let ledger;
  let readMap = { ...idx.preloadedFiles };
  if (resumeLedger) {
    ledger = reconcileLedgerWithDisk({ ...resumeLedger, workspaceFiles: idx.workspaceFiles }, root);
    readMap = { ...readMap, ...readFilesMap(root, ledger.filesToRead, validFiles) };
    postInfo(`Resuming task from **${ledger.phase}** (${ledger.steps.filter((s) => s.status === "done").length}/${ledger.steps.length} steps complete).`);
  } else {
    setStatus("Planning concrete file steps...", "PLAN");
    const planPrompt = [
      `Goal: ${goal}`,
      `Manifest & Env:
${idx.manifestSummary}`,
      `Detected Test Command: ${idx.testCommand || "none"}`,
      `Workspace Files (ONLY reference existing paths from this list when reading/editing):
${idx.workspaceFiles.slice(0, 140).join("\n")}`,
      Object.keys(readMap).length ? `Preloaded Files:
${Object.entries(readMap).map(([k, v]) => `--- ${k} ---
${v}`).join("\n\n")}` : "",
      'Return ONLY valid JSON: {"files_to_read":["..."],"test_command":"...or null","steps":[{"title":"...","action":"create|edit|command","targetPath":"...","description":"..."}]} (max 6 steps).'
    ].filter(Boolean).join("\n\n");
    const rawPlan = await client.completeOnce(modelId, [
      { role: "system", content: "You are a precise software architect. Output ONLY valid JSON matching the requested schema." },
      { role: "user", content: planPrompt }
    ], signal, 0.1);
    const parsed = parseJsonBlock(rawPlan);
    if (!parsed?.steps || parsed.steps.length === 0) {
      logWarn("AutoSM", "PLAN returned no valid steps, falling back to agent loop");
      return { handled: false, touchedFiles: [], summary: "" };
    }
    const filesToRead = (parsed.files_to_read || []).filter((f) => validFiles.has(f));
    readMap = { ...readMap, ...readFilesMap(root, filesToRead, validFiles) };
    const steps = parsed.steps.slice(0, 6).map((s, i) => ({
      id: `step_${i + 1}`,
      title: String(s.title || `Step ${i + 1}`),
      action: s.action === "edit" || s.action === "command" ? s.action : "create",
      targetPath: String(s.targetPath || ""),
      description: String(s.description || s.title || ""),
      status: "pending"
    }));
    ledger = {
      taskId: `auto_${Date.now()}`,
      goal,
      phase: "EXECUTE",
      workspaceFiles: idx.workspaceFiles,
      testCommand: parsed.test_command ?? idx.testCommand,
      filesToRead,
      steps,
      completedFiles: [],
      fixAttempts: 0,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    await writeAutoLedger(ledger);
    postInfo(`**Plan (${steps.length} step${steps.length === 1 ? "" : "s"}):**
${steps.map((s, i) => `${i + 1}. ${s.title}${s.targetPath ? ` (\`${s.targetPath}\`)` : ""}`).join("\n")}`);
  }
  const snapshots = [];
  const touched = new Set(ledger.completedFiles);
  for (let i = 0; i < ledger.steps.length; i++) {
    if (signal.aborted) break;
    const step = ledger.steps[i];
    if (step.status === "done") continue;
    ledger.phase = "EXECUTE";
    logInfo("AutoSM", `EXECUTE [${i + 1}/${ledger.steps.length}] ${step.action} ${step.targetPath}`);
    setStatus(`[${i + 1}/${ledger.steps.length}] ${step.title}`, "EXECUTE");
    if (step.action === "command") {
      const out = await runStreamingTerminal(`auto_cmd_${i}`, step.targetPath || step.description, root, void 0, 45e3);
      step.status = /^Tool error:/i.test(out) ? "failed" : "done";
      step.notes = out.slice(0, 500);
      await writeAutoLedger(ledger);
      continue;
    }
    const existingTarget = step.targetPath && fs25.existsSync(path27.join(root, step.targetPath)) ? fs25.readFileSync(path27.join(root, step.targetPath), "utf8").slice(0, 4500) : "";
    const ctxFiles = Object.entries(readMap).map(([k, v]) => `--- ${k} ---
${v}`).join("\n\n");
    const codePrompt = [
      formatLedgerAwareness(ledger, step.id),
      `Current Step: ${step.title} (${step.action} ${step.targetPath})`,
      `Details: ${step.description}`,
      ctxFiles ? `Reference Files:
${ctxFiles}` : "",
      existingTarget ? `Current Content of ${step.targetPath}:
${existingTarget}` : "",
      `Output ONLY the complete final file content for "${step.targetPath}" with no prose or explanation.`
    ].filter(Boolean).join("\n\n");
    const rawCode = await client.completeOnce(modelId, [
      { role: "system", content: "You are an expert software engineer. Output ONLY the complete file source code." },
      { role: "user", content: codePrompt }
    ], signal, 0.1);
    const code = stripThinkAndFences(rawCode);
    if (code && step.targetPath) {
      const snap = await captureSnapshot("create_file", { path: step.targetPath });
      if (snap) snapshots.push(snap);
      const res = await executeTool("create_file", { path: step.targetPath, content: code, overwrite: true });
      if (!/^Tool error:/i.test(res.output)) {
        step.status = "done";
        touched.add(step.targetPath);
        ledger.completedFiles = Array.from(touched);
        readMap[step.targetPath] = code.slice(0, 3500);
      } else {
        step.status = "failed";
        step.notes = res.output;
      }
    } else {
      step.status = "failed";
    }
    await writeAutoLedger(ledger);
  }
  while (!signal.aborted && ledger.testCommand) {
    ledger.phase = "VERIFY";
    logInfo("AutoSM", `VERIFY cmd=${ledger.testCommand}`);
    setStatus(`Verifying: ${ledger.testCommand}`, "VERIFY");
    const vOut = await runStreamingTerminal(`auto_verify_${Date.now()}`, ledger.testCommand, root, void 0, 6e4);
    ledger.lastVerifyOutput = vOut.slice(0, 2e3);
    if (!/^Tool error:/i.test(vOut)) {
      ledger.phase = "DONE";
      await clearAutoLedger();
      if (snapshots.length > 0) await host.recordSnapshots(snapshots);
      const summary = `Completed ${ledger.steps.length} step(s) and verified with \`${ledger.testCommand}\`.`;
      postInfo(`\u2713 ${summary}
${vOut.slice(0, 500)}`);
      return { handled: true, touchedFiles: Array.from(touched), summary };
    }
    if (ledger.fixAttempts >= 2) {
      ledger.phase = "BLOCKED";
      await writeAutoLedger(ledger);
      if (snapshots.length > 0) await host.recordSnapshots(snapshots);
      const msg = `\u26A0\uFE0F Tests failed after ${ledger.fixAttempts} fix attempt(s). Say **/continue** to resume fixing:
${vOut.slice(0, 800)}`;
      host.post({ type: "error", message: msg });
      return { handled: true, touchedFiles: Array.from(touched), summary: msg };
    }
    ledger.phase = "FIX";
    ledger.fixAttempts++;
    setStatus(`Fixing test failure (${ledger.fixAttempts}/2)...`, "FIX");
    const fixRaw = await client.completeOnce(modelId, [
      { role: "system", content: 'Fix the failing tests. Return ONLY JSON: {"targetPath":"...","content":"full updated file content"}.' },
      { role: "user", content: `${formatLedgerAwareness(ledger)}

Files:
${Object.entries(readMap).map(([k, v]) => `--- ${k} ---
${v}`).join("\n\n")}` }
    ], signal, 0.1);
    const fix = parseJsonBlock(fixRaw);
    if (!fix?.targetPath || !fix?.content) {
      ledger.phase = "BLOCKED";
      await writeAutoLedger(ledger);
      break;
    }
    const snap = await captureSnapshot("create_file", { path: fix.targetPath });
    if (snap) snapshots.push(snap);
    await executeTool("create_file", { path: fix.targetPath, content: stripThinkAndFences(fix.content), overwrite: true });
    touched.add(fix.targetPath);
    readMap[fix.targetPath] = stripThinkAndFences(fix.content).slice(0, 3500);
    await writeAutoLedger(ledger);
  }
  ledger.phase = "DONE";
  await clearAutoLedger();
  if (snapshots.length > 0) await host.recordSnapshots(snapshots);
  const doneSummary = `Completed ${ledger.steps.filter((s) => s.status === "done").length}/${ledger.steps.length} step(s).`;
  postInfo(`\u2713 ${doneSummary}`);
  return { handled: true, touchedFiles: Array.from(touched), summary: doneSummary };
}

// src/ui/runners/autoHost.ts
init_scratchpad();
async function runAutoTurn(ctx, modelId, text, resumeLedger) {
  const root = vscode52.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) return false;
  const turnId = `auto_${Date.now()}`;
  ctx.sessionCtrl.markCheckpoint(turnId);
  ctx.sessionCtrl.uiMessages.push({ type: "user", text });
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: "generationStart", turnId, phase: resumeLedger ? "RESUME" : "AUTO" });
  const postWithHistory = (raw) => {
    const msg = raw;
    if (msg?.type === "info" && typeof msg.message === "string") {
      ctx.sessionCtrl.uiMessages.push({ type: "info", text: msg.message });
    } else if (msg?.type === "error" && typeof msg.message === "string") {
      ctx.sessionCtrl.uiMessages.push({ type: "error", text: msg.message });
    }
    ctx.post(raw);
  };
  try {
    const res = await runAutoStateMachine(
      {
        client: ctx.client,
        modelId,
        root,
        signal: ac.signal,
        post: postWithHistory,
        recordSnapshots: (snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, "auto")
      },
      text,
      resumeLedger
    );
    if (!res.handled) {
      ctx.sessionCtrl.uiMessages.pop();
      return false;
    }
    void appendWorkLog({
      phase: "AUTO",
      action: res.summary.slice(0, 130),
      detail: `Files: ${res.touchedFiles.join(", ") || "none"} \xB7 Mode: auto`
    });
    ctx.post({
      type: "turnComplete",
      turnId,
      summary: res.summary,
      touchedFiles: res.touchedFiles,
      hasGitBranch: await isGitRepo()
    });
    return true;
  } catch (err) {
    if (!(err instanceof Error && err.name === "AbortError")) {
      const m = err instanceof Error ? err.message : String(err);
      postWithHistory({ type: "error", message: `Auto state machine error: ${m}` });
    }
    return true;
  } finally {
    ctx.setAbortController(void 0);
    ctx.post({ type: "generationEnd", turnId });
    await ctx.persistSession();
  }
}

// src/ui/controllers/userMessagePipeline.ts
init_turnSetup();

// src/ui/runners/agentTurnRunner.ts
init_scratchpad();
var vscode53 = __toESM(require("vscode"));
init_logger();
async function runNormalAgentTurn(opts) {
  const { host, turnId, rawText, turnModelId, effectiveMode, activePersona, preprocess, reasoningEffort, reasoningControl, signal } = opts;
  const vsCfg = vscode53.workspace.getConfiguration("studioCompanion");
  const ctxCfg = await readContextConfig();
  const batchMs = resolveClampedInt(ctxCfg.stream_batch_interval_ms, vsCfg.get("streamBatchIntervalMs"), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250);
  const batcher = createStreamBatcher(host.post, batchMs);
  let editedFileCount = 0;
  let maxStepsHit = null;
  const turnTouchedFiles = [];
  let turnReasoning = "";
  let turnAssistant = "";
  let lastAssistantSummary = "";
  const flushTurnBuffers = () => {
    batcher.flush();
    if (turnReasoning.trim()) host.uiMessages.push({ type: "think", text: turnReasoning });
    if (turnAssistant.trim()) {
      lastAssistantSummary = turnAssistant.replace(/\s+/g, " ").trim();
      host.uiMessages.push({ type: "assistant", text: turnAssistant });
    }
    turnReasoning = "";
    turnAssistant = "";
  };
  try {
    const updatedHistory = await runAgentLoop(
      host.client,
      host.diffProvider,
      turnModelId,
      effectiveMode,
      host.history,
      signal,
      {
        onStatus: (status) => host.post({
          type: "agentStatus",
          status: activePersona ? `#${activePersona.id} \xB7 ${status}` : status,
          phase: activePersona ? `#${activePersona.id.toUpperCase()}` : effectiveMode.toUpperCase()
        }),
        onReasoning: (delta) => {
          turnReasoning += delta;
          batcher.pushReasoning(delta);
        },
        onToken: (delta) => {
          turnAssistant += delta;
          batcher.pushToken(delta);
        },
        onAssistantTurnEnd: () => {
          flushTurnBuffers();
          host.post({ type: "assistantTurnEnd" });
        },
        onToolStart: (call, requiresApproval, previewDiff, guardrailReason, isEscalation) => {
          batcher.flush();
          host.uiMessages.push({ type: "tool", callId: call.id, toolName: call.function.name, toolArgs: call.function.arguments || "{}", diff: previewDiff });
          host.post({ type: "toolStart", call, requiresApproval, previewDiff, guardrailReason, isEscalation });
          if (requiresApproval) {
            void host.notifyUser(
              isEscalation ? "warn" : "info",
              isEscalation ? `Studio Companion: ${guardrailReason || call.function.name} \u2014 Human approval required.` : `Studio Companion: Approve ${call.function.name} in chat to continue.`,
              "Open Chat",
              () => host.focusChatView()
            );
          }
        },
        onToolOutput: (callId, chunk) => batcher.pushToolOutput(callId, chunk),
        onToolFinish: (callId, result, diff) => {
          batcher.flush();
          const rec = [...host.uiMessages].reverse().find((m) => m.type === "tool" && m.callId === callId);
          if (rec) {
            rec.toolResult = result;
            if (diff) rec.diff = diff;
          }
          host.post({ type: "toolFinish", callId, result, diff });
        },
        onSnapshots: async (snapshots) => {
          for (const s of snapshots) if (!turnTouchedFiles.includes(s.relPath)) turnTouchedFiles.push(s.relPath);
          editedFileCount = turnTouchedFiles.length;
          await host.recordSnapshots(turnId, snapshots);
        },
        onUsage: (usage) => {
          if (usage.prompt_tokens > 0) host.lastPromptTokens = usage.prompt_tokens;
          host.emitContextUsage(usage.tokensPerSec);
        },
        onMaxStepsReached: (limit) => {
          maxStepsHit = limit;
        },
        requestApproval: (call) => host.requestApproval(call),
        requestEscalation: (info) => host.requestEscalation(info),
        consumeSteeringMessages: () => host.consumeSteeringMessages(),
        registerSteerInterrupt: host.registerSteerInterrupt
      },
      host.currentMethodology,
      activePersona,
      { disableTools: !preprocess.useTools, temperatureOverride: preprocess.temperatureOverride, maxTokensOverride: preprocess.maxTokensOverride, maxTokens: host.maxTokens, autoCompactThreshold: host.autoCompactThreshold, reasoningEffort, reasoningControl }
    );
    if (maxStepsHit !== null && !signal.aborted) {
      const limitMsg = `\u26A0\uFE0F Stopped: reached maxAgentSteps limit (${maxStepsHit}). Increase "studioCompanion.maxAgentSteps" in VS Code Settings or set "max_agent_steps" in .studio_companion/config/context_config.json.`;
      host.uiMessages.push({ type: "info", text: limitMsg });
      host.post({ type: "info", message: limitMsg });
      host.post({
        type: "agentStatus",
        status: `Stopped at maxAgentSteps (${maxStepsHit})`,
        phase: activePersona ? `#${activePersona.id.toUpperCase()}` : effectiveMode.toUpperCase()
      });
    }
    if (editedFileCount > 0 && !signal.aborted) {
      const freshCfg = await readContextConfig();
      const verifyCmd = freshCfg.verify_command;
      const root = vscode53.workspace.workspaceFolders?.[0]?.uri.fsPath;
      if (verifyCmd && root) {
        const termTimeoutMs = resolveClampedInt(freshCfg.terminal_timeout_seconds, vsCfg.get("terminalTimeoutSeconds"), DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600) * 1e3;
        host.post({ type: "agentStatus", status: `Verifying: ${verifyCmd}`, phase: "VERIFY" });
        const vOut = await runStreamingTerminal(`verify_${turnId}`, verifyCmd, root, void 0, termTimeoutMs);
        const failed = /^Tool error:/i.test(vOut);
        const vMsg = `${failed ? "\u26A0\uFE0F Verify failed" : "\u2713 Verify passed"} (${verifyCmd}):
${vOut.slice(0, 600)}`;
        host.uiMessages.push({ type: failed ? "error" : "info", text: vMsg });
        host.post({ type: failed ? "error" : "info", message: vMsg });
      }
    }
    if (preprocess.intent === "task") {
      const filesSummary = turnTouchedFiles.length > 0 ? turnTouchedFiles.join(", ") : "none";
      const outcome = (lastAssistantSummary || rawText).replace(/\s+/g, " ").trim().slice(0, 130);
      void appendWorkLog({
        phase: effectiveMode.toUpperCase(),
        action: outcome,
        detail: `Files: ${filesSummary} \xB7 Mode: ${effectiveMode}`
      });
      const baseSummary = editedFileCount > 0 ? `Updated ${editedFileCount} file(s): ${turnTouchedFiles.join(", ")}` : "Task step finished.";
      host.post({
        type: "turnComplete",
        turnId,
        summary: maxStepsHit !== null ? `${baseSummary} (Stopped at maxAgentSteps limit: ${maxStepsHit})` : baseSummary,
        touchedFiles: turnTouchedFiles,
        hasGitBranch: await isGitRepo(),
        hitMaxSteps: maxStepsHit !== null,
        maxStepsLimit: maxStepsHit
      });
    }
    if (editedFileCount > 0) {
      void host.notifyUser("info", `Studio Companion updated ${editedFileCount} file(s). Review changes in chat.`, "Review Changes", () => host.focusChatView());
    }
    if (host.maxTokens && (host.lastPromptTokens ?? 0) >= host.maxTokens * host.autoCompactThreshold && updatedHistory.length >= 2) {
      await host.onCompactNeeded();
    }
    return updatedHistory;
  } catch (err) {
    if (!(err instanceof Error && err.name === "AbortError")) {
      const errText = err instanceof Error ? err.message : String(err);
      void appendWorkLog({ phase: "ERROR", action: "Agent turn failed", detail: `Error: ${errText.slice(0, 140)}` });
      const fullMsg = failLoudly("AgentTurn", "Request failed", err, { postToWebview: (m) => host.post(m) });
      host.uiMessages.push({ type: "error", text: fullMsg });
    }
    return host.history;
  } finally {
    flushTurnBuffers();
  }
}

// src/ui/controllers/userMessagePipeline.ts
init_logger();
async function runUserMessagePipeline(state, modelId, mode, methodology, text, attachment) {
  const { ctx } = state;
  if (!modelId) {
    ctx.post({ type: "error", message: "Select a model in LM Studio first." });
    return;
  }
  ctx.modelsCtrl.selectedModelId = modelId;
  ctx.setMode(mode);
  ctx.setMethodology(methodology);
  if (await tryHandleSlashCommand(createSlashHost(ctx), text)) return;
  const isSlashContinue = /^\/continue(?:\s+|$)/i.test(text.trim());
  const continueRequested = isSlashContinue || isContinueCommand(text);
  const continueNote = isSlashContinue ? text.trim().slice("/continue".length).trim() : "";
  ctx.post({ type: "agentStatus", status: "Routing & preprocessing...", phase: "PREPROCESS" });
  await ctx.modelsCtrl.reloadConfig();
  const hasAttachments = Boolean(attachment) || ctx.attachments.manualFiles.length > 0 || ctx.attachments.attachedImages.length > 0;
  const { persona: activePersona, cleanedText } = await resolvePersonaFromPrompt(text, ctx.getStickyPersonaId());
  const baseModelId = activePersona?.model && ctx.modelsCtrl.models.some((m) => m.id === activePersona.model) ? activePersona.model : modelId;
  const route = await resolveTurnRoute({
    client: ctx.client,
    rawText: text,
    hasAttachments,
    turnModelId: baseModelId,
    routing: ctx.modelsCtrl.contextConfig.routing,
    fastModel: ctx.modelsCtrl.contextConfig.fast_model,
    availableModels: ctx.modelsCtrl.models,
    llmRouterTimeoutMs: ctx.modelsCtrl.contextConfig.llm_router_timeout_ms
  });
  const preprocess = route.preprocess;
  const turnModelId = activePersona?.model ? baseModelId : route.targetModelId;
  logInfo("Pipeline", `mode=${mode} intent=${preprocess.intent} tier=${route.tier} model=${turnModelId} effort=${route.reasoningEffort} continue=${continueRequested}`);
  let effectivePrompt = activePersona ? cleanedText : text;
  if (continueRequested && mode !== "readonly") {
    const cp = await defaultCheckpointStore.getActiveCheckpoint();
    if (cp?.kind === "harness") {
      await runHarnessTurn(ctx, turnModelId, text);
      return;
    }
    if (cp?.kind === "pipeline") {
      await runPipelineTurn(ctx, turnModelId, cp.checkpoint.pipelineId, text);
      return;
    }
    if (cp?.kind === "auto") {
      await runAutoTurn(ctx, turnModelId, continueNote ? `${cp.checkpoint.goal}
Note: ${continueNote}` : cp.checkpoint.goal, cp.checkpoint);
      return;
    }
    if (ctx.sessionCtrl.history.length === 0) {
      ctx.post({ type: "info", message: "Nothing to continue \u2014 no active harness, pipeline, or prior session history found." });
      return;
    }
    effectivePrompt = `Resume from where the previous run stopped, crashed, or failed. Inspect the last tool output, error, or unfinished step in history, resolve any blocker, and complete the remaining work without repeating finished steps.${continueNote ? ` Additional user direction: ${continueNote}` : ""}`;
  }
  if (preprocess.intent === "task") {
    await ensureProjectGuidance({
      client: ctx.client,
      modelId: turnModelId,
      mode,
      alreadyPrompted: state.guidancePromptedThisSession,
      onMarkPrompted: state.onMarkGuidancePrompted,
      post: ctx.post
    });
  }
  let attachedContext = "";
  if (preprocess.intent !== "conversational" && continueRequested) {
    attachedContext = await buildGroundingPack(text, preprocess.intent);
  } else if (preprocess.intent !== "conversational") {
    ctx.attachments.syncActiveFile();
    const blocks = ctx.attachments.buildContextBlocks(attachment);
    if (!preprocess.skipTargetFolderPrompt) {
      const folder = await resolveTargetFolderIfNeeded({ userText: text, mode, hasManualFiles: ctx.attachments.manualFiles.length > 0 });
      if (folder && folder !== ".") blocks.unshift(`Target Folder Selected by User: ${folder}`);
    }
    blocks.push(...await resolveSmartMentions(text));
    const grounding = await buildGroundingPack(text, preprocess.intent);
    if (grounding) blocks.push(grounding);
    attachedContext = blocks.join("\n\n");
  }
  const modeReg = new ModeRegistry();
  modeReg.register({ id: "pipeline", canHandle: (i) => i.mode.startsWith("pipeline:") && !i.skipExpressPlanner, run: () => runPipelineTurn(ctx, turnModelId, mode.slice("pipeline:".length), attachedContext ? `${effectivePrompt}

${attachedContext}` : effectivePrompt) });
  modeReg.register({ id: "harness", canHandle: (i) => i.mode === "harness" && !i.skipExpressPlanner, run: () => runHarnessTurn(ctx, turnModelId, attachedContext ? `${effectivePrompt}

${attachedContext}` : effectivePrompt) });
  modeReg.register({ id: "express", canHandle: (i) => i.mode === "express" && !i.skipExpressPlanner, run: () => startOrRefineExpressPlan(createExpressHost(ctx), modelId, turnModelId, text, effectivePrompt, attachedContext, activePersona) });
  const matchedRunner = modeReg.resolve({ mode, skipExpressPlanner: preprocess.skipExpressPlanner });
  if (matchedRunner) {
    await matchedRunner.run({ mode, skipExpressPlanner: preprocess.skipExpressPlanner });
    return;
  }
  if (mode === "auto" && preprocess.intent === "task" && !preprocess.skipExpressPlanner && !continueRequested && await runAutoTurn(ctx, turnModelId, attachedContext ? `${effectivePrompt}

${attachedContext}` : effectivePrompt)) return;
  const threshold = ctx.modelsCtrl.contextConfig.auto_compact_threshold;
  const maxTokens = ctx.modelsCtrl.getActiveContextLength();
  const sysTokens = estimateTextTokens(getMessageTextContent(buildSystemPrompt(mode).content));
  const currentUsed = Math.max(ctx.sessionCtrl.lastPromptTokens ?? 0, sysTokens + estimateHistoryTokens(ctx.sessionCtrl.history) + estimateTextTokens(attachedContext));
  if (maxTokens && currentUsed >= maxTokens * threshold && ctx.sessionCtrl.history.length >= 2) await ctx.runCompaction();
  const turnId = `turn_${Date.now()}`;
  ctx.sessionCtrl.markCheckpoint(turnId);
  ctx.sessionCtrl.uiMessages.push({ type: "user", text });
  ctx.steeringQueue.length = 0;
  const abortController = new AbortController();
  ctx.setAbortController(abortController);
  const effectiveMode = preprocess.readOnlyTools && mode !== "readonly" ? "readonly" : mode;
  ctx.post({ type: "generationStart", turnId, phase: continueRequested ? "RESUME" : preprocess.intent === "conversational" ? "CHAT" : effectiveMode.toUpperCase() });
  ctx.post({ type: "agentStatus", status: `${route.tier === "chat_no_think" ? "Fast chat (no-think)" : `Effort: ${route.reasoningEffort}`} \xB7 ${turnModelId}`, phase: "PREPROCESS" });
  let discoveryContext = "";
  if (!continueRequested && !preprocess.skipMethodologyDiscovery && effectiveMode !== "readonly" && methodology !== "standard") {
    try {
      discoveryContext = await createExpressHost(ctx).runInteractiveDiscoveryIfNeeded(modelId, text, attachedContext, abortController.signal);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        ctx.setAbortController(void 0);
        ctx.post({ type: "generationEnd", turnId });
        return;
      }
    }
  }
  const combined = [attachedContext, discoveryContext].filter(Boolean).join("\n\n");
  const userText = combined ? `${effectivePrompt}

${combined}` : effectivePrompt;
  const turnImages = [...ctx.attachments.attachedImages];
  if (turnImages.length > 0) {
    const parts = [{ type: "text", text: userText }, ...turnImages.map((img) => ({ type: "image_url", image_url: { url: img.dataUrl } }))];
    ctx.sessionCtrl.history.push({ role: "user", content: parts });
    ctx.attachments.attachedImages = [];
    ctx.attachments.emitAttachments();
  } else {
    ctx.sessionCtrl.history.push({ role: "user", content: userText });
  }
  ctx.emitContextUsage();
  try {
    ctx.sessionCtrl.history = await runNormalAgentTurn({
      host: {
        client: ctx.client,
        diffProvider: ctx.diffProvider,
        uiMessages: ctx.sessionCtrl.uiMessages,
        history: ctx.sessionCtrl.history,
        get lastPromptTokens() {
          return ctx.sessionCtrl.lastPromptTokens;
        },
        set lastPromptTokens(v) {
          ctx.sessionCtrl.lastPromptTokens = v;
        },
        currentMethodology: methodology,
        recordSnapshots: (tId, snaps) => ctx.sessionCtrl.recordSnapshots(tId, snaps, mode),
        requestApproval: (call) => new Promise((r) => {
          if (abortController.signal.aborted) {
            r(false);
            return;
          }
          const onAbort = () => {
            ctx.pendingApprovals.delete(call.id);
            r(false);
          };
          abortController.signal.addEventListener("abort", onAbort, { once: true });
          ctx.pendingApprovals.set(call.id, (ok) => {
            abortController.signal.removeEventListener("abort", onAbort);
            r(ok);
          });
        }),
        requestEscalation: (info) => new Promise((r) => {
          state.setPendingEscalation(r);
          ctx.post({ type: "expressEscalation", ...info });
        }),
        consumeSteeringMessages: () => ctx.steeringQueue.splice(0, ctx.steeringQueue.length),
        registerSteerInterrupt: (fn) => ctx.setSteerInterrupt?.(fn),
        emitContextUsage: ctx.emitContextUsage,
        post: ctx.post,
        notifyUser: ctx.notifyUser,
        focusChatView: ctx.focusChatView,
        onCompactNeeded: () => ctx.runCompaction(),
        maxTokens,
        autoCompactThreshold: threshold
      },
      turnId,
      rawText: text,
      turnModelId,
      effectiveMode,
      activePersona,
      preprocess,
      reasoningEffort: route.reasoningEffort,
      reasoningControl: route.reasoningControl,
      signal: abortController.signal
    });
  } finally {
    ctx.setAbortController(void 0);
    ctx.setSteerInterrupt?.(void 0);
    ctx.steeringQueue.length = 0;
    ctx.post({ type: "generationEnd", turnId });
    ctx.emitContextUsage();
    await ctx.persistSession();
  }
}

// src/ui/sidebar/SidebarProvider.ts
var SidebarProvider = class {
  constructor(extensionUri, diffProvider) {
    this.extensionUri = extensionUri;
    this.diffProvider = diffProvider;
    this.modelsCtrl = new ModelController(this.client, (m) => this.post(m));
    this.sessionCtrl = new SessionController(this.diffProvider, (m) => this.post(m));
    this.disposables.push(...registerWorkspaceWatchers({
      client: this.client,
      getSelectedModelId: () => this.modelsCtrl.selectedModelId,
      onSyncActiveFile: () => this.attachments.syncActiveFile(),
      onReloadContextConfig: () => this.modelsCtrl.reloadConfig(),
      onEmitContextUsage: () => this.emitContextUsage(),
      post: (m) => this.post(m)
    }));
  }
  static viewType = "studioCompanion.chatView";
  view;
  client = new LMStudioClient();
  micRecorder = new NativeMicRecorder();
  disposables = [];
  modelsCtrl;
  sessionCtrl;
  currentMode = "manual";
  currentMethodology = "standard";
  awaitingExpressPlanConfirm = false;
  activeExpressPersona = null;
  guidancePromptedThisSession = false;
  stickyPersonaId = null;
  steeringQueue = [];
  steerInterrupt;
  abortController;
  pendingApprovals = /* @__PURE__ */ new Map();
  pendingEscalation;
  pendingDoubt;
  attachments = new AttachmentManager({
    post: (m) => this.post(m),
    getSelectedModel: () => this.modelsCtrl.getSelectedModel(),
    onAttachmentsChanged: () => this.emitContextUsage()
  });
  dispose() {
    this.abortController?.abort();
    this.micRecorder.cancel();
    this.disposables.forEach((d) => d.dispose());
  }
  resolveWebviewView(webviewView) {
    this.view = webviewView;
    webviewView.webview.options = { enableScripts: true, localResourceRoots: [vscode54.Uri.joinPath(this.extensionUri, "dist")] };
    webviewView.webview.html = getWebviewHtml(webviewView.webview, this.extensionUri);
    const routerHost = createRouterHost(this.getProviderContext(), () => this.handleReady());
    webviewView.webview.onDidReceiveMessage(async (msg) => {
      try {
        await routeWebviewMessage(routerHost, msg);
      } catch (err) {
        failLoudly(`WebviewMessage:${String(msg?.type || "unknown")}`, `Failed handling "${String(msg?.type || "unknown")}"`, err, { postToWebview: (m) => this.post(m) });
      }
    });
  }
  getSelectedModelId = () => this.modelsCtrl.selectedModelId;
  refreshModels = () => this.modelsCtrl.refreshModels(() => this.emitContextUsage());
  prefillPrompt = (text) => this.post({ type: "prefillPrompt", text });
  runInlineEdit = () => runInlineQuickEdit(this.client, this.diffProvider, this.modelsCtrl.selectedModelId);
  async copyDebugReport(extensionVersion) {
    const report = await buildRedactedDebugReport({ extensionVersion, selectedModelId: this.modelsCtrl.selectedModelId, loadedModelsCount: this.modelsCtrl.models.filter((m) => m.state === "loaded").length, mode: this.currentMode, methodology: this.currentMethodology });
    await vscode54.env.clipboard.writeText(report);
    vscode54.window.showInformationMessage("Studio Companion: Redacted debug report copied to clipboard.");
  }
  attachActiveSelection() {
    const sel = getActiveSelection();
    if (!sel) {
      vscode54.window.showInformationMessage("Select some code in an editor first.");
      return;
    }
    this.post({ type: "selectionAttached", selection: sel });
  }
  getProviderContext() {
    const self = this;
    return {
      client: this.client,
      diffProvider: this.diffProvider,
      micRecorder: this.micRecorder,
      modelsCtrl: this.modelsCtrl,
      sessionCtrl: this.sessionCtrl,
      attachments: this.attachments,
      getMode: () => self.currentMode,
      setMode: (m) => {
        self.currentMode = m;
      },
      getMethodology: () => self.currentMethodology,
      setMethodology: (m) => {
        self.currentMethodology = m;
      },
      getAwaitingExpressPlanConfirm: () => self.awaitingExpressPlanConfirm,
      setAwaitingExpressPlanConfirm: (v) => {
        self.awaitingExpressPlanConfirm = v;
      },
      getActiveExpressPersona: () => self.activeExpressPersona,
      setActiveExpressPersona: (p) => {
        self.activeExpressPersona = p;
      },
      getStickyPersonaId: () => self.stickyPersonaId,
      setStickyPersonaId: (id) => {
        self.stickyPersonaId = id;
      },
      getAbortController: () => self.abortController,
      setAbortController: (ac) => {
        self.abortController = ac;
      },
      steeringQueue: this.steeringQueue,
      setSteerInterrupt: (fn) => {
        self.steerInterrupt = fn;
      },
      triggerSteerInterrupt: () => self.steerInterrupt?.(),
      pendingApprovals: this.pendingApprovals,
      getPendingEscalation: () => self.pendingEscalation,
      setPendingEscalation: (fn) => {
        self.pendingEscalation = fn;
      },
      getPendingDoubt: () => self.pendingDoubt,
      setPendingDoubt: (fn) => {
        self.pendingDoubt = fn;
      },
      emitContextUsage: () => this.emitContextUsage(),
      persistSession: () => this.persistSession(),
      resetSession: () => this.resetSession(),
      refreshModels: () => this.refreshModels(),
      runCompaction: (f) => this.runCompaction(f),
      handleUserMessage: (m, mode, meth, txt, att) => runUserMessagePipeline({
        ctx: self.getProviderContext(),
        guidancePromptedThisSession: self.guidancePromptedThisSession,
        onMarkGuidancePrompted: () => {
          self.guidancePromptedThisSession = true;
        },
        setPendingEscalation: (fn) => {
          self.pendingEscalation = fn;
        }
      }, m, mode, meth, txt, att),
      post: (m) => this.post(m),
      notifyUser: (l, msg, lbl, fn) => this.notifyUser(l, msg, lbl, fn),
      focusChatView: () => vscode54.commands.executeCommand("studioCompanion.chatView.focus")
    };
  }
  async handleReady() {
    ensureTerminalConfig();
    await this.modelsCtrl.reloadConfig();
    if (!this.sessionCtrl.sessionRestored) {
      const cfg = vscode54.workspace.getConfiguration("studioCompanion");
      this.currentMode = cfg.get("defaultMode") || "manual";
      this.currentMethodology = cfg.get("defaultMethodology") || "standard";
      this.sessionCtrl.sessionRestored = true;
      const latest = await loadLatestSession();
      if (latest && ((latest.uiMessages?.length ?? 0) > 0 || (latest.history?.length ?? 0) > 0)) {
        this.sessionCtrl.applyLoadedSession(latest, (m, meth, mod) => {
          this.currentMode = m;
          this.currentMethodology = meth;
          if (mod) this.modelsCtrl.selectedModelId = mod;
        });
      }
    }
    this.post({ type: "initMode", mode: this.currentMode, methodology: this.currentMethodology });
    this.attachments.syncActiveFile();
    await this.refreshModels();
    if (this.modelsCtrl.models.length === 0) {
      this.post({ type: "info", message: "LM Studio not detected or no models loaded. Start LM Studio local server (port 1234) and click Refresh." });
    }
    if (this.sessionCtrl.uiMessages.length > 0) {
      this.post({ type: "restoreSession", session: { id: this.sessionCtrl.currentSessionId, title: generateSessionTitle(this.sessionCtrl.uiMessages, this.sessionCtrl.history), mode: this.currentMode, methodology: this.currentMethodology, uiMessages: this.sessionCtrl.uiMessages } });
    }
    this.emitContextUsage();
    this.sessionCtrl.emitChangedFiles(this.currentMode);
    void emitWorkspaceFileList((m) => this.post(m));
    void emitPersonaList((m) => this.post(m));
    void emitPipelineList((m) => this.post(m));
    const themeCfg = await readThemeConfig();
    this.post({ type: "themeChanged", theme: themeCfg.theme, fontFamily: themeCfg.fontFamily, overrides: themeCfg.overrides });
  }
  emitContextUsage = () => this.modelsCtrl.emitContextUsage({ mode: this.currentMode, methodology: this.currentMethodology, history: this.sessionCtrl.history, attachmentTokens: this.attachments.getEstimatedTokens(), lastPromptTokens: this.sessionCtrl.lastPromptTokens });
  persistSession = () => this.sessionCtrl.persistCurrentSession({ mode: this.currentMode, methodology: this.currentMethodology, selectedModelId: this.modelsCtrl.selectedModelId });
  resetSession() {
    this.abortController?.abort();
    this.awaitingExpressPlanConfirm = false;
    this.sessionCtrl.resetActiveSessionView({ mode: this.currentMode, methodology: this.currentMethodology, emitUsage: () => this.emitContextUsage() });
  }
  async runCompaction(customFocus) {
    if (!this.modelsCtrl.selectedModelId) {
      this.post({ type: "error", message: "Select a model before compacting." });
      return;
    }
    if (this.sessionCtrl.history.length < 2) {
      this.post({ type: "info", message: "Conversation is already short enough\u2014nothing to compact." });
      return;
    }
    this.post({ type: "compacting", active: true });
    try {
      const outcome = await compactConversation(this.client, this.modelsCtrl.selectedModelId, this.sessionCtrl.history, customFocus);
      if (outcome) {
        this.sessionCtrl.history = outcome.newHistory;
        this.sessionCtrl.lastPromptTokens = null;
        this.sessionCtrl.uiMessages.push({ type: "compacted", compactResult: outcome.result });
        this.post({ type: "compacted", result: outcome.result });
        this.emitContextUsage();
        await this.persistSession();
      }
    } catch (err) {
      failLoudly("Compaction", "Conversation compaction failed", err, { postToWebview: (m) => this.post(m) });
    } finally {
      this.post({ type: "compacting", active: false });
    }
  }
  async notifyUser(level, message, actionLabel, onAction) {
    if (!vscode54.window.state.focused) sendOsNotification("Studio Companion", message, level);
    const picked = actionLabel ? await (level === "warn" ? vscode54.window.showWarningMessage : vscode54.window.showInformationMessage)(message, actionLabel) : await (level === "warn" ? vscode54.window.showWarningMessage : vscode54.window.showInformationMessage)(message);
    if (picked && picked === actionLabel && onAction) onAction();
  }
  post = (message) => {
    void this.view?.webview.postMessage(message);
  };
};

// src/engine/modes/inline/codeActions.ts
var vscode55 = __toESM(require("vscode"));
var StudioCodeActionProvider = class {
  static providedCodeActionKinds = [
    vscode55.CodeActionKind.QuickFix,
    vscode55.CodeActionKind.Refactor
  ];
  provideCodeActions(_document, range, context) {
    const actions = [];
    if (context.diagnostics.length > 0) {
      const fix = new vscode55.CodeAction(
        "Studio Companion: Fix diagnostics in selection",
        vscode55.CodeActionKind.QuickFix
      );
      const messages = context.diagnostics.map((d) => `Line ${d.range.start.line + 1}: ${d.message}`).join("; ");
      fix.command = {
        command: "studioCompanion.askWithContext",
        title: "Fix with Studio Companion",
        arguments: [`Fix the following diagnostics in the attached code: ${messages}`]
      };
      actions.push(fix);
    }
    if (!range.isEmpty) {
      const explain = new vscode55.CodeAction(
        "Studio Companion: Explain selection",
        vscode55.CodeActionKind.Refactor
      );
      explain.command = {
        command: "studioCompanion.askWithContext",
        title: "Explain selection",
        arguments: ["Explain what this selected code does and point out any potential bugs."]
      };
      actions.push(explain);
      const refactor = new vscode55.CodeAction(
        "Studio Companion: Refactor selection",
        vscode55.CodeActionKind.Refactor
      );
      refactor.command = {
        command: "studioCompanion.askWithContext",
        title: "Refactor selection",
        arguments: ["Refactor this selected code for clarity and maintainability."]
      };
      actions.push(refactor);
    }
    return actions;
  }
};

// src/engine/modes/inline/inlineCompletion.ts
var vscode56 = __toESM(require("vscode"));
init_logger();
function cleanCompletionText(raw) {
  let text = (raw || "").replace(/<think>[\s\S]*?<\/think>/gi, "");
  text = text.replace(/<\|fim_(?:prefix|suffix|middle|pad)\|>/g, "").replace(/<CURSOR>/g, "");
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    const lines = trimmed.split(/\r?\n/);
    if (lines[0].startsWith("```")) lines.shift();
    if (lines.length > 0 && lines[lines.length - 1].trim() === "```") lines.pop();
    text = lines.join("\n");
  }
  return text.replace(/^\r?\n+/, "").replace(/\s+$/, "");
}
var StudioInlineCompletionProvider = class {
  constructor(client, getActiveModelId) {
    this.client = client;
    this.getActiveModelId = getActiveModelId;
  }
  pendingTimer;
  activeAbort;
  pendingResolve;
  cancelPending() {
    if (this.pendingTimer) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = void 0;
    }
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = void 0;
    }
    if (this.pendingResolve) {
      const res = this.pendingResolve;
      this.pendingResolve = void 0;
      res([]);
    }
  }
  dispose() {
    this.cancelPending();
  }
  provideInlineCompletionItems(document, position, context, token) {
    this.cancelPending();
    const cfg = vscode56.workspace.getConfiguration("studioCompanion");
    if (!(cfg.get("enableInlineAutocomplete") ?? false)) return Promise.resolve([]);
    if (this.client.isBusy()) return Promise.resolve([]);
    const model = (cfg.get("smallModel") || cfg.get("fastModel") || "").trim() || this.getActiveModelId();
    if (!model) return Promise.resolve([]);
    const debounceMs = resolveClampedInt(null, cfg.get("autocompleteDebounceMs"), 350, 50, 2e3);
    const maxTokens = resolveClampedInt(null, cfg.get("autocompleteMaxTokens"), 64, 16, 256);
    const contextLines = resolveClampedInt(null, cfg.get("autocompleteContextLines"), 40, 10, 150);
    return new Promise((resolve5) => {
      this.pendingResolve = resolve5;
      const cancelSub = token.onCancellationRequested(() => {
        cancelSub.dispose();
        this.cancelPending();
      });
      this.pendingTimer = setTimeout(async () => {
        this.pendingTimer = void 0;
        if (token.isCancellationRequested || this.client.isBusy()) {
          cancelSub.dispose();
          if (this.pendingResolve === resolve5) this.pendingResolve = void 0;
          resolve5([]);
          return;
        }
        const startLine = Math.max(0, position.line - contextLines);
        const endLine = Math.min(document.lineCount - 1, position.line + 15);
        const prefix = document.getText(new vscode56.Range(startLine, 0, position.line, position.character));
        const endChar = document.lineAt(endLine).text.length;
        const suffix = document.getText(new vscode56.Range(position.line, position.character, endLine, endChar));
        if (!prefix.trim() && context.triggerKind === vscode56.InlineCompletionTriggerKind.Automatic) {
          cancelSub.dispose();
          if (this.pendingResolve === resolve5) this.pendingResolve = void 0;
          resolve5([]);
          return;
        }
        const ac = new AbortController();
        this.activeAbort = ac;
        try {
          const raw = await this.client.completeInline(model, prefix, suffix, maxTokens, document.languageId, ac.signal);
          if (ac.signal.aborted || token.isCancellationRequested) {
            resolve5([]);
            return;
          }
          const cleaned = cleanCompletionText(raw);
          if (!cleaned) {
            resolve5([]);
            return;
          }
          resolve5([new vscode56.InlineCompletionItem(cleaned, new vscode56.Range(position, position))]);
        } catch (err) {
          if (!(err instanceof Error && err.name === "AbortError")) {
            logInfo("InlineCompletion", `Skipped suggestion: ${err instanceof Error ? err.message : String(err)}`);
          }
          resolve5([]);
        } finally {
          cancelSub.dispose();
          if (this.activeAbort === ac) this.activeAbort = void 0;
          if (this.pendingResolve === resolve5) this.pendingResolve = void 0;
        }
      }, debounceMs);
    });
  }
};

// src/extension.ts
init_logger();
init_ruleset();

// src/infra/platform/troubleshootingGuide.ts
var vscode57 = __toESM(require("vscode"));
var TROUBLESHOOTING_GUIDE_MD = `# Studio Companion \u2014 Freeze Prevention & Troubleshooting Guide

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

- **CPU Threads**: Leave **2\u20134 threads free** (do not set to 100% of your cores).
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
async function openTroubleshootingGuide() {
  const doc = await vscode57.workspace.openTextDocument({
    content: TROUBLESHOOTING_GUIDE_MD,
    language: "markdown"
  });
  await vscode57.window.showTextDocument(doc, { preview: false });
}

// src/extension.ts
function activate(context) {
  const outputChannel = getOutputChannel();
  logInfo("Extension", "Studio Companion activating");
  const diffProvider = new DiffContentProvider();
  const provider = new SidebarProvider(context.extensionUri, diffProvider);
  const inlineProvider = new StudioInlineCompletionProvider(provider.client, () => provider.getSelectedModelId());
  context.subscriptions.push(
    outputChannel,
    provider,
    inlineProvider,
    defaultMcpManager,
    vscode58.workspace.registerTextDocumentContentProvider(DiffContentProvider.scheme, diffProvider),
    vscode58.window.registerWebviewViewProvider(SidebarProvider.viewType, provider, { webviewOptions: { retainContextWhenHidden: true } }),
    vscode58.languages.registerCodeActionsProvider({ scheme: "file" }, new StudioCodeActionProvider(), { providedCodeActionKinds: StudioCodeActionProvider.providedCodeActionKinds }),
    vscode58.languages.registerInlineCompletionItemProvider([{ scheme: "file" }, { scheme: "untitled" }], inlineProvider)
  );
  context.subscriptions.push(
    vscode58.commands.registerCommand("studioCompanion.openChat", () => vscode58.commands.executeCommand("studioCompanion.chatView.focus")),
    vscode58.commands.registerCommand("studioCompanion.attachSelection", () => {
      provider.attachActiveSelection();
      vscode58.commands.executeCommand("studioCompanion.chatView.focus");
    }),
    vscode58.commands.registerCommand("studioCompanion.refreshModels", () => provider.refreshModels()),
    vscode58.commands.registerCommand("studioCompanion.reloadMcp", () => void defaultMcpManager.refreshAll().then((s) => vscode58.window.showInformationMessage(`Studio Companion: Loaded ${s.filter((x) => x.connected).length} MCP server(s).`))),
    vscode58.commands.registerCommand("studioCompanion.askWithContext", (prompt) => {
      provider.attachActiveSelection();
      vscode58.commands.executeCommand("studioCompanion.chatView.focus");
      if (prompt) provider.prefillPrompt(prompt);
    }),
    vscode58.commands.registerCommand("studioCompanion.createPersona", async () => {
      const dirUri = await ensurePersonasDir();
      if (!dirUri) {
        vscode58.window.showInformationMessage("Open a workspace folder to create personas in .studio_companion/config/personas/.");
        return;
      }
      const rawName = await vscode58.window.showInputBox({ prompt: "Enter persona handle (e.g. security-auditor, product-manager)", placeHolder: "security-auditor" });
      if (!rawName) return;
      const slug = rawName.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
      if (!slug) return;
      const fileUri = vscode58.Uri.joinPath(dirUri, `${slug}.md`);
      try {
        await vscode58.workspace.fs.stat(fileUri);
      } catch {
        await vscode58.workspace.fs.writeFile(fileUri, Buffer.from(`# ${rawName.trim()}

Describe this persona's role, priorities, and rules here.
`, "utf8"));
      }
      await vscode58.window.showTextDocument(await vscode58.workspace.openTextDocument(fileUri), { preview: false });
    }),
    vscode58.commands.registerCommand("studioCompanion.createPipeline", async () => {
      const dirUri = await ensurePipelinesDir();
      if (!dirUri) {
        vscode58.window.showInformationMessage("Open a workspace folder to create pipelines in .studio_companion/config/pipelines/.");
        return;
      }
      const rawName = await vscode58.window.showInputBox({ prompt: "Enter pipeline ID (e.g. strict-qa, docs-only)", placeHolder: "strict-qa" });
      if (!rawName) return;
      const slug = rawName.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
      if (!slug) return;
      const fileUri = vscode58.Uri.joinPath(dirUri, `${slug}.json`);
      try {
        await vscode58.workspace.fs.stat(fileUri);
      } catch {
        const starter = {
          id: slug,
          name: rawName.trim(),
          description: "Custom sandboxed multi-stage pipeline.",
          stages: [
            { id: "analyze", name: "Analyze", modelTier: "primary", prompt: "Analyze the request:\n\n{{request}}", sandbox: { readOnly: true, allowTerminal: false, maxSteps: 8 }, gate: "approval" },
            { id: "execute", name: "Execute", modelTier: "primary", prompt: "Implement the approved plan:\n\n{{request}}\n\nPlan:\n{{prev_output}}", sandbox: { writablePaths: ["src/**", "tests/**"], maxSteps: 14 }, onFailure: "retry", maxRetries: 1 }
          ]
        };
        await vscode58.workspace.fs.writeFile(fileUri, Buffer.from(JSON.stringify(starter, null, 2) + "\n", "utf8"));
      }
      await vscode58.window.showTextDocument(await vscode58.workspace.openTextDocument(fileUri), { preview: false });
    }),
    vscode58.commands.registerCommand("studioCompanion.editThemeConfig", async () => {
      const uri = await ensureThemeConfig();
      if (!uri) {
        vscode58.window.showInformationMessage("Open a workspace folder to edit .studio_companion/config/theme_config.json.");
        return;
      }
      await vscode58.window.showTextDocument(await vscode58.workspace.openTextDocument(uri), { preview: false });
    }),
    vscode58.commands.registerCommand("studioCompanion.inlineEdit", () => void provider.runInlineEdit()),
    vscode58.commands.registerCommand("studioCompanion.copyDebugReport", () => {
      const ver = String(vscode58.extensions.getExtension("studio-companion.studio-companion")?.packageJSON?.version || "0.12.5");
      void provider.copyDebugReport(ver);
    }),
    vscode58.commands.registerCommand("studioCompanion.openLogs", () => showLogs()),
    vscode58.commands.registerCommand("studioCompanion.troubleshootingGuide", () => void openTroubleshootingGuide()),
    vscode58.commands.registerCommand("studioCompanion.selectFastModel", () => void pickModelForSetting(() => provider.client.listModels(), "fastModel", "Fast / Small Model")),
    vscode58.commands.registerCommand("studioCompanion.selectDefaultModel", () => void pickModelForSetting(() => provider.client.listModels(), "defaultModel", "Default Model")),
    vscode58.commands.registerCommand("studioCompanion.editRuleset", async () => {
      const uri = await ensureRulesetFile();
      if (!uri) {
        vscode58.window.showInformationMessage("Open a workspace folder to edit .studio_companion/config/ruleset.md.");
        return;
      }
      await vscode58.window.showTextDocument(await vscode58.workspace.openTextDocument(uri), { preview: false });
    }),
    vscode58.commands.registerCommand("studioCompanion.editSystemPrompt", async () => {
      const root = vscode58.workspace.workspaceFolders?.[0]?.uri;
      if (!root) {
        vscode58.window.showInformationMessage("Open a workspace folder to edit .studio_companion/config/system_prompt.md.");
        return;
      }
      const dirUri = vscode58.Uri.joinPath(root, ".studio_companion", "config");
      const fileUri = vscode58.Uri.joinPath(dirUri, "system_prompt.md");
      const legacyUri = vscode58.Uri.joinPath(root, ".studio_companion", "system_prompt.md");
      await vscode58.workspace.fs.createDirectory(dirUri);
      try {
        await vscode58.workspace.fs.stat(fileUri);
      } catch {
        try {
          const legacyBytes = await vscode58.workspace.fs.readFile(legacyUri);
          await vscode58.workspace.fs.writeFile(fileUri, legacyBytes);
          await vscode58.workspace.fs.delete(legacyUri, { useTrash: false });
        } catch {
          await vscode58.workspace.fs.writeFile(fileUri, Buffer.from("# Project System Instructions\n\nAdd coding conventions, architecture rules, or preferred commands for Studio Companion here.\n", "utf8"));
        }
      }
      await vscode58.window.showTextDocument(await vscode58.workspace.openTextDocument(fileUri), { preview: false });
    })
  );
  void defaultMcpManager.refreshAll();
}
function deactivate() {
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  activate,
  deactivate
});
//# sourceMappingURL=extension.js.map
