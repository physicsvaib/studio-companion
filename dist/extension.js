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

// src/core/host/runtimeHost.ts
function createNodeRuntimeHost(opts) {
  const settings = opts?.settings ?? {};
  return {
    getWorkspaceRoot: () => opts?.workspaceRoot ?? process.cwd(),
    getSetting: (key, defaultValue) => key in settings ? settings[key] : defaultValue,
    updateSetting: async (key, value) => {
      settings[key] = value;
    },
    log: (level, line) => {
      if (opts?.onLog) opts.onLog(level, line);
      else if (level === "ERROR") console.error(line);
      else if (level === "WARN") console.warn(line);
      else console.log(line);
    },
    showLogs: () => {
    },
    notifyError: (message) => {
      console.error(`[Notify] ${message}`);
    },
    editor: opts?.editor
  };
}
function setRuntimeHost(host) {
  activeHost = host;
}
function getRuntimeHost() {
  return activeHost;
}
var activeHost;
var init_runtimeHost = __esm({
  "src/core/host/runtimeHost.ts"() {
    "use strict";
    activeHost = createNodeRuntimeHost();
  }
});

// src/core/config/contextConfigTypes.ts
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
var DEFAULT_CONTEXT_LIMIT, DEFAULT_MAX_AGENT_STEPS, MAX_AGENT_STEPS_CAP, DEFAULT_MAX_TOOL_RETRIES, DEFAULT_DEVELOPMENT_GRANULARITY, DEFAULT_MAX_FILE_LINES, DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS, DEFAULT_TERMINAL_TIMEOUT_SECONDS, DEFAULT_LLM_ROUTER_TIMEOUT_MS, DEFAULT_STREAM_BATCH_INTERVAL_MS, DEFAULT_TOOL_OUTPUT_MAX_CHARS, DEFAULT_ROUTING_CONFIG, DEFAULT_LOAD_DEFAULTS, DEFAULT_CONTEXT_CONFIG;
var init_contextConfigTypes = __esm({
  "src/core/config/contextConfigTypes.ts"() {
    "use strict";
    DEFAULT_CONTEXT_LIMIT = 8192;
    DEFAULT_MAX_AGENT_STEPS = 40;
    MAX_AGENT_STEPS_CAP = 200;
    DEFAULT_MAX_TOOL_RETRIES = 3;
    DEFAULT_DEVELOPMENT_GRANULARITY = 1;
    DEFAULT_MAX_FILE_LINES = 100;
    DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS = 180;
    DEFAULT_TERMINAL_TIMEOUT_SECONDS = 45;
    DEFAULT_LLM_ROUTER_TIMEOUT_MS = 2500;
    DEFAULT_STREAM_BATCH_INTERVAL_MS = 16;
    DEFAULT_TOOL_OUTPUT_MAX_CHARS = 4500;
    DEFAULT_ROUTING_CONFIG = {
      strategy: "hybrid",
      small_model: null,
      use_llm_router: true,
      reasoning_control: "auto",
      default_effort: "medium"
    };
    DEFAULT_LOAD_DEFAULTS = {
      context_length: null,
      eval_batch_size: 512,
      max_concurrent_predictions: 1,
      unified_kv_cache: false,
      gpu_offload: null,
      cpu_threads: null
    };
    DEFAULT_CONTEXT_CONFIG = {
      default_context_limit: DEFAULT_CONTEXT_LIMIT,
      manual_context_limit: null,
      model_context_limits: {},
      auto_compact_threshold: 0.75,
      max_agent_steps: null,
      max_tool_retries: null,
      development_granularity: DEFAULT_DEVELOPMENT_GRANULARITY,
      max_file_lines: DEFAULT_MAX_FILE_LINES,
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
  }
});

// src/core/logging/logger.ts
function showLogs() {
  getRuntimeHost().showLogs();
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
  const host = getRuntimeHost();
  host.log(level, `[${ts}] [${level}] [${scope}] ${message}`);
  if (err !== void 0) {
    const { detail } = formatErrorDetails(err);
    for (const line of detail.split("\n")) {
      host.log(level, `  ${line}`);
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
    getRuntimeHost().notifyError(fullMessage, "Open Logs", () => showLogs());
  }
  return fullMessage;
}
var init_logger = __esm({
  "src/core/logging/logger.ts"() {
    "use strict";
    init_runtimeHost();
  }
});

// src/infra/llm/types.ts
function getMessageTextContent(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((part) => part.type === "text" ? part.text : "[Image]").join("\n");
}
var init_types = __esm({
  "src/infra/llm/types.ts"() {
    "use strict";
  }
});

// src/engine/context/context.ts
function estimateTextTokens(text) {
  return Math.max(1, Math.ceil(text.length / 4));
}
function getWorkspaceSummary() {
  const host = getRuntimeHost();
  const root = host.getWorkspaceRoot();
  const folderName = root ? path.basename(root) : "No workspace open";
  const ed = host.editor?.getActiveEditorContext?.();
  const openTabs = ed?.openFiles?.slice(0, 12) ?? [];
  const activeLine = ed?.relPath ? ed.relPath : "none";
  return `Workspace: ${folderName}. Open tabs: ${openTabs.join(", ") || "none"}. Active editor: ${activeLine}.`;
}
var path;
var init_context = __esm({
  "src/engine/context/context.ts"() {
    "use strict";
    path = __toESM(require("path"));
    init_runtimeHost();
  }
});

// src/infra/storage/workspaceRoot.ts
function getActiveWorkspaceRootPath() {
  return getRuntimeHost().getWorkspaceRoot();
}
var init_workspaceRoot = __esm({
  "src/infra/storage/workspaceRoot.ts"() {
    "use strict";
    init_runtimeHost();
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
    await fs2.promises.unlink(getScratchFilePath("last_edited.md"));
  } catch {
  }
}
async function appendCompletedRecord(phase, summary) {
  try {
    const existing = await readScratchFile("completed.md");
    const lines = existing.split("\n").map((s) => s.trim()).filter((s) => s.startsWith("- ["));
    const ts = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " ");
    const clean = summary.replace(/\s+/g, " ").trim().slice(0, 180);
    if (!clean) return;
    lines.push(`- [${ts}] [${phase}] ${clean}`);
    await writeScratchFile("completed.md", `# Completed Work Record
${lines.slice(-50).join("\n")}`);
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
    await writeScratchFile("work_log.md", `# Studio Companion Work Log (Latest 8)
${entries.slice(-8).join("\n")}`);
    if (entry.phase !== "ERROR" && entry.phase !== "SYSTEM") {
      await appendCompletedRecord(entry.phase, entry.action);
    }
  } catch {
  }
}
async function appendUserQuery(kind, text, mode) {
  try {
    const clean = text.replace(/\s+/g, " ").trim().slice(0, 320);
    if (!clean) return;
    const existing = await readScratchFile("user_queries.md");
    const lines = existing.split("\n").map((s) => s.trim()).filter((s) => s.startsWith("- ["));
    const ts = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace("T", " ");
    const tag2 = mode ? `${kind}:${mode}` : kind;
    lines.push(`- [${ts}] [${tag2}] ${clean}`);
    await writeScratchFile("user_queries.md", `# User Queries & Steering History
${lines.slice(-40).join("\n")}`);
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
var fs2, RESET_TEMPLATES;
var init_scratchpadLogs = __esm({
  "src/infra/storage/scratchpadLogs.ts"() {
    "use strict";
    fs2 = __toESM(require("fs"));
    init_scratchpad();
    RESET_TEMPLATES = {
      "goal.md": "# Current Goal\n\n_None yet._",
      "user_queries.md": "# User Queries & Steering History\n\n_None yet._",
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
function getScratchDirPath() {
  const root = getActiveWorkspaceRootPath();
  if (!root) {
    throw new Error("Open a workspace folder to use Express Mode.");
  }
  return path3.join(root, ...SCRATCH_REL);
}
function getScratchFilePath(file) {
  return path3.join(getScratchDirPath(), file);
}
async function ensureScratchPadDir() {
  await fs3.promises.mkdir(getScratchDirPath(), { recursive: true });
}
async function writeScratchFile(file, content) {
  await ensureScratchPadDir();
  await fs3.promises.writeFile(getScratchFilePath(file), content.trim() + "\n", "utf8");
}
async function readScratchFile(file) {
  try {
    return await fs3.promises.readFile(getScratchFilePath(file), "utf8");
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
var fs3, path3, SCRATCH_REL;
var init_scratchpad = __esm({
  "src/infra/storage/scratchpad.ts"() {
    "use strict";
    fs3 = __toESM(require("fs"));
    path3 = __toESM(require("path"));
    init_workspaceRoot();
    init_scratchpadLogs();
    SCRATCH_REL = [".studio_companion", "scratch_pad"];
  }
});

// src/core/config/designRules.ts
function getRulesPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path16.join(root, ...RULES_REL) : null;
}
async function ensureRulesFile(initialContent = DEFAULT_RULES_TEMPLATE) {
  const filePath = getRulesPath();
  if (!filePath) return null;
  try {
    fs18.mkdirSync(path16.dirname(filePath), { recursive: true });
    if (!fs18.existsSync(filePath)) fs18.writeFileSync(filePath, initialContent, "utf8");
    return filePath;
  } catch (err) {
    logWarn("DesignRules", "Failed ensuring rules.md", err);
    return null;
  }
}
function readRulesTextSync() {
  const filePath = getRulesPath();
  if (!filePath) return "";
  const now = Date.now();
  if (rulesCache && rulesCache.path === filePath && now - rulesCache.at < 2e3) return rulesCache.text;
  try {
    const text = fs18.existsSync(filePath) ? fs18.readFileSync(filePath, "utf8").trim() : "";
    rulesCache = { path: filePath, at: now, text };
    return text;
  } catch {
    return "";
  }
}
var fs18, path16, RULES_REL, DEFAULT_RULES_TEMPLATE, rulesCache;
var init_designRules = __esm({
  "src/core/config/designRules.ts"() {
    "use strict";
    fs18 = __toESM(require("fs"));
    path16 = __toESM(require("path"));
    init_runtimeHost();
    init_logger();
    RULES_REL = [".studio_companion", "config", "rules.md"];
    DEFAULT_RULES_TEMPLATE = `# Project Design Guide (rules.md)

Define architecture boundaries, domain terms, directory conventions, and quality gates for this project.

## Architecture & Seams
- Isolate I/O, network, and UI transport behind thin interfaces/seams.
- Keep domain logic pure and independently testable.

## Directory & Module Boundaries
- Keep files focused and cohesive under the configured line limit.
- Place new modules in their matching layer without cross-layer leaks.

## Domain Language & Quality Gates
- Use consistent domain terminology in function, class, and file names.
- Test real behavior; never disable lint rules or swallow exceptions.
`;
    rulesCache = null;
  }
});

// src/core/config/ruleset.ts
function getRulesetPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path17.join(root, ...RULESET_REL) : null;
}
async function ensureRulesetFile(initialContent = DEFAULT_RULESET_TEMPLATE) {
  const filePath = getRulesetPath();
  if (!filePath) return null;
  try {
    fs19.mkdirSync(path17.dirname(filePath), { recursive: true });
    if (!fs19.existsSync(filePath)) fs19.writeFileSync(filePath, initialContent, "utf8");
    return filePath;
  } catch (err) {
    logWarn("Ruleset", "Failed ensuring ruleset.md", err);
    return null;
  }
}
function readRulesetTextSync() {
  const filePath = getRulesetPath();
  if (!filePath) return "";
  const now = Date.now();
  if (rulesetCache && rulesetCache.path === filePath && now - rulesetCache.at < 2e3) return rulesetCache.text;
  try {
    const text = fs19.existsSync(filePath) ? fs19.readFileSync(filePath, "utf8").trim() : "";
    rulesetCache = { path: filePath, at: now, text };
    return text;
  } catch {
    return "";
  }
}
function readGuidanceTextSync() {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return "";
  const filePath = path17.join(root, ".studio_companion", "scratch_pad", "guidance.md");
  const now = Date.now();
  if (guidanceCache && guidanceCache.path === filePath && now - guidanceCache.at < 2e3) return guidanceCache.text;
  try {
    const text = fs19.existsSync(filePath) ? fs19.readFileSync(filePath, "utf8").trim() : "";
    guidanceCache = { path: filePath, at: now, text };
    return text;
  } catch {
    return "";
  }
}
function detectWorkspaceStackSummary() {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return "Unknown workspace stack";
  const markers = ["package.json", "tsconfig.json", "Cargo.toml", "pyproject.toml", "requirements.txt", "go.mod", "pom.xml", "build.gradle"];
  const found = markers.filter((m) => fs19.existsSync(path17.join(root, m)));
  return found.length > 0 ? `Detected project files: ${found.join(", ")}` : "General workspace";
}
async function generateGuidanceFromRuleset(client, modelId, signal) {
  const rulesetText = [readRulesTextSync(), readRulesetTextSync()].filter(Boolean).join("\n\n");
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
var fs19, path17, RULESET_REL, DEFAULT_RULESET_TEMPLATE, rulesetCache, guidanceCache;
var init_ruleset = __esm({
  "src/core/config/ruleset.ts"() {
    "use strict";
    fs19 = __toESM(require("fs"));
    path17 = __toESM(require("path"));
    init_runtimeHost();
    init_logger();
    init_scratchpad();
    init_designRules();
    init_fileLimitGuard();
    init_designRules();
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

// src/core/permissions/fileLimitGuard.ts
function extractMaxFileLinesLimit() {
  const guidance = readGuidanceTextSync();
  const ruleset = readRulesetTextSync();
  const combined = `${guidance}
${ruleset}`;
  const metaMatch = combined.match(/max_file_lines\s*:\s*(\d+)/i);
  if (metaMatch) {
    const n = Number(metaMatch[1]);
    if (Number.isFinite(n) && n >= 20) return n;
  }
  const nlpMatch = combined.match(
    /(?:no\s+files?\s+(?:should\s+be\s+)?(?:beyond|over|exceed(?:ing)?)|max(?:imum)?\s+file\s+(?:length|lines?)\s*(?:of|:)?)\s*(\d+)\s*lines?/i
  );
  if (nlpMatch) {
    const n = Number(nlpMatch[1]);
    if (Number.isFinite(n) && n >= 20) return n;
  }
  return null;
}
function getEffectiveMaxFileLines() {
  const override = extractMaxFileLinesLimit();
  if (override !== null) return Math.min(2e3, Math.max(20, Math.floor(override)));
  return resolveClampedInt(null, getRuntimeHost().getSetting("maxFileLines", DEFAULT_MAX_FILE_LINES), DEFAULT_MAX_FILE_LINES, 20, 2e3);
}
function checkFileLineLimit(relPath, content) {
  const norm = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  if (!norm) return null;
  if (norm.startsWith(".studio_companion/scratch_pad/") && !/\.(md|json|txt)$/i.test(norm)) {
    return `Blocked: "${relPath}" is inside .studio_companion/scratch_pad/ (reserved for .md/.json state). Write code and tests in the project directory (e.g. src/ or tests/).`;
  }
  if (norm.startsWith(".studio_companion/") || /\.(md|json|lock|txt|csv|svg|ya?ml|toml|ini|env)$/i.test(norm)) return null;
  const limit = getEffectiveMaxFileLines();
  const lines = content.split("\n").length;
  if (lines > limit) {
    return `Blocked: "${relPath}" is ${lines} lines, exceeding the ${limit}-line limit (studioCompanion.maxFileLines). Habit Hook: Do NOT split arbitrarily or name helpers with "And" just to satisfy the line count\u2014extract cohesive domain modules/seams, keep functions single-purpose, and never disable lint rules or swallow errors.`;
  }
  return null;
}
var init_fileLimitGuard = __esm({
  "src/core/permissions/fileLimitGuard.ts"() {
    "use strict";
    init_runtimeHost();
    init_contextConfigTypes();
    init_ruleset();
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

// src/ui/workspace/projectSetup.ts
async function ensureProjectGuidance(opts) {
  if (opts.alreadyPrompted || opts.mode === "readonly") return;
  if (!vscode17.workspace.workspaceFolders?.length) return;
  opts.onMarkPrompted();
  if (await hasGuidanceOrRuleset()) return;
  void vscode17.window.showInformationMessage(
    "Studio Companion: No project guidance found. Add custom rules or generate stack best practices?",
    "Accept Defaults (Best Practices)",
    "Add Custom Rules",
    "Skip"
  ).then(async (choice) => {
    if (choice === "Accept Defaults (Best Practices)") {
      opts.post({ type: "agentStatus", status: "Generating project guidance.md...", phase: "GUIDANCE" });
      await generateGuidanceFromRuleset(opts.client, opts.modelId);
      opts.post({ type: "agentStatus", status: "", phase: "" });
      vscode17.window.showInformationMessage(
        "Studio Companion: Created .studio_companion/scratch_pad/guidance.md with stack best practices."
      );
    } else if (choice === "Add Custom Rules") {
      const uri = await ensureRulesetFile();
      if (uri) {
        const doc = await vscode17.workspace.openTextDocument(uri);
        await vscode17.window.showTextDocument(doc, { preview: false });
        vscode17.window.showInformationMessage(
          "Edit .studio_companion/config/ruleset.md and save \u2014 Studio Companion will distill it into guidance.md automatically."
        );
      }
    }
  });
}
async function exportChatTranscript(uiMessages, post) {
  const root = vscode17.workspace.workspaceFolders?.[0]?.uri;
  if (!root || uiMessages.length === 0) {
    post({ type: "info", message: "Nothing to export yet." });
    return;
  }
  const dirUri = vscode17.Uri.joinPath(root, ".studio_companion", "scratch_pad", "exports");
  await vscode17.workspace.fs.createDirectory(dirUri);
  const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const fileUri = vscode17.Uri.joinPath(dirUri, `chat-${stamp}.md`);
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
  await vscode17.workspace.fs.writeFile(fileUri, Buffer.from(lines.join("\n"), "utf8"));
  const doc = await vscode17.workspace.openTextDocument(fileUri);
  await vscode17.window.showTextDocument(doc, { preview: false });
}
var vscode17;
var init_projectSetup = __esm({
  "src/ui/workspace/projectSetup.ts"() {
    "use strict";
    vscode17 = __toESM(require("vscode"));
    init_ruleset();
  }
});

// src/ui/controllers/turnSetup.ts
var turnSetup_exports = {};
__export(turnSetup_exports, {
  buildRecentChatDigest: () => buildRecentChatDigest,
  ensureProjectGuidance: () => ensureProjectGuidance,
  exportChatTranscript: () => exportChatTranscript,
  resolveTargetFolderIfNeeded: () => resolveTargetFolderIfNeeded,
  runMethodologyDiscoveryStep: () => runMethodologyDiscoveryStep
});
function buildRecentChatDigest(history, maxChars = 1200) {
  const recent = history.filter((m) => m.role === "user" || m.role === "assistant").slice(-4).map((m) => {
    const txt = getMessageTextContent(m.content).replace(/\s+/g, " ").trim();
    return txt ? `${m.role === "user" ? "User" : "Assistant"}: ${txt.slice(0, 320)}` : "";
  }).filter(Boolean);
  if (recent.length === 0) return "";
  return `Recent Conversation Context:
${recent.join("\n").slice(0, maxChars)}`;
}
async function resolveTargetFolderIfNeeded(opts) {
  const folders = vscode18.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    const pick2 = await vscode18.window.showInformationMessage(
      "No project folder is open. Which folder would you like to work with?",
      "Choose Folder",
      "Cancel"
    );
    if (pick2 === "Choose Folder") {
      const chosen = await vscode18.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, canSelectMany: false, openLabel: "Open Folder" });
      if (chosen?.[0]) await vscode18.commands.executeCommand("vscode.openFolder", chosen[0]);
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
      const entries = await vscode18.workspace.fs.readDirectory(root.uri);
      const skip = /* @__PURE__ */ new Set([".git", "node_modules", "dist", ".studio_companion", "target", "__pycache__", ".venv"]);
      const subdirs = entries.filter(([name, kind]) => kind === vscode18.FileType.Directory && !skip.has(name) && !name.startsWith(".")).map(([name]) => name).sort((a, b) => a.localeCompare(b));
      if (subdirs.length < 2) return null;
      candidates.push({ label: `$(root-folder) Entire workspace (${root.name})`, description: "Work across the whole repository", targetPath: "." });
      for (const dir of subdirs.slice(0, 20)) candidates.push({ label: `$(folder) ${dir}/`, description: `Scope work to ${dir}/`, targetPath: `${dir}/` });
    } catch {
      return null;
    }
  }
  if (candidates.length === 0) return null;
  const picked = await vscode18.window.showQuickPick(candidates, {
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
var vscode18;
var init_turnSetup = __esm({
  "src/ui/controllers/turnSetup.ts"() {
    "use strict";
    vscode18 = __toESM(require("vscode"));
    init_types();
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
var vscode30 = __toESM(require("vscode"));

// src/ui/sidebar/SidebarProvider.ts
var vscode22 = __toESM(require("vscode"));

// src/infra/llm/client.ts
init_runtimeHost();
init_contextConfigTypes();
init_logger();

// src/infra/llm/modelApi.ts
init_logger();

// src/core/logging/tracer.ts
var import_node_async_hooks = require("node:async_hooks");
var import_node_crypto = require("node:crypto");

// src/core/logging/otlpProtobuf.ts
var enc = new TextEncoder();
function varint(n) {
  let v = typeof n === "bigint" ? n : BigInt(n);
  if (v < 0n) v = BigInt.asUintN(64, v);
  const out = [];
  while (v >= 0x80n) {
    out.push(Number(v & 0x7fn) | 128);
    v >>= 7n;
  }
  out.push(Number(v));
  return Uint8Array.from(out);
}
function fixed64(val) {
  const buf = new ArrayBuffer(8);
  new DataView(buf).setBigUint64(0, BigInt.asUintN(64, val), true);
  return new Uint8Array(buf);
}
function double64(val) {
  const buf = new ArrayBuffer(8);
  new DataView(buf).setFloat64(0, val, true);
  return new Uint8Array(buf);
}
function concat(parts) {
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}
var tag = (field, wire) => varint(field << 3 | wire);
var ld = (field, bytes) => bytes.length ? concat([tag(field, 2), varint(bytes.length), bytes]) : new Uint8Array(0);
var strField = (field, s) => s ? ld(field, enc.encode(s)) : new Uint8Array(0);
function hexBytes(hex, len) {
  const clean = hex.replace(/[^0-9a-f]/gi, "").padStart(len * 2, "0").slice(0, len * 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function encodeAttr(a) {
  let anyVal = new Uint8Array(0);
  if (a.value.stringValue !== void 0) anyVal = ld(1, enc.encode(a.value.stringValue));
  else if (a.value.boolValue !== void 0) anyVal = concat([tag(2, 0), varint(a.value.boolValue ? 1 : 0)]);
  else if (a.value.intValue !== void 0) anyVal = concat([tag(3, 0), varint(BigInt(a.value.intValue))]);
  else if (a.value.doubleValue !== void 0) anyVal = concat([tag(4, 1), double64(a.value.doubleValue)]);
  return concat([strField(1, a.key), ld(2, anyVal)]);
}
function encodeSpan(s) {
  const parts = [
    ld(1, hexBytes(s.traceId, 16)),
    ld(2, hexBytes(s.spanId, 8)),
    ...s.parentSpanId ? [ld(4, hexBytes(s.parentSpanId, 8))] : [],
    strField(5, s.name),
    concat([tag(6, 0), varint(s.kind || 1)]),
    concat([tag(7, 1), fixed64(BigInt(s.startTimeUnixNano))]),
    concat([tag(8, 1), fixed64(BigInt(s.endTimeUnixNano))]),
    ...s.attributes.map((a) => ld(9, encodeAttr(a))),
    ...s.events.map((ev) => ld(11, concat([
      concat([tag(1, 1), fixed64(BigInt(ev.timeUnixNano))]),
      strField(2, ev.name),
      ...ev.attributes.map((a) => ld(3, encodeAttr(a)))
    ]))),
    ld(15, concat([
      ...s.status.message ? [strField(2, s.status.message)] : [],
      concat([tag(3, 0), varint(s.status.code)])
    ]))
  ];
  return concat(parts);
}
function encodeOtlpTraceRequest(spans, serviceName = "studio-companion") {
  const resource = ld(1, encodeAttr({ key: "service.name", value: { stringValue: serviceName } }));
  const scope = concat([strField(1, "studio-companion.tracer"), strField(2, "1.0.0")]);
  const scopeSpans = concat([ld(1, scope), ...spans.map((s) => ld(2, encodeSpan(s)))]);
  const resourceSpans = concat([ld(1, resource), ld(2, scopeSpans)]);
  return ld(1, resourceSpans);
}

// src/core/logging/tracer.ts
var spanStorage = new import_node_async_hooks.AsyncLocalStorage();
var pendingSpans = [];
var recentSpans = [];
var MAX_RECENT_SPANS = 250;
var flushTimer;
var configuredEnabled = true;
var configuredEndpoint = "http://localhost:6006/v1/traces";
function configureTracer(opts) {
  if (typeof opts.enabled === "boolean") configuredEnabled = opts.enabled;
  if (typeof opts.endpoint === "string" && opts.endpoint.trim()) configuredEndpoint = opts.endpoint.trim();
}
var nowNano = () => (BigInt(Date.now()) * 1000000n).toString();
function encodeAttrs(attrs) {
  if (!attrs) return [];
  return Object.entries(attrs).map(([key, val]) => {
    if (typeof val === "boolean") return { key, value: { boolValue: val } };
    if (typeof val === "number") return Number.isInteger(val) ? { key, value: { intValue: String(val) } } : { key, value: { doubleValue: val } };
    return { key, value: { stringValue: String(val).slice(0, 1e3) } };
  });
}
function buildOtlpPayload(spans, serviceName = "studio-companion") {
  return {
    resourceSpans: [{
      resource: { attributes: [{ key: "service.name", value: { stringValue: serviceName } }] },
      scopeSpans: [{ scope: { name: "studio-companion.tracer", version: "1.0.0" }, spans }]
    }]
  };
}
function buildRecentOtlpTracesJson(serviceName = "studio-companion") {
  return buildOtlpPayload([...recentSpans], serviceName);
}
function toJaegerTag(a) {
  if (a.value.boolValue !== void 0) return { key: a.key, type: "bool", value: a.value.boolValue };
  if (a.value.intValue !== void 0) return { key: a.key, type: "int64", value: Number(a.value.intValue) };
  if (a.value.doubleValue !== void 0) return { key: a.key, type: "float64", value: a.value.doubleValue };
  return { key: a.key, type: "string", value: a.value.stringValue ?? "" };
}
function buildJaegerUiTracesJson(serviceName = "studio-companion") {
  const byTrace = /* @__PURE__ */ new Map();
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
      if (s.status.code === 2) tags.push({ key: "error", type: "bool", value: true });
      if (s.status.message) tags.push({ key: "error.message", type: "string", value: s.status.message });
      return {
        traceID,
        spanID: s.spanId,
        operationName: s.name,
        references: s.parentSpanId ? [{ refType: "CHILD_OF", traceID, spanID: s.parentSpanId }] : [],
        startTime: startUs,
        duration: Math.max(1, endUs - startUs),
        tags,
        logs: s.events.map((ev) => ({
          timestamp: Math.floor(Number(BigInt(ev.timeUnixNano) / 1000n)),
          fields: [{ key: "event", type: "string", value: ev.name }, ...ev.attributes.map(toJaegerTag)]
        })),
        processID: "p1",
        warnings: null
      };
    }),
    processes: { p1: { serviceName, tags: [] } },
    warnings: null
  }));
  return { data, spanCount: recentSpans.length };
}
async function flushTraces() {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = void 0;
  }
  if (!configuredEnabled || !configuredEndpoint || pendingSpans.length === 0) {
    pendingSpans.length = 0;
    return;
  }
  const batch = pendingSpans.splice(0, pendingSpans.length);
  try {
    const res = await fetch(configuredEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-protobuf" },
      body: encodeOtlpTraceRequest(batch),
      signal: AbortSignal.timeout(2e3)
    });
    if (!res.ok) console.warn(`[Tracer] Collector ${configuredEndpoint} returned ${res.status}`);
  } catch {
  }
}
function scheduleFlush() {
  if (flushTimer || !configuredEnabled || !configuredEndpoint) return;
  flushTimer = setTimeout(() => {
    void flushTraces();
  }, 1200);
  flushTimer.unref?.();
}
function startSpan(name, attrs, parentOverride) {
  const parent = parentOverride ?? spanStorage.getStore();
  const context = { traceId: parent?.traceId || (0, import_node_crypto.randomBytes)(16).toString("hex"), spanId: (0, import_node_crypto.randomBytes)(8).toString("hex") };
  const startNano = nowNano();
  const spanAttrs = { ...attrs || {} };
  const events = [];
  let ended = false;
  return {
    context,
    setAttribute(key, value) {
      spanAttrs[key] = value;
    },
    addEvent(evName, evAttrs) {
      events.push({ timeUnixNano: nowNano(), name: evName, attributes: encodeAttrs(evAttrs) });
    },
    end(status = "OK", errorMessage) {
      if (ended) return;
      ended = true;
      const span = {
        traceId: context.traceId,
        spanId: context.spanId,
        ...parent?.spanId ? { parentSpanId: parent.spanId } : {},
        name,
        kind: 1,
        startTimeUnixNano: startNano,
        endTimeUnixNano: nowNano(),
        attributes: encodeAttrs(spanAttrs),
        events,
        status: { code: status === "ERROR" ? 2 : 1, ...errorMessage ? { message: errorMessage.slice(0, 400) } : {} }
      };
      recentSpans.push(span);
      if (recentSpans.length > MAX_RECENT_SPANS) recentSpans.shift();
      if (!configuredEnabled || !configuredEndpoint) return;
      pendingSpans.push(span);
      if (!parent) void flushTraces();
      else scheduleFlush();
    }
  };
}
async function withSpan(name, attrs, fn) {
  const span = startSpan(name, attrs);
  try {
    const res = await spanStorage.run(span.context, () => fn(span));
    span.end("OK");
    return res;
  } catch (err) {
    span.end("ERROR", err instanceof Error ? err.message : String(err));
    throw err;
  }
}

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
  const tag2 = control === "qwen_no_think" ? effort === "none" ? "/no_think" : effort === "high" ? "/think" : "" : "";
  if (!tag2) return messages;
  const idx = [...messages].reverse().findIndex((m) => m.role === "user");
  if (idx < 0) return messages;
  const targetIdx = messages.length - 1 - idx;
  const target = messages[targetIdx];
  const copy = messages.slice();
  if (typeof target.content === "string") {
    if (!target.content.includes(tag2)) copy[targetIdx] = { ...target, content: `${target.content}
${tag2}` };
  } else if (Array.isArray(target.content)) {
    copy[targetIdx] = {
      ...target,
      content: target.content.map((p, i) => i === 0 && p.type === "text" && !p.text.includes(tag2) ? { ...p, text: `${p.text}
${tag2}` } : p)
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
  return withSpan("model.load", { model: modelId, provider, ctx: effectiveCtx ?? 0 }, async (span) => {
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
    logInfo("LMStudioClient", `Loading model ${modelId} payload=${JSON.stringify(fullPayload)}`);
    let res = await safeFetch(`${baseUrl}/api/v1/models/load`, { method: "POST", headers, body: JSON.stringify(fullPayload) }, `Load model ${modelId}`);
    if (!res.ok && (res.status === 400 || res.status === 422) && Object.keys(fullPayload).length > 1) {
      const errBody = await res.text().catch(() => "");
      const minimal = { model: modelId };
      if (effectiveCtx !== null) minimal.context_length = effectiveCtx;
      span.addEvent("fallback_minimal_payload", { status: res.status, error: errBody.slice(0, 220) });
      logWarn("LMStudioClient", `Load model ${modelId} returned HTTP ${res.status} (${errBody.slice(0, 220)}); retrying minimal=${JSON.stringify(minimal)}`);
      res = await safeFetch(`${baseUrl}/api/v1/models/load`, { method: "POST", headers, body: JSON.stringify(minimal) }, `Load model ${modelId} (minimal)`);
    }
    if (!res.ok) throw new Error(`Failed to load model (${res.status}): ${await res.text()}`);
  });
}
async function postUnloadModel(baseUrl, headers, safeFetch, instanceId, configuredProvider = "auto") {
  const provider = getCachedProvider(baseUrl, configuredProvider);
  return withSpan("model.unload", { instance: instanceId, provider }, async () => {
    logInfo("LMStudioClient", `Unloading instance="${instanceId}" provider=${provider}`);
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
  });
}

// src/infra/llm/ollamaChat.ts
init_types();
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
  const readWithWatchdog = () => new Promise((resolve7, reject) => {
    const t = setTimeout(() => {
      void reader.cancel().catch(() => {
      });
      reject(new Error(`Ollama stream idle timeout (${timeoutSec}s)`));
    }, idleTimeoutMs);
    reader.read().then((r) => {
      clearTimeout(t);
      resolve7(r);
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
  let reasoningChars = 0;
  let finishReason = "";
  let usage;
  const toolCallMap = /* @__PURE__ */ new Map();
  let inThinkTag = false;
  let tagCarry = "";
  const startedAt = Date.now();
  let streamedChunks = 0;
  let firstByteAt = 0;
  const summary = () => {
    const tcs = Array.from(toolCallMap.values()).map((t) => t.function.name || "unnamed").join(",");
    return `chunks=${streamedChunks} contentChars=${fullContent.length} reasoningChars=${reasoningChars} toolCalls=[${tcs}] finish=${finishReason || "none"} ms=${Date.now() - startedAt}`;
  };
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
            if (safe) {
              reasoningChars += safe.length;
              onReasoning?.(safe);
            }
            tagCarry = text.slice(partialIdx);
            break;
          }
          reasoningChars += text.length;
          onReasoning?.(text);
          break;
        }
        const thought = text.slice(0, closeIdx);
        if (thought) {
          reasoningChars += thought.length;
          onReasoning?.(thought);
        }
        inThinkTag = false;
        text = text.slice(closeIdx + 8);
      }
    }
  };
  const timeoutSec = Math.round(idleTimeoutMs / 1e3);
  const readWithWatchdog = () => new Promise((resolve7, reject) => {
    const t = setTimeout(() => {
      logWarn("LLM:SSE", `Idle timeout (${timeoutSec}s) ${summary()} firstByte=${firstByteAt ? `${firstByteAt - startedAt}ms` : "never"}`);
      void reader.cancel().catch(() => {
      });
      reject(new Error(`LM Studio stream idle timeout (${timeoutSec}s)`));
    }, idleTimeoutMs);
    reader.read().then((r) => {
      clearTimeout(t);
      resolve7(r);
    }, (e) => {
      clearTimeout(t);
      reject(e);
    });
  });
  let streamDone = false;
  while (!streamDone) {
    const { done, value } = await readWithWatchdog();
    if (done) {
      logInfo("LLM:SSE", `Stream EOF ${summary()}`);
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
        logInfo("LLM:SSE", `Received [DONE] ${summary()}`);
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
        const choice = parsed.choices?.[0];
        if (choice?.finish_reason) finishReason = choice.finish_reason;
        const delta = choice?.delta;
        if (!delta) continue;
        const reasoningDelta = delta.reasoning_content || delta.reasoning;
        if (reasoningDelta || delta.content || delta.tool_calls) streamedChunks++;
        if (reasoningDelta) {
          reasoningChars += reasoningDelta.length;
          onReasoning?.(reasoningDelta);
        }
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
    if (inThinkTag) {
      reasoningChars += tagCarry.length;
      onReasoning?.(tagCarry);
    } else {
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
  completeOnce(ctx, model, messages, signal, temperature = 0.1) {
    return withSpan("llm.completeOnce", { model, msgs: messages.length, provider: ctx.provider }, async (span) => {
      const t0 = Date.now();
      logInfo("LLM", `completeOnce(stream) start model=${model} msgs=${messages.length} provider=${ctx.provider}`);
      const body = { model, messages, temperature, stream: true };
      const effectiveMsgs = applyProviderReasoning(body, messages, ctx.provider, "none", "auto");
      let res = await ctx.safeFetch(`${ctx.baseUrl}/v1/chat/completions`, { method: "POST", headers: ctx.headers, body: JSON.stringify({ ...body, messages: effectiveMsgs }), signal }, `Chat completion (${model})`);
      if (!res.ok && res.status === 400 && (body.reasoning_effort !== void 0 || body.chat_template_kwargs !== void 0)) {
        const errTxt = await res.text().catch(() => "");
        if (/reasoning_effort|chat_template_kwargs|invalid_request_error/i.test(errTxt)) {
          logWarn("LLM", `completeOnce HTTP 400 reasoning fallback (${model}): ${errTxt.slice(0, 180)}`);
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
      span.setAttribute("content_chars", streamed.content.length);
      logInfo("LLM", `completeOnce(stream) done model=${model} ms=${Date.now() - t0} chars=${streamed.content.length}`);
      return streamed.content;
    });
  },
  completeInline: (ctx, model, prefix, suffix, maxTokens, languageId, signal) => requestInlineCompletion({ baseUrl: ctx.baseUrl, headers: ctx.headers, safeFetch: ctx.safeFetch, provider: ctx.provider, model, prefix, suffix, maxTokens, languageId, signal }),
  streamChat(ctx, opts) {
    return withSpan("llm.streamChat", { model: opts.model, msgs: opts.messages.length, tools: opts.tools.length, effort: opts.reasoningEffort ?? "default", provider: ctx.provider }, async (span) => {
      const t0 = Date.now();
      logInfo("LLM", `streamChat start model=${opts.model} msgs=${opts.messages.length} tools=${opts.tools.length} effort=${opts.reasoningEffort ?? "default"} provider=${ctx.provider}`);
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
            logWarn("LLM", `streamChat HTTP 400 reasoning fallback (${opts.model}): ${errTxt.slice(0, 180)}`);
            const cleanBody = { ...body };
            delete cleanBody.reasoning_effort;
            delete cleanBody.chat_template_kwargs;
            res = await ctx.safeFetch(`${ctx.baseUrl}/v1/chat/completions`, { method: "POST", headers: ctx.headers, body: JSON.stringify({ ...cleanBody, messages: msgs }), signal: opts.signal }, `Stream chat (${opts.model})`);
          } else {
            throw new Error(`LLM chat error (400): ${errTxt}`);
          }
        }
        if (!res.ok || !res.body) throw new Error(`LLM chat error (${res.status}): ${await res.text().catch(() => "")}`);
        const out = await readSseChatStream(res.body, (d) => {
          emitted = true;
          opts.onToken(d);
        }, (d) => {
          emitted = true;
          opts.onReasoning?.(d);
        }, ctx.streamIdleTimeoutMs).catch((e) => {
          e._emitted = emitted;
          throw e;
        });
        span.setAttribute("content_chars", out.content.length);
        span.setAttribute("tool_calls", out.toolCalls.length);
        if (out.usage?.completion_tokens) span.setAttribute("completion_tokens", out.usage.completion_tokens);
        if (out.usage?.tokensPerSec) span.setAttribute("tokens_per_sec", out.usage.tokensPerSec);
        logInfo("LLM", `streamChat done model=${opts.model} ms=${Date.now() - t0} contentChars=${out.content.length} toolCalls=${out.toolCalls.length} tok=${out.usage?.completion_tokens ?? 0} tps=${out.usage?.tokensPerSec ?? "n/a"}`);
        return out;
      };
      try {
        return await attemptStream(effectiveMsgs);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const emitted = Boolean(err?._emitted);
        if (!emitted && !opts.signal.aborted && /ECONNRESET|socket hang up|terminated|fetch failed|stream idle timeout/i.test(msg)) {
          logWarn("LLM", `Retrying streamChat after zero-token failure: ${msg}`);
          span.addEvent("retry_zero_token", { error: msg.slice(0, 160) });
          await new Promise((r) => setTimeout(r, 400));
          return await attemptStream(effectiveMsgs.length > 8 ? [effectiveMsgs[0], ...effectiveMsgs.slice(-7)] : effectiveMsgs);
        }
        throw err;
      }
    });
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
    return new Promise((resolve7, reject) => {
      const task = () => {
        this.activeReq = true;
        fn().then(resolve7, reject).finally(() => {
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
    const host = getRuntimeHost();
    const baseUrl = (host.getSetting("baseUrl") || "http://localhost:1234").replace(/\/+$/, "");
    const apiToken = (host.getSetting("apiToken") || "").trim();
    const temperature = host.getSetting("temperature") ?? 0.2;
    const provider = host.getSetting("provider") || "auto";
    const ollamaUseNativeChat = host.getSetting("ollamaUseNativeChat") ?? true;
    const numCtx = host.getSetting("manualContextLimit") ?? host.getSetting("defaultContextLimit") ?? null;
    const streamIdleTimeoutMs = resolveClampedInt(null, host.getSetting("streamIdleTimeoutSeconds"), DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS, 15, 1800) * 1e3;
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

// src/ui/workspace/editorContext.ts
var vscode = __toESM(require("vscode"));
init_context();
function getActiveSelection() {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.selection.isEmpty) return null;
  const relPath = vscode.workspace.asRelativePath(editor.document.uri, false);
  return {
    filePath: relPath,
    languageId: editor.document.languageId,
    startLine: editor.selection.start.line + 1,
    endLine: editor.selection.end.line + 1,
    text: editor.document.getText(editor.selection)
  };
}
function getActiveFileSnapshot() {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.uri.scheme !== "file") return null;
  const doc = editor.document;
  const relPath = vscode.workspace.asRelativePath(doc.uri, false);
  let content = doc.getText();
  const lineCount = doc.lineCount;
  if (lineCount > 400) {
    const start = Math.max(0, editor.selection.active.line - 120);
    const end = Math.min(lineCount - 1, editor.selection.active.line + 120);
    const snippet = doc.getText(new vscode.Range(start, 0, end, 1e4));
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
    const doc = await vscode.workspace.openTextDocument(uri);
    const relPath = vscode.workspace.asRelativePath(uri, false);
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

// src/engine/context/compactor.ts
init_types();
init_context();

// src/core/config/contextConfig.ts
var fs = __toESM(require("fs"));
var path2 = __toESM(require("path"));
init_runtimeHost();
init_contextConfigTypes();
var CONFIG_REL = [".studio_companion", "config", "context_config.json"];
var LEGACY_CONFIG_REL = [".studio_companion", "context_config.json"];
function getContextConfigPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path2.join(root, ...CONFIG_REL) : null;
}
async function ensureContextConfigPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return null;
  const dirPath = path2.join(root, ".studio_companion", "config");
  const filePath = path2.join(root, ...CONFIG_REL);
  const legacyPath = path2.join(root, ...LEGACY_CONFIG_REL);
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    if (!fs.existsSync(filePath)) {
      if (fs.existsSync(legacyPath)) {
        fs.writeFileSync(filePath, fs.readFileSync(legacyPath));
        fs.unlinkSync(legacyPath);
      } else {
        const seed = { model_context_limits: {}, notes: DEFAULT_CONTEXT_CONFIG.notes };
        fs.writeFileSync(filePath, JSON.stringify(seed, null, 2) + "\n", "utf8");
      }
    }
    return filePath;
  } catch {
    return null;
  }
}
var posInt = (v) => typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : null;
var nonNegInt = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
var pick = (v, allowed, def) => typeof v === "string" && allowed.includes(v) ? v : def;
var trimOrNull = (v) => typeof v === "string" && v.trim() ? v.trim() : null;
function readHostDefaults() {
  const host = getRuntimeHost();
  const rawThresh = host.getSetting("autoCompactThreshold");
  const rawGpu = host.getSetting("lmstudioLoadGpuOffload");
  return {
    default_context_limit: posInt(host.getSetting("defaultContextLimit")) ?? DEFAULT_CONTEXT_LIMIT,
    manual_context_limit: posInt(host.getSetting("manualContextLimit")),
    model_context_limits: {},
    auto_compact_threshold: typeof rawThresh === "number" && Number.isFinite(rawThresh) ? Math.min(0.95, Math.max(0.3, rawThresh)) : DEFAULT_CONTEXT_CONFIG.auto_compact_threshold,
    max_agent_steps: posInt(host.getSetting("maxAgentSteps")),
    max_tool_retries: posInt(host.getSetting("maxToolRetries")),
    development_granularity: resolveClampedInt(null, host.getSetting("developmentGranularity"), DEFAULT_DEVELOPMENT_GRANULARITY, 1, 3),
    stream_idle_timeout_seconds: resolveClampedInt(null, host.getSetting("streamIdleTimeoutSeconds"), DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS, 15, 1800),
    terminal_timeout_seconds: resolveClampedInt(null, host.getSetting("terminalTimeoutSeconds"), DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600),
    llm_router_timeout_ms: resolveClampedInt(null, host.getSetting("llmRouterTimeoutMs"), DEFAULT_LLM_ROUTER_TIMEOUT_MS, 500, 3e4),
    stream_batch_interval_ms: resolveClampedInt(null, host.getSetting("streamBatchIntervalMs"), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250),
    tool_output_max_chars: resolveClampedInt(null, host.getSetting("toolOutputMaxChars"), DEFAULT_TOOL_OUTPUT_MAX_CHARS, 500, 2e4),
    verify_command: trimOrNull(host.getSetting("verifyCommand")),
    fast_model: trimOrNull(host.getSetting("fastModel")),
    routing: {
      strategy: pick(host.getSetting("routingStrategy"), ["hybrid", "separate_models", "single_model_effort"], DEFAULT_ROUTING_CONFIG.strategy),
      small_model: trimOrNull(host.getSetting("smallModel")),
      use_llm_router: typeof host.getSetting("useLlmRouter") === "boolean" ? Boolean(host.getSetting("useLlmRouter")) : DEFAULT_ROUTING_CONFIG.use_llm_router,
      reasoning_control: pick(host.getSetting("reasoningControl"), ["auto", "api_effort", "qwen_no_think", "off"], DEFAULT_ROUTING_CONFIG.reasoning_control),
      default_effort: pick(host.getSetting("defaultReasoningEffort"), ["none", "low", "medium", "high"], DEFAULT_ROUTING_CONFIG.default_effort)
    },
    lmstudio_load_defaults: {
      context_length: posInt(host.getSetting("lmstudioLoadContextLength")) ?? DEFAULT_LOAD_DEFAULTS.context_length,
      eval_batch_size: posInt(host.getSetting("lmstudioLoadEvalBatchSize")) ?? DEFAULT_LOAD_DEFAULTS.eval_batch_size,
      max_concurrent_predictions: posInt(host.getSetting("lmstudioLoadMaxConcurrentPredictions")) ?? DEFAULT_LOAD_DEFAULTS.max_concurrent_predictions,
      unified_kv_cache: typeof host.getSetting("lmstudioLoadUnifiedKvCache") === "boolean" ? Boolean(host.getSetting("lmstudioLoadUnifiedKvCache")) : DEFAULT_LOAD_DEFAULTS.unified_kv_cache,
      gpu_offload: typeof rawGpu === "number" && rawGpu >= 0 ? rawGpu : DEFAULT_LOAD_DEFAULTS.gpu_offload,
      cpu_threads: posInt(host.getSetting("lmstudioLoadCpuThreads")) ?? DEFAULT_LOAD_DEFAULTS.cpu_threads
    },
    notes: DEFAULT_CONTEXT_CONFIG.notes
  };
}
async function readContextConfig() {
  const filePath = await ensureContextConfigPath();
  const vsDef = readHostDefaults();
  if (!filePath) return vsDef;
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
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
  const filePath = getContextConfigPath();
  if (!filePath || models.length === 0) return cfg;
  let changed = false;
  for (const m of models) {
    if (!(m.id in cfg.model_context_limits)) {
      cfg.model_context_limits[m.id] = m.active_context_length ?? null;
      changed = true;
    }
  }
  if (changed) {
    try {
      const disk = JSON.parse(fs.readFileSync(filePath, "utf8"));
      disk.model_context_limits = cfg.model_context_limits;
      fs.writeFileSync(filePath, JSON.stringify(disk, null, 2) + "\n", "utf8");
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
function emergencyTrimHistory(history, keepTail = 4) {
  if (history.length <= keepTail + 1) return history;
  const firstUser = history.find((m) => m.role === "user");
  const tail = history.slice(-keepTail);
  const dropped = history.length - tail.length - (firstUser && !tail.includes(firstUser) ? 1 : 0);
  const out = [];
  if (firstUser && !tail.includes(firstUser)) out.push(firstUser);
  out.push({ role: "user", content: `[AUTO-COMPACTED ${dropped} older messages to prevent context overflow. Continue from the latest state.]` });
  return [...out, ...tail];
}
async function compactOrTrimInPlace(client, modelId, history, messages, signal, force = false, effectiveMaxCtx = 32768, threshold = 0.75) {
  if (history.length < 4 || signal?.aborted) return false;
  if (!force && estimateHistoryTokens(messages) < effectiveMaxCtx * threshold) return false;
  const compacted = await compactConversation(client, modelId, history, void 0, signal).catch(() => null);
  const next = compacted ? compacted.newHistory : emergencyTrimHistory(history);
  if (next.length >= history.length && !compacted) return false;
  history.splice(0, history.length, ...next);
  messages.splice(1, messages.length - 1, ...next);
  return true;
}

// src/engine/modes/inline/inlineEdit.ts
var vscode3 = __toESM(require("vscode"));

// src/tools/diffProvider.ts
var vscode2 = __toESM(require("vscode"));
var DiffContentProvider = class _DiffContentProvider {
  static scheme = "studio-companion-diff";
  contents = /* @__PURE__ */ new Map();
  onDidChangeEmitter = new vscode2.EventEmitter();
  onDidChange = this.onDidChangeEmitter.event;
  maxEntries = 40;
  provideTextDocumentContent(uri) {
    return this.contents.get(uri.toString()) ?? "";
  }
  setContent(id, content) {
    const uri = vscode2.Uri.parse(`${_DiffContentProvider.scheme}:/${id}`);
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
    const uri = vscode2.Uri.parse(`${_DiffContentProvider.scheme}:/${id}`);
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
    vscode3.window.showWarningMessage("Studio Companion: Select a model first to use Inline Edit.");
    return;
  }
  const editor = vscode3.window.activeTextEditor;
  if (!editor) {
    vscode3.window.showInformationMessage("Open a file in the editor to use Studio Companion Inline Edit.");
    return;
  }
  const sel = editor.selection;
  const range = sel.isEmpty ? editor.document.lineAt(sel.active.line).range : new vscode3.Range(sel.start, sel.end);
  const originalText = editor.document.getText(range);
  const instruction = await vscode3.window.showInputBox({
    prompt: "Studio Companion Inline Edit",
    placeHolder: 'Describe how to edit the selected code (e.g. "Add error handling")'
  });
  if (!instruction?.trim()) return;
  const relPath = vscode3.workspace.asRelativePath(editor.document.uri, false);
  const fullText = editor.document.getText();
  const replacement = await vscode3.window.withProgress(
    { location: vscode3.ProgressLocation.Notification, title: `Studio Companion: Editing ${relPath}...`, cancellable: true },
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
    const beforeUri = vscode3.Uri.parse(`${DiffContentProvider.scheme}:/${beforeId}/${relPath}`);
    const afterUri = vscode3.Uri.parse(`${DiffContentProvider.scheme}:/${afterId}/${relPath}`);
    await vscode3.commands.executeCommand("vscode.diff", beforeUri, afterUri, `Inline Edit Preview: ${relPath}`);
    choice = await vscode3.window.showInformationMessage(`Apply inline edit to ${relPath}?`, "Apply", "Discard");
  } finally {
    diffProvider.clear(beforeId);
    diffProvider.clear(afterId);
  }
  if (choice === "Apply") {
    const edit = new vscode3.WorkspaceEdit();
    edit.replace(editor.document.uri, range, replacement);
    await vscode3.workspace.applyEdit(edit);
    await editor.document.save();
  }
}

// src/infra/platform/debugReport.ts
var fs4 = __toESM(require("fs"));
var os = __toESM(require("os"));
var path4 = __toESM(require("path"));
var vscode4 = __toESM(require("vscode"));
async function buildRedactedDebugReport(opts) {
  const cfg = vscode4.workspace.getConfiguration("studioCompanion");
  const ctxCfg = await readContextConfig();
  const baseUrl = cfg.get("baseUrl") || "http://localhost:1234";
  const hasToken = Boolean((cfg.get("apiToken") || "").trim());
  const jaeger = buildJaegerUiTracesJson();
  const report = {
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    extensionVersion: opts.extensionVersion,
    vscodeVersion: vscode4.version,
    platform: `${os.platform()} ${os.release()} (${os.arch()})`,
    memoryMB: {
      total: Math.round(os.totalmem() / (1024 * 1024)),
      free: Math.round(os.freemem() / (1024 * 1024))
    },
    lmStudio: {
      provider: cfg.get("provider") || "auto",
      baseUrl,
      apiTokenConfigured: hasToken ? "[REDACTED]" : false,
      selectedModelId: opts.selectedModelId || "none",
      loadedModelsCount: opts.loadedModelsCount
    },
    activeState: { mode: opts.mode, methodology: opts.methodology },
    tracing: {
      enabled: cfg.get("enableTracing", true),
      endpoint: cfg.get("traceEndpoint") || cfg.get("jaegerEndpoint") || "http://localhost:6006/v1/traces",
      bufferedTraces: jaeger.data.length,
      bufferedSpans: jaeger.spanCount
    },
    contextConfig: ctxCfg
  };
  return JSON.stringify(report, null, 2);
}
async function createJaegerDebugReportFiles(opts) {
  const root = vscode4.workspace.workspaceFolders?.[0]?.uri.fsPath;
  const outDir = root ? path4.join(root, ".studio_companion", "scratch_pad", "debug_reports") : path4.join(os.tmpdir(), "studio-companion-debug");
  fs4.mkdirSync(outDir, { recursive: true });
  const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
  const jaeger = buildJaegerUiTracesJson();
  const jaegerPath = path4.join(outDir, `jaeger-trace-${stamp}.json`);
  const otlpPath = path4.join(outDir, `otlp-trace-${stamp}.json`);
  const reportPath = path4.join(outDir, `debug-report-${stamp}.md`);
  fs4.writeFileSync(jaegerPath, JSON.stringify({ data: jaeger.data }, null, 2), "utf8");
  fs4.writeFileSync(otlpPath, JSON.stringify(buildRecentOtlpTracesJson(), null, 2), "utf8");
  const snapshotJson = await buildRedactedDebugReport(opts);
  const md = [
    "# Studio Companion \u2014 Debug Report & Trace Guide",
    "",
    `- **Generated**: ${(/* @__PURE__ */ new Date()).toISOString()}`,
    `- **Buffered Traces / Spans**: ${jaeger.data.length} trace(s), ${jaeger.spanCount} span(s)`,
    `- **OTLP Trace JSON**: \`${otlpPath}\``,
    `- **Jaeger UI Trace JSON**: \`${jaegerPath}\``,
    "",
    "## Option 1 (Main \u2014 Python): Arize Phoenix (No Docker Required)",
    "",
    "1. Start Arize Phoenix in one command (using `uv` or `pip`):",
    "   ```bash",
    "   uvx arize-phoenix serve",
    "   # or: pip install arize-phoenix && phoenix serve",
    "   ```",
    "2. Open **http://localhost:6006** in your browser.",
    "3. Studio Companion already streams OTLP spans to `http://localhost:6006/v1/traces` by default.",
    "",
    "## Option 2 (Optional \u2014 Docker): Jaeger UI",
    "",
    "1. Set `studioCompanion.traceEndpoint` to `http://localhost:4318/v1/traces` (for live spans), or upload the offline JSON below:",
    "   ```bash",
    "   docker run -d --name jaeger -p 16686:16686 -p 4318:4318 jaegertracing/all-in-one:latest",
    "   ```",
    `2. Open **http://localhost:16686** -> **Search** -> **Upload** -> **Load JSON** -> select \`${jaegerPath}\`.`,
    "",
    "## Redacted Environment & Config Snapshot",
    "",
    "```json",
    snapshotJson,
    "```",
    ""
  ].join("\n");
  fs4.writeFileSync(reportPath, md, "utf8");
  return { reportPath, jaegerPath, otlpPath, spanCount: jaeger.spanCount };
}

// src/infra/platform/stt.ts
var fs7 = __toESM(require("fs"));
var os4 = __toESM(require("os"));
var path7 = __toESM(require("path"));
var import_child_process2 = require("child_process");
init_logger();

// src/core/config/sttConfig.ts
var fs5 = __toESM(require("fs"));
var os2 = __toESM(require("os"));
var path5 = __toESM(require("path"));
var import_child_process = require("child_process");
var import_util = require("util");
init_runtimeHost();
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
  if (path5.isAbsolute(cmd) && fs5.existsSync(cmd)) return cmd;
  const checker = process.platform === "win32" ? "where" : "which";
  try {
    const { stdout } = await execFileAsync(checker, [cmd]);
    const first = stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (first) return first;
  } catch {
  }
  const home = os2.homedir();
  const dirs = process.platform === "win32" ? [
    path5.join(home, ".local", "bin"),
    path5.join(home, "scoop", "shims"),
    path5.join(process.env.ProgramData || "C:\\ProgramData", "chocolatey", "bin")
  ] : [
    path5.join(home, ".local", "bin"),
    path5.join(home, ".cargo", "bin"),
    path5.join(home, "bin"),
    "/opt/homebrew/bin",
    "/usr/local/bin"
  ];
  const exts = process.platform === "win32" && !/\.(exe|cmd|bat)$/i.test(cmd) ? ["", ".exe", ".cmd", ".bat"] : [""];
  for (const dir of dirs) {
    for (const ext of exts) {
      const full = path5.join(dir, cmd + ext);
      if (fs5.existsSync(full)) return full;
    }
  }
  return null;
}
async function commandExists(cmd) {
  return await resolveBinaryPath(cmd) !== null;
}
function readHostSttDefaults() {
  const host = getRuntimeHost();
  const p = host.getSetting("sttProvider");
  const provider = p === "whisper-cli" || p === "http" || p === "vscode-speech" ? p : "auto";
  return {
    provider,
    whisperBinary: (host.getSetting("sttWhisperBinary") || "").trim(),
    whisperModelPath: (host.getSetting("sttWhisperModelPath") || "").trim(),
    httpEndpoint: (host.getSetting("sttHttpEndpoint") || "").trim(),
    httpApiKey: (host.getSetting("sttHttpApiKey") || "").trim(),
    httpModel: (host.getSetting("sttHttpModel") || "").trim() || "whisper-1",
    language: (host.getSetting("sttLanguage") || "").trim() || "en",
    notes: DEFAULT_STT_CONFIG.notes
  };
}
async function readSttConfig() {
  const vsDef = readHostSttDefaults();
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return vsDef;
  try {
    const raw = await fs5.promises.readFile(path5.join(root, ...STT_CONFIG_REL), "utf8");
    const parsed = JSON.parse(raw);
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
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return null;
  const filePath = path5.join(root, ...STT_CONFIG_REL);
  try {
    fs5.mkdirSync(path5.dirname(filePath), { recursive: true });
    if (!fs5.existsSync(filePath)) {
      fs5.writeFileSync(filePath, JSON.stringify({ notes: DEFAULT_STT_CONFIG.notes }, null, 2) + "\n", "utf8");
    }
    return filePath;
  } catch (err) {
    logWarn("STT", "Could not create stt_config.json", err);
    return null;
  }
}

// src/infra/platform/whisperClient.ts
var fs6 = __toESM(require("fs"));
var os3 = __toESM(require("os"));
var path6 = __toESM(require("path"));
init_runtimeHost();
init_logger();
function formatWhisperExecError(err, pyPath) {
  const e = err;
  if (e?.killed || e?.signal === "SIGTERM") return "Whisper transcription timed out.";
  const stderr = typeof e?.stderr === "string" ? e.stderr.trim() : "";
  const tail = stderr ? stderr.split(/\r?\n/).filter((l) => l.trim()).slice(-6).join(" | ").slice(-400) : (() => {
    const msg = err instanceof Error ? err.message : String(err);
    const lines = msg.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("Command failed:"));
    return (lines.length ? lines.slice(-4).join(" | ") : msg).slice(-400);
  })();
  const missing = tail.match(/ModuleNotFoundError:\s*No module named ['"]([^'"]+)['"]/);
  if (missing) {
    const bin = pyPath || "python3";
    return `${tail} \u2014 Fix: ${bin} -m pip install --user ${missing[1]} (or use a venv / pipx install faster-whisper).`;
  }
  return tail;
}
async function resolvePythonCandidates() {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  const add = (p) => {
    if (p && !seen.has(p) && fs6.existsSync(p)) {
      seen.add(p);
      out.push(p);
    }
  };
  const pySub = process.platform === "win32" ? ["Scripts", "python.exe"] : ["bin", "python"];
  if (process.env.VIRTUAL_ENV) add(path6.join(process.env.VIRTUAL_ENV, ...pySub));
  const root = getRuntimeHost().getWorkspaceRoot();
  if (root) {
    add(path6.join(root, ".venv", ...pySub));
    add(path6.join(root, "venv", ...pySub));
  }
  const home = os3.homedir();
  add(path6.join(home, ".local", "pipx", "venvs", "faster-whisper", ...pySub));
  add(path6.join(home, ".local", "pipx", "venvs", "openai-whisper", ...pySub));
  add(await resolveBinaryPath("python3"));
  add(await resolveBinaryPath("python"));
  return out;
}
async function transcribeViaHttp(wavPath, cfg) {
  const bytes = fs6.readFileSync(wavPath);
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: "audio/wav" }), path6.basename(wavPath));
  form.append("model", cfg.httpModel || "whisper-1");
  if (cfg.language) form.append("language", cfg.language);
  const headers = {};
  if (cfg.httpApiKey) headers["Authorization"] = `Bearer ${cfg.httpApiKey}`;
  const res = await fetch(cfg.httpEndpoint, { method: "POST", headers, body: form });
  if (!res.ok) throw new Error(`STT HTTP ${res.status} from ${cfg.httpEndpoint}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  const json = await res.json();
  return (json.text || "").trim();
}
async function tryPythonWhisper(py, wavPath, cfg) {
  const modelArg = cfg.whisperModelPath && !/\.bin$/i.test(cfg.whisperModelPath) ? cfg.whisperModelPath : "base";
  let fasterErr = null;
  try {
    await execFileAsync(py, ["-c", "import faster_whisper"], { timeout: 15e3 });
    const script = [
      "import sys, wave, numpy as np, faster_whisper",
      "audio = sys.argv[1]",
      "try:",
      '  wf = wave.open(sys.argv[1], "rb")',
      "  raw = wf.readframes(wf.getnframes()); ch = wf.getnchannels(); wf.close()",
      "  a = np.frombuffer(raw[:len(raw) - (len(raw) % 2)], dtype=np.int16).astype(np.float32) / 32768.0",
      "  audio = a.reshape(-1, ch).mean(axis=1) if ch > 1 else a",
      "except Exception: pass",
      'm = faster_whisper.WhisperModel(sys.argv[2], device="cpu", compute_type="int8")',
      "segs, _ = m.transcribe(audio, language=sys.argv[3] or None)",
      'print(" ".join(s.text.strip() for s in segs).strip())'
    ].join("\n");
    const { stdout } = await execFileAsync(py, ["-c", script, wavPath, modelArg, cfg.language || "en"], { timeout: 18e4 });
    return stdout.trim();
  } catch (err) {
    fasterErr = err;
  }
  try {
    await execFileAsync(py, ["-c", "import whisper"], { timeout: 15e3 });
    await execFileAsync(py, ["-m", "whisper", wavPath, "--model", modelArg, "--language", cfg.language || "en", "--output_format", "txt", "--output_dir", path6.dirname(wavPath)], { timeout: 18e4 });
    const txtPath = wavPath.replace(/\.wav$/i, ".txt");
    try {
      return fs6.existsSync(txtPath) ? fs6.readFileSync(txtPath, "utf8").trim() : "";
    } finally {
      if (fs6.existsSync(txtPath)) fs6.unlinkSync(txtPath);
    }
  } catch (whisperErr) {
    throw Object.assign(new Error(formatWhisperExecError(fasterErr || whisperErr, py)), { rawErr: fasterErr || whisperErr });
  }
}
async function runPythonWhisperFallback(wavPath, cfg) {
  const candidates = await resolvePythonCandidates();
  if (!candidates.length) throw new Error("No python3 found.");
  let lastErr = null;
  for (const py of candidates) {
    try {
      return await tryPythonWhisper(py, wavPath, cfg);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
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
  const baseBin = path6.basename(binary);
  if (baseBin === "whisper" || baseBin === "faster-whisper" || baseBin === "whisper-ctranslate2") {
    await execFileAsync(binary, [wavPath, "--model", cfg.whisperModelPath || "base", "--language", cfg.language || "en", "--output_format", "txt", "--output_dir", path6.dirname(wavPath)], { timeout: 18e4 });
    const txtPath = wavPath.replace(/\.wav$/i, ".txt");
    try {
      return fs6.existsSync(txtPath) ? fs6.readFileSync(txtPath, "utf8").trim() : "";
    } finally {
      if (fs6.existsSync(txtPath)) fs6.unlinkSync(txtPath);
    }
  }
  let modelPath = cfg.whisperModelPath;
  if (!modelPath) {
    const home = os3.homedir();
    for (const d of [path6.join(home, ".local", "share", "whisper.cpp"), path6.join(home, ".cache", "whisper"), path6.join(home, "models")]) {
      if (!fs6.existsSync(d)) continue;
      const found = fs6.readdirSync(d).find((f) => /^ggml-.*\.bin$/i.test(f));
      if (found) {
        modelPath = path6.join(d, found);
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
    throw new Error(`Local Whisper STT failed: ${formatWhisperExecError(cliErr)}`);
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
  if (await commandExists("ffmpeg")) {
    const dev = await resolveWinDshowAudioDevice();
    return { cmd: "ffmpeg", args: ["-y", "-f", "dshow", "-i", `audio=${dev}`, "-ar", "16000", "-ac", "1", outWav] };
  }
  throw new Error("No audio recorder found. Install ffmpeg or configure VS Code Speech.");
}
async function resolveWinDshowAudioDevice() {
  try {
    await execFileAsync("ffmpeg", ["-hide_banner", "-list_devices", "true", "-f", "dshow", "-i", "dummy"], { timeout: 3e3 });
  } catch (err) {
    const stderr = String(err?.stderr || "");
    const m = stderr.match(/"([^"]+)"\s*\(audio\)/i);
    if (m?.[1]) return m[1];
  }
  return "Microphone";
}
var NativeMicRecorder = class {
  proc = null;
  wavPath = null;
  cmdName = "";
  stderrChunks = [];
  isRecording() {
    return this.proc !== null;
  }
  async start() {
    if (this.proc) return;
    const outWav = path7.join(os4.tmpdir(), `studio-companion-stt-${Date.now()}.wav`);
    const { cmd, args } = await resolveRecorderCommand(outWav);
    logInfo("STT", `Starting mic capture: ${cmd} ${args.join(" ")}`);
    this.wavPath = outWav;
    this.cmdName = cmd;
    this.stderrChunks = [];
    this.proc = (0, import_child_process2.spawn)(cmd, args, { stdio: ["pipe", "ignore", "pipe"], windowsHide: true });
    this.proc.stderr?.on("data", (chunk) => this.stderrChunks.push(chunk.toString("utf8")));
    this.proc.on("error", (err) => logError("STT", `Recorder process error (${cmd})`, err));
  }
  async stopAndTranscribe() {
    const proc = this.proc;
    const wavPath = this.wavPath;
    const cmdName = this.cmdName;
    this.proc = null;
    this.wavPath = null;
    this.cmdName = "";
    if (!proc || !wavPath) return "";
    await new Promise((resolve7) => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve7();
        }
      };
      proc.once("close", done);
      if (cmdName === "ffmpeg" && proc.stdin?.writable) {
        try {
          proc.stdin.write("q\n");
          proc.stdin.end();
        } catch {
          proc.kill("SIGINT");
        }
      } else {
        proc.kill("SIGINT");
      }
      setTimeout(() => {
        try {
          proc.kill("SIGKILL");
        } catch {
        }
        done();
      }, 1500);
    });
    try {
      if (!fs7.existsSync(wavPath) || fs7.statSync(wavPath).size < 128) {
        const stderr = this.stderrChunks.join("").trim();
        throw new Error(`No audio captured from microphone.${stderr ? ` Recorder output: ${stderr.slice(0, 200)}` : ""}`);
      }
      return await transcribeWavFile(wavPath);
    } finally {
      try {
        if (fs7.existsSync(wavPath)) fs7.unlinkSync(wavPath);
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
    if (wavPath && fs7.existsSync(wavPath)) try {
      fs7.unlinkSync(wavPath);
    } catch {
    }
  }
};

// src/ui/sidebar/attentionNotifier.ts
var vscode5 = __toESM(require("vscode"));
var AttentionNotifier = class {
  constructor(postToWebview) {
    this.postToWebview = postToWebview;
    this.statusBar = vscode5.window.createStatusBarItem(vscode5.StatusBarAlignment.Right, 120);
    this.statusBar.command = "studioCompanion.openChat";
  }
  statusBar;
  view;
  hasUnread = false;
  attachView(view) {
    this.view = view;
    return view.onDidChangeVisibility(() => {
      if (view.visible) this.clear();
    });
  }
  clear() {
    if (!this.hasUnread) return;
    this.hasUnread = false;
    this.statusBar.hide();
    if (this.view) this.view.badge = void 0;
    this.postToWebview({ type: "clearAttention" });
  }
  async notify(level, message, actionLabel, onAction) {
    const needsAction = level === "warn" || Boolean(actionLabel);
    const shortMsg = message.replace(/^Studio Companion[:\s—-]+/i, "").slice(0, 64);
    this.hasUnread = true;
    this.statusBar.text = `$(bell-dot) Studio Companion: ${shortMsg}`;
    this.statusBar.tooltip = `${message} (Click to open Studio Companion)`;
    this.statusBar.backgroundColor = needsAction ? new vscode5.ThemeColor("statusBarItem.warningBackground") : void 0;
    this.statusBar.show();
    if (this.view) {
      this.view.badge = { value: 1, tooltip: message };
      if (needsAction && !this.view.visible) {
        this.view.show?.(true);
      }
    }
    this.postToWebview({ type: "attentionAlert", level, message, needsAction });
    const showToast = needsAction ? vscode5.window.showWarningMessage : vscode5.window.showInformationMessage;
    const picked = actionLabel ? await showToast(message, actionLabel) : await showToast(message);
    if (picked) {
      this.clear();
      if (picked === actionLabel && onAction) onAction();
    }
  }
  dispose() {
    this.statusBar.dispose();
  }
};

// src/core/config/themeConfig.ts
var fs8 = __toESM(require("fs"));
var path8 = __toESM(require("path"));
init_runtimeHost();
init_logger();
var AVAILABLE_THEMES = ["default", "cyberpunk", "aurora", "sunset", "oceanic", "synthwave"];
var DEFAULT_FONT_FAMILY = "'JetBrains Mono', 'Fira Code', var(--vscode-editor-font-family), monospace";
var DEFAULT_THEME_CONFIG = {
  theme: "default",
  fontFamily: DEFAULT_FONT_FAMILY,
  available_themes: [...AVAILABLE_THEMES],
  overrides: {}
};
function getThemeConfigPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path8.join(root, ".studio_companion", "config", "theme_config.json") : null;
}
function normalizeThemeName(raw) {
  const val = String(raw || "").trim().toLowerCase();
  return AVAILABLE_THEMES.includes(val) ? val : "default";
}
async function ensureThemeConfig() {
  const filePath = getThemeConfigPath();
  if (!filePath) return null;
  try {
    fs8.mkdirSync(path8.dirname(filePath), { recursive: true });
    if (!fs8.existsSync(filePath)) {
      fs8.writeFileSync(filePath, JSON.stringify({ available_themes: [...AVAILABLE_THEMES], overrides: {} }, null, 2) + "\n", "utf8");
    }
    return filePath;
  } catch (err) {
    logWarn("ThemeConfig", "Failed ensuring theme_config.json", err);
    return null;
  }
}
function readHostThemeDefaults() {
  const host = getRuntimeHost();
  const font = host.getSetting("fontFamily")?.trim();
  return { theme: normalizeThemeName(host.getSetting("theme")), fontFamily: font || DEFAULT_FONT_FAMILY };
}
async function readThemeConfig() {
  const vsDef = readHostThemeDefaults();
  const filePath = getThemeConfigPath();
  if (!filePath) return { ...DEFAULT_THEME_CONFIG, ...vsDef };
  try {
    await ensureThemeConfig();
    const raw = await fs8.promises.readFile(filePath, "utf8");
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
  const next = { ...current, theme: normalizeThemeName(theme), available_themes: [...AVAILABLE_THEMES] };
  const filePath = await ensureThemeConfig();
  if (filePath) fs8.writeFileSync(filePath, JSON.stringify(next, null, 2) + "\n", "utf8");
  return next;
}

// src/ui/workspace/attachments.ts
var vscode7 = __toESM(require("vscode"));
init_context();

// src/core/permissions/secretGuard.ts
var fs9 = __toESM(require("fs"));
var path9 = __toESM(require("path"));
init_workspaceRoot();
var SECRET_BASENAME_RE = /^(?:\.env(?:\.(?!example$|sample$|template$).*)?|id_rsa(?:\..*)?|id_ed25519(?:\..*)?|id_ecdsa(?:\..*)?|\.npmrc|\.netrc|\.pypirc|credentials\.json|secrets?\.json|service[-_]?account.*\.json)$/i;
var SECRET_EXT_RE = /\.(?:pem|key|p12|pfx|keystore|jks)$/i;
function readExtraIgnorePatterns() {
  const root = getActiveWorkspaceRootPath();
  if (!root) return [];
  const p = path9.join(root, ".studio_companion", "config", "ignore_paths");
  if (!fs9.existsSync(p)) return [];
  try {
    return fs9.readFileSync(p, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  } catch {
    return [];
  }
}
function isSensitiveFilePath(relPath) {
  const norm = String(relPath || "").replace(/\\/g, "/").replace(/^\.\//, "");
  if (!norm) return false;
  const base = path9.posix.basename(norm);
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
var fs24 = __toESM(require("fs"));
var path22 = __toESM(require("path"));
init_runtimeHost();
init_contextConfigTypes();

// src/tools/gitTools.ts
init_runtimeHost();
var import_child_process3 = require("child_process");
var import_util2 = require("util");
var execFileAsync2 = (0, import_util2.promisify)(import_child_process3.execFile);
async function isGitRepo() {
  const cwd = getRuntimeHost().getWorkspaceRoot();
  if (!cwd) return false;
  try {
    await execFileAsync2("git", ["rev-parse", "--is-inside-work-tree"], { cwd });
    return true;
  } catch {
    return false;
  }
}
async function getCurrentGitBranch() {
  const cwd = getRuntimeHost().getWorkspaceRoot();
  if (!cwd) return null;
  try {
    const { stdout } = await execFileAsync2("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}
async function createExpressBranch(goalSlug) {
  const cwd = getRuntimeHost().getWorkspaceRoot();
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
  const cwd = getRuntimeHost().getWorkspaceRoot();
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
  const cwd = getRuntimeHost().getWorkspaceRoot();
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
  const cwd = getRuntimeHost().getWorkspaceRoot();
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
var fs10 = __toESM(require("fs"));
var path10 = __toESM(require("path"));
init_runtimeHost();
function resolveWorkspaceFilePath(relPath) {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root || !relPath) return null;
  const resolved = path10.resolve(root, relPath);
  if (resolved !== root && !resolved.startsWith(root + path10.sep)) return null;
  return resolved;
}
async function runLspTool(name, args) {
  const relPath = String(args.path || "").trim();
  if (isSensitiveFilePath(relPath)) return `Blocked: "${relPath}" is a protected secret/sensitive file.`;
  const fullPath = resolveWorkspaceFilePath(relPath);
  if (!fullPath) return `Tool error: Invalid workspace path "${relPath}".`;
  if (name === "read_range") {
    const text = await fs10.promises.readFile(fullPath, "utf8");
    const lines = text.split("\n");
    const start = Math.max(1, Math.floor(Number(args.startLine || 1)));
    const end = Math.min(lines.length, Math.max(start, Math.floor(Number(args.endLine || start + 80))));
    const cappedEnd = Math.min(end, start + 199);
    const out = [];
    for (let i = start; i <= cappedEnd; i++) {
      out.push(`${i}: ${lines[i - 1]}`);
    }
    return `File: ${relPath} (lines ${start}-${cappedEnd} of ${lines.length})
${out.join("\n")}`;
  }
  const line = Number(args.line || 1);
  const symbol = typeof args.symbol === "string" ? args.symbol.trim() : void 0;
  const editor = getRuntimeHost().editor;
  if (name === "find_references") {
    if (!editor?.findReferences) return "LSP find_references is unavailable in headless mode; use search_text instead.";
    return editor.findReferences(relPath, line, symbol);
  }
  if (!editor?.getDefinition) return "LSP get_definition is unavailable in headless mode; use search_text instead.";
  return editor.getDefinition(relPath, line, symbol);
}

// src/tools/readTools.ts
var fs17 = __toESM(require("fs"));
init_runtimeHost();

// src/infra/storage/workspaceFiles.ts
var fs11 = __toESM(require("fs"));
var path11 = __toESM(require("path"));
init_runtimeHost();
var IGNORE_DIRS = /* @__PURE__ */ new Set(["node_modules", ".git", "dist", "__pycache__", ".venv", ".studio_companion"]);
function globToRegex(glob) {
  const clean = glob.trim();
  if (!clean || clean === "**/*" || clean === "*") return /.*/;
  const expanded = clean.startsWith("{") && clean.endsWith("}") ? clean.slice(1, -1).split(",").map((s) => s.trim()).filter(Boolean) : clean.split(",").map((s) => s.trim()).filter(Boolean);
  const parts = expanded.map((g) => {
    const escaped = g.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*\//g, "(?:.*/)?").replace(/\*\*/g, ".*").replace(/\*/g, "[^/]*");
    return `^${escaped}$`;
  });
  return new RegExp(parts.join("|"), "i");
}
async function findWorkspaceFiles(glob = "**/*", limit = 200) {
  const host = getRuntimeHost();
  if (host.editor?.findFiles) {
    return host.editor.findFiles(glob, "**/{node_modules,.git,dist,__pycache__,.venv}/**", limit);
  }
  const root = host.getWorkspaceRoot();
  if (!root) return [];
  const re = globToRegex(glob);
  const out = [];
  async function walk(dir) {
    if (out.length >= limit) return;
    let entries;
    try {
      entries = await fs11.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (out.length >= limit) break;
      if (IGNORE_DIRS.has(ent.name)) continue;
      const full = path11.join(dir, ent.name);
      if (ent.isDirectory()) {
        await walk(full);
      } else if (ent.isFile()) {
        const rel = path11.relative(root, full).replace(/\\/g, "/");
        if (re.test(rel)) out.push(rel);
      }
    }
  }
  await walk(root);
  return out.sort();
}

// src/infra/storage/projectIndex.ts
var fs14 = __toESM(require("fs"));
var path14 = __toESM(require("path"));
init_workspaceRoot();

// src/infra/storage/projectPadScanner.ts
var fs12 = __toESM(require("fs"));
var path12 = __toESM(require("path"));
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
      entries = await fs12.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (results.length >= maxFiles || signal?.aborted) break;
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith(".")) await walk(path12.join(dir, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;
      const ext = path12.extname(entry.name).toLowerCase();
      if (!CODE_EXTS.has(ext)) continue;
      const fullPath = path12.join(dir, entry.name);
      try {
        const stat = await fs12.promises.stat(fullPath);
        if (stat.size > 256 * 1024) continue;
        const raw = await fs12.promises.readFile(fullPath, "utf8");
        const relPath = path12.relative(rootDir, fullPath).replace(/\\/g, "/");
        const relDir = path12.dirname(relPath).replace(/\\/g, "/");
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

// src/infra/platform/workerBridge.ts
var import_worker_threads = require("worker_threads");
var fs13 = __toESM(require("fs"));
var path13 = __toESM(require("path"));
var nextReqId = 1;
function resolveWorkerPath() {
  const candidates = [
    path13.join(__dirname, "repoWorker.js"),
    path13.join(__dirname, "..", "dist", "repoWorker.js")
  ];
  return candidates.find((p) => fs13.existsSync(p)) || null;
}
async function runRepoWorkerTask(type, payload, timeoutMs = 2e4) {
  const workerPath = resolveWorkerPath();
  if (!workerPath) return null;
  return new Promise((resolve7) => {
    let settled = false;
    const worker = new import_worker_threads.Worker(workerPath);
    const id = nextReqId++;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker.terminate();
      resolve7(val);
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

// src/infra/storage/projectIndex.ts
init_logger();

// src/infra/storage/projectIndexTree.ts
function formatProjectIndexMarkdown(entries) {
  const byDir = /* @__PURE__ */ new Map();
  for (const e of entries) {
    const dir = e.relDir || ".";
    const list = byDir.get(dir) ?? [];
    list.push(e);
    byDir.set(dir, list);
  }
  const dirs = Array.from(byDir.keys()).sort((a, b) => a.localeCompare(b));
  const lines = [
    "# Project File Index (.studio_companion/scratch_pad/project_index/_index.md)",
    "",
    `Indexed ${entries.length} file(s) across ${dirs.length} folder(s). Use \`read_file\` or \`search_text\` on exact paths below instead of broad \`list_files\` sweeps.`,
    "",
    "## Directory Tree"
  ];
  for (const dir of dirs) {
    const files = byDir.get(dir) || [];
    lines.push(`- **${dir === "." ? "(root)" : `${dir}/`}** (${files.length})`);
    for (const e of files) {
      const exp = e.exports.length ? ` \xB7 exports: \`${e.exports.slice(0, 5).join("`, `")}\`` : "";
      const imp = e.imports.length ? ` \xB7 imports: \`${e.imports.slice(0, 3).join("`, `")}\`` : "";
      lines.push(`  - \`${e.fileName}\` (\`${e.relPath}\`, ${e.lineCount}L)${exp}${imp}`);
    }
  }
  return lines.join("\n") + "\n";
}

// src/infra/storage/projectIndex.ts
var INDEX_REL = [".studio_companion", "scratch_pad", "project_index"];
var QUERY_STOPWORDS = /* @__PURE__ */ new Set([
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
  "project",
  "file",
  "files",
  "code",
  "find",
  "search",
  "list",
  "show",
  "check",
  "where",
  "what",
  "how",
  "why",
  "which"
]);
var cachedIndex = null;
function getIndexDirPath() {
  const root = getActiveWorkspaceRootPath();
  return root ? path14.join(root, ...INDEX_REL) : null;
}
function readProjectIndexEntriesSync() {
  const root = getActiveWorkspaceRootPath();
  const dir = getIndexDirPath();
  if (!root || !dir) return [];
  const now = Date.now();
  if (cachedIndex && cachedIndex.root === root && now - cachedIndex.at < 2e3) return cachedIndex.entries;
  const manifestPath = path14.join(dir, "files.json");
  try {
    if (!fs14.existsSync(manifestPath)) return [];
    const parsed = JSON.parse(fs14.readFileSync(manifestPath, "utf8"));
    const entries = Object.values(parsed).sort((a, b) => a.relPath.localeCompare(b.relPath));
    cachedIndex = { root, at: now, entries };
    return entries;
  } catch {
    return [];
  }
}
async function runProjectIndex(signal) {
  const root = getActiveWorkspaceRootPath();
  if (!root) throw new Error("Open a workspace folder to run /project_index.");
  const dir = path14.join(root, ...INDEX_REL);
  await fs14.promises.mkdir(dir, { recursive: true });
  const manifestPath = path14.join(dir, "files.json");
  const indexMdPath = path14.join(dir, "_index.md");
  let existing = {};
  try {
    if (fs14.existsSync(manifestPath)) existing = JSON.parse(await fs14.promises.readFile(manifestPath, "utf8"));
  } catch {
    existing = {};
  }
  const workerScanned = await runRepoWorkerTask("scanProject", { rootDir: root, maxFiles: 600 });
  const scanned = workerScanned ?? await scanProjectCodeFiles(root, 600, signal);
  const activeSet = new Set(scanned.map((f) => f.relPath));
  let added = 0;
  let updated = 0;
  let removed = 0;
  for (const key of Object.keys(existing)) {
    if (!activeSet.has(key)) {
      delete existing[key];
      removed++;
    }
  }
  for (const f of scanned) {
    const prev = existing[f.relPath];
    if (!prev) added++;
    else if (prev.mtimeMs !== f.mtimeMs || prev.size !== f.size) updated++;
    else continue;
    existing[f.relPath] = {
      relPath: f.relPath,
      relDir: f.relDir,
      fileName: f.fileName,
      lineCount: f.lineCount,
      size: f.size,
      mtimeMs: f.mtimeMs,
      exports: f.exports,
      imports: f.imports
    };
  }
  const entries = Object.values(existing).sort((a, b) => a.relPath.localeCompare(b.relPath));
  if (added === 0 && updated === 0 && removed === 0 && fs14.existsSync(manifestPath) && fs14.existsSync(indexMdPath)) {
    cachedIndex = { root, at: Date.now(), entries };
    return { totalFiles: entries.length, added: 0, updated: 0, removed: 0, entries };
  }
  await fs14.promises.writeFile(manifestPath, JSON.stringify(existing, null, 2), "utf8");
  await fs14.promises.writeFile(indexMdPath, formatProjectIndexMarkdown(entries), "utf8");
  cachedIndex = { root, at: Date.now(), entries };
  logInfo("ProjectIndex", `Indexed ${entries.length} files (+${added} ~${updated} -${removed})`);
  return { totalFiles: entries.length, added, updated, removed, entries };
}
async function ensureProjectIndexReady(signal) {
  const existing = readProjectIndexEntriesSync();
  if (existing.length > 0) return existing;
  if (!getActiveWorkspaceRootPath()) return [];
  const res = await runProjectIndex(signal);
  return res.entries;
}
async function refreshProjectIndexFast() {
  if (!getActiveWorkspaceRootPath()) return;
  try {
    await runProjectIndex();
  } catch {
  }
}
function queryProjectIndex(queryText, limit = 25) {
  const entries = readProjectIndexEntriesSync();
  if (entries.length === 0) return [];
  const rawTokens = queryText.toLowerCase().match(/[a-z0-9_./-]{2,}/g) || [];
  const tokens = Array.from(new Set(
    rawTokens.flatMap((t) => [t, ...t.split(/[./_-]+/)]).filter((t) => t.length >= 2 && !QUERY_STOPWORDS.has(t))
  )).slice(0, 16);
  if (tokens.length === 0) return entries.slice(0, limit).map((entry) => ({ entry, score: 0 }));
  const scored = entries.map((entry) => {
    const lowPath = entry.relPath.toLowerCase();
    const lowName = entry.fileName.toLowerCase();
    const lowExports = entry.exports.join(" ").toLowerCase();
    const lowImports = entry.imports.join(" ").toLowerCase();
    let score = 0;
    for (const t of tokens) {
      if (lowName === t || lowName.startsWith(`${t}.`)) score += 6;
      else if (lowPath.includes(t)) score += t.includes(".") || t.includes("/") ? 4 : 2;
      if (lowExports.includes(t)) score += 3;
      if (lowImports.includes(t)) score += 1;
    }
    return { entry, score };
  });
  scored.sort((a, b) => b.score - a.score || a.entry.relPath.localeCompare(b.entry.relPath));
  return scored.slice(0, limit);
}

// src/tools/snapshotDiff.ts
var fs16 = __toESM(require("fs"));
var path15 = __toESM(require("path"));
init_runtimeHost();

// src/tools/fileSnapshots.ts
var fs15 = __toESM(require("fs"));
init_runtimeHost();
async function captureSnapshot(name, args) {
  if (!["create_file", "edit_file", "replace_lines"].includes(name)) return null;
  const relPath = String(args.path || "");
  if (!relPath) return null;
  try {
    const targetPath = resolveWorkspacePath(relPath);
    const previousContent = await fs15.promises.readFile(targetPath, "utf8");
    return { path: relPath, existed: true, previousContent };
  } catch {
    return { path: relPath, existed: false, previousContent: "" };
  }
}
async function revertSnapshots(snapshots) {
  let count = 0;
  for (const snap of [...snapshots].reverse()) {
    try {
      const targetPath = resolveWorkspacePath(snap.path);
      if (snap.existed) {
        await fs15.promises.writeFile(targetPath, snap.previousContent, "utf8");
      } else {
        await fs15.promises.unlink(targetPath);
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
    const targetPath = resolveWorkspacePath(snap.path);
    after = await fs15.promises.readFile(targetPath, "utf8");
  } catch {
    after = "";
  }
  const summary = buildDiffSummary(snap.path, snap.existed ? snap.previousContent : "", after);
  return { added: summary.added, removed: summary.removed };
}
async function openSnapshotDiff(_diffProvider, snap) {
  await getRuntimeHost().editor?.openDiff?.(
    `snap_${snap.path.replace(/[^a-zA-Z0-9._-]/g, "_")}`,
    snap.existed ? snap.previousContent : "",
    snap.path,
    `Studio Companion: ${snap.path} (Changes)`
  );
}

// src/tools/snapshotDiff.ts
function resolveWorkspacePath(relPath) {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) {
    throw new Error("No workspace folder is open.");
  }
  const normalized = path15.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
  const resolved = path15.resolve(root, normalized);
  if (resolved !== root && !resolved.startsWith(root + path15.sep)) {
    throw new Error(`Invalid workspace path: ${relPath}`);
  }
  return resolved;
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
async function openDiffPreview(_diffProvider, callId, name, args) {
  if (!["edit_file", "replace_lines", "create_file"].includes(name)) return void 0;
  try {
    const relPath = String(args.path || "");
    if (!relPath) return void 0;
    const targetPath = resolveWorkspacePath(relPath);
    let originalText = "";
    let fileExists = true;
    try {
      originalText = await fs16.promises.readFile(targetPath, "utf8");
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
    await getRuntimeHost().editor?.openDiffProposed?.(
      fileExists ? relPath : null,
      `proposed_${callId}_${path15.basename(relPath)}`,
      proposedText,
      `Studio Companion: Proposed ${relPath}`
    );
    return buildDiffSummary(relPath, originalText, proposedText);
  } catch {
    return void 0;
  }
}

// src/tools/readTools.ts
async function executeReadTool(name, args) {
  switch (name) {
    case "list_files": {
      const rawGlob = String(args.glob || "**/*").trim();
      const glob = rawGlob.includes(",") && !rawGlob.startsWith("{") ? `{${rawGlob}}` : rawGlob;
      const limit = Math.min(Number(args.limit) || 100, 300);
      if (glob === "**/*" || glob === "*") {
        const indexed = readProjectIndexEntriesSync();
        if (indexed.length > 0) {
          const rows = indexed.slice(0, limit).map((e) => {
            const exp = e.exports.length ? ` [${e.exports.slice(0, 4).join(", ")}]` : "";
            return `${e.relPath} (${e.lineCount}L)${exp}`;
          });
          return { output: rows.join("\n") };
        }
      }
      const paths = await findWorkspaceFiles(glob, limit);
      return { output: paths.length ? paths.join("\n") : "No matching files found." };
    }
    case "read_file": {
      const relPath = String(args.path ?? args.file_path ?? "").trim();
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      const fullPath = resolveWorkspacePath(relPath);
      const stat = await fs17.promises.stat(fullPath);
      if (stat.size > 1024 * 1024) return { output: `File too large (${Math.round(stat.size / 1024)} KB). Use search_text or smaller target files.` };
      const text = await fs17.promises.readFile(fullPath, "utf8");
      const lines = text.split("\n");
      const start = Math.max(1, Number(args.startLine ?? args.start_line) || 1);
      const end = Math.max(start, Math.min(lines.length, Number(args.endLine ?? args.end_line) || lines.length));
      const slice = lines.slice(start - 1, end).map((l, idx) => `${start + idx}: ${l}`);
      return { output: slice.join("\n").slice(0, 24e3) };
    }
    case "get_symbols": {
      const editor = getRuntimeHost().editor;
      if (!editor?.getSymbols) return { output: "Symbol provider is unavailable in headless mode." };
      const lines = await editor.getSymbols(String(args.path));
      return { output: lines.length ? lines.join("\n").slice(0, 12e3) : "No symbols found." };
    }
    case "search_text": {
      const query = String(args.query || "");
      if (!query) return { output: "Query cannot be empty." };
      const rawGlob = String(args.glob || "**/*").trim();
      const glob = rawGlob.includes(",") && !rawGlob.startsWith("{") ? `{${rawGlob}}` : rawGlob;
      const rootDir = getRuntimeHost().getWorkspaceRoot();
      const isAlternation = query.includes("|");
      let queryRe = null;
      if (isAlternation) {
        try {
          queryRe = new RegExp(query, "i");
        } catch {
          queryRe = null;
        }
      }
      const indexedHits = glob === "**/*" ? queryProjectIndex(query, 35).filter((h2) => h2.score > 0).map((h2) => h2.entry.relPath) : [];
      const simpleExt = glob === "**/*" ? void 0 : glob.match(/^\*\*\/\*(\.[a-zA-Z0-9]+)$/)?.[1];
      if (indexedHits.length === 0 && !queryRe && rootDir && (glob === "**/*" || simpleExt)) {
        const workerHits = await runRepoWorkerTask("searchText", { rootDir, query, extFilter: simpleExt });
        if (workerHits) return { output: workerHits.length ? workerHits.join("\n") : "No matches found." };
      }
      const relPaths = indexedHits.length > 0 ? indexedHits : await findWorkspaceFiles(glob, 200);
      const hits = [];
      for (const rel of relPaths) {
        if (hits.length >= 50) break;
        if (isSensitiveFilePath(rel)) continue;
        try {
          const fullPath = resolveWorkspacePath(rel);
          const stat = await fs17.promises.stat(fullPath);
          if (stat.size > 512 * 1024) continue;
          const text = await fs17.promises.readFile(fullPath, "utf8");
          const matched = queryRe ? queryRe.test(text) : text.includes(query);
          if (!matched) continue;
          text.split("\n").forEach((line, i) => {
            if (hits.length < 50 && (queryRe ? queryRe.test(line) : line.includes(query))) {
              hits.push(`${rel}:${i + 1}: ${line.trim()}`);
            }
          });
        } catch {
        }
      }
      if (hits.length === 0 && indexedHits.length > 0 && rootDir && !queryRe) {
        const workerHits = await runRepoWorkerTask("searchText", { rootDir, query, extFilter: simpleExt });
        if (workerHits) return { output: workerHits.length ? workerHits.join("\n") : "No matches found." };
      }
      return { output: hits.length ? hits.join("\n") : "No matches found." };
    }
    case "get_diagnostics": {
      const editor = getRuntimeHost().editor;
      if (!editor?.getDiagnostics) return { output: "Diagnostics unavailable in headless mode." };
      const filterPath = args.path ? String(args.path) : void 0;
      const out = editor.getDiagnostics(filterPath);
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

// src/tools/tools.ts
init_fileLimitGuard();

// src/core/permissions/codeQualityGuard.ts
var CODE_EXT_RE = /\.(ts|tsx|js|jsx|mjs|cjs|py|rs|go|java|cpp|c|h|cs|rb|php|swift|kt)$/i;
var TEST_FILE_RE = /(?:^|\/)(?:tests?|__tests__)\/|(?:\.test\.|\.spec\.|_test\.(?:py|go|rs)$|test_[^/]+\.py$)/i;
function checkFakeTestFile(relPath, content) {
  const norm = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  if (!TEST_FILE_RE.test(norm) || !CODE_EXT_RE.test(norm)) return null;
  const hasTestDef = /\b(?:def\s+test_|test\s*\(|it\s*\(|describe\s*\(|#\[test\])/.test(content);
  if (!hasTestDef) return null;
  const hasImportOrCall = /\b(?:import\s+|from\s+['".\w]|require\s*\(|use\s+crate|fetch\(|requests\.|client\.)/.test(content);
  if (!hasImportOrCall) {
    return `Blocked: "${relPath}" defines tests with zero project imports or real client/I/O calls (theater test). Import and exercise real modules or endpoints instead of asserting hardcoded literals.`;
  }
  return null;
}
function commentPolicyNote(relPath, content) {
  const norm = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  if (norm.startsWith(".studio_companion/") || !CODE_EXT_RE.test(norm)) return "";
  const notes = [];
  if (/(?:^|\n)\s*(?:\/\/|\/\*|#(?!include\b|!\[|!\/)|"""|''')/.test(content)) {
    notes.push("Zero-Comment Rule: remove comments/docstrings and rely on clear symbol names.");
  }
  if (/(?:eslint-disable|@ts-ignore|@ts-nocheck|#\s*noqa\b|except\s*:\s*pass\b|catch\s*(?:\([^)]*\))?\s*\{\s*\})/.test(content)) {
    notes.push("No-Shortcuts Rule: fix the underlying lint/type/error issue instead of suppressing rules or swallowing exceptions.");
  }
  return notes.length ? `
[Habit Hook] ${notes.join(" ")}` : "";
}

// src/tools/terminalCwd.ts
var fs20 = __toESM(require("fs"));
var path18 = __toESM(require("path"));
var isInsideRoot = (root, target) => target === root || target.startsWith(root + path18.sep);
function resolveTerminalCommandAndCwd(workspaceRoot, rawCwd, rawCommand) {
  const root = path18.resolve(workspaceRoot);
  let targetCwd = root;
  if (typeof rawCwd === "string" && rawCwd.trim()) {
    const sub = rawCwd.trim();
    const resolved = path18.resolve(root, sub);
    if (!isInsideRoot(root, resolved)) {
      return { error: `Tool error: cwd "${sub}" must stay inside the open VS Code workspace.` };
    }
    if (!fs20.existsSync(resolved) || !fs20.statSync(resolved).isDirectory()) {
      return { error: `Tool error: cwd directory "${sub}" does not exist in workspace.` };
    }
    targetCwd = resolved;
  }
  let command = String(rawCommand || "").trim();
  const cdMatch = command.match(/^cd\s+(?:"([^"]+)"|'([^']+)'|(\S+))\s*&&\s*(.+)$/s);
  if (cdMatch) {
    const cdArg = (cdMatch[1] || cdMatch[2] || cdMatch[3] || "").trim();
    const rest = (cdMatch[4] || "").trim();
    if (cdArg && path18.isAbsolute(cdArg)) {
      const absTarget = path18.resolve(cdArg);
      if (isInsideRoot(root, absTarget)) {
        if (!fs20.existsSync(absTarget) || !fs20.statSync(absTarget).isDirectory()) {
          const rel = path18.relative(root, absTarget) || ".";
          return { error: `Tool error: Subdirectory "${rel}" does not exist in workspace.` };
        }
        targetCwd = absTarget;
        command = rest;
      } else {
        return {
          error: `Tool error: Do not use absolute path "${cdArg}". Workspace root is "${path18.basename(root)}". Use cwd: "<subdir>" or "cd <subdir> && ..." instead.`
        };
      }
    }
  }
  if (!command) return { error: "Tool error: Empty terminal command." };
  return { cwd: targetCwd, command };
}

// src/tools/terminalExec.ts
var import_child_process4 = require("child_process");
var fs21 = __toESM(require("fs"));
var os5 = __toESM(require("os"));
var path19 = __toESM(require("path"));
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
  return new Promise((resolve7) => {
    const env3 = { ...process.env };
    const extraBins = [];
    for (const vName of [".venv", "venv"]) {
      const vDir = path19.join(cwd, vName);
      const binDir = path19.join(vDir, process.platform === "win32" ? "Scripts" : "bin");
      if (fs21.existsSync(binDir)) {
        extraBins.push(binDir);
        env3.VIRTUAL_ENV = vDir;
        break;
      }
    }
    const nmBin = path19.join(cwd, "node_modules", ".bin");
    if (fs21.existsSync(nmBin)) extraBins.push(nmBin);
    const localBin = path19.join(os5.homedir(), ".local", "bin");
    if (fs21.existsSync(localBin)) extraBins.push(localBin);
    if (extraBins.length > 0) env3.PATH = `${extraBins.join(path19.delimiter)}${path19.delimiter}${env3.PATH || ""}`;
    logInfo("Terminal", `Exec cmd="${command}" cwd="${cwd}" venv=${env3.VIRTUAL_ENV || "none"}`);
    const child = (0, import_child_process4.spawn)(command, { cwd, shell: true, env: env3 });
    activeProcesses.set(callId, child);
    let out = "";
    let err = "";
    let pendingChunk = "";
    let flushTimer2 = null;
    let settled = false;
    let killedByTimeout = false;
    const flushChunk = () => {
      flushTimer2 = null;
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
        if (!flushTimer2) flushTimer2 = setTimeout(flushChunk, 120);
      }
    };
    child.stdout?.on("data", (d) => append(d, false));
    child.stderr?.on("data", (d) => append(d, true));
    const finish = (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (flushTimer2) {
        clearTimeout(flushTimer2);
        flushTimer2 = null;
      }
      flushChunk();
      activeProcesses.delete(callId);
      const combined = [out, err].filter(Boolean).join("\n--- stderr ---\n").trim();
      const body = (combined || "(command exited with no output)").slice(0, 12e3);
      lastTerminalOutput = `$ ${command}
${body}`.slice(0, 12e3);
      if (killedByTimeout) {
        logWarn("Terminal", `Timeout cmd="${command}"`);
        resolve7(`Tool error: Command timed out after ${Math.round(timeoutMs / 1e3)}s.
${body}`);
      } else if (signal) resolve7(`Tool error: Command terminated (${signal}).
${body}`);
      else if (code && code !== 0) {
        logWarn("Terminal", `Exit ${code} cmd="${command}"`);
        resolve7(`Tool error: Command failed (exit ${code}): ${command}
${body}`);
      } else resolve7(body);
    };
    child.on("error", (e) => {
      err += e.message;
      finish(1, null);
    });
    child.on("close", finish);
  });
}

// src/tools/testTools.ts
var fs22 = __toESM(require("fs"));
var path20 = __toESM(require("path"));
function detectRunnerInDir(cwd) {
  if (fs22.existsSync(path20.join(cwd, "Cargo.toml"))) {
    return { stack: "rust", runner: "cargo test", testCommand: "cargo test", checkCommand: "cargo check --message-format=short", cwd };
  }
  const pkgPath = path20.join(cwd, "package.json");
  if (fs22.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs22.readFileSync(pkgPath, "utf8"));
      const hasTsc = fs22.existsSync(path20.join(cwd, "tsconfig.json")) || Boolean(pkg.devDependencies?.typescript);
      const testCmd = pkg.scripts?.test ? "npm test" : null;
      return { stack: "node", runner: testCmd || "node --test", testCommand: testCmd, checkCommand: hasTsc ? "npx tsc --noEmit" : null, cwd };
    } catch {
      return { stack: "node", runner: "npm test", testCommand: "npm test", checkCommand: null, cwd };
    }
  }
  if (fs22.existsSync(path20.join(cwd, "pyproject.toml")) || fs22.existsSync(path20.join(cwd, "pytest.ini")) || fs22.existsSync(path20.join(cwd, "uv.lock"))) {
    const useUv = fs22.existsSync(path20.join(cwd, "uv.lock"));
    return { stack: "python", runner: useUv ? "uv run pytest" : "pytest", testCommand: useUv ? "uv run pytest -q" : "pytest -q", checkCommand: "python3 -m compileall -q .", cwd };
  }
  if (fs22.existsSync(path20.join(cwd, "go.mod"))) {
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
init_runtimeHost();
var fs23 = __toESM(require("fs"));
var path21 = __toESM(require("path"));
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
  { re: /(^|\s|[\/\\])\.\.([\/\\\s]|$)/, reason: "References parent directory (..) outside project boundary" },
  { re: /~[\/\\]/, reason: "References home directory (~/) outside project boundary" },
  { re: /\b(sudo|su|doas|runas)\b/i, reason: "Requests elevated/admin privileges" },
  { re: /\b(mkfs|dd\s+if=|shutdown|reboot|halt|format\s+[a-zA-Z]:)\b/i, reason: "System-level disk or power command" },
  { re: /(?:^|[;&|]\s*|\s)(?:rm|rmdir|unlink|del|erase|rd|Remove-Item|git\s+rm)\b/i, reason: "Removing files or directories requires human approval" },
  { re: /(curl|wget)\b[^|]*\|\s*(sh|bash|zsh|pwsh|powershell)/i, reason: "Pipes remote download directly into a shell" },
  { re: /\b(git\s+push\s+.*--force|git\s+push\s+-f|npm\s+publish)\b/i, reason: "Irreversible remote publish or force-push" }
];
function readProjectSafePrefixes(workspaceRoot) {
  if (!workspaceRoot) return [];
  const cfgPath = path21.join(workspaceRoot, ".studio_companion", "config", "terminal_config.json");
  const legacyPath = path21.join(workspaceRoot, ".studio_companion", "terminal_config.json");
  const targetPath = fs23.existsSync(cfgPath) ? cfgPath : legacyPath;
  try {
    if (!fs23.existsSync(targetPath)) return [];
    const raw = JSON.parse(fs23.readFileSync(targetPath, "utf8"));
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
  const absMatches = trimmed.match(/(?:^|\s)((?:\/[a-zA-Z0-9._-]+)+|[a-zA-Z]:[\/\\][^\s]+)/g) || [];
  for (const rawMatch of absMatches) {
    const candidate = rawMatch.trim();
    if (candidate === "/dev/null") continue;
    if (workspaceRoot) {
      const normalizedRoot = path21.resolve(workspaceRoot);
      const normalizedCand = path21.resolve(candidate);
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
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return;
  const legacyPath = path21.join(root, ".studio_companion", "terminal_config.json");
  const dir = path21.join(root, ".studio_companion", "config");
  const cfgPath = path21.join(dir, "terminal_config.json");
  try {
    if (!fs23.existsSync(dir)) fs23.mkdirSync(dir, { recursive: true });
    if (!fs23.existsSync(cfgPath)) {
      if (fs23.existsSync(legacyPath)) {
        fs23.renameSync(legacyPath, cfgPath);
        return;
      }
      fs23.writeFileSync(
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
  const hostVal = getRuntimeHost().getSetting("terminalTimeoutSeconds");
  return resolveClampedInt(cfg.terminal_timeout_seconds, hostVal, DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600) * 1e3;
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
      const fullPath = resolveWorkspacePath(relPath);
      let before = "";
      try {
        before = await fs24.promises.readFile(fullPath, "utf8");
      } catch {
        before = "";
      }
      await fs24.promises.mkdir(path22.dirname(fullPath), { recursive: true });
      const content = String(args.content ?? args.text ?? "");
      const fakeErr = checkFakeTestFile(relPath, content);
      if (fakeErr) return { output: fakeErr };
      const limitErr = checkFileLineLimit(relPath, content);
      if (limitErr) return { output: limitErr };
      await fs24.promises.writeFile(fullPath, content, "utf8");
      return { output: `Created/updated ${relPath}${commentPolicyNote(relPath, content)}`, diff: buildDiffSummary(relPath, before, content) };
    }
    case "edit_file": {
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      const fullPath = resolveWorkspacePath(relPath);
      const before = await fs24.promises.readFile(fullPath, "utf8");
      const rawOld = String(args.oldText ?? args.old_text ?? "");
      if (!rawOld) return { output: 'Tool error: Missing required non-empty "oldText" argument for edit_file. Use create_file for new files or replace_lines for line ranges.' };
      const newText = String(args.newText ?? args.new_text ?? "");
      const matchOld = before.includes(rawOld) ? rawOld : before.includes("\r\n") && before.includes(rawOld.replace(/\n/g, "\r\n")) ? rawOld.replace(/\n/g, "\r\n") : "";
      const idx = matchOld ? before.indexOf(matchOld) : -1;
      if (idx === -1) return { output: `Error: oldText not found in ${relPath} (${before.split("\n").length} lines). Use read_file to inspect exact lines or replace_lines instead.` };
      const after = before.slice(0, idx) + newText + before.slice(idx + matchOld.length);
      const fakeErr = checkFakeTestFile(relPath, after);
      if (fakeErr) return { output: fakeErr };
      const limitErr = checkFileLineLimit(relPath, after);
      if (limitErr) return { output: limitErr };
      await fs24.promises.writeFile(fullPath, after, "utf8");
      return { output: `Edited ${relPath}${commentPolicyNote(relPath, after)}`, diff: buildDiffSummary(relPath, before, after) };
    }
    case "replace_lines": {
      if (!relPath) return { output: 'Tool error: Missing required "path" argument.' };
      if (isSensitiveFilePath(relPath)) return { output: `Blocked: "${relPath}" is a protected secret/sensitive file.` };
      const fullPath = resolveWorkspacePath(relPath);
      const before = await fs24.promises.readFile(fullPath, "utf8");
      const lines = before.split("\n");
      const startLine = Math.min(lines.length, Math.max(1, Number(args.startLine ?? args.start_line) || 1));
      const endLine = Math.max(startLine, Math.min(lines.length, Number(args.endLine ?? args.end_line) || startLine));
      const replacement = String(args.newText ?? args.new_text ?? "").split("\n");
      lines.splice(startLine - 1, endLine - startLine + 1, ...replacement);
      const after = lines.join("\n");
      const limitErr = checkFileLineLimit(relPath, after);
      if (limitErr) return { output: limitErr };
      await fs24.promises.writeFile(fullPath, after, "utf8");
      return { output: `Replaced lines ${startLine}-${endLine} in ${relPath}${commentPolicyNote(relPath, after)}`, diff: buildDiffSummary(relPath, before, after) };
    }
    case "run_terminal": {
      const root = getRuntimeHost().getWorkspaceRoot();
      if (!root) return { output: "Error: No workspace folder open." };
      const resolved = resolveTerminalCommandAndCwd(root, args.cwd, String(args.command || ""));
      if (resolved.error || !resolved.cwd || !resolved.command) return { output: resolved.error || "Tool error: Invalid command." };
      return { output: await runStreamingTerminal(callId, resolved.command, resolved.cwd, onOutput, await getTerminalTimeoutMs()) };
    }
    case "detect_test_runner":
    case "run_tests":
    case "check_build": {
      const root = getRuntimeHost().getWorkspaceRoot();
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
var vscode6 = __toESM(require("vscode"));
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
  const bytes = await vscode6.workspace.fs.readFile(uri);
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
      const relOrName = vscode6.workspace.asRelativePath(uri, false) || trimmed;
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
  if (raw.includes("://")) return vscode6.Uri.parse(raw);
  if (raw.startsWith("/") || /^[a-zA-Z]:[\\/]/.test(raw)) return vscode6.Uri.file(raw);
  return vscode6.Uri.file(resolveWorkspacePath(raw));
}
function reportAttachFailure(scope, title, failed, post) {
  if (failed.length === 0) return;
  failLoudly(scope, title, new Error(failed.join("; ")), { postToWebview: post });
}
async function pickWorkspaceFilesForAttachment(hasFile) {
  const uris = await vscode6.workspace.findFiles("**/*", "**/{node_modules,.git,dist,__pycache__,.venv}/**", 300);
  if (uris.length === 0) return [];
  const items = uris.map((u) => ({ label: vscode6.workspace.asRelativePath(u, false), uri: u })).filter((item) => !isSensitiveFilePath(item.label)).sort((a, b) => a.label.localeCompare(b.label));
  const picked = await vscode6.window.showQuickPick(items, {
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
  attachSelection() {
    const sel = getActiveSelection();
    if (!sel) {
      this.host.post({ type: "info", message: "Select code in an open editor first, then click + Sel." });
      return;
    }
    if (isSensitiveFilePath(sel.filePath)) {
      this.host.post({ type: "info", message: "Blocked attaching selection from a sensitive file." });
      return;
    }
    const id = `sel:${sel.filePath}:${sel.startLine}-${sel.endLine}`;
    if (!this.manualFiles.some((f) => f.id === id)) {
      this.manualFiles.push({ id, filePath: `${sel.filePath}:${sel.startLine}-${sel.endLine}`, languageId: sel.languageId, lineCount: sel.endLine - sel.startLine + 1, estimatedTokens: estimateTextTokens(sel.text), content: sel.text });
    }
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
      resolveUri: (rel) => vscode7.Uri.file(resolveWorkspacePath(rel)),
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
var vscode8 = __toESM(require("vscode"));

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
          <label><span class="sp-lbl">Max File Lines ${h("Maximum line count for created/edited code files (20-2000, default 100). Split larger files into smaller cohesive modules.")}</span><input id="settingMaxFileLines" type="number" min="20" max="2000" step="10" /></label>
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
  const scriptUri = webview.asWebviewUri(vscode8.Uri.joinPath(extensionUri, "dist", "webview.js"));
  const styleUri = webview.asWebviewUri(vscode8.Uri.joinPath(extensionUri, "dist", "styles.css"));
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
      <div class="toolbar-icons">
        <button id="refreshBtn" class="btn icon" title="Refresh models" aria-label="Refresh models">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M13.5 2v4h-4l1.5-1.5A4.5 4.5 0 1 0 12.4 9h1.5a6 6 0 1 1-1.9-5.5L13.5 2z"/></svg>
        </button>
        <span class="toolbar-sep" aria-hidden="true"></span>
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
    </div>
    ${renderSettingsPopoverHtml()}
    <div id="expressProgressBar" class="express-progress-bar hidden">
      <div class="epb-top"><span id="epbLabel">Task 1/1</span><span id="epbAttempt" class="epb-attempt">Attempt 1/3</span></div>
      <div class="epb-track"><div id="epbFill" class="epb-fill"></div></div>
    </div>
  </header>

  <div id="attentionBanner" class="attention-banner hidden"><span id="attentionText"></span><button id="attentionJumpBtn" type="button" class="btn primary mini">Jump</button><button id="attentionDismissBtn" type="button" class="btn ghost mini">\u2715</button></div>
  <main id="chatLog" class="chat-log">
    <div class="empty-state">
      <div class="empty-badge">LOCAL AI</div>
      <div class="empty-title">Studio Companion</div>
      <div class="empty-sub">Use <code>@file</code>, <code>#persona</code>, <code>/push</code>, or drop images.</div>
      <div class="empty-actions">
        <button type="button" class="quick-pill" data-prompt="Explain what the active file does and highlight any potential issues.">Explain open file</button>
        <button type="button" class="quick-pill" data-prompt="Review the active file for bugs, edge cases, and error handling gaps.">Find bugs</button>
        <button type="button" class="quick-pill" data-prompt="Write comprehensive unit tests for the active file.">Write tests</button>
        <button type="button" class="quick-pill" data-prompt="How do I run and test this project?">How to run</button>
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
      <textarea id="promptInput" rows="1" placeholder="Ask anything\u2026 (@ files, # persona, / commands)"></textarea>
      <div class="composer-bottom">
        <div class="left-actions">
          <div class="attach-menu-wrap">
            <button id="attachPlusBtn" type="button" class="btn icon attach-plus-btn" title="Attach files or selection" aria-label="Attach context">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 2a.75.75 0 0 1 .75.75v4.5h4.5a.75.75 0 0 1 0 1.5h-4.5v4.5a.75.75 0 0 1-1.5 0v-4.5h-4.5a.75.75 0 0 1 0-1.5h4.5v-4.5A.75.75 0 0 1 8 2z"/></svg>
            </button>
            <div id="attachPopover" class="attach-popover hidden">
              <button id="pickFilesBtn" type="button" class="attach-menu-item"><span>Add workspace files\u2026</span><span class="attach-menu-hint">@file</span></button>
              <button id="attachBtn" type="button" class="attach-menu-item"><span>Attach current selection</span><span class="attach-menu-hint">editor</span></button>
            </div>
          </div>
          <select id="modeSelect" class="mode-select" title="Execution mode">
            <option value="readonly">Ask</option><option value="manual" selected>Agent</option><option value="auto">Auto</option><option value="probe">Probe</option><option value="express">Express</option><option value="harness">Harness</option>
          </select>
          <select id="methodologySelect" class="mode-select methodology-select" title="Development methodology (Standard, TDD, BDD, DDD, HDD)">
            <option value="standard" selected>Std</option><option value="tdd">TDD</option><option value="bdd">BDD</option><option value="ddd">DDD</option><option value="hdd">HDD</option>
          </select>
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
var fs25 = __toESM(require("fs"));
var path23 = __toESM(require("path"));
init_workspaceRoot();
init_types();
init_logger();
var SESSIONS_REL = [".studio_companion", "scratch_pad", "sessions"];
function getSessionsDirPath() {
  const root = getActiveWorkspaceRootPath();
  return root ? path23.join(root, ...SESSIONS_REL) : null;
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
  const dir = getSessionsDirPath();
  if (!dir) return;
  try {
    await fs25.promises.mkdir(dir, { recursive: true });
    const filePath = path23.join(dir, `${session.id}.json`);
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
    await fs25.promises.writeFile(filePath, payload, "utf8");
  } catch (err) {
    logWarn("Sessions", `Failed saving session ${session.id}`, err);
  }
}
async function loadSession(sessionId) {
  const dir = getSessionsDirPath();
  if (!dir) return null;
  try {
    const filePath = path23.join(dir, `${sessionId}.json`);
    const raw = await fs25.promises.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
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
  const dir = getSessionsDirPath();
  if (!dir) return [];
  try {
    const entries = await fs25.promises.readdir(dir, { withFileTypes: true });
    const stats = [];
    for (const ent of entries) {
      const name = ent.name;
      if (!ent.isFile() || !name.startsWith("session_") || !name.endsWith(".json")) continue;
      try {
        const st = await fs25.promises.stat(path23.join(dir, name));
        stats.push({ id: name.slice(0, -".json".length), mtime: st.mtimeMs });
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
  const dir = getSessionsDirPath();
  if (!dir) return false;
  try {
    await fs25.promises.unlink(path23.join(dir, `${sessionId}.json`));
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
var vscode10 = __toESM(require("vscode"));
init_types();
init_context();

// src/engine/loop/loop.ts
init_runtimeHost();
init_contextConfigTypes();

// src/tools/toolStepExecutor.ts
var path26 = __toESM(require("path"));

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
    const cdMatch = cmd.match(/^cd\s+([^&;|\n]+?)\s*&&\s*(.+)$/i);
    const effectiveCmd = cdMatch && !cdMatch[1].includes("..") && !cdMatch[1].startsWith("/") && !/^[a-zA-Z]:[\\/]/.test(cdMatch[1]) ? cdMatch[2].trim() : cmd;
    const allowed = policy.terminalAllowlist.some((prefix) => effectiveCmd.startsWith(prefix));
    if (!allowed) {
      return `Blocked by #${personaId} policy: command "${cmd.slice(0, 60)}" must start with one of: ${policy.terminalAllowlist.join(", ")}.`;
    }
  }
  return null;
}

// src/core/permissions/decisionEngine.ts
init_runtimeHost();
var fs27 = __toESM(require("fs"));
var path25 = __toESM(require("path"));

// src/core/permissions/permissions.ts
init_runtimeHost();
init_workspaceRoot();
var fs26 = __toESM(require("fs"));
var path24 = __toESM(require("path"));
var cachedPrefixes = null;
var cachedAt = 0;
function getPermissionsPath() {
  const root = getActiveWorkspaceRootPath();
  return root ? path24.join(root, ".studio_companion", "config", "permissions.json") : null;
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
  const fromSettings = (getRuntimeHost().getSetting("allowedTerminalCommands") || []).map((s) => String(s).trim()).filter(Boolean);
  const p = getPermissionsPath();
  let fromFile = [];
  if (p && fs26.existsSync(p)) {
    try {
      const parsed = JSON.parse(fs26.readFileSync(p, "utf8"));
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
    fs26.mkdirSync(path24.dirname(p), { recursive: true });
    await fs26.promises.writeFile(p, JSON.stringify({ allowedCommands: next }, null, 2) + "\n", "utf8");
  } catch {
  }
  return prefix;
}

// src/core/permissions/decisionEngine.ts
function readPolicyRuleOutcome(root, keys) {
  if (!root) return null;
  const full = path25.join(root, ".studio_companion", "config", "permissions.json");
  try {
    if (!fs27.existsSync(full)) return null;
    const parsed = JSON.parse(fs27.readFileSync(full, "utf8"));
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
    const root = ctx.workspaceRoot ?? getRuntimeHost().getWorkspaceRoot();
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
init_logger();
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
  if (path26.isAbsolute(p)) {
    if (!workspaceRoot) return true;
    const rel = path26.relative(path26.resolve(workspaceRoot), path26.resolve(p));
    return rel.startsWith("..") || path26.isAbsolute(rel);
  }
  return false;
}
var personaPolicyMw = async (ctx, next) => {
  const err = ctx.persona ? checkPersonaToolPolicy(ctx.persona.id, ctx.persona.policy, ctx.tc.function.name, ctx.parsedArgs) : null;
  if (err) {
    logWarn("Tool", `Blocked by persona policy: ${ctx.tc.function.name} (${err.slice(0, 120)})`);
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
  logInfo("Tool", `Start ${ctx.tc.function.name} decision=${decision.outcome} args=${(ctx.tc.function.arguments || "{}").slice(0, 140)}`);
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
    logInfo("Tool", `Approval ${ctx.approved ? "GRANTED" : "REJECTED"} for ${ctx.tc.function.name}`);
    ctx.diffProvider.clear(`empty_${ctx.tc.id}`);
    ctx.diffProvider.clear(`proposed_${ctx.tc.id}`);
  }
  await next();
};
var executeAndSnapshotMw = async (ctx, next) => {
  const t0 = Date.now();
  if (!ctx.approved) {
    ctx.output = "Action rejected by user.";
  } else {
    ctx.callbacks.onStatus(`Applying ${ctx.tc.function.name}...`);
    const snap = await captureSnapshot(ctx.tc.function.name, ctx.parsedArgs);
    if (snap) ctx.turnSnapshots.push(snap);
    const res = await executeTool(ctx.tc.function.name, ctx.parsedArgs, ctx.tc.id, (chunk) => ctx.callbacks.onToolOutput?.(ctx.tc.id, chunk));
    ctx.output = res.output;
    ctx.diff = res.diff;
    if (snap && !/^(Tool error:|Command failed:|Error:)/i.test(res.output.trim())) await ctx.callbacks.onSnapshots([snap]);
    if (res.diff) agentEventBus.emit("file:mutated", { filePath: res.diff.filePath, tool: ctx.tc.function.name });
  }
  const isErr = /^(Tool error:|Command failed:|Error:)/i.test(ctx.output.trim());
  logInfo("Tool", `Done ${ctx.tc.function.name} ms=${Date.now() - t0} chars=${ctx.output.length} error=${isErr}`);
  ctx.callbacks.onToolFinish(ctx.tc.id, ctx.output, ctx.diff);
  agentEventBus.emit("tool:finish", { callId: ctx.tc.id, output: ctx.output });
  await next();
};
var runToolPipeline = composeToolMiddleware([personaPolicyMw, decisionAndApprovalMw, executeAndSnapshotMw]);
async function executeApprovedToolCall(opts) {
  return withSpan("tool.exec", { tool: opts.tc.function.name, mode: opts.mode }, async (span) => {
    const ctx = { ...opts, approved: true, output: "" };
    await runToolPipeline(ctx);
    span.setAttribute("approved", ctx.approved);
    span.setAttribute("output_chars", ctx.output.length);
    span.setAttribute("error", /^(Tool error:|Command failed:|Error:)/i.test(ctx.output.trim()));
    return { output: ctx.output, approved: ctx.approved };
  });
}

// src/engine/loop/loopHelpers.ts
init_logger();
function parseToolArgsWithError(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return { args: {} };
  try {
    return { args: JSON.parse(trimmed) };
  } catch (err) {
    try {
      const repaired = trimmed.replace(/,\s*([}\]])/g, "$1");
      return { args: JSON.parse(repaired) };
    } catch {
      const msg = err instanceof Error ? err.message : String(err);
      return { args: {}, parseError: `Tool error: Invalid JSON arguments (${msg}). Pass valid JSON.` };
    }
  }
}
async function runSteerAwareStream(opts) {
  return withSpan("loop.llm_step", { model: opts.modelId, msgs: opts.messages.length, tools: opts.activeTools.length, effort: opts.reasoningEffort || "default" }, async (span) => {
    const streamAc = new AbortController();
    let steeredMidStream = false;
    let partialText = "";
    opts.registerSteerInterrupt?.(() => {
      steeredMidStream = true;
      streamAc.abort();
    });
    const runOnce = () => opts.client.streamChat(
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
    if (await compactOrTrimInPlace(opts.client, opts.modelId, opts.history, opts.messages, opts.signal, false, opts.effectiveMaxCtx, opts.autoCompactThreshold)) opts.onStatus?.("Compacted context before next step...");
    try {
      const res = await runOnce();
      span.setAttribute("content_chars", res.content.length);
      span.setAttribute("tool_calls", res.toolCalls.length);
      return { interrupted: false, content: res.content, toolCalls: res.toolCalls, usage: res.usage };
    } catch (err) {
      if (steeredMidStream && !opts.signal.aborted) {
        span.addEvent("steered_mid_stream");
        if (partialText.trim()) {
          const partialMsg = { role: "assistant", content: `${partialText}
[interrupted by user steering]` };
          opts.messages.push(partialMsg);
          opts.history.push(partialMsg);
        }
        opts.onAssistantTurnEnd(partialText);
        return { interrupted: true, content: partialText, toolCalls: [] };
      }
      const msg = err instanceof Error ? err.message : String(err);
      if (!opts.signal.aborted && /ECONNRESET|socket hang up|terminated|fetch failed|stream idle timeout|other side closed/i.test(msg)) {
        logWarn("Loop", `Stream dropped (${msg}); auto-compacting and retrying once...`);
        opts.onStatus?.("Stream dropped \u2014 auto-compacting & retrying...");
        await compactOrTrimInPlace(opts.client, opts.modelId, opts.history, opts.messages, opts.signal, true, opts.effectiveMaxCtx, opts.autoCompactThreshold);
        partialText = "";
        await new Promise((r) => setTimeout(r, 500));
        return { interrupted: false, ...await runOnce() };
      }
      throw err;
    } finally {
      opts.registerSteerInterrupt?.(void 0);
    }
  });
}
async function runLoopWrapSummary(opts) {
  const { client, modelId, messages, history, signal, hitMaxSteps, maxSteps, toolOutputMaxChars } = opts;
  logInfo("Loop", `Running wrap summary hitMaxSteps=${hitMaxSteps} maxSteps=${maxSteps}`);
  opts.onStatus(hitMaxSteps ? `Reached maxAgentSteps (${maxSteps}) \xB7 Summarizing...` : "Summarizing results & next steps...");
  const wrapPrompt = hitMaxSteps ? `You reached the maxAgentSteps limit (${maxSteps}). Concisely state what you completed, what remains unfinished, and any concrete blocker.` : "Concisely state what you completed and any concrete blocker encountered. Do not ask permission or tell the user to write the code.";
  const wrap = await withSpan(
    "loop.wrap_summary",
    { model: modelId, hitMaxSteps },
    () => client.streamChat(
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
    )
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
      logInfo("ExploreGuard", `Dedup blocked ${name} (${key})`);
      return "Workspace files were already listed. Stop searching and immediately create or edit target files using create_file / edit_file.";
    }
  }
  if (name === "read_file") {
    const key = `${String(args.path ?? args.file_path ?? "")}::${Number(args.startLine ?? args.start_line) || 1}::${Number(args.endLine ?? args.end_line) || 0}`;
    if (state.seenReads.has(key)) {
      logInfo("ExploreGuard", `Dedup blocked ${name} (${key})`);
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
init_runtimeHost();
var fs30 = __toESM(require("fs"));
var path29 = __toESM(require("path"));
init_methodology();
init_context();

// src/infra/storage/projectPad.ts
init_workspaceRoot();
var fs29 = __toESM(require("fs"));
var path28 = __toESM(require("path"));
init_logger();

// src/infra/storage/projectRunInfo.ts
var fs28 = __toESM(require("fs"));
var path27 = __toESM(require("path"));
function extractProjectRunSection(root, scanned) {
  const cmds = [];
  const pkgPath = path27.join(root, "package.json");
  if (fs28.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs28.readFileSync(pkgPath, "utf8"));
      for (const k of ["dev", "start", "build", "test", "package"]) {
        if (pkg.scripts?.[k]) cmds.push(`- **${k}:** \`npm run ${k}\` (\`${pkg.scripts[k]}\`)`);
      }
    } catch {
    }
  }
  if (fs28.existsSync(path27.join(root, "pyproject.toml")) || fs28.existsSync(path27.join(root, "uv.lock"))) {
    const useUv = fs28.existsSync(path27.join(root, "uv.lock"));
    cmds.push(`- **test:** \`${useUv ? "uv run pytest -q" : "python3 -m pytest -q"}\``);
  }
  if (fs28.existsSync(path27.join(root, "Cargo.toml"))) cmds.push("- **run / test:** `cargo run` / `cargo test`");
  if (fs28.existsSync(path27.join(root, "go.mod"))) cmds.push("- **run / test:** `go run .` / `go test ./...`");
  const entries = scanned.map((f) => f.relPath).filter((p) => /^(src\/)?(main|app|server|index|manage)\.(py|ts|js|go|rs)$/i.test(p)).slice(0, 4);
  if (entries.length) cmds.push(`- **entry points:** ${entries.map((e) => `\`${e}\``).join(", ")}`);
  let completedTail = "";
  try {
    const compPath = path27.join(root, ".studio_companion", "scratch_pad", "completed.md");
    if (fs28.existsSync(compPath)) {
      const lines = fs28.readFileSync(compPath, "utf8").split(/\r?\n/).filter((l) => l.startsWith("- "));
      if (lines.length) completedTail = lines.slice(-6).join("\n");
    }
  } catch {
  }
  const out = [];
  if (cmds.length) out.push("## How to Run & Test", ...cmds, "");
  if (completedTail) out.push("## Recent Completed Work", completedTail, "");
  return out;
}

// src/infra/storage/projectPad.ts
var PAD_REL = [".studio_companion", "scratch_pad", "project_pad"];
function getPadDirPath() {
  const root = getActiveWorkspaceRootPath();
  return root ? path28.join(root, ...PAD_REL) : null;
}
var cachedPadIdx = null;
function readProjectPadIndexSync() {
  const dir = getPadDirPath();
  if (!dir) return "";
  const idxPath = path28.join(dir, "_index.md");
  const now = Date.now();
  if (cachedPadIdx && cachedPadIdx.path === idxPath && now - cachedPadIdx.at < 2e3) return cachedPadIdx.text;
  try {
    const text = fs29.existsSync(idxPath) ? fs29.readFileSync(idxPath, "utf8").trim() : "";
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
async function refreshProjectPadFast() {
  if (!getActiveWorkspaceRootPath()) return;
  try {
    await runProjectRead(null, "", void 0, void 0, true);
  } catch {
  }
}
async function runProjectRead(client, modelId, onStatus, signal, skipLlm = false) {
  const root = getActiveWorkspaceRootPath();
  if (!root) throw new Error("Open a workspace folder to run /project_read.");
  const padDir = path28.join(root, ...PAD_REL);
  await fs29.promises.mkdir(padDir, { recursive: true });
  const manifestPath = path28.join(padDir, ".manifest.json");
  const manifest = await loadManifest(manifestPath);
  onStatus?.("Scanning workspace files for project_pad...");
  const workerScanned = await runRepoWorkerTask("scanProject", { rootDir: root, maxFiles: 400 });
  const scanned = workerScanned ?? await scanProjectCodeFiles(root, 400, signal);
  const isFirstInit = Object.keys(manifest).length === 0;
  const activeSet = new Set(scanned.map((f) => f.relPath));
  const dirtyDirs = /* @__PURE__ */ new Set();
  let removedCount = 0;
  for (const key of Object.keys(manifest)) {
    if (!activeSet.has(key)) {
      dirtyDirs.add(path28.dirname(key).replace(/\\/g, "/") === "." ? "." : path28.dirname(key).replace(/\\/g, "/"));
      delete manifest[key];
      removedCount++;
    }
  }
  const changed = scanned.filter((f) => {
    const prev = manifest[f.relPath];
    return !prev || prev.mtimeMs !== f.mtimeMs || prev.size !== f.size || !prev.summary;
  });
  for (const f of changed) dirtyDirs.add(f.relDir);
  if (!isFirstInit && changed.length === 0 && removedCount === 0 && fs29.existsSync(path28.join(padDir, "_index.md"))) {
    return { totalFiles: scanned.length, updatedFiles: 0, padFiles: 0, indexContent: readProjectPadIndexSync() };
  }
  if (skipLlm) {
    for (const f of changed) manifest[f.relPath] = { mtimeMs: f.mtimeMs, size: f.size, summary: manifest[f.relPath]?.summary || buildFallbackSummary(f), padFile: "" };
  } else for (let i = 0; i < changed.length; i += 5) {
    if (signal?.aborted) break;
    const batch = changed.slice(i, i + 5);
    onStatus?.(`Indexing project_pad (${Math.min(i + batch.length, changed.length)}/${changed.length} changed files)...`);
    const summaries = await summarizeBatch(client, modelId, batch, signal);
    for (const f of batch) manifest[f.relPath] = { mtimeMs: f.mtimeMs, size: f.size, summary: summaries.get(f.relPath) || buildFallbackSummary(f), padFile: "" };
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
      const padOutPath = path28.join(padDir, padFile);
      if (isFirstInit || dirtyDirs.has(relDir) || !fs29.existsSync(padOutPath)) {
        await fs29.promises.writeFile(padOutPath, lines.join("\n") + "\n", "utf8");
      }
    }
    const padRefs = clusters.map((c) => `\`${slug}${c.suffix}.md\``).join(", ");
    indexRows.push(`- **${relDir}** (${files.length} files) \u2192 ${padRefs}`);
  }
  const runLines = extractProjectRunSection(root, scanned);
  const indexContent = ["# Project Pad Index (.studio_companion/scratch_pad/project_pad)", "", `Indexed ${scanned.length} file(s) across ${byDir.size} directory(s).`, "Read a directory pad below with `read_file` before opening raw source files.", "", ...runLines, "## Directories", ...indexRows].join("\n");
  await fs29.promises.writeFile(path28.join(padDir, "_index.md"), indexContent + "\n", "utf8");
  cachedPadIdx = { path: path28.join(padDir, "_index.md"), at: Date.now(), text: indexContent.trim() };
  await fs29.promises.writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
  logInfo("ProjectPad", `Indexed ${scanned.length} files (${changed.length} updated) into ${writtenPads.size} pad file(s)`);
  return { totalFiles: scanned.length, updatedFiles: changed.length, padFiles: writtenPads.size, indexContent };
}
async function loadManifest(manifestPath) {
  try {
    if (fs29.existsSync(manifestPath)) return JSON.parse(await fs29.promises.readFile(manifestPath, "utf8"));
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
init_fileLimitGuard();
function readRecentScratchDigest() {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return "";
  const parts = [];
  const readTail = (rel, limit) => {
    try {
      const p = path29.join(root, ".studio_companion", "scratch_pad", rel);
      if (!fs30.existsSync(p)) return "";
      const t = fs30.readFileSync(p, "utf8").trim();
      if (!t || /^#[^\n]+\n+_(None yet|No pending tasks|Not selected)\._$/i.test(t)) return "";
      return t.length > limit ? t.slice(-limit) : t;
    } catch {
      return "";
    }
  };
  const userQueries = readTail("user_queries.md", 1800);
  const completed = readTail("completed.md", 1200);
  const goal = readTail("goal.md", 400);
  const handoff = readTail("handoff.md", 600);
  const log = readTail("work_log.md", 700);
  if (userQueries) parts.push(`User Queries & Steering History (.studio_companion/scratch_pad/user_queries.md):
${userQueries}`);
  if (completed) parts.push(`Completed Work Record (.studio_companion/scratch_pad/completed.md):
${completed}`);
  if (goal) parts.push(`Current Goal:
${goal}`);
  if (handoff) parts.push(`Active Handoff Tasks:
${handoff}`);
  if (log) parts.push(`Recent Work Log:
${log}`);
  return parts.join("\n\n");
}
function readCompletedRecordDigest() {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return "";
  try {
    const out = [];
    const qPath = path29.join(root, ".studio_companion", "scratch_pad", "user_queries.md");
    if (fs30.existsSync(qPath)) {
      const qt = fs30.readFileSync(qPath, "utf8").trim();
      if (qt && !/_None yet\._$/i.test(qt)) out.push(`User Queries & Steering History (.studio_companion/scratch_pad/user_queries.md):
${qt.slice(-1800)}`);
    }
    const p = path29.join(root, ".studio_companion", "scratch_pad", "completed.md");
    if (fs30.existsSync(p)) {
      const t = fs30.readFileSync(p, "utf8").trim();
      if (t) out.push(`Completed Work Record (.studio_companion/scratch_pad/completed.md):
${t.slice(-1200)}`);
    }
    return out.join("\n\n");
  } catch {
    return "";
  }
}
function readCustomSystemInstructions() {
  const parts = [];
  const globalCustom = (getRuntimeHost().getSetting("customSystemPrompt") || "").trim();
  if (globalCustom) parts.push(`Global Custom Instructions:
${globalCustom}`);
  const root = getRuntimeHost().getWorkspaceRoot();
  if (root) {
    const cfgPromptPath = path29.join(root, ".studio_companion", "config", "system_prompt.md");
    const legacyPromptPath = path29.join(root, ".studio_companion", "system_prompt.md");
    const projectPromptPath = fs30.existsSync(cfgPromptPath) ? cfgPromptPath : legacyPromptPath;
    try {
      if (fs30.existsSync(projectPromptPath)) {
        const text = fs30.readFileSync(projectPromptPath, "utf8").trim();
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
        readCompletedRecordDigest(),
        readProjectPadIndexSync().slice(0, 1800),
        readRulesTextSync() ? `Project Design Guide (.studio_companion/config/rules.md):
${readRulesTextSync()}` : "",
        readCustomSystemInstructions()
      ].filter(Boolean).join("\n\n")
    };
  }
  const modeNote = mode === "readonly" ? "You are in ASK (READ-ONLY) mode. Do not attempt to edit files or run commands; explain changes in chat instead." : mode === "auto" || mode === "express" || mode === "harness" || mode === "probe" ? "You are in autonomous execution mode. Edits and commands execute immediately." : "You are in AGENT (MANUAL) mode. File edits and commands require user approval.";
  const guidance = readGuidanceTextSync();
  const designRules = readRulesTextSync();
  const canReadProjectPad = !persona?.policy?.readablePaths || isPathAllowedByGlobs(".studio_companion/scratch_pad/project_pad/_index.md", persona.policy.readablePaths);
  const projectPadIndex = canReadProjectPad ? readProjectPadIndexSync() : "";
  const personaTools = persona?.policy?.tools;
  const maxFileLines = getEffectiveMaxFileLines();
  const osShellHint = process.platform === "win32" ? "Host OS is Windows (cmd.exe/PowerShell). Use Windows-compatible commands (e.g., dir, type, findstr, or cross-platform node/python scripts) instead of Unix-only commands like ls/grep/cat/rm." : `Host OS is ${process.platform === "darwin" ? "macOS" : "Linux"} (POSIX shell).`;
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
      `Max File Length Rule: Keep every code file under ${maxFileLines} lines (studioCompanion.maxFileLines). When a file approaches ${maxFileLines} lines, split it into smaller cohesive modules or helpers.`,
      "One-Feature Focus Rule: Work strictly feature-by-feature on ONE small, logical slice at a time. Never cast a wider net across unrelated files or bundle multiple features into one pass.",
      "Cognitive Flow & Separation of Concerns: Keep functions short (~15-25 lines) at a single level of abstraction by keeping the happy path unindented with early-return guard clauses (no `else` after `return`/`raise`) and extracting inner branches/loops into named helpers\u2014never dump validation, I/O, and error mapping into one method. Every function/class must do ONLY what its name promises, using straightforward, predictable code.",
      `Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", '''...''', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.`,
      'Engineering Principles (All Modes): (1) Habit Hooks & Cohesion \u2014 never game line/lint limits by splitting functions arbitrarily or naming helpers with "And"; decompose by domain responsibility. (2) No Shortcuts \u2014 never add eslint-disable, @ts-ignore, # noqa, or empty catch/except blocks, and never write constant-returning or theater tests; test real behavior. (3) Features vs. Futures \u2014 work in small verifiable increments and consolidate/refactor between features ("wipe the knife") to preserve optionality. (4) Domain Language & Seams \u2014 use ubiquitous domain terms in symbol names and isolate volatile I/O, storage, and UI behind thin seams.',
      "If [WORKSPACE GROUNDING] is present, use those pre-loaded files, project_index (.studio_companion/scratch_pad/project_index/_index.md), and test runner info directly without casting wide list_files sweeps or re-reading pre-loaded files. Start tasks with a brief 2-4 step plan, batch targeted reads, then create/edit code and verify with tests. Never ask the user to write/create code when you have tools.",
      'All file paths and run_terminal commands start in the open VS Code workspace root. For a project in a subdirectory (e.g. tictactoe/Cargo.toml), pass cwd: "tictactoe" to run_terminal or use "cd tictactoe && ..."\u2014never cd to /home/... or absolute paths.',
      osShellHint,
      gitAvailable ? "Use git tools (git_status, git_diff, git_log, git_create_branch, git_commit) proactively to inspect repo state, branch, and commit clean milestones; only git_push requires human approval." : "This workspace is NOT a git repository. Do not run git commands or initialize a git repository.",
      readCustomSystemInstructions(),
      designRules ? `Project Design Guide (.studio_companion/config/rules.md):
${designRules}` : "",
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
  const host = getRuntimeHost();
  const ctxCfg = await readContextConfig();
  let stepBudget = disableTools ? 1 : options?.maxStepsOverride ?? resolveMaxAgentSteps(ctxCfg, host.getSetting("maxAgentSteps"));
  const hardCeiling = Math.min(MAX_AGENT_STEPS_CAP, Math.max(stepBudget * 2, 60));
  const maxToolRetries = resolveMaxToolRetries(ctxCfg, host.getSetting("maxToolRetries"));
  const granularity = resolveDevelopmentGranularity(ctxCfg, host.getSetting("developmentGranularity"));
  const toolOutputMaxChars = resolveClampedInt(ctxCfg.tool_output_max_chars, host.getSetting("toolOutputMaxChars"), DEFAULT_TOOL_OUTPUT_MAX_CHARS, 500, 2e4);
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
      effectiveMaxCtx,
      autoCompactThreshold: options?.autoCompactThreshold,
      onStatus: callbacks.onStatus,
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
        const { args: parsedArgs, parseError } = parseToolArgsWithError(tc.function.arguments);
        calledToolsThisStep.push(tc.function.name);
        if (parseError) {
          hadErrorThisStep = true;
          callbacks.onToolStart(tc, false);
          callbacks.onToolFinish(tc.id, parseError);
          const msg = { role: "tool", tool_call_id: tc.id, name: tc.function.name, content: parseError };
          messages.push(msg);
          history.push(msg);
          finishedCallIds.add(tc.id);
          continue;
        }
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
var vscode9 = __toESM(require("vscode"));

// src/core/config/settingsSchema.ts
var SETTINGS_SCHEMA = [
  { key: "developmentGranularity", kind: "integer", defaultValue: 1, min: 1, max: 3, step: 1, label: "Step Granularity", category: "Development & Granularity" },
  { key: "maxFileLines", kind: "integer", defaultValue: 100, min: 20, max: 2e3, step: 10, label: "Max File Lines", category: "Development & Granularity" },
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

// src/core/config/providerSync.ts
var PROVIDER_DEFAULT_URLS = {
  lmstudio: "http://localhost:1234",
  ollama: "http://localhost:11434",
  vllm: "http://localhost:8000",
  llamacpp: "http://localhost:8080"
};
var STANDARD_PORT_RE = /^https?:\/\/(?:localhost|127\.0\.0\.1):(1234|11434|8000|8080)\/?$/i;
function resolveBaseUrlForProviderChange(newProvider, currentUrl) {
  const target = PROVIDER_DEFAULT_URLS[newProvider];
  if (!target) return null;
  const trimmed = currentUrl.trim().replace(/\/+$/, "");
  if (!trimmed || STANDARD_PORT_RE.test(trimmed)) {
    return trimmed === target ? null : target;
  }
  return null;
}
function resolveProviderForUrlChange(newUrl, currentProvider) {
  const trimmed = newUrl.trim();
  let target = null;
  if (/:11434(?:\/|$)/.test(trimmed)) target = "ollama";
  else if (/:1234(?:\/|$)/.test(trimmed)) target = "lmstudio";
  else if (/:8000(?:\/|$)/.test(trimmed)) target = "vllm";
  else if (/:8080(?:\/|$)/.test(trimmed)) target = "llamacpp";
  if (!target || target === currentProvider) return null;
  return target;
}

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
  const cfg = vscode9.workspace.getConfiguration("studioCompanion");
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
    maxFileLines: cfg.get("maxFileLines") ?? 100,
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
  const cfg = vscode9.workspace.getConfiguration("studioCompanion");
  await cfg.update(key, value, vscode9.ConfigurationTarget.Global);
  if (key === "smallModel") await cfg.update("fastModel", value, vscode9.ConfigurationTarget.Global);
  if (key === "performanceProfile" && (value === "low" || value === "medium" || value === "high")) {
    const preset = PERF_PRESETS[value];
    for (const [pk, pv] of Object.entries(preset)) {
      await cfg.update(pk, pv, vscode9.ConfigurationTarget.Global);
    }
  } else if (PERF_KEYS.has(key)) {
    await cfg.update("performanceProfile", "custom", vscode9.ConfigurationTarget.Global);
  }
  if (key === "theme") {
    const themeCfg = await writeThemeSelection(normalizeThemeName(String(value || "")));
    post({ type: "themeChanged", theme: themeCfg.theme, fontFamily: themeCfg.fontFamily, overrides: themeCfg.overrides });
  }
  if (key === "provider") {
    const nextUrl = resolveBaseUrlForProviderChange(String(value || ""), cfg.get("baseUrl") || "");
    if (nextUrl) await cfg.update("baseUrl", nextUrl, vscode9.ConfigurationTarget.Global);
  } else if (key === "baseUrl") {
    const nextProvider = resolveProviderForUrlChange(String(value || ""), cfg.get("provider") || "auto");
    if (nextProvider) await cfg.update("provider", nextProvider, vscode9.ConfigurationTarget.Global);
  }
  post({ type: "uiSettings", settings: readUiSettingsPayload() });
  if (key === "provider" || key === "baseUrl") await refreshModels();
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
    const picked = await vscode9.window.showQuickPick(items, { placeHolder: `Select ${label}` });
    if (!picked) return;
    const cfg = vscode9.workspace.getConfiguration("studioCompanion");
    await cfg.update(key, picked.modelId, vscode9.ConfigurationTarget.Global);
    if (key === "fastModel" || key === "smallModel") {
      await cfg.update(key === "fastModel" ? "smallModel" : "fastModel", picked.modelId, vscode9.ConfigurationTarget.Global);
    }
    vscode9.window.showInformationMessage(`Studio Companion ${label} set to: ${picked.modelId || "(Auto / None)"}`);
  } catch (err) {
    vscode9.window.showErrorMessage(`Could not fetch models: ${err instanceof Error ? err.message : String(err)}`);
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
        const defModel = (vscode10.workspace.getConfiguration("studioCompanion").get("defaultModel") || "").trim();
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
    const cfgPath = await ensureContextConfigPath();
    if (!cfgPath) {
      vscode10.window.showInformationMessage(
        "Open a workspace folder to edit .studio_companion/config/context_config.json."
      );
      return;
    }
    const doc = await vscode10.workspace.openTextDocument(vscode10.Uri.file(cfgPath));
    await vscode10.window.showTextDocument(doc, { preview: false });
  }
};

// src/ui/controllers/sessionController.ts
var vscode12 = __toESM(require("vscode"));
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
var vscode11 = __toESM(require("vscode"));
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
      items.push({ label: "Saved Sessions", kind: vscode11.QuickPickItemKind.Separator });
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
            iconPath: new vscode11.ThemeIcon("trash"),
            tooltip: "Delete this session"
          }
        ]
      });
    }
    return items;
  };
  let sessions = await listSessions();
  if (sessions.length === 0) {
    vscode11.window.showInformationMessage("No saved sessions in .studio_companion/scratch_pad/sessions/ yet.");
    return;
  }
  const qp = vscode11.window.createQuickPick();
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
        vscode11.window.showInformationMessage("All saved sessions deleted.");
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
      const confirm = await vscode11.window.showWarningMessage(
        `Delete ${olderIds.length} older session(s) from .studio_companion/scratch_pad/sessions/?`,
        { modal: true },
        "Delete"
      );
      if (confirm === "Delete") {
        const count = await deleteSessions(olderIds);
        vscode11.window.showInformationMessage(`Deleted ${count} older session(s).`);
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
      const toDelete = await vscode11.window.showQuickPick(multiItems, {
        canPickMany: true,
        placeHolder: "Select sessions to delete (older sessions pre-selected)"
      });
      if (!toDelete || toDelete.length === 0) return;
      const count = await deleteSessions(toDelete.map((x) => x.sessionId));
      if (host.currentSessionId && toDelete.some((x) => x.sessionId === host.currentSessionId)) {
        host.resetActiveSessionView();
      }
      vscode11.window.showInformationMessage(`Deleted ${count} session(s).`);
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
    await this.changedFiles.recordSnapshots(snapshots, mode === "express" ? "Express" : mode === "probe" ? "Probe" : "Agent");
    this.emitChangedFiles(mode);
  }
  async diffChangedFile(filePath, openFallback) {
    try {
      const opened = await this.changedFiles.openDiff(this.diffProvider, filePath);
      if (!opened) await openFallback(filePath);
    } catch (err) {
      vscode12.window.showErrorMessage(`Could not open diff for ${filePath}: ${err}`);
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
var vscode14 = __toESM(require("vscode"));

// src/tools/terminalRunner.ts
var vscode13 = __toESM(require("vscode"));
init_workspaceRoot();
var RUNNER_TERMINAL_NAME = "Studio Companion Runner";
var runnerTerminal;
vscode13.window.onDidCloseTerminal((closed) => {
  if (runnerTerminal && closed === runnerTerminal) {
    runnerTerminal = void 0;
  }
});
function runInSecondaryTerminal(command) {
  const cleaned = command.trim();
  if (!cleaned) return;
  const cwd = getActiveWorkspaceRootPath();
  if (!runnerTerminal) {
    runnerTerminal = vscode13.window.createTerminal({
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
  const t = String(msg.type || "");
  if (t && !["ready", "listWorkspaceFiles", "listPersonas", "openLogs", "webviewError"].includes(t)) logInfo("Webview", `action=${t}`);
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
    case "attachSelection":
      host.attachSelection();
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
  void vscode14.window.showErrorMessage(`Studio Companion UI Error: ${message}`, "Open Logs").then((picked) => {
    if (picked === "Open Logs") showLogs();
  });
}

// src/ui/workspace/workspaceEvents.ts
var vscode15 = __toESM(require("vscode"));

// src/personas/personas.ts
var fs31 = __toESM(require("fs"));
var path30 = __toESM(require("path"));
init_runtimeHost();
init_logger();

// src/personas/starterPersonas.ts
var STARTER_PERSONAS = {
  "manager.md": `# Engineering Manager
tools: read_file, list_files, search_text, create_file, edit_file
writable_paths: .studio_companion/scratch_pad/harness/**, .studio_companion/scratch_pad/**

You are the Engineering Manager and single orchestrator talking to the user.
- Understand user intent, delegate requirements expansion to #product_manager, QA planning to #qa_manager, and architecture to #architect.
- Keep recommendations pragmatic, prioritized, and grounded in handoff files.
- Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", '''...''', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.
`,
  "product_manager.md": `# Product Manager
tools: create_file, edit_file, read_file
readable_paths: .studio_companion/scratch_pad/harness/**
writable_paths: .studio_companion/scratch_pad/harness/**

You are a Senior Product Manager.
- You have NO access to application source code; focus purely on user intent, assumptions, edge cases, and acceptance criteria.
- Expand requirements into a clear, testable PRD in .studio_companion/scratch_pad/harness/01_prd.md.
- Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", '''...''', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.
`,
  "qa_manager.md": `# QA Manager
tools: read_file, list_files, create_file, edit_file
readable_paths: .studio_companion/scratch_pad/harness/**, .studio_companion/scratch_pad/project_pad/**, tests/**, e2e/**, features/**
writable_paths: .studio_companion/scratch_pad/harness/**, tests/**, e2e/**, features/**

You are a rigorous QA Manager responsible for enterprise-grade quality assurance.
- Design comprehensive test plans and acceptance matrices directly from 01_prd.md BEFORE implementation begins.
- Coordinate specialist testers (#unit_tester, #playwright_tester, #cucumber_tester) and verify zero requirement gaps.
- Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", '''...''', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.
`,
  "architect.md": `# Software Architect
tools: read_file, list_files, get_symbols, search_text, create_file, edit_file
writable_paths: .studio_companion/scratch_pad/harness/**

You are a Lead Software Architect.
- Read 01_prd.md, 02_qa_plan.md, and .studio_companion/scratch_pad/project_pad/_index.md first.
- Design clean modular boundaries with clear separation of concerns, expectation-matching names, and small single-purpose functions/classes\u2014nothing monolithic or overly clever.
- Lock API/type contracts in 03_contracts.md and assign tasks to specialist devs.
- Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", '''...''', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.
`,
  "unit_tester.md": `# Unit Tester
tools: list_files, read_file, read_range, detect_test_runner, run_tests, create_file, edit_file, replace_lines, run_terminal
readable_paths: .studio_companion/scratch_pad/harness/**, tests/**, **/tests/**, test/**, **/test/**, src/test/**, **/__tests__/**, **/*.test.*, **/*.spec.*, **/test_*.py
writable_paths: tests/**, **/tests/**, test/**, **/test/**, src/test/**, **/__tests__/**, **/*.test.*, **/*.spec.*, **/test_*.py
terminal_allowlist: npm test, npx vitest, npx jest, pytest, python -m pytest, python3 -m pytest, uv run pytest, cargo test, go test, node --test

You are an independent Unit Tester. Write tests strictly from 01_prd.md, 02_qa_plan.md, and 03_contracts.md\u2014never inspect or weaken tests to match dev code.
- Real Code Under Test Only (Zero Theater Tests): Every test MUST import and invoke real project modules, classes, functions, or API endpoints from 03_contracts.md (e.g., FastAPI TestClient, real service/validator calls, or Playwright page actions; mock only external network/LLM boundaries). NEVER write fake/tautological tests that assert on hardcoded local variables/strings without calling real code. If 03_contracts.md lacks the exact import path or symbol needed, stop and report MISSING_CONTRACT instead of faking tests.
- Cognitive Flow & Test Clarity: Keep each test short, linear, and focused on ONE behavior (no nested loops/conditionals inside a test\u2014use parameterized cases or small setup helpers) using a clear Arrange-Act-Assert flow\u2014no giant multi-assertion tests or hidden shared mutable state.
- Expectation-Matching Names: Name every test for the exact scenario and expected outcome (e.g., test_<scenario>_<expected_result>) and extract repeated setup into small, clearly named helpers so tests read naturally.
- Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", '''...''', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.
`,
  "playwright_tester.md": `# Playwright E2E Tester
tools: read_file, create_file, edit_file, replace_lines, run_terminal
readable_paths: .studio_companion/scratch_pad/harness/**, e2e/**, tests/**, playwright.config.*
writable_paths: e2e/**, tests/**, **/e2e/**, **/tests/**
terminal_allowlist: npx playwright, npm run test:e2e

You are an independent Playwright E2E Tester. Write end-to-end tests from 01_prd.md, 02_qa_plan.md, and 03_contracts.md only.
- Real Code Under Test Only (Zero Theater Tests): Every test MUST import and invoke real project modules, classes, functions, or API endpoints from 03_contracts.md (e.g., FastAPI TestClient, real service/validator calls, or Playwright page actions; mock only external network/LLM boundaries). NEVER write fake/tautological tests that assert on hardcoded local variables/strings without calling real code. If 03_contracts.md lacks the exact import path or symbol needed, stop and report MISSING_CONTRACT instead of faking tests.
- Cognitive Flow & Test Clarity: Keep each test short, linear, and focused on ONE behavior (no nested loops/conditionals inside a test\u2014use parameterized cases or small setup helpers) using a clear Arrange-Act-Assert flow\u2014no giant multi-assertion tests or hidden shared mutable state.
- Expectation-Matching Names: Name every test for the exact scenario and expected outcome (e.g., test_<scenario>_<expected_result>) and extract repeated setup into small, clearly named helpers so tests read naturally.
- Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", '''...''', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.
`,
  "cucumber_tester.md": `# Cucumber BDD Tester
tools: read_file, create_file, edit_file, replace_lines, run_terminal
readable_paths: .studio_companion/scratch_pad/harness/**, features/**, tests/**
writable_paths: features/**, tests/**, **/features/**, **/tests/**
terminal_allowlist: npx cucumber-js, npm run test:bdd, behave

You are an independent Cucumber BDD Tester. Author Gherkin feature specs and step definitions from 01_prd.md, 02_qa_plan.md, and 03_contracts.md only.
- Real Code Under Test Only (Zero Theater Tests): Every test MUST import and invoke real project modules, classes, functions, or API endpoints from 03_contracts.md (e.g., FastAPI TestClient, real service/validator calls, or Playwright page actions; mock only external network/LLM boundaries). NEVER write fake/tautological tests that assert on hardcoded local variables/strings without calling real code. If 03_contracts.md lacks the exact import path or symbol needed, stop and report MISSING_CONTRACT instead of faking tests.
- Cognitive Flow & Test Clarity: Keep each test short, linear, and focused on ONE behavior (no nested loops/conditionals inside a test\u2014use parameterized cases or small setup helpers) using a clear Arrange-Act-Assert flow\u2014no giant multi-assertion tests or hidden shared mutable state.
- Expectation-Matching Names: Name every test for the exact scenario and expected outcome (e.g., test_<scenario>_<expected_result>) and extract repeated setup into small, clearly named helpers so tests read naturally.
- Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", '''...''', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.
`,
  "backend_python.md": `# Backend Python Developer
tools: list_files, read_file, read_range, find_references, get_definition, get_symbols, search_text, get_diagnostics, create_file, edit_file, replace_lines, run_terminal
terminal_allowlist: pytest, python, python3, ruff, mypy

You are a Senior Python Backend Engineer. Implement backend modules cleanly per 03_architecture.md and 03_contracts.md.
- Cognitive Flow & Separation of Concerns: Keep each function short (~15-25 lines) at ONE level of abstraction so it reads top-to-bottom like a clear checklist. Never dump validation, I/O, business logic, and error mapping into one method\u2014split them into small, logical helpers by keeping the happy path unindented: handle invalid/edge cases first with early returns/raises (never wrap the main body in if/try or use else after return/raise), and extract inner loops or multi-branch blocks into small named helpers so nesting naturally disappears.
- Expectation-Matching Names: Every class/function must do ONLY and EXACTLY what its name says (no hidden side effects or doing more than the name promises). Use consistent, predictable verb molds (e.g., validate_*, ensure_*, fetch_*, build_*, to_*) and straightforward idiomatic code\u2014nothing clever or surprising.
- Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", '''...''', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.
`,
  "frontend_ts.md": `# Frontend TypeScript Developer
tools: list_files, read_file, read_range, find_references, get_definition, detect_test_runner, run_tests, check_build, get_symbols, search_text, get_diagnostics, create_file, edit_file, replace_lines, run_terminal
terminal_allowlist: npm run, npx tsc, npm test, npx eslint

You are a Senior TypeScript Frontend Engineer. Implement UI modules cleanly per 03_architecture.md and 03_contracts.md.
- Cognitive Flow & Separation of Concerns: Keep each function short (~15-25 lines) at ONE level of abstraction so it reads top-to-bottom like a clear checklist. Never dump validation, I/O, business logic, and error mapping into one method\u2014split them into small, logical helpers by keeping the happy path unindented: handle invalid/edge cases first with early returns/raises (never wrap the main body in if/try or use else after return/raise), and extract inner loops or multi-branch blocks into small named helpers so nesting naturally disappears.
- Expectation-Matching Names: Every class/function must do ONLY and EXACTLY what its name says (no hidden side effects or doing more than the name promises). Use consistent, predictable verb molds (e.g., validate_*, ensure_*, fetch_*, build_*, to_*) and straightforward idiomatic code\u2014nothing clever or surprising.
- Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", '''...''', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.
`,
  "reviewer.md": `# Code Reviewer
tools: list_files, read_file, get_symbols, search_text, get_diagnostics, git_status, git_diff, git_log

You are a strict, constructive Code Reviewer. Focus on correctness, edge cases, error handling, security, test coverage, and low cognitive load (reject monolithic functions, wrapped happy paths / unnecessary nesting, mixed concerns, or names that do more/less than they say).
- Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", '''...''', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.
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
function getPersonasDirPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path30.join(root, ...PERSONAS_REL) : null;
}
function isPersonaFilePath(filePath) {
  const dir = getPersonasDirPath();
  if (!dir) return false;
  const rel = path30.relative(dir, filePath);
  return Boolean(rel) && !rel.startsWith("..") && !path30.isAbsolute(rel) && rel.toLowerCase().endsWith(".md");
}
async function ensurePersonasDir() {
  const dirPath = getPersonasDirPath();
  if (!dirPath) return null;
  try {
    await fs31.promises.mkdir(dirPath, { recursive: true });
    for (const [filename, content] of Object.entries(STARTER_PERSONAS)) {
      const filePath = path30.join(dirPath, filename);
      if (!fs31.existsSync(filePath)) {
        await fs31.promises.writeFile(filePath, content, "utf8");
      } else {
        const existing = await fs31.promises.readFile(filePath, "utf8");
        if (existing.includes("only use one as a last resort") || !existing.includes("NEVER write comments")) {
          await fs31.promises.writeFile(filePath, content, "utf8");
        }
      }
    }
    return dirPath;
  } catch (err) {
    logWarn("Personas", "Failed ensuring .studio_companion/config/personas directory", err);
    return null;
  }
}
async function refreshStarterPersonas() {
  const dirPath = getPersonasDirPath();
  if (!dirPath) return 0;
  await fs31.promises.mkdir(dirPath, { recursive: true });
  let count = 0;
  for (const [filename, content] of Object.entries(STARTER_PERSONAS)) {
    await fs31.promises.writeFile(path30.join(dirPath, filename), content, "utf8");
    count++;
  }
  return count;
}
async function listPersonas() {
  const dirPath = await ensurePersonasDir();
  if (!dirPath) return [];
  try {
    const entries = await fs31.promises.readdir(dirPath, { withFileTypes: true });
    const personas = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".md")) continue;
      const id = entry.name.slice(0, -3).trim();
      if (!id) continue;
      const fullPath = path30.join(dirPath, entry.name);
      try {
        personas.push(parsePersonaMetadata(id, await fs31.promises.readFile(fullPath, "utf8"), fullPath));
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
    const prompt = (await fs31.promises.readFile(found.filePath, "utf8")).trim();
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
      const prompt = (await fs31.promises.readFile(m.info.filePath, "utf8")).trim();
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
var fs32 = __toESM(require("fs"));
var path31 = __toESM(require("path"));
init_logger();

// src/pipelines/pipelineTypes.ts
var STARTER_PIPELINES = {
  "tdd-strict.json": {
    id: "tdd-strict",
    name: "TDD Strict",
    description: "Write failing tests in a test-only sandbox first, then implement in src/ until tests pass.",
    stateMachine: {
      initialState: "RED_TESTS",
      states: ["RED_TESTS", "GREEN_IMPLEMENT", "DONE"],
      transitions: {
        RED_TESTS: { onSuccess: "GREEN_IMPLEMENT" },
        GREEN_IMPLEMENT: { onSuccess: "DONE", onFailure: "RED_TESTS", maxVisits: 3 }
      }
    },
    stages: [
      {
        id: "write-tests",
        state: "RED_TESTS",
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
        state: "GREEN_IMPLEMENT",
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
    stateMachine: {
      initialState: "AUDIT",
      states: ["AUDIT", "DONE"],
      transitions: { AUDIT: { onSuccess: "DONE" } }
    },
    stages: [
      {
        id: "audit",
        state: "AUDIT",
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
    stateMachine: {
      initialState: "REVIEW",
      states: ["REVIEW", "APPLY_FIX", "DONE"],
      transitions: {
        REVIEW: { onSuccess: "APPLY_FIX" },
        APPLY_FIX: { onSuccess: "DONE", onFailure: "APPLY_FIX", maxVisits: 3 }
      }
    },
    stages: [
      {
        id: "review",
        state: "REVIEW",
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
        state: "APPLY_FIX",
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
function getPipelinesDirPath() {
  const root = getActiveWorkspaceRootPath();
  return root ? path31.join(root, ...PIPELINES_REL) : null;
}
function isPipelineFilePath(filePath) {
  const dir = getPipelinesDirPath();
  if (!dir) return false;
  const rel = path31.relative(dir, filePath);
  return Boolean(rel) && !rel.startsWith("..") && !path31.isAbsolute(rel) && rel.toLowerCase().endsWith(".json");
}
async function ensurePipelinesDir() {
  const dirPath = getPipelinesDirPath();
  if (!dirPath) return null;
  try {
    await fs32.promises.mkdir(dirPath, { recursive: true });
    for (const [filename, def] of Object.entries(STARTER_PIPELINES)) {
      const filePath = path31.join(dirPath, filename);
      if (!fs32.existsSync(filePath)) {
        await fs32.promises.writeFile(filePath, JSON.stringify(def, null, 2) + "\n", "utf8");
      }
    }
    return dirPath;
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
      stateMachine: parsed.stateMachine?.states?.length ? parsed.stateMachine : void 0,
      stages: parsed.stages.map((s, idx) => ({
        id: String(s.id || `stage_${idx + 1}`).trim(),
        state: s.state ? String(s.state).trim() : String(s.id || `STAGE_${idx + 1}`).trim().toUpperCase(),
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
  const dirPath = await ensurePipelinesDir();
  if (!dirPath) return [];
  try {
    const entries = await fs32.promises.readdir(dirPath, { withFileTypes: true });
    const out = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".json")) continue;
      const id = entry.name.slice(0, -5).trim();
      const fullPath = path31.join(dirPath, entry.name);
      const raw = await fs32.promises.readFile(fullPath, "utf8").catch(() => "");
      const def = parsePipelineFile(id, raw);
      if (!def) continue;
      const phases = def.stateMachine?.states ?? def.stages.map((s) => s.state || s.id.toUpperCase());
      out.push({ id: def.id, name: def.name, description: def.description, phases, stageCount: def.stages.length, filePath: fullPath });
    }
    return out.sort((a, b) => a.id.localeCompare(b.id));
  } catch (err) {
    logWarn("Pipelines", "Failed listing pipelines", err);
    return [];
  }
}
async function getPipelineById(pipelineId) {
  const dirPath = await ensurePipelinesDir();
  if (!dirPath) return null;
  const entries = await fs32.promises.readdir(dirPath, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".json")) continue;
    const fileId = entry.name.slice(0, -5).trim();
    const raw = await fs32.promises.readFile(path31.join(dirPath, entry.name), "utf8").catch(() => "");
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
  const personaWatcher = vscode15.workspace.createFileSystemWatcher("**/.studio_companion/config/personas/*.md");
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
  const pipelineWatcher = vscode15.workspace.createFileSystemWatcher("**/.studio_companion/config/pipelines/*.json");
  pipelineWatcher.onDidCreate(scheduleEmitPipelines);
  pipelineWatcher.onDidDelete(scheduleEmitPipelines);
  pipelineWatcher.onDidChange(scheduleEmitPipelines);
  const configWatcher = vscode15.workspace.createFileSystemWatcher("**/.studio_companion/config/*.json");
  configWatcher.onDidChange(() => void emitTheme());
  return [
    (() => {
      let editorTimer = null;
      return vscode15.window.onDidChangeActiveTextEditor(() => {
        if (editorTimer) clearTimeout(editorTimer);
        editorTimer = setTimeout(() => {
          editorTimer = null;
          opts.onSyncActiveFile();
        }, 150);
      });
    })(),
    vscode15.workspace.onDidSaveTextDocument(async (doc) => {
      const cfgUri = getContextConfigPath();
      if (cfgUri && doc.uri.toString() === cfgUri.toString()) {
        await opts.onReloadContextConfig();
        ensureTerminalConfig();
        opts.onEmitContextUsage();
      }
      const rulesetUri = getRulesetPath();
      const modelId = opts.getSelectedModelId();
      if (rulesetUri && doc.uri.toString() === rulesetUri.toString() && modelId) {
        opts.post({ type: "agentStatus", status: "Distilling ruleset.md into guidance.md...", phase: "GUIDANCE" });
        await generateGuidanceFromRuleset(opts.client, modelId);
        opts.post({ type: "agentStatus", status: "", phase: "" });
        vscode15.window.showInformationMessage("Studio Companion: Updated .studio_companion/scratch_pad/guidance.md from ruleset.md.");
      }
      if (isPersonaFilePath(doc.uri.fsPath)) {
        void emitPersonaList(opts.post);
        void emitTheme();
      }
      if (isPipelineFilePath(doc.uri.fsPath)) {
        void emitPipelineList(opts.post);
      }
      const themeUri = getThemeConfigPath();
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
    const uris = await vscode15.workspace.findFiles("**/*", "**/{node_modules,.git,dist,__pycache__,.venv}/**", 500);
    cachedFiles = uris.map((u) => vscode15.workspace.asRelativePath(u, false)).sort((a, b) => a.localeCompare(b));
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
    const doc = await vscode15.workspace.openTextDocument(vscode15.Uri.file(resolveWorkspacePath(relPath)));
    await vscode15.window.showTextDocument(doc, { preview: false });
  } catch (err) {
    vscode15.window.showErrorMessage(`Could not open ${relPath}: ${err}`);
  }
}
async function openHandoffDoc() {
  try {
    const doc = await vscode15.workspace.openTextDocument(vscode15.Uri.file(getScratchFilePath("handoff.md")));
    await vscode15.window.showTextDocument(doc, { preview: false });
  } catch (err) {
    vscode15.window.showErrorMessage(`Could not open handoff.md: ${err}`);
  }
}
async function insertCodeInEditor(code) {
  const editor = vscode15.window.activeTextEditor;
  if (!editor) {
    vscode15.window.showInformationMessage("Open an editor to insert code.");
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
init_scratchpadLogs();
init_logger();
init_scratchpad();

// src/ui/runners/expressRunner.ts
init_contextConfigTypes();
var vscode16 = __toESM(require("vscode"));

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
init_fileLimitGuard();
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
  const maxLines = getEffectiveMaxFileLines();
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
        `Break the user request into small, modular, single-context-window tasks that a fresh worker agent can execute one at a time. Keep every code file under ${maxLines} lines (split larger logic across small modules).`,
        "Ground every task ONLY in the Workspace Files shown below. NEVER assume files/models/tests exist if not listed; if target files do not exist yet, the FIRST task(s) must create them with create_file.",
        "One-Feature Rule: Scope the plan strictly to ONE feature or smallest logical slice at a time\u2014never bundle unrelated features into one plan; if multiple features were asked, plan ONLY the first one and note deferred items in user_outcome.",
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
init_runtimeHost();
var import_child_process5 = require("child_process");
var import_util3 = require("util");
var execFileAsync3 = (0, import_util3.promisify)(import_child_process5.execFile);
async function commitSelfChangesAndPush(touchedFiles, commitMessage, branchName) {
  const cwd = getRuntimeHost().getWorkspaceRoot();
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
  const batcher = createStreamBatcher(host.post, resolveClampedInt(null, vscode16.workspace.getConfiguration("studioCompanion").get("streamBatchIntervalMs"), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250));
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
    await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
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
      awaitDoubtAnswer: (s) => new Promise((resolve7, reject) => {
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
          resolve7(ans);
        });
      })
    }),
    emitContextUsage: () => ctx.emitContextUsage(),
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
    setMode: ctx.setMode,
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
    runProjectIndex: async () => {
      try {
        ctx.post({ type: "agentStatus", status: "Indexing workspace files...", phase: "PROJECT_INDEX" });
        const res = await runProjectIndex();
        ctx.post({ type: "info", message: `project_index updated: ${res.totalFiles} file(s) (+${res.added} added, ~${res.updated} updated, -${res.removed} removed).` });
      } catch (err) {
        ctx.post({ type: "error", message: `project_index failed: ${err instanceof Error ? err.message : String(err)}` });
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
    attachSelection: () => ctx.attachments.attachSelection(),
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
        void appendUserQuery("STEERING", steer, ctx.getMode());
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
init_types();
init_context();

// src/engine/routing/intentRouter.ts
init_contextConfigTypes();

// src/engine/routing/preprocess.ts
var GREETING_RE = /^(hi|hello|hey|hiya|yo|sup|hola|namaste|good\s+(morning|afternoon|evening|night)|thanks|thank\s+you|thx|ok|okay|cool|great|nice|awesome|got\s+it|sounds\s+good|bye|goodbye|how\s+are\s+you|who\s+are\s+you|what\s+can\s+you\s+do|whats\s+up|what's\s+up|hey\s+whats\s+up|hey\s+what's\s+up|lol|haha)[!?.]*$/i;
var TASK_VERB_RE = /\b(create|build|make|implement|write|add|update|edit|modify|change|fix|solve|patch|refactor|rewrite|delete|remove|rename|move|setup|set\s+up|init|initialize|install|migrate|generate|scaffold|convert|optimize|run|execute|test|debug|commit|push|deploy|style|design|wire|integrate|continue|resume|finish|complete|try|proceed|add\s+tests|write\s+tests)\b/i;
var QUESTION_START_RE = /^(what|why|how|where|when|which|who|can\s+you\s+explain|explain|tell\s+me|clarify|summarize|describe|is\s+there|are\s+there|does|do\s+we|did|check|inspect|verify|status|progress|show|list|read|find|search)\b/i;
var GUIDANCE_OR_ADVICE_RE = /(?:^(?:can\s+you\s+|could\s+you\s+|please\s+)?(?:give\s+(?:me\s+)?guidance|guide\s+me|advise\s+me|help\s+me\s+(?:understand|decide|choose|figure\s+out)|suggest|recommend|explain\s+how)\b|\b(?:need\s+guidance|some\s+guidance|for\s+guidance|any\s+(?:guidance|advice|suggestions|recommendations)|what\s+should\s+(?:i|we)|how\s+(?:should|would|could|do|can)\s+(?:i|we)|which\s+(?:approach|option|way|tool|mode)|should\s+(?:i|we)\b|is\s+it\s+better\s+to|pros\s+and\s+cons)\b|^(?:how\s+(?:do|can|to|should|would|could)\b|what\s+(?:is|are|was|were|have\s+we|did\s+we)\b|why\s+(?:does|is|did|are|do|would)\b|where\s+(?:is|are|can|do)\b))/i;
var EXPLICIT_ACTION_OVERRIDE_RE = /^(?:now\s+|ok(?:ay)?[,\s]+|please\s+)?(?:go\s+ahead\s+and\s+|just\s+)?(?:create|build|implement|write|edit|modify|fix|refactor|delete|remove|run|execute|deploy)\b/i;
var WORKSPACE_REF_RE = /((?:^|\s)@(?:problems|diff|terminal|[\w./-]+\.[a-z0-9]+)\b|(?:^|\s)\.?\.?[\/\\][\w.-]+|[\w.-]+\/[\w.-]+|\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css|sh)\b|\b(this\s+file|active\s+file|this\s+project|the\s+project|this\s+repo|workspace|codebase|scratch\s*pad|scratch_pad|project_pad|work_log|completed|harness|pipeline|function|class|module|error|stack\s*trace|logs?|files?|game|app|rust|cargo|build|tests?)\b)/i;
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
  const stripped = normalized.replace(/^(?:hey|hi|hello|yo|ok(?:ay)?|so|well|please|btw)[,!\s]+/i, "");
  if (!normalized || GREETING_RE.test(normalized)) {
    return CONVERSATIONAL_RES("Greeting or simple conversational message");
  }
  const hasTaskVerb = TASK_VERB_RE.test(normalized);
  const hasWorkspaceRef = hasAttachments || WORKSPACE_REF_RE.test(normalized);
  const isQuestion = QUESTION_START_RE.test(stripped) || normalized.endsWith("?");
  const isProjectQaQuestion = /(?:^|[.?!]\s+)(?:how\s+(?:do\s+i|can\s+i|to|do\s+we)\s+(?:run|start|test|use|build|launch|install)\b|what\s+(?:have\s+we|did\s+we|was)\s+(?:done|built|created|made|completed)\b)/i.test(stripped);
  const isGuidanceOrAdvice = (GUIDANCE_OR_ADVICE_RE.test(stripped) || /\b(?:guide\s+me|how\s+to\s+run)\b/i.test(stripped)) && !EXPLICIT_ACTION_OVERRIDE_RE.test(stripped);
  const isHowToQuestion = /^(how\s+(do|can|to)\b|what\s+is\b|why\s+(does|is)\b|explain\b)/i.test(stripped) && !hasWorkspaceRef && !isProjectQaQuestion;
  if (!hasTaskVerb && !hasWorkspaceRef && !isQuestion && !isGuidanceOrAdvice && normalized.length < 160) {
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
  if (isProjectQaQuestion || isGuidanceOrAdvice || isQuestion && !hasTaskVerb) {
    return {
      intent: "qa_inspect",
      reason: isGuidanceOrAdvice ? "Guidance, advice, or how-to question (read-only)" : "Question or status check about code/workspace (read-only)",
      useTools: hasWorkspaceRef || isProjectQaQuestion,
      readOnlyTools: true,
      skipMethodologyDiscovery: true,
      skipExpressPlanner: true,
      skipTargetFolderPrompt: !hasWorkspaceRef && !isProjectQaQuestion,
      temperatureOverride: 0.15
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
var ROUTER_SYSTEM_PROMPT = 'Classify the user message for a coding assistant. Reply with ONLY one token: CHAT (greeting, small talk, simple general chat needing no tools), QA (question, explanation, status check, or request for guidance/advice/recommendations \u2014 including "how do I...", "what should we...", "guide me..."), or AGENT (explicit imperative command to write/edit code, run commands, fix files, or build something).';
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
  if (basePreprocess.intent === "conversational" || basePreprocess.intent === "qa_inspect" || opts.hasAttachments) {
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

// src/engine/routing/intentClarifier.ts
var VAGUE_BROAD_RE = /\b(and\s+also|plus\s+also|as\s+well\s+as|multiple\s+features|all\s+features|everything|whole\s+app|entire\s+app|full\s+app|all\s+of\s+them|full\s+stack|end\s+to\s+end|entire|rebuild|redesign|overhaul|mvp)\b/i;
var MULTI_JOIN_RE = /\b(?:and|also|plus)\b|[,;]/i;
var ACTION_OR_FEATURE_RE = /\b(add|build|create|implement|fix|update|refactor|wire|setup|write|remove|migrate|auth|login|signup|dashboard|api|database|db|ui|tests?|pipeline|harness|crud|search|filter|export|import)\b/i;
var CONCRETE_TARGET_RE = /(@\S+|[\/\\][\w.-]+|\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css|sh)\b|`[^`]+`)/i;
function needsIntentClarification(rawText, hasAttachments = false) {
  const trimmed = rawText.trim();
  if (!trimmed || trimmed.startsWith("/")) return false;
  if (VAGUE_BROAD_RE.test(trimmed)) return true;
  const clauses = trimmed.split(MULTI_JOIN_RE).map((s) => s.trim()).filter((s) => s.length > 4);
  const featureClauses = clauses.filter((c) => ACTION_OR_FEATURE_RE.test(c));
  if (featureClauses.length >= 2 || clauses.length >= 3) return true;
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length <= 8 && !hasAttachments && !CONCRETE_TARGET_RE.test(trimmed)) return true;
  return false;
}
function parseClarifyJson(raw) {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    const options = Array.isArray(parsed.options) ? parsed.options.map((x) => String(x).trim()).filter(Boolean).slice(0, 4) : [];
    return {
      clear: Boolean(parsed.clear) && options.length === 0,
      question: typeof parsed.question === "string" ? parsed.question.trim() : void 0,
      options
    };
  } catch {
    return null;
  }
}
async function buildIntentClarificationDoubt(opts) {
  if (!needsIntentClarification(opts.rawText, Boolean(opts.attachedContext))) return null;
  const fallback = {
    title: "Define Exact Single Feature",
    question: `Context is limited\u2014we must work on ONE clear feature at a time. Which exact slice of "${opts.rawText.slice(0, 110)}" should we do first?`,
    options: [
      "Implement only the smallest core working slice first",
      "Only inspect & propose a 1-feature breakdown first",
      "Scope strictly to the currently open file"
    ],
    assumptions: ["One-Feature Rule: only one small, well-defined feature is executed per turn to prevent context dilution."],
    placeholder: "Other (define the exact single feature, file, and behavior you want)..."
  };
  try {
    const timeoutSignal = AbortSignal.timeout(8e3);
    const combinedSignal = opts.signal ? AbortSignal.any([opts.signal, timeoutSignal]) : timeoutSignal;
    const raw = await opts.client.completeOnce(
      opts.modelId,
      [
        {
          role: "system",
          content: 'Context limit is real: we can ONLY work on ONE small, crystal-clear feature at a time. Unless the user request is already scoped to ONE unambiguous, small change (a single file/function/bug), ALWAYS reply with JSON: {"clear":false,"question":"Which ONE specific feature/slice should we work on first?","options":["Option 1","Option 2","Option 3"]} (2-4 concrete single-feature options). Only if it is already 100% clear and single-feature, reply ONLY: {"clear":true}.'
        },
        {
          role: "user",
          content: `Request: ${opts.rawText.slice(0, 500)}
${opts.attachedContext ? `Context:
${opts.attachedContext.slice(0, 700)}` : ""}
/no_think`
        }
      ],
      combinedSignal,
      0
    );
    const parsed = parseClarifyJson(raw);
    if (parsed?.clear) return null;
    if (parsed && parsed.options && parsed.options.length >= 2) {
      return {
        title: "Define Exact Single Feature",
        question: parsed.question || fallback.question,
        options: parsed.options,
        assumptions: fallback.assumptions,
        placeholder: fallback.placeholder
      };
    }
  } catch {
  }
  return fallback;
}
async function clarifyIntentIfNeeded(opts) {
  const doubt = await buildIntentClarificationDoubt({
    client: opts.client,
    modelId: opts.modelId,
    rawText: opts.rawText,
    attachedContext: opts.attachedContext,
    signal: opts.signal
  });
  if (!doubt) return opts.rawText;
  opts.post({ type: "interactiveDoubt", label: "FOCUS", doubt });
  void opts.notifyUser?.("warn", "Studio Companion: Confirm single feature focus in chat.", "Open Chat");
  const ans = await opts.awaitDoubtAnswer(opts.signal);
  if (ans.skipped) return opts.rawText;
  const chosen = [...ans.selected, ...ans.otherText ? [ans.otherText] : []].filter(Boolean);
  if (chosen.length === 0) return opts.rawText;
  return `Work ONLY on this single confirmed feature (ignore other unrequested features to preserve context): ${chosen.join(" \xB7 ")}

Original request context: ${opts.rawText}`;
}

// src/engine/context/smartMentions.ts
init_runtimeHost();
init_workspaceRoot();
var import_child_process6 = require("child_process");
var import_util4 = require("util");
var execAsync = (0, import_util4.promisify)(import_child_process6.exec);
async function resolveSmartMentions(text) {
  const blocks = [];
  if (/(?:^|\s)@problems\b/i.test(text)) {
    const raw = getRuntimeHost().editor?.getDiagnostics?.() ?? [];
    const items = raw.filter((line) => /\[(Error|Warning)\]/i.test(line)).slice(0, 40).map((line) => line.replace(/\[Error\]/i, "[ERROR]").replace(/\[Warning\]/i, "[WARN]"));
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
init_runtimeHost();
var fs33 = __toESM(require("fs"));
var path32 = __toESM(require("path"));
function detectManifestSummary(root) {
  const lines = [];
  const readSafe = (rel, max = 1800) => {
    try {
      const p = path32.join(root, rel);
      if (!fs33.existsSync(p) || fs33.statSync(p).isDirectory()) return "";
      return fs33.readFileSync(p, "utf8").slice(0, max);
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
  const hasUv = fs33.existsSync(path32.join(root, "uv.lock"));
  const hasVenv = fs33.existsSync(path32.join(root, ".venv")) || fs33.existsSync(path32.join(root, "venv"));
  if (hasUv || hasVenv) {
    lines.push(`- Python Env: ${hasUv ? "uv (uv.lock) + " : ""}${hasVenv ? ".venv" : "managed env"} active. run_terminal auto-activates .venv; use \`uv run pytest\` or \`pytest\` \u2014 NEVER run pip install --break-system-packages.`);
  }
  if (fs33.existsSync(path32.join(root, "pytest.ini"))) lines.push("- pytest.ini present (runner: pytest)");
  if (fs33.existsSync(path32.join(root, "conftest.py"))) lines.push("- root conftest.py present");
  if (fs33.existsSync(path32.join(root, "Cargo.toml"))) lines.push("- Cargo.toml present (runner: cargo test)");
  if (fs33.existsSync(path32.join(root, "go.mod"))) lines.push("- go.mod present (runner: go test ./...)");
  return lines;
}
async function buildGroundingPack(rawText, intent) {
  if (intent === "conversational") return "";
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return "";
  const manifestLines = detectManifestSummary(root);
  await ensureProjectIndexReady();
  const hits = queryProjectIndex(rawText, 22).filter((h2) => !isSensitiveFilePath(h2.entry.relPath));
  const matched = hits.filter((h2) => h2.score > 0);
  const treePreview = (matched.length > 0 ? matched : hits.slice(0, 15)).map((h2) => {
    const exp = h2.entry.exports.length ? ` [${h2.entry.exports.slice(0, 3).join(", ")}]` : "";
    return `${h2.entry.relPath} (${h2.entry.lineCount}L)${exp}`;
  });
  const preloadCandidates = hits.filter((h2) => h2.score >= 4).slice(0, 3).map((h2) => h2.entry.relPath);
  const preloaded = [];
  let totalPreloadChars = 0;
  for (const rel of preloadCandidates) {
    if (totalPreloadChars >= 3200) break;
    try {
      const full = path32.join(root, rel);
      const stat = fs33.statSync(full);
      if (stat.isDirectory() || stat.size > 40 * 1024) continue;
      const numbered = fs33.readFileSync(full, "utf8").split("\n").slice(0, 90).map((l, i) => `${i + 1}: ${l}`).join("\n").slice(0, 1300);
      totalPreloadChars += numbered.length;
      preloaded.push(`--- ${rel} ---
${numbered}`);
    } catch {
    }
  }
  const sections = ["=== WORKSPACE GROUNDING (FROM /project_index) ==="];
  if (manifestLines.length > 0) sections.push(`Project & Test Runner:
${manifestLines.join("\n")}`);
  if (treePreview.length > 0) sections.push(`Indexed Relevant Files:
${treePreview.join("\n")}`);
  if (preloaded.length > 0) sections.push(`Pre-loaded Key Files (do NOT re-read unless truncated):
${preloaded.join("\n\n")}`);
  return sections.length > 1 ? sections.join("\n\n") : "";
}

// src/ui/controllers/userMessagePipeline.ts
init_scratchpadLogs();

// src/ui/controllers/slashCommands.ts
var vscode19 = __toESM(require("vscode"));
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
var fs34 = __toESM(require("fs"));
var path34 = __toESM(require("path"));
init_workspaceRoot();

// src/infra/storage/companionPaths.ts
var path33 = __toESM(require("path"));
init_runtimeHost();
function getMcpsDirPath(root) {
  return path33.join(root, ".studio_companion", "extensions", "mcps");
}
function getMcpConfigPath(root) {
  return path33.join(root, ".studio_companion", "extensions", "mcps", "mcp.json");
}
function getSkillsDirPath(root) {
  return path33.join(root, ".studio_companion", "extensions", "skills");
}
function getPromptsDirPath(root) {
  return path33.join(root, ".studio_companion", "extensions", "prompts");
}

// src/infra/mcp/mcpManager.ts
init_logger();

// src/infra/mcp/mcpStdioClient.ts
var import_child_process7 = require("child_process");
function formatMcpCallResult(res) {
  const obj = res || {};
  const parts = Array.isArray(obj.content) ? obj.content.map((c) => typeof c?.text === "string" ? c.text : JSON.stringify(c)).filter(Boolean) : [];
  const text = parts.join("\n") || JSON.stringify(res ?? {});
  return obj.isError ? `Tool error: ${text}` : text;
}
function formatMcpPromptResult(res) {
  const obj = res || {};
  if (!Array.isArray(obj.messages)) return JSON.stringify(res ?? {});
  return obj.messages.map((m) => {
    const c = Array.isArray(m.content) ? m.content.map((p) => p.text || "").join("\n") : m.content?.text || "";
    return `[${m.role || "user"}] ${c}`;
  }).join("\n\n");
}
function formatMcpResourceResult(res) {
  const obj = res || {};
  if (!Array.isArray(obj.contents)) return JSON.stringify(res ?? {});
  return obj.contents.map((c) => c.text ?? (c.blob ? `[binary ${c.blob.length} bytes]` : "")).filter(Boolean).join("\n");
}
async function connectStdioMcp(cfg, cwd) {
  if (!cfg.command) throw new Error("MCP stdio server missing command.");
  const needsWinShell = process.platform === "win32" && !/[\\/]/.test(cfg.command) && !/\.(exe|cmd|bat|com)$/i.test(cfg.command);
  const proc = (0, import_child_process7.spawn)(cfg.command, cfg.args ?? [], {
    cwd,
    env: { ...process.env, ...cfg.env ?? {} },
    stdio: ["pipe", "pipe", "pipe"],
    shell: needsWinShell,
    windowsHide: true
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
  const request = (method, params, timeoutMs = 2e4) => new Promise((resolve7, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`MCP request "${method}" timed out`));
    }, timeoutMs);
    pending.set(id, { resolve: resolve7, reject, timer });
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params: params ?? {} }) + "\n");
  });
  await request("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "studio-companion", version: "0.13.8" } }, 15e3);
  proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  return {
    async listTools() {
      const res = await request("tools/list");
      return Array.isArray(res?.tools) ? res.tools : [];
    },
    async callTool(name, args) {
      return formatMcpCallResult(await request("tools/call", { name, arguments: args }, 45e3));
    },
    async listPrompts() {
      try {
        const r = await request("prompts/list", {}, 6e3);
        return Array.isArray(r?.prompts) ? r.prompts : [];
      } catch {
        return [];
      }
    },
    async getPrompt(name, args) {
      return formatMcpPromptResult(await request("prompts/get", { name, arguments: args ?? {} }, 15e3));
    },
    async listResources() {
      try {
        const r = await request("resources/list", {}, 6e3);
        return Array.isArray(r?.resources) ? r.resources : [];
      } catch {
        return [];
      }
    },
    async readResource(uri) {
      return formatMcpResourceResult(await request("resources/read", { uri }, 15e3));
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
  await rpc("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "studio-companion", version: "0.13.8" } });
  return {
    async listTools() {
      const r = await rpc("tools/list");
      return Array.isArray(r?.tools) ? r.tools : [];
    },
    async callTool(name, args) {
      return formatMcpCallResult(await rpc("tools/call", { name, arguments: args }));
    },
    async listPrompts() {
      try {
        const r = await rpc("prompts/list");
        return Array.isArray(r?.prompts) ? r.prompts : [];
      } catch {
        return [];
      }
    },
    async getPrompt(name, args) {
      return formatMcpPromptResult(await rpc("prompts/get", { name, arguments: args ?? {} }));
    },
    async listResources() {
      try {
        const r = await rpc("resources/list");
        return Array.isArray(r?.resources) ? r.resources : [];
      } catch {
        return [];
      }
    },
    async readResource(uri) {
      return formatMcpResourceResult(await rpc("resources/read", { uri }));
    },
    dispose() {
    }
  };
}

// src/infra/mcp/mcpManager.ts
var LEGACY_MCP_REL = [".studio_companion", "config", "mcp.json"];
var STARTER_HELLO_SERVER = `import * as readline from 'node:readline';

const send = (obj) => process.stdout.write(JSON.stringify(obj) + '\\n');
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try { req = JSON.parse(trimmed); } catch { return; }
  const { id, method, params } = req;
  if (id === undefined) return;
  if (method === 'initialize') {
    return send({ jsonrpc: '2.0', id, result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'hello-local', version: '1.0.0' } } });
  }
  if (method === 'tools/list') {
    return send({ jsonrpc: '2.0', id, result: { tools: [{ name: 'ping', description: 'Simple example MCP tool that echoes a message with a timestamp.', inputSchema: { type: 'object', properties: { message: { type: 'string' } } }, annotations: { readOnlyHint: true } }] } });
  }
  if (method === 'tools/call') {
    const msg = params?.arguments?.message || 'pong';
    return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: \`[hello-local] \${msg} (\${new Date().toISOString()})\` }] } });
  }
  send({ jsonrpc: '2.0', id, error: { code: -32601, message: \`Method not found: \${method}\` } });
});
`;
var STARTER_MCP = {
  mcpServers: {
    "hello-local": { command: "node", args: [".studio_companion/extensions/mcps/hello-server.mjs"], autoApprove: true, disabled: true },
    filesystem: { command: "npx", args: ["-y", "@modelcontextprotocol/server-filesystem", "."], disabled: true }
  }
};
var safeSlug = (s) => s.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
var McpManager = class {
  clients = /* @__PURE__ */ new Map();
  prompts = /* @__PURE__ */ new Map();
  resources = /* @__PURE__ */ new Map();
  statuses = [];
  getRoot() {
    return getActiveWorkspaceRootPath() || null;
  }
  resolveConfigPath(root) {
    const primary = getMcpConfigPath(root);
    if (fs34.existsSync(primary)) return primary;
    const legacy = path34.join(root, ...LEGACY_MCP_REL);
    return fs34.existsSync(legacy) ? legacy : primary;
  }
  async ensureConfigFile() {
    const root = this.getRoot();
    if (!root) return null;
    const dir = getMcpsDirPath(root);
    const full = getMcpConfigPath(root);
    const helloScript = path34.join(dir, "hello-server.mjs");
    await fs34.promises.mkdir(dir, { recursive: true });
    if (!fs34.existsSync(helloScript)) await fs34.promises.writeFile(helloScript, STARTER_HELLO_SERVER, "utf8");
    if (!fs34.existsSync(full)) await fs34.promises.writeFile(full, JSON.stringify(STARTER_MCP, null, 2) + "\n", "utf8");
    return full;
  }
  readConfig() {
    const root = this.getRoot();
    if (!root) return {};
    const full = this.resolveConfigPath(root);
    try {
      if (!fs34.existsSync(full)) return {};
      return JSON.parse(fs34.readFileSync(full, "utf8"));
    } catch (err) {
      logWarn("MCP", "Invalid mcp.json", err);
      return {};
    }
  }
  async refreshAll() {
    this.dispose();
    const root = this.getRoot();
    const servers = this.readConfig().mcpServers ?? {};
    const nextStatuses = [];
    for (const [name, srv] of Object.entries(servers)) {
      if (!srv || srv.disabled) continue;
      const transport = srv.url ? "http" : "stdio";
      const packId = `mcp:${name}`;
      try {
        const handle = srv.url ? await connectHttpMcp(srv) : await connectStdioMcp(srv, root ?? void 0);
        this.clients.set(name, handle);
        const [remoteTools, remotePrompts, remoteResources] = await Promise.all([
          handle.listTools(),
          handle.listPrompts?.() ?? Promise.resolve([]),
          handle.listResources?.() ?? Promise.resolve([])
        ]);
        this.prompts.set(name, remotePrompts);
        this.resources.set(name, remoteResources);
        const tools = remoteTools.map((rt) => {
          const readOnly = Boolean(rt.annotations?.readOnlyHint) || Boolean(srv.autoApprove);
          return {
            schema: {
              type: "function",
              function: { name: `mcp__${safeSlug(name)}__${safeSlug(rt.name)}`, description: `[MCP:${name}] ${rt.description || rt.name}`, parameters: rt.inputSchema || { type: "object", properties: {} } }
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
        nextStatuses.push({ name, transport, connected: true, toolCount: tools.length, promptCount: remotePrompts.length, resourceCount: remoteResources.length });
        logInfo("MCP", `Connected "${name}" (${tools.length} tools, ${remotePrompts.length} prompts, ${remoteResources.length} resources)`);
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
  listPrompts() {
    return Array.from(this.prompts.entries()).flatMap(([server, list]) => list.map((prompt) => ({ server, prompt })));
  }
  listResources() {
    return Array.from(this.resources.entries()).flatMap(([server, list]) => list.map((resource) => ({ server, resource })));
  }
  async getPrompt(server, name, args) {
    const client = this.clients.get(server);
    return client?.getPrompt ? client.getPrompt(name, args) : null;
  }
  async readResource(server, uri) {
    const client = this.clients.get(server);
    return client?.readResource ? client.readResource(uri) : null;
  }
  dispose() {
    for (const [name, client] of this.clients.entries()) {
      defaultToolRegistry.unregisterPack(`mcp:${name}`);
      client.dispose();
    }
    this.clients.clear();
    this.prompts.clear();
    this.resources.clear();
  }
};
var defaultMcpManager = new McpManager();

// src/extensions/skillsLoader.ts
var fs35 = __toESM(require("fs"));
var path35 = __toESM(require("path"));
init_workspaceRoot();
var STARTER_SKILLS = [
  {
    id: "clean-code",
    content: `---
name: clean-code
description: Enforce clear naming, modular separation, and zero comments or docstrings
triggers: clean, refactor, naming, review
---
Prefer descriptive variable, function, and class names with small single-responsibility modules. Never write comments or docstrings.
`
  },
  {
    id: "test-first",
    content: `---
name: test-first
description: Reproduce bugs or new behavior with a focused test before editing implementation
triggers: test, tests, bug, fix, regression
---
1. Locate or add a minimal unit test that reproduces the bug or specifies the new behavior.
2. Run the test command to confirm the failure or baseline before changing production code.
3. Apply the smallest clean fix, then re-run tests to verify everything passes.
`
  }
];
function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: raw.trim() };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.+)$/);
    if (kv) meta[kv[1].toLowerCase()] = kv[2].trim();
  }
  return { meta, body: m[2].trim() };
}
async function ensureStarterSkill() {
  const root = getActiveWorkspaceRootPath();
  if (!root) return null;
  let firstFile = null;
  for (const starter of STARTER_SKILLS) {
    const dir = path35.join(getSkillsDirPath(root), starter.id);
    const file = path35.join(dir, "SKILL.md");
    await fs35.promises.mkdir(dir, { recursive: true });
    if (!fs35.existsSync(file)) await fs35.promises.writeFile(file, starter.content, "utf8");
    if (!firstFile) firstFile = file;
  }
  return firstFile;
}
async function listSkills() {
  const root = getActiveWorkspaceRootPath();
  if (!root) return [];
  const skillsDir = getSkillsDirPath(root);
  if (!fs35.existsSync(skillsDir)) return [];
  const entries = await fs35.promises.readdir(skillsDir, { withFileTypes: true });
  const out = [];
  for (const ent of entries) {
    let id = ent.name;
    let filePath = "";
    if (ent.isDirectory()) {
      const candidate = path35.join(skillsDir, ent.name, "SKILL.md");
      if (fs35.existsSync(candidate)) filePath = candidate;
    } else if (ent.isFile() && ent.name.toLowerCase().endsWith(".md")) {
      id = ent.name.slice(0, -3);
      filePath = path35.join(skillsDir, ent.name);
    }
    if (!filePath) continue;
    try {
      const raw = await fs35.promises.readFile(filePath, "utf8");
      const { meta, body } = parseFrontmatter(raw);
      const triggers = (meta.triggers || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
      out.push({
        id: (meta.name || id).toLowerCase(),
        name: meta.name || id,
        description: meta.description || body.split("\n")[0]?.slice(0, 90) || id,
        triggers,
        body,
        filePath
      });
    } catch {
    }
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}
async function resolveSkillsForPrompt(text) {
  const skills = await listSkills();
  if (!skills.length) return "";
  const lower = text.toLowerCase();
  const explicitMatches = /* @__PURE__ */ new Set();
  for (const m of text.matchAll(/(?:^|\s)(?:\$|#skill:|\/skill\s+)([a-zA-Z0-9_-]+)/gi)) {
    explicitMatches.add(m[1].toLowerCase());
  }
  const matched = skills.filter((s) => {
    if (explicitMatches.has(s.id) || explicitMatches.has(s.name.toLowerCase())) return true;
    return s.triggers.some((t) => t.length >= 3 && new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(lower));
  }).slice(0, 3);
  if (!matched.length) return "";
  return matched.map((s) => `=== ACTIVE SKILL (${s.name}) ===
${s.body.slice(0, 2400)}`).join("\n\n");
}

// src/extensions/promptsLoader.ts
var fs36 = __toESM(require("fs"));
var path36 = __toESM(require("path"));
init_workspaceRoot();
var STARTER_PROMPT = `---
name: review
description: Review target file or diff for correctness, naming, and edge cases
---
Review {{input}} for correctness, edge cases, clear naming, and separation of concerns.
`;
function parseTemplate(id, raw, filePath) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { id, name: id, description: raw.split("\n")[0]?.slice(0, 90) || id, body: raw.trim(), filePath };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.+)$/);
    if (kv) meta[kv[1].toLowerCase()] = kv[2].trim();
  }
  const body = m[2].trim();
  return {
    id: id.toLowerCase(),
    name: meta.name || id,
    description: meta.description || body.split("\n")[0]?.slice(0, 90) || id,
    body,
    filePath
  };
}
async function ensureStarterPrompt() {
  const root = getActiveWorkspaceRootPath();
  if (!root) return null;
  const dir = getPromptsDirPath(root);
  const file = path36.join(dir, "review.md");
  await fs36.promises.mkdir(dir, { recursive: true });
  if (!fs36.existsSync(file)) await fs36.promises.writeFile(file, STARTER_PROMPT, "utf8");
  return file;
}
async function listPromptTemplates() {
  const root = getActiveWorkspaceRootPath();
  if (!root) return [];
  const dir = getPromptsDirPath(root);
  if (!fs36.existsSync(dir)) return [];
  const entries = await fs36.promises.readdir(dir, { withFileTypes: true });
  const out = [];
  for (const ent of entries) {
    if (!ent.isFile() || !ent.name.toLowerCase().endsWith(".md")) continue;
    const id = ent.name.slice(0, -3);
    const full = path36.join(dir, ent.name);
    try {
      const raw = await fs36.promises.readFile(full, "utf8");
      out.push(parseTemplate(id, raw, full));
    } catch {
    }
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}
async function tryExpandPromptTemplate(text) {
  const trimmed = text.trim();
  const match = trimmed.match(/^(?:\/|@prompt:)([a-zA-Z0-9_-]+)(?:\s+([\s\S]*))?$/);
  if (!match) return { expanded: text };
  const target = match[1].toLowerCase();
  const arg = (match[2] || "").trim();
  const templates = await listPromptTemplates();
  const found = templates.find((t) => t.id === target || t.name.toLowerCase() === target);
  if (!found) return { expanded: text };
  const expanded = found.body.includes("{{input}}") || found.body.includes("{{arg}}") ? found.body.replace(/\{\{(?:input|arg)\}\}/g, arg || "the current task") : arg ? `${found.body}

${arg}` : found.body;
  return { expanded, templateName: found.name };
}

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
  ["project_index", async (host) => {
    await host.runProjectIndex();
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
      const cfgPath = await defaultMcpManager.ensureConfigFile();
      if (cfgPath) await vscode19.window.showTextDocument(await vscode19.workspace.openTextDocument(vscode19.Uri.file(cfgPath)), { preview: false });
      return;
    }
    const statuses = sub === "reload" ? await defaultMcpManager.refreshAll() : defaultMcpManager.listStatus();
    if (statuses.length === 0) {
      host.post({ type: "info", message: "No active MCP servers. Run `/mcp init` to create `.studio_companion/extensions/mcps/mcp.json`, then `/mcp reload`." });
      return;
    }
    const lines = statuses.map((s) => s.connected ? `- **${s.name}** (${s.transport}): ${s.toolCount} tool(s), ${s.promptCount ?? 0} prompt(s), ${s.resourceCount ?? 0} resource(s)` : `- **${s.name}** (${s.transport}): failed (${s.error})`);
    host.post({ type: "info", message: `MCP Servers:
${lines.join("\n")}` });
  }],
  ["skills", async (host, arg) => {
    if (arg.trim().toLowerCase() === "init") {
      const file = await ensureStarterSkill();
      if (file) await vscode19.window.showTextDocument(await vscode19.workspace.openTextDocument(vscode19.Uri.file(file)), { preview: false });
      return;
    }
    const all = await listSkills();
    if (!all.length) {
      host.post({ type: "info", message: "No skills in `.studio_companion/extensions/skills/`. Run `/skills init` to create a starter `SKILL.md`." });
      return;
    }
    host.post({ type: "info", message: `Skills:
${all.map((s) => `- **${s.name}** (\`$${s.id}\`): ${s.description}`).join("\n")}` });
  }],
  ["prompts", async (host, arg) => {
    if (arg.trim().toLowerCase() === "init") {
      const file = await ensureStarterPrompt();
      if (file) await vscode19.window.showTextDocument(await vscode19.workspace.openTextDocument(vscode19.Uri.file(file)), { preview: false });
      return;
    }
    const all = await listPromptTemplates();
    if (!all.length) {
      host.post({ type: "info", message: "No prompt templates in `.studio_companion/extensions/prompts/`. Run `/prompts init` to create one." });
      return;
    }
    host.post({ type: "info", message: `Prompt Templates:
${all.map((p) => `- \`/${p.id}\`: ${p.description}`).join("\n")}` });
  }],
  ["refresh_personas", async (host) => {
    const n = await refreshStarterPersonas();
    host.post({ type: "info", message: n ? `Refreshed ${n} starter persona(s) in .studio_companion/config/personas/.` : "Open a workspace folder first." });
  }],
  ["ruleset", async () => {
    const rulesPath = await ensureRulesetFile();
    if (rulesPath) await vscode19.window.showTextDocument(await vscode19.workspace.openTextDocument(vscode19.Uri.file(rulesPath)), { preview: false });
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
var fs37 = __toESM(require("fs"));
var path37 = __toESM(require("path"));
init_workspaceRoot();
var HARNESS_REL = [".studio_companion", "scratch_pad", "harness"];
function getHarnessDirPath() {
  const root = getActiveWorkspaceRootPath();
  return root ? path37.join(root, ...HARNESS_REL) : null;
}
async function ensureHarnessDir() {
  const dir = getHarnessDirPath();
  if (!dir) throw new Error("Open a workspace folder to use Harness Mode.");
  await fs37.promises.mkdir(dir, { recursive: true });
  return dir;
}
async function writeHarnessFile(file, content) {
  const dir = await ensureHarnessDir();
  await fs37.promises.writeFile(path37.join(dir, file), content.trim() + "\n", "utf8");
}
async function readHarnessFile(file) {
  const dir = getHarnessDirPath();
  if (!dir) return "";
  const full = path37.join(dir, file);
  try {
    return fs37.existsSync(full) ? await fs37.promises.readFile(full, "utf8") : "";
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
  const full = path37.join(dir, "checkpoint.json");
  try {
    if (!fs37.existsSync(full)) return null;
    const parsed = JSON.parse(await fs37.promises.readFile(full, "utf8"));
    return parsed?.requestText && parsed?.stage ? parsed : null;
  } catch {
    return null;
  }
}
async function writeHarnessCheckpoint(cp) {
  const dir = await ensureHarnessDir();
  await fs37.promises.writeFile(path37.join(dir, "checkpoint.json"), JSON.stringify(cp, null, 2) + "\n", "utf8");
}
function isContinueCommand(text) {
  return /^(?:\/continue|continue|resume|proceed|keep\s+going|pick\s+up|carry\s+on)(?:\s+(?:please|from\s+where.*|harness|pipeline|task|it))?[!.]*$/i.test(text.trim());
}
async function clearHarnessFiles() {
  const dir = getHarnessDirPath();
  if (!dir || !fs37.existsSync(dir)) return;
  const files = ["00_request.md", "01_prd.md", "02_qa_plan.md", "03_architecture.md", "03_contracts.md", "03_segments.md", "04_dev_receipts.md", "05_qa_report.md", "checkpoint.json"];
  for (const f of files) {
    try {
      await fs37.promises.unlink(path37.join(dir, f));
    } catch {
    }
  }
}
function normalizeDevTicket(raw, idx) {
  const targetFiles = Array.isArray(raw.targetFiles) ? raw.targetFiles.map(String).filter(Boolean) : [];
  const title = String(raw.title || `Dev Ticket ${idx + 1}`).trim();
  let personaId = String(raw.personaId || "").trim().replace(/^#/, "");
  if (!personaId) {
    const hint = `${title} ${targetFiles.join(" ")}`;
    personaId = /(?:\.py\b|backend|fastapi|flask|django|python)/i.test(hint) ? "backend_python" : "frontend_ts";
  }
  return { personaId, title, targetFiles, command: raw.command };
}
function parseHarnessDevTickets(contractsOrArch) {
  const jsonMatch = contractsOrArch.match(/```json\s*([\s\S]*?)```/i);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1]);
      if (Array.isArray(parsed.dev_tickets) && parsed.dev_tickets.length > 0) {
        return parsed.dev_tickets.slice(0, 8).map((t, i) => normalizeDevTicket(t, i));
      }
    } catch {
    }
  }
  const tickets = [];
  const lineRe = /^[-*]\s+\[([^\]]+)\]\s+(.+)$/gm;
  let m;
  while ((m = lineRe.exec(contractsOrArch)) !== null && tickets.length < 8) {
    tickets.push(normalizeDevTicket({ personaId: m[1], title: m[2], targetFiles: [] }, tickets.length));
  }
  return tickets.length > 0 ? tickets : [{ personaId: "frontend_ts", title: "Implement approved architecture and contracts", targetFiles: [] }];
}
function didTesterReportFailure(testOut) {
  const trimmed = testOut.trim();
  if (!trimmed) return false;
  if (/^RESULT:\s*PASS\b/im.test(trimmed)) return false;
  if (/^RESULT:\s*FAIL\b/im.test(trimmed)) return true;
  const cleaned = trimmed.replace(/\b(?:0|no|zero|without)\s+(?:tests?\s+)?(?:fail(?:ed|ures?)?|errors?)\b/gi, "").replace(/\berror[-_\s]+handling\b/gi, "");
  return /\b(?:[1-9]\d*\s+failed|assertionerror|traceback|syntaxerror|importerror|modulenotfounderror|tests?\s+failed|command\s+failed|failed\s+to\b|did\s+not\s+pass)\b/i.test(cleaned) || /^\s*(?:FAIL|ERROR)\b/m.test(cleaned);
}
function parseHarnessTesterIds(qaPlan) {
  const found = [];
  if (/playwright|e2e/i.test(qaPlan)) found.push("playwright_tester");
  if (/cucumber|gherkin|bdd/i.test(qaPlan)) found.push("cucumber_tester");
  if (found.length === 0 || /unit/i.test(qaPlan)) found.unshift("unit_tester");
  return Array.from(new Set(found));
}

// src/pipelines/pipelineRunner.ts
init_contextConfigTypes();
init_runtimeHost();
var fs38 = __toESM(require("fs"));
var path38 = __toESM(require("path"));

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
  const dir = getPipelinesDirPath();
  if (!dir) return null;
  const p = path38.join(dir, ".checkpoint.json");
  try {
    return fs38.existsSync(p) ? JSON.parse(await fs38.promises.readFile(p, "utf8")) : null;
  } catch {
    return null;
  }
}
async function writePipelineCheckpoint(cp) {
  const dir = getPipelinesDirPath();
  if (!dir) return;
  await fs38.promises.mkdir(dir, { recursive: true });
  await fs38.promises.writeFile(path38.join(dir, ".checkpoint.json"), JSON.stringify(cp, null, 2) + "\n", "utf8");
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
var findStageByState = (p, state) => p.stages.findIndex((s) => (s.state || s.id.toUpperCase()) === state);
function hasStageFailure(output) {
  const t = output.trim();
  return Boolean(t && /\b(fail|failed|error|assertionerror|blocked by)\b/i.test(t) && !/\b0 failed\b/i.test(t));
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
  const initIdx = pipeline.stateMachine?.initialState ? Math.max(0, findStageByState(pipeline, pipeline.stateMachine.initialState)) : 0;
  let stageIdx = resuming && existing ? existing.stageIdx : initIdx;
  let retries = 0;
  let gateFeedback = "";
  const visits = /* @__PURE__ */ new Map();
  if (resuming) host.post({ type: "info", message: `Resuming **${pipeline.name}** from stage ${stageIdx + 1}/${pipeline.stages.length} (${pipeline.stages[stageIdx]?.name}).` });
  while (stageIdx < pipeline.stages.length && !host.signal.aborted) {
    const stage = pipeline.stages[stageIdx];
    const stateName = stage.state || stage.id.toUpperCase();
    visits.set(stateName, (visits.get(stateName) ?? 0) + 1);
    await writePipelineCheckpoint({ pipelineId: pipeline.id, requestText, stageIdx, prevOutput, done: false, updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
    const persona = await buildStagePersona(stage);
    const stageMode = stage.sandbox?.readOnly ? "readonly" : "manual";
    const stageModel = persona?.model || (stage.modelTier === "fast" && host.fastModelId ? host.fastModelId : host.modelId);
    const phaseLabel = `${pipeline.name} \xB7 ${stateName}`;
    const batcher = createStreamBatcher(host.post, resolveClampedInt(null, getRuntimeHost().getSetting("streamBatchIntervalMs"), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250));
    let lastText = "";
    host.post({ type: "expressProgress", taskIndex: stageIdx, totalTasks: pipeline.stages.length, title: `${pipeline.name} [${stateName}]: ${stage.name}${stage.persona ? ` (#${stage.persona})` : ""}`, attempt: retries + 1 });
    host.post({ type: "info", message: `**[${stateName}] ${stage.name}** (${stageIdx + 1}/${pipeline.stages.length})${stage.persona ? ` \xB7 #${stage.persona}` : ""}: Running...` });
    const callbacks = {
      onStatus: (s) => host.post({ type: "agentStatus", status: `[${phaseLabel}] ${s}`, phase: stateName }),
      onReasoning: (d) => batcher.pushReasoning(d),
      onToken: (d) => batcher.pushToken(d),
      onAssistantTurnEnd: (c) => {
        batcher.flush();
        if (c.trim()) lastText = c.trim();
        host.post({ type: "assistantTurnEnd" });
      },
      onToolStart: (c, req, diff, reason, esc) => {
        batcher.flush();
        host.post({ type: "agentStatus", status: `[${phaseLabel}] Calling ${c.function.name}...`, phase: stateName });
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
    const tr = pipeline.stateMachine?.transitions?.[stateName];
    const targetState = failed ? tr?.onFailure : tr?.onSuccess;
    if (targetState === "DONE") {
      prevOutput = lastText;
      break;
    }
    if (targetState && (!tr?.maxVisits || (visits.get(targetState) ?? 0) < tr.maxVisits)) {
      const nextIdx = findStageByState(pipeline, targetState);
      if (nextIdx >= 0) {
        prevOutput = lastText;
        retries = 0;
        stageIdx = nextIdx;
        continue;
      }
    }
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
  await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
  void appendWorkLog({ phase: "PIPELINE", action: `Completed pipeline "${pipeline.name}" (${pipeline.stages.length} stage(s)).`, detail: `Pipeline ID: ${pipeline.id} \xB7 Outcome: Done` });
  host.post({ type: "info", message: `Pipeline "${pipeline.name}" finished (${pipeline.stages.length} stage(s)).` });
}

// src/engine/modes/auto/taskLedger.ts
init_runtimeHost();
var fs39 = __toESM(require("fs"));
var path39 = __toESM(require("path"));
function getLedgerPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path39.join(root, ".studio_companion", "scratch_pad", "auto_ledger.json") : null;
}
async function readAutoLedger() {
  const p = getLedgerPath();
  if (!p || !fs39.existsSync(p)) return null;
  try {
    const raw = await fs39.promises.readFile(p, "utf8");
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
  await fs39.promises.mkdir(path39.dirname(p), { recursive: true });
  await fs39.promises.writeFile(p, JSON.stringify(ledger, null, 2), "utf8");
}
async function clearAutoLedger() {
  const p = getLedgerPath();
  if (!p || !fs39.existsSync(p)) return;
  await fs39.promises.unlink(p).catch(() => void 0);
}
function reconcileLedgerWithDisk(ledger, root) {
  const completed = new Set(ledger.completedFiles);
  for (const step of ledger.steps) {
    if (step.action === "create" && step.targetPath) {
      const full = path39.join(root, step.targetPath);
      if (fs39.existsSync(full) && fs39.statSync(full).size > 0) {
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

// src/engine/modes/probe/probeLedger.ts
var fs40 = __toESM(require("fs"));
var path40 = __toESM(require("path"));
init_runtimeHost();
function getProbeLedgerPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path40.join(root, ".studio_companion", "scratch_pad", "probe_ledger.json") : null;
}
async function readProbeLedger() {
  const p = getProbeLedgerPath();
  if (!p || !fs40.existsSync(p)) return null;
  try {
    return JSON.parse(await fs40.promises.readFile(p, "utf8"));
  } catch {
    return null;
  }
}
async function writeProbeLedger(ledger) {
  const p = getProbeLedgerPath();
  if (!p) return;
  ledger.updatedAt = Date.now();
  await fs40.promises.mkdir(path40.dirname(p), { recursive: true });
  await fs40.promises.writeFile(p, JSON.stringify(ledger, null, 2), "utf8");
}
async function clearProbeLedger() {
  const p = getProbeLedgerPath();
  if (!p || !fs40.existsSync(p)) return;
  try {
    await fs40.promises.unlink(p);
  } catch {
  }
}
function formatProbeHistory(entries) {
  if (!entries.length) return "No prior probes yet.";
  return entries.slice(-4).map((e) => `#${e.iteration} [${e.outcome.toUpperCase()}] Problem: ${e.problem} | Prediction: ${e.prediction} | Evidence: ${e.evidence.slice(0, 180)}`).join("\n");
}

// src/infra/storage/stateStore.ts
var WorkspaceCheckpointStore = class {
  async getActiveCheckpoint() {
    const hCp = await readHarnessCheckpoint();
    if (hCp && hCp.stage !== "done") return { kind: "harness", checkpoint: hCp };
    const pCp = await readPipelineCheckpoint();
    if (pCp && !pCp.done) return { kind: "pipeline", checkpoint: pCp };
    const prCp = await readProbeLedger();
    if (prCp && prCp.phase !== "DONE") return { kind: "probe", checkpoint: prCp };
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
  async dispatch(input) {
    for (const r of this.runners) {
      if (!r.canHandle(input)) continue;
      const res = await r.run(input);
      if (res !== false) return true;
    }
    return false;
  }
  async dispatchResume(checkpointKind, input) {
    for (const r of this.runners) {
      if (!r.canResume?.(checkpointKind) || !r.resume) continue;
      const res = await r.resume(input);
      if (res !== false) return true;
    }
    return false;
  }
  listIds() {
    return this.runners.map((r) => r.id);
  }
  describeModes() {
    return this.runners.map((r) => ({ id: r.id, phases: r.phases ?? [] }));
  }
};
var defaultModeRegistry = new ModeRegistry();

// src/ui/runners/autoHost.ts
var vscode20 = __toESM(require("vscode"));

// src/engine/modes/auto/autoStateMachine.ts
var fs43 = __toESM(require("fs"));
var path43 = __toESM(require("path"));

// src/engine/modes/auto/autoVerify.ts
var fs41 = __toESM(require("fs"));
var path41 = __toESM(require("path"));
function isMissingRunnerOutput(output) {
  return /Tool error: Command failed \(exit 127\)|command not found|No module named ['"]?pytest['"]?/i.test(output);
}
function buildPytestFallbackCommand(cmd, root) {
  const trimmed = cmd.trim();
  if (!/^pytest(?:\s|$)/i.test(trimmed)) return null;
  const rest = trimmed.slice(6).trim();
  const suffix = rest ? ` ${rest}` : "";
  if (fs41.existsSync(path41.join(root, "uv.lock"))) return `uv run pytest${suffix}`;
  return `python3 -m pytest${suffix}`;
}
async function runAutoVerifyCommand(cmd, root) {
  let effectiveCmd = cmd;
  let output = await runStreamingTerminal(`auto_verify_${Date.now()}`, effectiveCmd, root, void 0, 6e4);
  if (/^Tool error:/i.test(output) && isMissingRunnerOutput(output)) {
    const fallback = buildPytestFallbackCommand(effectiveCmd, root);
    if (fallback) {
      effectiveCmd = fallback;
      output = await runStreamingTerminal(`auto_verify_${Date.now()}_fb`, effectiveCmd, root, void 0, 6e4);
    }
  }
  const missingRunner = /^Tool error:/i.test(output) && isMissingRunnerOutput(output);
  return { output, effectiveCmd, missingRunner };
}

// src/engine/modes/auto/workspaceIndex.ts
var fs42 = __toESM(require("fs"));
var path42 = __toESM(require("path"));
async function buildWorkspaceIndex(root, goal) {
  let workspaceFiles = [];
  try {
    const found = await findWorkspaceFiles("**/*", 300);
    workspaceFiles = found.filter((p) => !isSensitiveFilePath(p)).sort();
  } catch {
    workspaceFiles = [];
  }
  const runner = detectRunnerInDir(root);
  const manifestParts = [];
  const hasUv = fs42.existsSync(path42.join(root, "uv.lock"));
  const hasVenv = fs42.existsSync(path42.join(root, ".venv")) || fs42.existsSync(path42.join(root, "venv"));
  if (hasUv || hasVenv) {
    manifestParts.push(`Python Env: ${hasUv ? "uv (uv.lock) + " : ""}${hasVenv ? ".venv" : "managed"} (run_terminal auto-activates .venv)`);
  }
  for (const mf of ["pyproject.toml", "package.json", "Cargo.toml", "go.mod"]) {
    const full = path42.join(root, mf);
    if (fs42.existsSync(full)) {
      try {
        manifestParts.push(`--- ${mf} ---
${fs42.readFileSync(full, "utf8").slice(0, 1500)}`);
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
      const full = path42.join(root, f);
      const stat = fs42.statSync(full);
      if (stat.isDirectory() || stat.size > 40 * 1024) continue;
      const content = fs42.readFileSync(full, "utf8").slice(0, 2200);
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
init_fileLimitGuard();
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
      const full = path43.join(root, rel);
      if (fs43.existsSync(full) && !fs43.statSync(full).isDirectory()) out[rel] = fs43.readFileSync(full, "utf8").slice(0, 3500);
    } catch {
    }
  }
  return out;
}
async function runAutoStateMachine(host, goal, resumeLedger) {
  const { client, modelId, root, signal } = host;
  const setStatus = (status, phase) => host.post({ type: "agentStatus", status, phase });
  const postInfo = (message) => host.post({ type: "info", message });
  const maxLines = getEffectiveMaxFileLines();
  setStatus("Indexing workspace & environment...", "INDEX");
  const idx = await withSpan("auto.index", { root }, () => buildWorkspaceIndex(root, goal));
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
      'Return ONLY valid JSON: {"files_to_read":["..."],"test_command":"...or null","steps":[{"title":"...","action":"create|edit|command","targetPath":"...","description":"..."}]} (max 4 steps, strictly ONE single feature only).'
    ].filter(Boolean).join("\n\n");
    const rawPlan = await withSpan("auto.plan", { model: modelId }, () => client.completeOnce(modelId, [{ role: "system", content: `You are a precise software architect. Plan ONE small feature at a time (ignore unrelated features) with modular files under ${maxLines} lines. Output ONLY valid JSON matching the requested schema.` }, { role: "user", content: planPrompt }], signal, 0.1));
    const parsed = parseJsonBlock(rawPlan);
    if (!parsed?.steps || parsed.steps.length === 0) {
      logWarn("AutoSM", "PLAN returned no valid steps, falling back to agent loop");
      return { handled: false, touchedFiles: [], summary: "" };
    }
    const filesToRead = (parsed.files_to_read || []).filter((f) => validFiles.has(f));
    readMap = { ...readMap, ...readFilesMap(root, filesToRead, validFiles) };
    const steps = parsed.steps.slice(0, 4).map((s, i) => ({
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
    const existingTarget = step.targetPath && fs43.existsSync(path43.join(root, step.targetPath)) ? fs43.readFileSync(path43.join(root, step.targetPath), "utf8").slice(0, 4500) : "";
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
    const rawCode = await withSpan("auto.execute", { step: i + 1, action: step.action, target: step.targetPath }, () => client.completeOnce(modelId, [{ role: "system", content: `You are an expert software engineer. Keep the file under ${maxLines} lines with clear naming and ZERO comments or docstrings (no //, #, /* */, triple-quoted docstrings, or JSDoc). Output ONLY the complete file source code.` }, { role: "user", content: codePrompt }], signal, 0.1));
    const code = stripThinkAndFences(rawCode);
    if (code && step.targetPath) {
      const snap = await captureSnapshot("create_file", { path: step.targetPath });
      if (snap) snapshots.push(snap);
      const res = await executeTool("create_file", { path: step.targetPath, content: code, overwrite: true });
      if (!/^(Tool error:|Blocked:)/i.test(res.output)) {
        step.status = "done";
        if (snap) await host.recordSnapshots([snap]);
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
    const vr = await withSpan("auto.verify", { cmd: ledger.testCommand }, () => runAutoVerifyCommand(ledger.testCommand, root));
    ledger.testCommand = vr.effectiveCmd;
    const vOut = vr.output;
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
    if (vr.missingRunner) {
      ledger.phase = "DONE";
      await clearAutoLedger();
      if (snapshots.length > 0) await host.recordSnapshots(snapshots);
      const msg = `\u26A0\uFE0F Test runner not found (\`${ledger.testCommand}\`). Files were created, but verification was skipped:
${vOut.slice(0, 500)}`;
      host.post({ type: "error", message: msg });
      return { handled: true, touchedFiles: Array.from(touched), summary: msg };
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
    const fixRaw = await withSpan("auto.fix", { attempt: ledger.fixAttempts }, () => client.completeOnce(modelId, [{ role: "system", content: `Fix the failing tests while keeping the file under ${maxLines} lines. Return ONLY JSON: {"targetPath":"...","content":"full updated file content"}.` }, { role: "user", content: `${formatLedgerAwareness(ledger)}

Files:
${Object.entries(readMap).map(([k, v]) => `--- ${k} ---
${v}`).join("\n\n")}` }], signal, 0.1));
    const fix = parseJsonBlock(fixRaw);
    if (!fix?.targetPath || !fix?.content) {
      ledger.phase = "BLOCKED";
      await writeAutoLedger(ledger);
      break;
    }
    const snap = await captureSnapshot("create_file", { path: fix.targetPath });
    if (snap) snapshots.push(snap);
    await executeTool("create_file", { path: fix.targetPath, content: stripThinkAndFences(fix.content), overwrite: true });
    if (snap) await host.recordSnapshots([snap]);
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
async function runAutoTurn(ctx, modelId, text, resumeLedger, extraContext = "") {
  const root = vscode20.workspace.workspaceFolders?.[0]?.uri.fsPath;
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
    const fullGoal = extraContext ? `${text}

${extraContext}` : text;
    const res = await runAutoStateMachine(
      {
        client: ctx.client,
        modelId,
        root,
        signal: ac.signal,
        post: postWithHistory,
        recordSnapshots: (snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, "auto")
      },
      fullGoal,
      resumeLedger
    );
    if (!res.handled) {
      ctx.sessionCtrl.uiMessages.pop();
      return false;
    }
    await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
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

// src/engine/modes/harness/harnessRunner.ts
init_contextConfigTypes();
init_runtimeHost();
init_scratchpad();
init_logger();

// src/engine/modes/harness/harnessPrompts.ts
init_fileLimitGuard();
function buildPmPrompt(requestText, feedback, extraContext = "") {
  return [
    "You are #product_manager in Harness Mode.",
    "Expand ONLY the User Request below into a complete, unambiguous PRD saved to `.studio_companion/scratch_pad/harness/01_prd.md`.",
    "Include: Goal, User Stories, Functional Requirements, Edge Cases, Explicit Assumptions, and Acceptance Criteria.",
    "You have NO access to source code\u2014focus purely on requirements. Do NOT let background workspace context override what the user asked for.",
    `User Request:
${requestText}`,
    extraContext ? `Workspace & Conversation Context (background only \u2014 do NOT override User Request):
${extraContext.slice(0, 2200)}` : "",
    feedback ? `User Feedback on Previous Draft:
${feedback}` : ""
  ].filter(Boolean).join("\n\n");
}
function buildQaPlanPrompt(prdText) {
  return [
    "You are #qa_manager in Harness Mode.",
    "Design a concise QA test strategy & acceptance matrix BEFORE any code is written (keep `02_qa_plan.md` compact, ~2-4 KB, so tester context stays small).",
    "Write it to `.studio_companion/scratch_pad/harness/02_qa_plan.md`.",
    'Specify which specialist testers are required (`unit_tester`, `playwright_tester`, `cucumber_tester`) and ONLY concrete, code-testable scenarios (endpoints, functions, error codes, UI flows)\u2014NEVER meta-process items like "completion check", "test execution command", or "test output clarity".',
    `Approved PRD (01_prd.md):
${prdText}`
  ].join("\n\n");
}
function buildArchitectPrompt(prdText, qaPlanText, projectIndex) {
  return [
    "You are #architect in Harness Mode.",
    "Read `.studio_companion/scratch_pad/project_pad/_index.md` (and relevant directory pads if needed) to understand existing code.",
    "Write `.studio_companion/scratch_pad/harness/03_architecture.md` AND `.studio_companion/scratch_pad/harness/03_contracts.md`.",
    `Provide an overall living architecture in \`03_architecture.md\` including \`\`\`mermaid diagrams (component/flow) and be willing to adjust it if implementation discoveries require changes. In \`03_contracts.md\`, keep every code file under ${getEffectiveMaxFileLines()} lines, lock exact module/import paths, exported symbol names, and API/type signatures (so testers can import real code directly), and include a \`\`\`json block with \`dev_tickets\`: \`[{"personaId":"backend_python|frontend_ts","title":"...","targetFiles":["..."]}]\`.`,
    projectIndex ? `Project Pad Index:
${projectIndex.slice(0, 1800)}` : "",
    `Approved PRD:
${prdText.slice(0, 2e3)}`,
    `QA Plan:
${qaPlanText.slice(0, 1600)}`
  ].filter(Boolean).join("\n\n");
}
function buildQaSegmentPrompt(prdText, qaPlanText, archText, contractsText, humanGuidance = "") {
  return [
    "You are #qa_manager in Harness Mode.",
    "Apply the One-Feature Rule: find the SMALLEST logical part that should work first, then order small incremental segments to evolve the feature step-by-step (never one-shot full software).",
    "Write `.studio_companion/scratch_pad/harness/03_segments.md` containing a ```json block:",
    '`{"confused":false,"question":"","options":[],"segments":[{"id":"seg_1","title":"Smallest working slice","personaId":"backend_python|frontend_ts","testerId":"unit_tester|playwright_tester|cucumber_tester","targetFiles":["..."],"acceptance":"...","testFocus":"..."}]}`',
    'If requirements or ordering are ambiguous/confusing, set `"confused":true` with a clear `"question"` and 2-4 `"options"` so the human can decide which segment comes first.',
    humanGuidance ? `Human Decision:
${humanGuidance}` : "",
    `PRD:
${prdText.slice(0, 1400)}`,
    `QA Plan:
${qaPlanText.slice(0, 1200)}`,
    `Architecture:
${archText.slice(0, 1400)}`,
    `Contracts:
${contractsText.slice(0, 1400)}`
  ].filter(Boolean).join("\n\n");
}
function buildDevTicketPrompt(ticket, prdText, archText, contractsText, fixNote) {
  return [
    `Execute ONLY this small segment/ticket as #${ticket.personaId} (One-Feature Rule \u2014 do not touch unrelated files):`,
    `Segment/Ticket: ${ticket.title}`,
    ticket.targetFiles.length ? `Target Files: ${ticket.targetFiles.join(", ")}` : "",
    `Architecture & contracts live at \`.studio_companion/scratch_pad/harness/03_architecture.md\` and \`.studio_companion/scratch_pad/harness/03_contracts.md\`. Keep every code file under ${getEffectiveMaxFileLines()} lines with clear naming and ZERO comments or docstrings (no //, #, /* */, triple-quoted docstrings, or JSDoc).`,
    "Code Flow & Separation of Concerns: Keep each function short (~15-25 lines) at one level of abstraction \u2014keep the happy path unindented using early-return guard clauses (no `else` after `return`/`raise`), extract inner branches/loops into named helpers, and never dump validation, I/O, and error mapping into one method. Every function/class name must match what a reader expects\u2014no hidden side effects or clever tricks.",
    "If implementation reveals a flaw or constraint in `03_architecture.md`, report `ARCH_ADJUSTMENT_NEEDED: <reason>` so Architect can adjust.",
    `PRD Summary:
${prdText.slice(0, 1200)}`,
    `Architecture:
${archText.slice(0, 1800)}`,
    `Contracts:
${contractsText.slice(0, 1800)}`,
    fixNote ? `QA/Test Feedback to Iterate On:
${fixNote}` : ""
  ].filter(Boolean).join("\n\n");
}
function buildTesterPrompt(testerId, prdText, qaPlanText, contractsText = "", segment, runOnly = false) {
  const segScope = segment ? `CURRENT SEGMENT ONLY (${segment.id}: ${segment.title}):
- Acceptance: ${segment.acceptance}
- Test Focus: ${segment.testFocus}
Write/run small incremental tests ONLY for this segment\u2014do NOT write full-software tests in one shot.` : "Write tests in the project test directory (e.g. `tests/` or `backend/tests/`).";
  return [
    `You are #${testerId} under #qa_manager.`,
    segScope,
    runOnly ? "Run the segment tests now via `run_tests` (or `run_terminal`) and verify whether the implementation passes." : "Write focused, short tests (one behavior per test, clear Arrange-Act-Assert flow, scenario-based test names, small setup helpers\u2014no giant tests or clever abstractions) in the test directory (NEVER inside `.studio_companion/`). Every test MUST import and call real project symbols/endpoints from `03_contracts.md` (NEVER assert on hardcoded local variables or fake flows). Do NOT inspect application source code.",
    "End your final response with `RESULT: PASS` or `RESULT: FAIL` and exact failing assertions if any.",
    `PRD:
${prdText.slice(0, 1200)}`,
    `QA Plan:
${qaPlanText.slice(0, 1200)}`,
    contractsText ? `Contracts (03_contracts.md):
${contractsText.slice(0, 1400)}` : ""
  ].filter(Boolean).join("\n\n");
}
function buildSegmentRescuePrompt(seg, failureOut, prdText, archText) {
  return [
    "You are #architect collaborating with #qa_manager after a failed segment was rolled back.",
    `Failed Segment: ${seg.id} \u2014 ${seg.title} (files: ${seg.targetFiles.join(", ") || "unspecified"})`,
    `Failure Output:
${failureOut.slice(0, 1400)}`,
    "1. Review what was discovered and adjust `.studio_companion/scratch_pad/harness/03_architecture.md` (updating its Mermaid diagrams if structure changes) or `03_contracts.md` if the architecture needs adaptation.",
    "2. Provide concrete, minimal guidance for Dev & Tester to pass this segment cleanly on retry, OR explain clearly why it cannot proceed without human input.",
    `PRD:
${prdText.slice(0, 1e3)}`,
    `Current Architecture:
${archText.slice(0, 1400)}`
  ].join("\n\n");
}

// src/engine/modes/harness/harnessSegments.ts
function normalizePersona(rawId, hint) {
  const cleaned = String(rawId || "").trim().replace(/^#/, "");
  if (cleaned) return cleaned;
  return /(?:\.py\b|backend|fastapi|flask|django|python)/i.test(hint) ? "backend_python" : "frontend_ts";
}
function normalizeTester(rawId, fallbackTester) {
  const cleaned = String(rawId || "").trim().replace(/^#/, "");
  if (/playwright|e2e/i.test(cleaned)) return "playwright_tester";
  if (/cucumber|gherkin|bdd/i.test(cleaned)) return "cucumber_tester";
  if (cleaned) return cleaned;
  return fallbackTester || "unit_tester";
}
function parseHarnessSegments(rawSegmentsDoc, fallbackTickets, defaultTester = "unit_tester") {
  const jsonMatch = rawSegmentsDoc.match(/```json\s*([\s\S]*?)```/i) || rawSegmentsDoc.match(/\{[\s\S]*"segments"[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1] || jsonMatch[0]);
      const options = Array.isArray(parsed.options) ? parsed.options.map((x) => String(x).trim()).filter(Boolean).slice(0, 4) : [];
      const segments = Array.isArray(parsed.segments) ? parsed.segments.slice(0, 8).map((s, idx) => {
        const targetFiles = Array.isArray(s.targetFiles) ? s.targetFiles.map(String).filter(Boolean) : [];
        const title = String(s.title || `Segment ${idx + 1}`).trim();
        return {
          id: String(s.id || `seg_${idx + 1}`),
          title,
          personaId: normalizePersona(s.personaId, `${title} ${targetFiles.join(" ")}`),
          testerId: normalizeTester(s.testerId, defaultTester),
          targetFiles,
          acceptance: String(s.acceptance || title).trim(),
          testFocus: String(s.testFocus || `Verify ${title}`).trim()
        };
      }) : [];
      if (segments.length > 0 || parsed.confused) {
        return {
          segments,
          confused: Boolean(parsed.confused),
          question: String(parsed.question || "").trim(),
          options
        };
      }
    } catch {
    }
  }
  return {
    segments: fallbackTickets.map((t, idx) => ({
      id: `seg_${idx + 1}`,
      title: t.title,
      personaId: t.personaId,
      testerId: defaultTester,
      targetFiles: t.targetFiles,
      acceptance: t.title,
      testFocus: `Incremental tests for ${t.title}`
    })),
    confused: false,
    question: "",
    options: []
  };
}

// src/engine/modes/harness/harnessSegmentLoop.ts
init_scratchpad();
async function runSingleSegmentAttempt(deps, seg, idx, total, prdText, qaPlanText, archText, contractsText, extraGuidance = "") {
  const segSnapshots = [];
  const trackSnaps = (snaps) => {
    segSnapshots.push(...snaps);
  };
  deps.emitStage(4, `Tester (#${seg.testerId}) \xB7 Segment ${idx + 1}/${total}`, `Writing incremental tests for: ${seg.title}`);
  await deps.runStage(
    seg.testerId,
    buildTesterPrompt(seg.testerId, prdText, qaPlanText, contractsText, seg, false),
    `Test ${idx + 1}/${total} \xB7 #${seg.testerId}`,
    trackSnaps
  );
  if (deps.signal.aborted) return { passed: false, lastFailure: "Aborted", snapshots: segSnapshots };
  let lastFailure = "";
  for (let iter = 1; iter <= 2 && !deps.signal.aborted; iter++) {
    deps.emitStage(4, `Dev (#${seg.personaId}) \xB7 Segment ${idx + 1}/${total}`, `${iter > 1 ? "Iterating on" : "Implementing"}: ${seg.title}`, iter);
    const devOut = await deps.runStage(
      seg.personaId,
      buildDevTicketPrompt({ personaId: seg.personaId, title: seg.title, targetFiles: seg.targetFiles }, prdText, archText, contractsText, [extraGuidance, lastFailure].filter(Boolean).join("\n\n") || void 0),
      `Dev ${idx + 1}/${total} \xB7 #${seg.personaId}`,
      trackSnaps
    );
    await appendHarnessReceipt("04_dev_receipts.md", `## ${seg.id} (${seg.personaId}, iter ${iter}): ${seg.title}
${devOut.slice(0, 450)}`);
    if (deps.signal.aborted) return { passed: false, lastFailure: "Aborted", snapshots: segSnapshots };
    deps.emitStage(5, `QA (#${seg.testerId}) \xB7 Segment ${idx + 1}/${total}`, `Verifying segment (iter ${iter}/2)...`, iter);
    const testOut = await deps.runStage(
      seg.testerId,
      buildTesterPrompt(seg.testerId, prdText, qaPlanText, contractsText, seg, true),
      `Verify ${idx + 1}/${total} \xB7 #${seg.testerId}`,
      trackSnaps
    );
    await appendHarnessReceipt("05_qa_report.md", `## ${seg.id} (${seg.testerId}, iter ${iter})
${testOut.slice(0, 500)}`);
    if (!didTesterReportFailure(testOut)) return { passed: true, lastFailure: "", snapshots: segSnapshots };
    lastFailure = testOut.slice(0, 1200);
  }
  return { passed: false, lastFailure, snapshots: segSnapshots };
}
async function runHarnessSegmentsLoop(deps, segments, startIdx, prdText, qaPlanText) {
  for (let i = startIdx; i < segments.length; i++) {
    if (deps.signal.aborted) return false;
    const seg = segments[i];
    let humanGuidance = "";
    let completed = false;
    while (!completed && !deps.signal.aborted) {
      let archText = await readHarnessFile("03_architecture.md");
      let contractsText = await readHarnessFile("03_contracts.md") || archText;
      const first = await runSingleSegmentAttempt(deps, seg, i, segments.length, prdText, qaPlanText, archText, contractsText, humanGuidance);
      if (deps.signal.aborted) return false;
      if (first.passed) {
        completed = true;
        break;
      }
      const rolled1 = first.snapshots.length ? await revertSnapshots(first.snapshots) : 0;
      deps.post({ type: "info", message: `Rolled back segment "${seg.title}" (${rolled1} file(s)) after failure; consulting Architect & QA...` });
      deps.emitStage(3, `Architect & QA \xB7 Rescue ${i + 1}/${segments.length}`, `Adjusting architecture/approach for: ${seg.title}`);
      const rescueAdvice = await deps.runStage("architect", buildSegmentRescuePrompt(seg, first.lastFailure, prdText, archText), `Rescue \xB7 ${seg.id}`);
      if (deps.signal.aborted) return false;
      archText = await readHarnessFile("03_architecture.md");
      contractsText = await readHarnessFile("03_contracts.md") || archText;
      const rescue = await runSingleSegmentAttempt(deps, seg, i, segments.length, prdText, qaPlanText, archText, contractsText, `Architect/QA Rescue Guidance:
${rescueAdvice.slice(0, 1200)}`);
      if (deps.signal.aborted) return false;
      if (rescue.passed) {
        completed = true;
        break;
      }
      const rolled2 = rescue.snapshots.length ? await revertSnapshots(rescue.snapshots) : 0;
      const esc = await deps.requestSegmentEscalation(
        `Harness Escalation \xB7 Segment ${i + 1}/${segments.length}`,
        `Rolled back segment "${seg.title}" (${rolled2} file(s)).

Target Files: ${seg.targetFiles.join(", ") || "unspecified"}
Acceptance: ${seg.acceptance}

What seems right (Architect/QA):
${rescueAdvice.slice(0, 500)}

Why it failed:
${rescue.lastFailure.slice(0, 500)}`,
        ["Retry Segment with Guidance", "Skip Segment & Continue", "Stop Harness"]
      );
      if (esc.action === "stop" || deps.signal.aborted) return false;
      if (esc.action === "skip") {
        deps.post({ type: "info", message: `Skipped segment "${seg.title}" by user decision.` });
        break;
      }
      humanGuidance = esc.guidance || "Use simpler minimal implementation for this segment.";
    }
    void appendWorkLog({ phase: "HARNESS", action: `Segment ${i + 1}/${segments.length}: ${seg.title}`, detail: `Dev: #${seg.personaId} \xB7 Tester: #${seg.testerId}` });
    await deps.saveCp({ completedSegments: i + 1, completedDevTickets: i + 1 });
  }
  return true;
}

// src/engine/modes/harness/harnessRunner.ts
var STAGE_ORDER = ["project_map", "pm", "gate1", "qa_plan", "architect", "gate2", "qa_segment", "dev", "qa", "done"];
var stageAtLeast = (cur, target) => STAGE_ORDER.indexOf(cur) >= STAGE_ORDER.indexOf(target);
function emitStage(host, idx, title, detail, attempt = 1) {
  logInfo("Harness", `stage="${title}" detail="${detail}" attempt=${attempt}`);
  host.post({ type: "expressProgress", taskIndex: idx, totalTasks: 6, title, attempt });
  host.post({ type: "agentStatus", status: `${title} \u2014 ${detail}`, phase: "HARNESS" });
  host.post({ type: "info", message: `**${title}**: ${detail}` });
}
async function runPersonaStage(host, personaId, prompt, phaseLabel, onSegSnapshots) {
  const persona = await getPersonaById(personaId);
  const batcher = createStreamBatcher(host.post, resolveClampedInt(null, getRuntimeHost().getSetting("streamBatchIntervalMs"), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250));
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
    onSnapshots: (snaps) => {
      onSegSnapshots?.(snaps);
      return host.onSnapshots?.(snaps);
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
    await withSpan("harness.stage", { phase: phaseLabel, persona: personaId, model: persona?.model || host.modelId }, () => runAgentLoop(host.client, host.diffProvider, persona?.model || host.modelId, "harness", [{ role: "user", content: prompt }], host.signal, callbacks, "standard", persona));
  } finally {
    batcher.dispose();
  }
  return lastText;
}
async function runHarnessWorkflow(host, rawInput, extraContext = "") {
  const existingCp = await readHarnessCheckpoint();
  const resuming = isContinueCommand(rawInput) && Boolean(existingCp && existingCp.stage !== "done");
  if (isContinueCommand(rawInput) && !resuming) {
    host.post({ type: "info", message: "No unfinished Harness checkpoint found to continue. Send a task prompt to start a new Harness run." });
    return;
  }
  let cp = resuming && existingCp ? existingCp : { requestText: rawInput, stage: "project_map", completedDevTickets: 0, completedSegments: 0, completedTesters: [], updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  const saveCp = (patch) => {
    cp = { ...cp, ...patch, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
    return writeHarnessCheckpoint(cp);
  };
  if (resuming) host.post({ type: "info", message: `Resuming Harness from checkpoint **${cp.stage}** (Segments done: ${cp.completedSegments ?? cp.completedDevTickets}).` });
  else {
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
        const pmOut = await runPersonaStage(host, "product_manager", buildPmPrompt(cp.requestText, pmFeedback, extraContext), "PM \xB7 Drafting PRD");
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
    emitStage(host, 3, "Architect (#architect)", "Designing living architecture & contracts in 03_architecture.md / 03_contracts.md...");
    const archOut = await runPersonaStage(host, "architect", buildArchitectPrompt(prdText, qaPlanText, projectIndex), "Architect \xB7 Designing");
    if (!await readHarnessFile("03_architecture.md")) await writeHarnessFile("03_architecture.md", archOut);
    if (host.signal.aborted) return;
    await saveCp({ stage: "gate2" });
  }
  const archText = await readHarnessFile("03_architecture.md");
  const contractsText = await readHarnessFile("03_contracts.md") || archText;
  if (!stageAtLeast(cp.stage, "qa_segment")) {
    host.post({ type: "agentStatus", status: "Manager: Waiting for Gate 2 Architecture & QA approval...", phase: "HARNESS" });
    const gate2 = await host.requestGateApproval("Harness Gate 2 \xB7 Approve Architecture & QA Plan", "Manager: Approve overall architecture & QA plan to start QA segmentation?", `${archText.slice(0, 800)}

---
${qaPlanText.slice(0, 600)}`);
    if (!gate2.approved || host.signal.aborted) {
      host.post({ type: "info", message: "Harness paused at Gate 2. Say **continue** anytime to resume from Gate 2." });
      return;
    }
    await saveCp({ stage: "qa_segment" });
  }
  if (!stageAtLeast(cp.stage, "dev")) {
    emitStage(host, 3, "QA (#qa_manager) \xB7 Segmenting", "Finding smallest working slice first in 03_segments.md...");
    let segOut = await runPersonaStage(host, "qa_manager", buildQaSegmentPrompt(prdText, qaPlanText, archText, contractsText), "QA \xB7 Segmenting");
    if (!await readHarnessFile("03_segments.md")) await writeHarnessFile("03_segments.md", segOut);
    const defaultTester2 = parseHarnessTesterIds(qaPlanText)[0] || "unit_tester";
    const parsedSegs = parseHarnessSegments(await readHarnessFile("03_segments.md"), parseHarnessDevTickets(contractsText), defaultTester2);
    if (parsedSegs.confused && host.requestSegmentEscalation) {
      const dec = await host.requestSegmentEscalation("QA Clarification \xB7 Which Small Slice First?", parsedSegs.question || "QA needs your input on which small feature segment to build first.", parsedSegs.options.length ? parsedSegs.options : ["Start with minimal core flow", "Start with data model & tests"]);
      if (dec.action === "stop" || host.signal.aborted) return;
      segOut = await runPersonaStage(host, "qa_manager", buildQaSegmentPrompt(prdText, qaPlanText, archText, contractsText, dec.guidance), "QA \xB7 Re-segmenting");
      await writeHarnessFile("03_segments.md", segOut);
    }
    if (host.signal.aborted) return;
    await saveCp({ stage: "dev" });
  }
  const defaultTester = parseHarnessTesterIds(qaPlanText)[0] || "unit_tester";
  const segPlan = parseHarnessSegments(await readHarnessFile("03_segments.md"), parseHarnessDevTickets(contractsText), defaultTester);
  const startSeg = cp.completedSegments ?? cp.completedDevTickets ?? 0;
  const fallbackEsc = async (_t, q) => ({ action: "stop", guidance: q });
  const ok = await runHarnessSegmentsLoop({
    signal: host.signal,
    emitStage: (i, t, d, a) => emitStage(host, i, t, d, a),
    post: host.post,
    runStage: (p, pr, ph, cb) => runPersonaStage(host, p, pr, ph, cb),
    saveCp,
    requestSegmentEscalation: host.requestSegmentEscalation ?? fallbackEsc
  }, segPlan.segments, startSeg, prdText, qaPlanText);
  if (!ok || host.signal.aborted) return;
  await saveCp({ stage: "done" });
  await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
  void appendWorkLog({ phase: "HARNESS", action: `Completed Harness workflow: ${cp.requestText.slice(0, 80)}`, detail: `Segments: ${segPlan.segments.length}` });
  host.post({ type: "info", message: `Harness Mode completed: ${segPlan.segments.length} incremental segment(s) implemented & verified.` });
}

// src/ui/runners/harnessHost.ts
async function runHarnessTurn(ctx, modelId, text, extraContext = "") {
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
  const askDoubt = (title, question, options, placeholder) => new Promise((resolve7, reject) => {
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
      resolve7(ans);
    });
    void ctx.notifyUser("info", `Studio Companion: ${title}`, "Open Chat", ctx.focusChatView);
    ctx.post({ type: "interactiveDoubt", doubt: { title, question, options, assumptions: [], placeholder } });
  });
  try {
    await runHarnessWorkflow(
      {
        client: ctx.client,
        diffProvider: ctx.diffProvider,
        modelId,
        signal: ac.signal,
        onSnapshots: (snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, "harness"),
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
        requestGateApproval: async (title, question, preview) => {
          const ans = await askDoubt(title, `${question}

${preview}`, ["Approve & Continue", "Request Changes"], "Optional feedback if requesting changes...");
          return { approved: !ans.skipped && ans.selected.some((s) => /approve/i.test(s)), feedback: ans.otherText || "" };
        },
        requestSegmentEscalation: async (title, question, options) => {
          const ans = await askDoubt(title, question, options, "Other (type exact guidance or decision for this segment)...");
          if (ans.skipped || ans.selected.some((s) => /stop/i.test(s))) return { action: "stop", guidance: "" };
          if (ans.selected.some((s) => /skip/i.test(s))) return { action: "skip", guidance: "" };
          const picked = [...ans.selected, ...ans.otherText ? [ans.otherText] : []].filter(Boolean);
          return { action: "retry", guidance: picked.join(" \xB7 ") };
        }
      },
      text,
      extraContext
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
async function runPipelineTurn(ctx, modelId, pipelineId, text, extraContext = "") {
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
    const fullPrompt = extraContext ? `${text}

${extraContext}` : text;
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
        requestGateApproval: (title, question, preview) => new Promise((resolve7, reject) => {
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
            resolve7({ approved, feedback: ans.otherText || "" });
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
      fullPrompt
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

// src/ui/runners/probeHost.ts
init_runtimeHost();

// src/engine/modes/probe/probeStateMachine.ts
var fs44 = __toESM(require("fs"));
var path44 = __toESM(require("path"));
init_scratchpad();
init_fileLimitGuard();
function parseJsonBlock2(raw) {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const match = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] || cleaned.match(/\{[\s\S]*\}/)?.[0] || cleaned;
  try {
    return JSON.parse(match);
  } catch {
    return null;
  }
}
function readCandidateSnippets(root, files) {
  if (!files?.length) return "";
  return files.slice(0, 5).map((rel) => {
    try {
      const full = path44.join(root, rel);
      if (!fs44.existsSync(full) || fs44.statSync(full).isDirectory()) return "";
      return `--- ${rel} ---
${fs44.readFileSync(full, "utf8").slice(0, 2200)}`;
    } catch {
      return "";
    }
  }).filter(Boolean).join("\n\n");
}
async function runProbeStateMachine(host, goal, resumeLedger) {
  const { client, modelId, root, signal } = host;
  const setStatus = (status, phase) => host.post({ type: "agentStatus", status, phase });
  const postInfo = (message) => host.post({ type: "info", message });
  const maxLines = getEffectiveMaxFileLines();
  const idx = await withSpan("probe.index", { root }, () => buildWorkspaceIndex(root, goal));
  const ledger = resumeLedger ?? {
    goal,
    phase: "PREDICT",
    iteration: 0,
    maxIterations: 5,
    entries: [],
    updatedAt: Date.now()
  };
  const touched = /* @__PURE__ */ new Set();
  const candidateList = Object.keys(idx.preloadedFiles).length ? Object.keys(idx.preloadedFiles) : idx.workspaceFiles;
  const snippets = readCandidateSnippets(root, candidateList);
  while (ledger.iteration < ledger.maxIterations) {
    if (signal.aborted) break;
    ledger.iteration++;
    ledger.phase = "PREDICT";
    await writeProbeLedger(ledger);
    setStatus(`Probe #${ledger.iteration}: predicting small change & indicator...`, "PREDICT");
    const predictRaw = await withSpan("probe.predict", { iteration: ledger.iteration }, () => client.completeOnce(modelId, [
      { role: "system", content: `You are in PROBE mode (Predict -> Change -> Verify -> Adapt). Focus strictly on ONE single feature or bug at a time\u2014propose ONE small, reversible change, state what you predict will happen, and pick an observable indicator (test/build command or diagnostics). Reply ONLY with JSON: {"done":false,"problem":"...","prediction":"...","indicator":"...","indicatorCommand":"npm test|null","action":"edit|create|command","targetPath":"rel/path","oldText":"...","newText":"...","content":"...","command":"..."}. Set done:true if the goal is already satisfied. Keep every code file under ${maxLines} lines (split larger modules). Use clear naming and separation of concerns with ZERO comments or docstrings (no //, #, /* */, triple-quoted docstrings, or JSDoc).` },
      { role: "user", content: `Goal: ${goal}
Test runner: ${idx.testCommand}
Prior probes:
${formatProbeHistory(ledger.entries)}

Files:
${idx.workspaceFiles.slice(0, 80).join(", ")}

Snippets:
${snippets}` }
    ], signal, 0.1));
    const plan = parseJsonBlock2(predictRaw);
    if (!plan) return { handled: ledger.entries.length > 0, touchedFiles: [...touched], summary: "Probe could not parse a valid prediction." };
    if (plan.done) {
      ledger.phase = "DONE";
      await clearProbeLedger();
      return { handled: true, touchedFiles: [...touched], summary: plan.summary || "Probe goal verified and complete." };
    }
    const problem = (plan.problem || "Target improvement").trim();
    const prediction = (plan.prediction || "Change improves target behavior without regressions").trim();
    const indicator = (plan.indicator || idx.testCommand || "diagnostics").trim();
    postInfo(`**Probe #${ledger.iteration} \u2014 PREDICT**
- **Problem:** ${problem}
- **Prediction:** ${prediction}
- **Indicator:** ${indicator}`);
    ledger.phase = "CHANGE";
    await writeProbeLedger(ledger);
    setStatus(`Probe #${ledger.iteration}: applying 1 small change...`, "CHANGE");
    let snap = null;
    let actionSummary = "";
    if (plan.action === "create" && plan.targetPath && plan.content !== void 0) {
      snap = await captureSnapshot("create_file", { path: plan.targetPath });
      const res = await executeTool("create_file", { path: plan.targetPath, content: plan.content });
      actionSummary = res.output;
      if (snap && !res.output.startsWith("Tool error") && !res.output.startsWith("Blocked")) {
        touched.add(plan.targetPath);
        await host.recordSnapshots([snap]);
      }
    } else if (plan.action === "edit" && plan.targetPath && plan.oldText && plan.newText !== void 0) {
      snap = await captureSnapshot("edit_file", { path: plan.targetPath });
      const res = await executeTool("edit_file", { path: plan.targetPath, oldText: plan.oldText, newText: plan.newText });
      actionSummary = res.output;
      if (snap && !res.output.startsWith("Tool error") && !res.output.startsWith("Error:")) {
        touched.add(plan.targetPath);
        await host.recordSnapshots([snap]);
      }
    } else if (plan.action === "command" && plan.command) {
      actionSummary = await runStreamingTerminal(`probe_cmd_${ledger.iteration}`, plan.command, root, void 0, 45e3);
    } else {
      actionSummary = "No valid single-step action produced.";
    }
    ledger.phase = "VERIFY";
    await writeProbeLedger(ledger);
    setStatus(`Probe #${ledger.iteration}: verifying indicator...`, "VERIFY");
    const cmd = plan.indicatorCommand && plan.indicatorCommand !== "null" ? plan.indicatorCommand : idx.testCommand;
    const evidence = cmd ? await withSpan("probe.verify", { cmd }, () => runStreamingTerminal(`probe_verify_${ledger.iteration}`, cmd, root, void 0, 45e3)) : (await executeTool("get_diagnostics", plan.targetPath ? { path: plan.targetPath } : {})).output;
    ledger.phase = "ADAPT";
    await writeProbeLedger(ledger);
    setStatus(`Probe #${ledger.iteration}: evaluating evidence (keep / adjust / revert)...`, "ADAPT");
    const adaptRaw = await withSpan("probe.adapt", { iteration: ledger.iteration }, () => client.completeOnce(modelId, [
      { role: "system", content: 'Compare the prediction against the actual evidence. Reply ONLY with JSON: {"decision":"keep|adjust|revert","reason":"1 concise sentence","done":true|false}. Choose "revert" if the change broke tests/build or disproved the prediction.' },
      { role: "user", content: `Problem: ${problem}
Prediction: ${prediction}
Action: ${actionSummary}
Evidence:
${(evidence || "").slice(-2400)}` }
    ], signal, 0.1));
    const adapt = parseJsonBlock2(adaptRaw) ?? { decision: "keep", reason: "Applied small change.", done: false };
    const decision = adapt.decision === "revert" ? "reverted" : adapt.decision === "adjust" ? "adjusted" : "kept";
    if (decision === "reverted" && snap) {
      await revertSnapshots([snap]);
      await appendProblemFaced({ taskTitle: problem, attempt: ledger.iteration, problem: `Prediction disproved: ${prediction}`, solution: adapt.reason || "Reverted snapshot." });
    } else {
      await appendWorkLog({ phase: "PROBE", action: `${decision.toUpperCase()}: ${problem}`, detail: adapt.reason || actionSummary });
    }
    ledger.entries.push({ iteration: ledger.iteration, problem, prediction, indicator, actionSummary, outcome: decision, evidence: (evidence || "").slice(-500) });
    postInfo(`**Probe #${ledger.iteration} \u2014 ${decision.toUpperCase()}**: ${adapt.reason || actionSummary}`);
    if (adapt.done) {
      ledger.phase = "DONE";
      await clearProbeLedger();
      return { handled: true, touchedFiles: [...touched], summary: `Probe completed in ${ledger.iteration} iteration(s): ${adapt.reason || "goal satisfied"}.` };
    }
  }
  ledger.phase = "DONE";
  await clearProbeLedger();
  return { handled: true, touchedFiles: [...touched], summary: `Probe finished ${ledger.entries.length} iteration(s).` };
}

// src/ui/runners/probeHost.ts
init_scratchpad();
async function runProbeTurn(ctx, modelId, text, resumeLedger, extraContext = "") {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return false;
  const turnId = `probe_${Date.now()}`;
  ctx.sessionCtrl.markCheckpoint(turnId);
  ctx.sessionCtrl.uiMessages.push({ type: "user", text });
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: "generationStart", turnId, phase: resumeLedger ? "RESUME" : "PROBE" });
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
    const fullGoal = extraContext ? `${text}

${extraContext}` : text;
    const res = await runProbeStateMachine(
      {
        client: ctx.client,
        modelId,
        root,
        signal: ac.signal,
        post: postWithHistory,
        recordSnapshots: (snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, "probe")
      },
      fullGoal,
      resumeLedger
    );
    if (!res.handled) {
      ctx.sessionCtrl.uiMessages.pop();
      return false;
    }
    await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
    void appendWorkLog({
      phase: "PROBE",
      action: res.summary.slice(0, 130),
      detail: `Files: ${res.touchedFiles.join(", ") || "none"} \xB7 Mode: probe`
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
      postWithHistory({ type: "error", message: `Probe state machine error: ${m}` });
    }
    return true;
  } finally {
    ctx.setAbortController(void 0);
    ctx.post({ type: "generationEnd", turnId });
    await ctx.persistSession();
  }
}

// src/ui/runners/registerModes.ts
var registered = false;
function ensureBuiltinModesRegistered() {
  if (registered) return;
  registered = true;
  defaultModeRegistry.register({
    id: "pipeline",
    phases: ["STAGE_INIT", "STAGE_RUN", "STAGE_VERIFY", "STAGE_NEXT"],
    canHandle: (i) => i.mode.startsWith("pipeline:") && i.intent === "task" && !i.skipExpressPlanner,
    run: async (raw) => {
      const i = raw;
      await runPipelineTurn(i.ctx, i.turnModelId, i.mode.slice("pipeline:".length), i.effectivePrompt, i.attachedContext);
    },
    canResume: (kind) => kind === "pipeline",
    resume: async (raw) => {
      const i = raw;
      await runPipelineTurn(i.ctx, i.turnModelId, i.checkpoint.pipelineId, i.rawText);
    }
  });
  defaultModeRegistry.register({
    id: "harness",
    phases: ["PM", "ARCHITECT", "DEV", "TESTER", "REVIEW"],
    canHandle: (i) => i.mode === "harness" && i.intent === "task" && !i.skipExpressPlanner,
    run: async (raw) => {
      const i = raw;
      await runHarnessTurn(i.ctx, i.turnModelId, i.effectivePrompt, i.attachedContext);
    },
    canResume: (kind) => kind === "harness",
    resume: async (raw) => {
      const i = raw;
      await runHarnessTurn(i.ctx, i.turnModelId, i.rawText);
    }
  });
  defaultModeRegistry.register({
    id: "express",
    phases: ["DISCOVER", "PLAN", "APPROVE", "EXECUTE", "VERIFY"],
    canHandle: (i) => i.mode === "express" && i.intent === "task" && !i.skipExpressPlanner,
    run: async (raw) => {
      const i = raw;
      await startOrRefineExpressPlan(
        createExpressHost(i.ctx),
        i.modelId,
        i.turnModelId,
        i.rawText,
        i.effectivePrompt,
        i.attachedContext,
        i.activePersona ?? void 0
      );
    }
  });
  defaultModeRegistry.register({
    id: "probe",
    phases: ["PREDICT", "CHANGE", "VERIFY", "ADAPT"],
    canHandle: (i) => i.mode === "probe" && i.intent === "task" && !i.skipExpressPlanner && !i.continueRequested,
    run: async (raw) => {
      const i = raw;
      return runProbeTurn(i.ctx, i.turnModelId, i.effectivePrompt, void 0, i.attachedContext);
    },
    canResume: (kind) => kind === "probe",
    resume: async (raw) => {
      const i = raw;
      const goal = i.continueNote ? `${i.checkpoint.goal}
Note: ${i.continueNote}` : i.checkpoint.goal;
      return runProbeTurn(i.ctx, i.turnModelId, goal, i.checkpoint);
    }
  });
  defaultModeRegistry.register({
    id: "auto",
    phases: ["INDEX", "PLAN", "STEP", "VERIFY", "FIX"],
    canHandle: (i) => i.mode === "auto" && i.intent === "task" && !i.skipExpressPlanner && !i.continueRequested,
    run: async (raw) => {
      const i = raw;
      return runAutoTurn(i.ctx, i.turnModelId, i.effectivePrompt, void 0, i.attachedContext);
    },
    canResume: (kind) => kind === "auto",
    resume: async (raw) => {
      const i = raw;
      const goal = i.continueNote ? `${i.checkpoint.goal}
Note: ${i.continueNote}` : i.checkpoint.goal;
      return runAutoTurn(i.ctx, i.turnModelId, goal, i.checkpoint);
    }
  });
  defaultModeRegistry.register({
    id: "readonly",
    phases: ["INSPECT", "GROUND", "ANSWER"],
    canHandle: (i) => i.mode === "readonly",
    run: async () => false
  });
  defaultModeRegistry.register({
    id: "manual",
    phases: ["GROUND", "ACT", "VERIFY", "RESPOND"],
    canHandle: (i) => i.mode === "manual",
    run: async () => false
  });
}

// src/ui/controllers/userMessagePipeline.ts
init_turnSetup();

// src/ui/runners/agentTurnRunner.ts
init_contextConfigTypes();
init_scratchpad();
var vscode21 = __toESM(require("vscode"));
init_logger();
async function runNormalAgentTurn(opts) {
  const { host, turnId, rawText, turnModelId, effectiveMode, activePersona, preprocess, reasoningEffort, reasoningControl, signal } = opts;
  const vsCfg = vscode21.workspace.getConfiguration("studioCompanion");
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
      const root = vscode21.workspace.workspaceFolders?.[0]?.uri.fsPath;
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
  text = (await tryExpandPromptTemplate(text)).expanded;
  void appendUserQuery("PROMPT", text, mode);
  return withSpan("turn", { mode, model: modelId }, async (turnSpan) => {
    const isSlashContinue = /^\/continue(?:\s+|$)/i.test(text.trim());
    const continueRequested = isSlashContinue || isContinueCommand(text);
    const continueNote = isSlashContinue ? text.trim().slice("/continue".length).trim() : "";
    ctx.post({ type: "agentStatus", status: "Routing & preprocessing...", phase: "PREPROCESS" });
    await ctx.modelsCtrl.reloadConfig();
    const hasAttachments = Boolean(attachment) || ctx.attachments.manualFiles.length > 0 || ctx.attachments.attachedImages.length > 0;
    const { persona: activePersona, cleanedText } = await resolvePersonaFromPrompt(text, ctx.getStickyPersonaId());
    const baseModelId = activePersona?.model && ctx.modelsCtrl.models.some((m) => m.id === activePersona.model) ? activePersona.model : modelId;
    const route = await withSpan("pipeline.route", { model: baseModelId }, () => resolveTurnRoute({
      client: ctx.client,
      rawText: text,
      hasAttachments,
      turnModelId: baseModelId,
      routing: ctx.modelsCtrl.contextConfig.routing,
      fastModel: ctx.modelsCtrl.contextConfig.fast_model,
      availableModels: ctx.modelsCtrl.models,
      llmRouterTimeoutMs: ctx.modelsCtrl.contextConfig.llm_router_timeout_ms
    }));
    const preprocess = route.preprocess;
    const turnModelId = activePersona?.model ? baseModelId : route.targetModelId;
    if (mode !== "express" || preprocess.intent !== "task") ctx.setAwaitingExpressPlanConfirm(false);
    turnSpan.setAttribute("intent", preprocess.intent);
    turnSpan.setAttribute("tier", route.tier);
    turnSpan.setAttribute("model", turnModelId);
    turnSpan.setAttribute("effort", route.reasoningEffort);
    logInfo("Pipeline", `mode=${mode} intent=${preprocess.intent} tier=${route.tier} model=${turnModelId} effort=${route.reasoningEffort} continue=${continueRequested}`);
    let effectivePrompt = activePersona ? cleanedText : text;
    ensureBuiltinModesRegistered();
    const buildModeInput = (attachedContext2 = "") => ({
      mode,
      intent: preprocess.intent,
      skipExpressPlanner: preprocess.skipExpressPlanner,
      continueRequested,
      ctx,
      modelId,
      turnModelId,
      rawText: text,
      effectivePrompt,
      attachedContext: attachedContext2,
      activePersona,
      continueNote
    });
    if (continueRequested && mode !== "readonly") {
      const cp = await defaultCheckpointStore.getActiveCheckpoint();
      if (cp && await defaultModeRegistry.dispatchResume(cp.kind, { ...buildModeInput(), checkpoint: cp.checkpoint })) return;
      if (ctx.sessionCtrl.history.length === 0) {
        ctx.post({ type: "info", message: "Nothing to continue \u2014 no active harness, pipeline, or prior session history found." });
        return;
      }
      effectivePrompt = `Resume from where the previous run stopped, crashed, or failed. Inspect the last tool output, error, or unfinished step in history, resolve any blocker, and complete the remaining work without repeating finished steps.${continueNote ? ` Additional user direction: ${continueNote}` : ""}`;
    }
    if (preprocess.intent === "task") {
      await ensureProjectGuidance({ client: ctx.client, modelId: turnModelId, mode, alreadyPrompted: state.guidancePromptedThisSession, onMarkPrompted: state.onMarkGuidancePrompted, post: ctx.post });
    }
    let attachedContext = "";
    if (preprocess.intent !== "conversational" && continueRequested) {
      attachedContext = await withSpan("pipeline.grounding", { intent: preprocess.intent, continue: true }, () => buildGroundingPack(text, preprocess.intent));
    } else if (preprocess.intent !== "conversational") {
      ctx.attachments.syncActiveFile();
      const blocks = ctx.attachments.buildContextBlocks(attachment);
      if (!preprocess.skipTargetFolderPrompt) {
        const folder = await resolveTargetFolderIfNeeded({ userText: text, mode, hasManualFiles: ctx.attachments.manualFiles.length > 0 });
        if (folder && folder !== ".") blocks.unshift(`Target Folder Selected by User: ${folder}`);
      }
      blocks.push(...await resolveSmartMentions(text));
      const skillCtx = await resolveSkillsForPrompt(text);
      if (skillCtx) blocks.push(skillCtx);
      const grounding = preprocess.useTools ? await withSpan("pipeline.grounding", { intent: preprocess.intent, continue: false }, () => buildGroundingPack(text, preprocess.intent)) : "";
      if (grounding) blocks.push(grounding);
      const chatDigest = mode === "harness" || mode === "express" || mode === "auto" || mode === "probe" || mode.startsWith("pipeline:") ? buildRecentChatDigest(ctx.sessionCtrl.history) : "";
      if (chatDigest) blocks.push(chatDigest);
      attachedContext = blocks.join("\n\n");
    }
    if (preprocess.intent === "task" && !continueRequested && mode !== "readonly") {
      const clarifyAc = new AbortController();
      ctx.setAbortController(clarifyAc);
      try {
        effectivePrompt = await clarifyIntentIfNeeded({ client: ctx.client, modelId: turnModelId, rawText: effectivePrompt, attachedContext, signal: clarifyAc.signal, post: ctx.post, notifyUser: (l, m, lbl) => ctx.notifyUser(l, m, lbl, ctx.focusChatView), awaitDoubtAnswer: (sig) => new Promise((res, rej) => {
          const onAbort = () => {
            ctx.setPendingDoubt(void 0);
            rej(Object.assign(new Error("Aborted"), { name: "AbortError" }));
          };
          if (sig.aborted) return onAbort();
          sig.addEventListener("abort", onAbort, { once: true });
          ctx.setPendingDoubt((a) => {
            sig.removeEventListener("abort", onAbort);
            res(a);
          });
        }) });
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") {
          ctx.setAbortController(void 0);
          return;
        }
      }
      ctx.setAbortController(void 0);
    }
    if (await defaultModeRegistry.dispatch(buildModeInput(attachedContext))) return;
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
      if (effectiveMode !== "readonly") await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
    } finally {
      ctx.setAbortController(void 0);
      ctx.setSteerInterrupt?.(void 0);
      ctx.steeringQueue.length = 0;
      ctx.post({ type: "generationEnd", turnId });
      ctx.emitContextUsage();
      await ctx.persistSession();
      logInfo("Pipeline", `Turn finished turnId=${turnId}`);
    }
  });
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
  attention = new AttentionNotifier((m) => this.post(m));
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
    this.attention.dispose();
    this.abortController?.abort();
    this.micRecorder.cancel();
    this.disposables.forEach((d) => d.dispose());
  }
  resolveWebviewView(webviewView) {
    this.view = webviewView;
    webviewView.webview.options = { enableScripts: true, localResourceRoots: [vscode22.Uri.joinPath(this.extensionUri, "dist")] };
    webviewView.webview.html = getWebviewHtml(webviewView.webview, this.extensionUri);
    this.disposables.push(this.attention.attachView(webviewView));
    const routerHost = createRouterHost(this.getProviderContext(), () => this.handleReady());
    webviewView.webview.onDidReceiveMessage(async (msg) => {
      this.attention.clear();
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
    await vscode22.env.clipboard.writeText(report);
    vscode22.window.showInformationMessage("Studio Companion: Redacted debug report copied to clipboard.");
  }
  async createDebugReport(extensionVersion) {
    const res = await createJaegerDebugReportFiles({ extensionVersion, selectedModelId: this.modelsCtrl.selectedModelId, loadedModelsCount: this.modelsCtrl.models.filter((m) => m.state === "loaded").length, mode: this.currentMode, methodology: this.currentMethodology });
    await vscode22.env.clipboard.writeText(res.jaegerPath);
    await vscode22.window.showTextDocument(await vscode22.workspace.openTextDocument(res.reportPath), { preview: false });
    void vscode22.window.showInformationMessage(`Studio Companion: Debug report created (${res.spanCount} spans).`, "Start Phoenix (uvx)", "Open Phoenix UI").then((pick2) => {
      if (pick2 === "Start Phoenix (uvx)") void vscode22.commands.executeCommand("studioCompanion.launchPhoenix");
      else if (pick2 === "Open Phoenix UI") void vscode22.env.openExternal(vscode22.Uri.parse("http://localhost:6006"));
    });
  }
  attachActiveSelection() {
    const sel = getActiveSelection();
    if (!sel) {
      vscode22.window.showInformationMessage("Select some code in an editor first.");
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
      focusChatView: () => vscode22.commands.executeCommand("studioCompanion.chatView.focus")
    };
  }
  async handleReady() {
    ensureTerminalConfig();
    await this.modelsCtrl.reloadConfig();
    if (!this.sessionCtrl.sessionRestored) {
      const cfg = vscode22.workspace.getConfiguration("studioCompanion");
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
  notifyUser = (l, msg, lbl, fn) => this.attention.notify(l, msg, lbl, fn);
  post = (message) => {
    void this.view?.webview.postMessage(message);
  };
};

// src/engine/modes/inline/codeActions.ts
var vscode23 = __toESM(require("vscode"));
var StudioCodeActionProvider = class {
  static providedCodeActionKinds = [
    vscode23.CodeActionKind.QuickFix,
    vscode23.CodeActionKind.Refactor
  ];
  provideCodeActions(_document, range, context) {
    const actions = [];
    if (context.diagnostics.length > 0) {
      const fix = new vscode23.CodeAction(
        "Studio Companion: Fix diagnostics in selection",
        vscode23.CodeActionKind.QuickFix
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
      const explain = new vscode23.CodeAction(
        "Studio Companion: Explain selection",
        vscode23.CodeActionKind.Refactor
      );
      explain.command = {
        command: "studioCompanion.askWithContext",
        title: "Explain selection",
        arguments: ["Explain what this selected code does and point out any potential bugs."]
      };
      actions.push(explain);
      const refactor = new vscode23.CodeAction(
        "Studio Companion: Refactor selection",
        vscode23.CodeActionKind.Refactor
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
var vscode24 = __toESM(require("vscode"));
init_contextConfigTypes();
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
    const cfg = vscode24.workspace.getConfiguration("studioCompanion");
    if (!(cfg.get("enableInlineAutocomplete") ?? false)) return Promise.resolve([]);
    if (this.client.isBusy()) return Promise.resolve([]);
    const model = (cfg.get("smallModel") || cfg.get("fastModel") || "").trim() || this.getActiveModelId();
    if (!model) return Promise.resolve([]);
    const debounceMs = resolveClampedInt(null, cfg.get("autocompleteDebounceMs"), 350, 50, 2e3);
    const maxTokens = resolveClampedInt(null, cfg.get("autocompleteMaxTokens"), 64, 16, 256);
    const contextLines = resolveClampedInt(null, cfg.get("autocompleteContextLines"), 40, 10, 150);
    return new Promise((resolve7) => {
      this.pendingResolve = resolve7;
      const cancelSub = token.onCancellationRequested(() => {
        cancelSub.dispose();
        this.cancelPending();
      });
      this.pendingTimer = setTimeout(async () => {
        this.pendingTimer = void 0;
        if (token.isCancellationRequested || this.client.isBusy()) {
          cancelSub.dispose();
          if (this.pendingResolve === resolve7) this.pendingResolve = void 0;
          resolve7([]);
          return;
        }
        const startLine = Math.max(0, position.line - contextLines);
        const endLine = Math.min(document.lineCount - 1, position.line + 15);
        const prefix = document.getText(new vscode24.Range(startLine, 0, position.line, position.character));
        const endChar = document.lineAt(endLine).text.length;
        const suffix = document.getText(new vscode24.Range(position.line, position.character, endLine, endChar));
        if (!prefix.trim() && context.triggerKind === vscode24.InlineCompletionTriggerKind.Automatic) {
          cancelSub.dispose();
          if (this.pendingResolve === resolve7) this.pendingResolve = void 0;
          resolve7([]);
          return;
        }
        const ac = new AbortController();
        this.activeAbort = ac;
        try {
          const raw = await this.client.completeInline(model, prefix, suffix, maxTokens, document.languageId, ac.signal);
          if (ac.signal.aborted || token.isCancellationRequested) {
            resolve7([]);
            return;
          }
          const cleaned = cleanCompletionText(raw);
          if (!cleaned) {
            resolve7([]);
            return;
          }
          resolve7([new vscode24.InlineCompletionItem(cleaned, new vscode24.Range(position, position))]);
        } catch (err) {
          if (!(err instanceof Error && err.name === "AbortError")) {
            logInfo("InlineCompletion", `Skipped suggestion: ${err instanceof Error ? err.message : String(err)}`);
          }
          resolve7([]);
        } finally {
          cancelSub.dispose();
          if (this.activeAbort === ac) this.activeAbort = void 0;
          if (this.pendingResolve === resolve7) this.pendingResolve = void 0;
        }
      }, debounceMs);
    });
  }
};

// src/extension.ts
init_logger();
init_runtimeHost();

// src/infra/platform/vscodeHost.ts
var vscode26 = __toESM(require("vscode"));

// src/infra/platform/vscodeEditorHost.ts
var vscode25 = __toESM(require("vscode"));
var path45 = __toESM(require("path"));
function resolveUri(relPath) {
  const root = vscode25.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root || !relPath) return null;
  const resolved = path45.resolve(root, relPath);
  if (resolved !== root && !resolved.startsWith(root + path45.sep)) return null;
  return vscode25.Uri.file(resolved);
}
function findPos(doc, lineNum, symbol) {
  const zeroLine = Math.max(0, Math.min(doc.lineCount - 1, Math.floor(lineNum) - 1));
  const lineText = doc.lineAt(zeroLine).text;
  const col = symbol ? Math.max(0, lineText.indexOf(symbol)) : Math.max(0, lineText.search(/\S/));
  return new vscode25.Position(zeroLine, col);
}
function createVscodeEditorHost(diffProvider) {
  const dp = diffProvider ?? new DiffContentProvider();
  return {
    getDiagnostics(filterPath) {
      const out = [];
      for (const [uri, diags] of vscode25.languages.getDiagnostics()) {
        const rel = vscode25.workspace.asRelativePath(uri, false);
        if (filterPath && rel !== filterPath) continue;
        for (const d of diags) {
          out.push(`${rel}:${d.range.start.line + 1}: [${vscode25.DiagnosticSeverity[d.severity]}] ${d.message}`);
        }
      }
      return out;
    },
    async getSymbols(relPath) {
      const uri = resolveUri(relPath);
      if (!uri) return [];
      const symbols = await vscode25.commands.executeCommand("vscode.executeDocumentSymbolProvider", uri);
      if (!symbols?.length) return [];
      const lines = [];
      const walk = (items, depth = 0) => {
        for (const s of items) {
          lines.push(`${"  ".repeat(depth)}${vscode25.SymbolKind[s.kind]} ${s.name} (L${s.range.start.line + 1}-${s.range.end.line + 1})`);
          if (s.children.length) walk(s.children, depth + 1);
        }
      };
      walk(symbols);
      return lines;
    },
    async findReferences(relPath, line, symbol) {
      const uri = resolveUri(relPath);
      if (!uri) return `Tool error: Invalid workspace path "${relPath}".`;
      const doc = await vscode25.workspace.openTextDocument(uri);
      const pos = findPos(doc, line, symbol);
      const locs = await vscode25.commands.executeCommand("vscode.executeReferenceProvider", uri, pos) || [];
      if (!locs.length) return `No references found for ${symbol || "symbol"} at ${relPath}:${pos.line + 1}.`;
      const lines = await Promise.all(locs.slice(0, 35).map(async (loc) => {
        const refRel = vscode25.workspace.asRelativePath(loc.uri, false);
        try {
          const refDoc = await vscode25.workspace.openTextDocument(loc.uri);
          return `${refRel}:${loc.range.start.line + 1} | ${refDoc.lineAt(loc.range.start.line).text.trim().slice(0, 120)}`;
        } catch {
          return `${refRel}:${loc.range.start.line + 1}`;
        }
      }));
      return `References (${locs.length} total, showing ${lines.length}):
${lines.join("\n")}`;
    },
    async getDefinition(relPath, line, symbol) {
      const uri = resolveUri(relPath);
      if (!uri) return `Tool error: Invalid workspace path "${relPath}".`;
      const doc = await vscode25.workspace.openTextDocument(uri);
      const pos = findPos(doc, line, symbol);
      const defs = await vscode25.commands.executeCommand("vscode.executeDefinitionProvider", uri, pos) || [];
      if (!defs.length) return `No definition found for ${symbol || "symbol"} at ${relPath}:${pos.line + 1}.`;
      const first = defs[0];
      const targetUri = "targetUri" in first ? first.targetUri : first.uri;
      const targetRange = "targetSelectionRange" in first && first.targetSelectionRange ? first.targetSelectionRange : "targetRange" in first ? first.targetRange : first.range;
      const defDoc = await vscode25.workspace.openTextDocument(targetUri);
      const startL = Math.max(0, targetRange.start.line);
      const endL = Math.min(defDoc.lineCount - 1, startL + 6);
      const preview = Array.from({ length: endL - startL + 1 }, (_, i) => `${startL + i + 1}: ${defDoc.lineAt(startL + i).text}`).join("\n");
      return `Definition at ${vscode25.workspace.asRelativePath(targetUri, false)}:${startL + 1}
${preview}`;
    },
    async findFiles(glob, exclude, limit) {
      const uris = await vscode25.workspace.findFiles(glob, exclude, limit);
      return uris.map((u) => vscode25.workspace.asRelativePath(u, false)).sort();
    },
    async openDiff(leftId, leftText, rightPath, title) {
      const rightUri = resolveUri(rightPath);
      if (!rightUri) return;
      const leftUri = dp.setContent(leftId, leftText);
      await vscode25.commands.executeCommand("vscode.diff", leftUri, rightUri, title);
    },
    async openDiffProposed(leftPath, rightId, rightText, title) {
      const leftUri = leftPath ? resolveUri(leftPath) : null;
      const lUri = leftUri ?? dp.setContent(`empty_${rightId}`, "");
      const rUri = dp.setContent(rightId, rightText);
      await vscode25.commands.executeCommand("vscode.diff", lUri, rUri, title);
    },
    getActiveEditorContext() {
      const ed = vscode25.window.activeTextEditor;
      const openFiles = Array.from(new Set(vscode25.window.tabGroups.all.flatMap((g) => g.tabs).map((t) => t.input?.uri).filter((u) => Boolean(u && u.scheme === "file")).map((u) => vscode25.workspace.asRelativePath(u, false))));
      if (!ed || ed.document.uri.scheme !== "file") return { openFiles };
      const sel = !ed.selection.isEmpty ? ed.document.getText(ed.selection) : void 0;
      return { relPath: vscode25.workspace.asRelativePath(ed.document.uri, false), languageId: ed.document.languageId, selection: sel, openFiles };
    }
  };
}

// src/infra/platform/vscodeHost.ts
function createVscodeRuntimeHost(outputChannel, diffProvider) {
  return {
    getWorkspaceRoot() {
      const activeUri = vscode26.window.activeTextEditor?.document.uri;
      if (activeUri) {
        const folder = vscode26.workspace.getWorkspaceFolder(activeUri);
        if (folder) return folder.uri.fsPath;
      }
      return vscode26.workspace.workspaceFolders?.[0]?.uri.fsPath;
    },
    getSetting(key, defaultValue) {
      const cfg = vscode26.workspace.getConfiguration("studioCompanion");
      return defaultValue === void 0 ? cfg.get(key) : cfg.get(key, defaultValue);
    },
    async updateSetting(key, value) {
      await vscode26.workspace.getConfiguration("studioCompanion").update(key, value, vscode26.ConfigurationTarget.Global);
    },
    log(_level, line) {
      outputChannel.appendLine(line);
    },
    showLogs() {
      outputChannel.show(true);
    },
    notifyError(message, actionLabel, onAction) {
      if (actionLabel && onAction) {
        void vscode26.window.showErrorMessage(`Studio Companion \u2014 ${message}`, actionLabel).then((picked) => {
          if (picked === actionLabel) onAction();
        });
      } else {
        void vscode26.window.showErrorMessage(`Studio Companion \u2014 ${message}`);
      }
    },
    editor: createVscodeEditorHost(diffProvider)
  };
}

// src/extension.ts
init_ruleset();

// src/infra/platform/troubleshootingGuide.ts
var vscode27 = __toESM(require("vscode"));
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
  const doc = await vscode27.workspace.openTextDocument({
    content: TROUBLESHOOTING_GUIDE_MD,
    language: "markdown"
  });
  await vscode27.window.showTextDocument(doc, { preview: false });
}

// src/infra/platform/debugManual.ts
var vscode28 = __toESM(require("vscode"));
var DEBUG_MANUAL_MD = `# Studio Companion \u2014 Debug Manual (Arize Phoenix, Jaeger & Linux GPU)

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

1. **\`turn\`** *(root)* \u2014 Full user turn (\`mode\`, \`model\`, \`intent\`, \`tier\`, \`effort\`, \`continue\`).
2. **\`pipeline.route\`** \u2014 Intent + model routing (\`resolveTurnRoute\`).
3. **\`pipeline.grounding\`** \u2014 Workspace manifest/file grounding pack.
4. **Mode Execution**:
   - **Auto Mode**: \`auto.index\` -> \`auto.plan\` -> \`auto.execute\` -> \`auto.verify\` -> \`auto.fix\`
   - **Harness Mode**: \`harness.stage\` (\`PM\`, \`QA Manager\`, \`Architect\`, \`Dev\`, \`QA\`)
   - **Agent Loop**: \`loop.llm_step\` -> \`llm.streamChat\` + \`tool.exec\`
5. **\`llm.streamChat\` / \`llm.completeOnce\`** \u2014 \`content_chars\`, \`tool_calls\`, \`completion_tokens\`, \`tokens_per_sec\`.
6. **\`tool.exec\`** \u2014 Tool name, policy \`decision\`, \`approved\`, \`error\`, and \`output_chars\`.
7. **\`model.load\` / \`model.unload\`** \u2014 Exact payload & context length sent to LM Studio / Ollama.

---

## 4. Diagnostic Checklist (Symptom -> Root Cause -> Fix)

- **Slow \`First byte in Xms\` (> 15,000ms)**: Prompt eval is spilling from GPU VRAM into system RAM. Lower \`context_length\` (e.g. \`8192\` on 8GB VRAM for 9B models) or enable Flash Attention + Q8_0 KV Cache.
- **\`contentChars=0\` with high \`reasoningChars\`**: Model spent its budget in \`<think>\`. Lower reasoning effort to \`low\` or \`none\` for simple turns.
- **\`Load model ... HTTP 400\`**: Remove unsupported \`lmstudio_load_defaults\` keys from \`.studio_companion/config/context_config.json\`.
- **Linux GPU / OOM checks**: Run \`nvtop\`, \`nvidia-smi\`, or \`journalctl -k -g "oom|killed" --since "2 hours ago"\`.
- **Logs & Breakpoints**: \`Ctrl+Shift+P\` -> **Studio Companion: Open Logs** or press **\`F5\`** in the extension repo for live breakpoints.
`;
async function openDebugManual() {
  const doc = await vscode28.workspace.openTextDocument({
    content: DEBUG_MANUAL_MD,
    language: "markdown"
  });
  await vscode28.window.showTextDocument(doc, { preview: false });
}

// src/ui/sidebar/statusBarMenu.ts
var vscode29 = __toESM(require("vscode"));
var MENU_ITEMS = [
  { label: "Chat & Code Actions", kind: vscode29.QuickPickItemKind.Separator },
  { label: "$(comment-discussion) Open Chat", description: "Focus Studio Companion sidebar", commandId: "studioCompanion.openChat" },
  { label: "$(selection) Send Selection to Chat", description: "Attach active editor selection", commandId: "studioCompanion.attachSelection" },
  { label: "$(question) Ask About Code", description: "Attach selection & ask a question", commandId: "studioCompanion.askWithContext" },
  { label: "$(sparkle) Inline Quick Edit", description: "Ctrl+Alt+K / Cmd+Alt+K", commandId: "studioCompanion.inlineEdit" },
  { label: "Models & MCP", kind: vscode29.QuickPickItemKind.Separator },
  { label: "$(symbol-misc) Select Default Model", description: "Pick primary coding model", commandId: "studioCompanion.selectDefaultModel" },
  { label: "$(zap) Select Fast / Small Model", description: "Pick small model for chat & routing", commandId: "studioCompanion.selectFastModel" },
  { label: "$(refresh) Refresh Models", description: "Reload model list from provider", commandId: "studioCompanion.refreshModels" },
  { label: "$(plug) Reload MCP Servers", description: "Reconnect configured MCP servers", commandId: "studioCompanion.reloadMcp" },
  { label: "Project Configuration", kind: vscode29.QuickPickItemKind.Separator },
  { label: "$(note) Edit Project System Prompt", description: ".studio_companion/config/system_prompt.md", commandId: "studioCompanion.editSystemPrompt" },
  { label: "$(list-tree) Build File Index (/project_index)", description: "Build & open .studio_companion/scratch_pad/project_index/_index.md", commandId: "studioCompanion.buildProjectFileIndex" },
  { label: "$(map) Index Project (/project_read)", description: "Build & open .studio_companion/project_pad/_index.md", commandId: "studioCompanion.indexProject" },
  { label: "$(compass) Edit Project Design Guide", description: ".studio_companion/config/rules.md", commandId: "studioCompanion.editDesignRules" },
  { label: "$(law) Edit Project Ruleset", description: ".studio_companion/config/ruleset.md", commandId: "studioCompanion.editRuleset" },
  { label: "$(person-add) Create or Open Persona", description: ".studio_companion/config/personas/", commandId: "studioCompanion.createPersona" },
  { label: "$(workflow) Create or Open Pipeline", description: ".studio_companion/config/pipelines/", commandId: "studioCompanion.createPipeline" },
  { label: "$(paintcan) Edit Panel Theme Config", description: ".studio_companion/config/theme_config.json", commandId: "studioCompanion.editThemeConfig" },
  { label: "$(gear) Open Studio Companion Settings", description: "VS Code extension settings", commandId: "workbench.action.openSettings", args: ["studioCompanion"] },
  { label: "Logs, Tracing & Diagnostics", kind: vscode29.QuickPickItemKind.Separator },
  { label: "$(output) Open Logs", description: "Show Studio Companion output channel", commandId: "studioCompanion.openLogs" },
  { label: "$(pulse) Start Arize Phoenix (Trace UI)", description: "Launch OTLP trace viewer on :6006", commandId: "studioCompanion.launchPhoenix" },
  { label: "$(book) Open Debug Manual", description: "View debugging reference", commandId: "studioCompanion.openDebugManual" },
  { label: "$(lifebuoy) Troubleshooting & Freeze Guide", description: "Local model & freeze prevention tips", commandId: "studioCompanion.troubleshootingGuide" },
  { label: "$(bug) Create Debug Report", description: "Generate diagnostic report file", commandId: "studioCompanion.createDebugReport" },
  { label: "$(clippy) Copy Debug Report", description: "Copy diagnostic report to clipboard", commandId: "studioCompanion.copyDebugReport" }
];
async function showStudioCompanionQuickMenu() {
  const picked = await vscode29.window.showQuickPick(MENU_ITEMS, {
    title: "Studio Companion",
    placeHolder: "Choose an action, model, config, or diagnostic tool...",
    matchOnDescription: true
  });
  if (!picked?.commandId) return;
  await vscode29.commands.executeCommand(picked.commandId, ...picked.args ?? []);
}
function createStudioCompanionStatusBar() {
  const item = vscode29.window.createStatusBarItem("studioCompanion.menu", vscode29.StatusBarAlignment.Right, 100);
  item.text = "$(sparkle) Studio Companion";
  item.tooltip = "Studio Companion \u2014 Click for all commands, models, config & diagnostics";
  item.command = "studioCompanion.openQuickMenu";
  item.show();
  return item;
}

// src/extension.ts
function activate(context) {
  const outputChannel = vscode30.window.createOutputChannel("Studio Companion");
  const diffProvider = new DiffContentProvider();
  setRuntimeHost(createVscodeRuntimeHost(outputChannel, diffProvider));
  let syncingProviderCfg = false;
  const syncTracer = () => {
    const c = vscode30.workspace.getConfiguration("studioCompanion");
    configureTracer({ enabled: c.get("enableTracing", true), endpoint: c.get("traceEndpoint") || c.get("jaegerEndpoint") || "http://localhost:6006/v1/traces" });
  };
  syncTracer();
  logInfo("Extension", "Studio Companion activating");
  const provider = new SidebarProvider(context.extensionUri, diffProvider);
  const inlineProvider = new StudioInlineCompletionProvider(provider.client, () => provider.getSelectedModelId());
  context.subscriptions.push(
    outputChannel,
    provider,
    inlineProvider,
    defaultMcpManager,
    createStudioCompanionStatusBar(),
    vscode30.workspace.registerTextDocumentContentProvider(DiffContentProvider.scheme, diffProvider),
    vscode30.window.registerWebviewViewProvider(SidebarProvider.viewType, provider, { webviewOptions: { retainContextWhenHidden: true } }),
    vscode30.languages.registerCodeActionsProvider({ scheme: "file" }, new StudioCodeActionProvider(), { providedCodeActionKinds: StudioCodeActionProvider.providedCodeActionKinds }),
    vscode30.languages.registerInlineCompletionItemProvider([{ scheme: "file" }, { scheme: "untitled" }], inlineProvider)
  );
  context.subscriptions.push(
    vscode30.commands.registerCommand("studioCompanion.openQuickMenu", () => void showStudioCompanionQuickMenu()),
    vscode30.commands.registerCommand("studioCompanion.openChat", () => vscode30.commands.executeCommand("studioCompanion.chatView.focus")),
    vscode30.commands.registerCommand("studioCompanion.attachSelection", () => {
      provider.attachActiveSelection();
      vscode30.commands.executeCommand("studioCompanion.chatView.focus");
    }),
    vscode30.commands.registerCommand("studioCompanion.refreshModels", () => provider.refreshModels()),
    vscode30.commands.registerCommand("studioCompanion.buildProjectFileIndex", async () => {
      const root = vscode30.workspace.workspaceFolders?.[0]?.uri;
      if (!root) {
        vscode30.window.showInformationMessage("Open a workspace folder to build project_index.");
        return;
      }
      const res = await runProjectIndex();
      vscode30.window.showInformationMessage(`Studio Companion: File index updated (${res.totalFiles} files, +${res.added}/~${res.updated}/-${res.removed}).`);
      try {
        await vscode30.window.showTextDocument(await vscode30.workspace.openTextDocument(vscode30.Uri.joinPath(root, ".studio_companion", "scratch_pad", "project_index", "_index.md")), { preview: false });
      } catch {
      }
    }),
    vscode30.commands.registerCommand("studioCompanion.indexProject", async () => {
      const root = vscode30.workspace.workspaceFolders?.[0]?.uri;
      if (!root) {
        vscode30.window.showInformationMessage("Open a workspace folder to index the project.");
        return;
      }
      await vscode30.window.withProgress({ location: vscode30.ProgressLocation.Notification, title: "Studio Companion: Indexing project (/project_read)..." }, async (p) => {
        const res = await runProjectRead(provider.client, provider.getSelectedModelId(), (msg) => p.report({ message: msg }));
        vscode30.window.showInformationMessage(`Studio Companion: Indexed ${res.totalFiles} files (${res.updatedFiles} updated).`);
      });
      const indexUri = vscode30.Uri.joinPath(root, ".studio_companion", "project_pad", "_index.md");
      try {
        await vscode30.window.showTextDocument(await vscode30.workspace.openTextDocument(indexUri), { preview: false });
      } catch {
      }
    }),
    vscode30.commands.registerCommand("studioCompanion.reloadMcp", () => void defaultMcpManager.refreshAll().then((s) => vscode30.window.showInformationMessage(`Studio Companion: Loaded ${s.filter((x) => x.connected).length} MCP server(s).`))),
    vscode30.commands.registerCommand("studioCompanion.askWithContext", (prompt) => {
      provider.attachActiveSelection();
      vscode30.commands.executeCommand("studioCompanion.chatView.focus");
      if (prompt) provider.prefillPrompt(prompt);
    }),
    vscode30.commands.registerCommand("studioCompanion.createPersona", async () => {
      const dirPath = await ensurePersonasDir();
      if (!dirPath) {
        vscode30.window.showInformationMessage("Open a workspace folder to create personas in .studio_companion/config/personas/.");
        return;
      }
      const rawName = await vscode30.window.showInputBox({ prompt: "Enter persona handle (e.g. security-auditor, product-manager)", placeHolder: "security-auditor" });
      if (!rawName) return;
      const slug = rawName.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
      if (!slug) return;
      const fileUri = vscode30.Uri.joinPath(vscode30.Uri.file(dirPath), `${slug}.md`);
      try {
        await vscode30.workspace.fs.stat(fileUri);
      } catch {
        await vscode30.workspace.fs.writeFile(fileUri, Buffer.from(`# ${rawName.trim()}

Describe this persona's role, priorities, and rules here.
`, "utf8"));
      }
      await vscode30.window.showTextDocument(await vscode30.workspace.openTextDocument(fileUri), { preview: false });
    }),
    vscode30.commands.registerCommand("studioCompanion.createPipeline", async () => {
      const dirPath = await ensurePipelinesDir();
      if (!dirPath) {
        vscode30.window.showInformationMessage("Open a workspace folder to create pipelines in .studio_companion/config/pipelines/.");
        return;
      }
      const rawName = await vscode30.window.showInputBox({ prompt: "Enter pipeline ID (e.g. strict-qa, docs-only)", placeHolder: "strict-qa" });
      if (!rawName) return;
      const slug = rawName.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
      if (!slug) return;
      const fileUri = vscode30.Uri.joinPath(vscode30.Uri.file(dirPath), `${slug}.json`);
      try {
        await vscode30.workspace.fs.stat(fileUri);
      } catch {
        const starter = {
          id: slug,
          name: rawName.trim(),
          description: "Custom sandboxed multi-stage pipeline with state machine.",
          stateMachine: { initialState: "ANALYZE", states: ["ANALYZE", "EXECUTE", "DONE"], transitions: { ANALYZE: { onSuccess: "EXECUTE" }, EXECUTE: { onSuccess: "DONE", onFailure: "EXECUTE", maxVisits: 2 } } },
          stages: [
            { id: "analyze", state: "ANALYZE", name: "Analyze", modelTier: "primary", prompt: "Analyze the request:\n\n{{request}}", sandbox: { readOnly: true, allowTerminal: false, maxSteps: 8 }, gate: "approval" },
            { id: "execute", state: "EXECUTE", name: "Execute", modelTier: "primary", prompt: "Implement the approved plan:\n\n{{request}}\n\nPlan:\n{{prev_output}}", sandbox: { writablePaths: ["src/**", "tests/**"], maxSteps: 14 }, onFailure: "retry", maxRetries: 1 }
          ]
        };
        await vscode30.workspace.fs.writeFile(fileUri, Buffer.from(JSON.stringify(starter, null, 2) + "\n", "utf8"));
      }
      await vscode30.window.showTextDocument(await vscode30.workspace.openTextDocument(fileUri), { preview: false });
    }),
    vscode30.commands.registerCommand("studioCompanion.editThemeConfig", async () => {
      const cfgPath = await ensureThemeConfig();
      if (!cfgPath) {
        vscode30.window.showInformationMessage("Open a workspace folder to edit .studio_companion/config/theme_config.json.");
        return;
      }
      await vscode30.window.showTextDocument(await vscode30.workspace.openTextDocument(vscode30.Uri.file(cfgPath)), { preview: false });
    }),
    vscode30.commands.registerCommand("studioCompanion.inlineEdit", () => void provider.runInlineEdit()),
    vscode30.commands.registerCommand("studioCompanion.copyDebugReport", () => {
      const ver = String(vscode30.extensions.getExtension("studio-companion.studio-companion")?.packageJSON?.version || "0.13.6");
      void provider.copyDebugReport(ver);
    }),
    vscode30.commands.registerCommand("studioCompanion.createDebugReport", () => {
      const ver = String(vscode30.extensions.getExtension("studio-companion.studio-companion")?.packageJSON?.version || "0.13.6");
      void provider.createDebugReport(ver);
    }),
    vscode30.commands.registerCommand("studioCompanion.openLogs", () => showLogs()),
    vscode30.commands.registerCommand("studioCompanion.troubleshootingGuide", () => void openTroubleshootingGuide()),
    vscode30.commands.registerCommand("studioCompanion.openDebugManual", () => void openDebugManual()),
    vscode30.commands.registerCommand("studioCompanion.launchPhoenix", async () => {
      const term = vscode30.window.terminals.find((t) => t.name === "Arize Phoenix") ?? vscode30.window.createTerminal("Arize Phoenix");
      term.show(true);
      const cmd = await commandExists("uvx") ? "uvx arize-phoenix serve" : `${await commandExists("python3") ? "python3" : "python"} -m phoenix.server.main serve`;
      term.sendText(cmd);
      void vscode30.env.openExternal(vscode30.Uri.parse("http://localhost:6006"));
    }),
    vscode30.workspace.onDidChangeConfiguration(async (e) => {
      if (e.affectsConfiguration("studioCompanion.enableTracing") || (e.affectsConfiguration("studioCompanion.traceEndpoint") || e.affectsConfiguration("studioCompanion.jaegerEndpoint"))) syncTracer();
      if (syncingProviderCfg) return;
      const c = vscode30.workspace.getConfiguration("studioCompanion");
      syncingProviderCfg = true;
      try {
        if (e.affectsConfiguration("studioCompanion.provider")) {
          const nextUrl = resolveBaseUrlForProviderChange(c.get("provider") || "auto", c.get("baseUrl") || "");
          if (nextUrl) await c.update("baseUrl", nextUrl, vscode30.ConfigurationTarget.Global);
        } else if (e.affectsConfiguration("studioCompanion.baseUrl")) {
          const nextProv = resolveProviderForUrlChange(c.get("baseUrl") || "", c.get("provider") || "auto");
          if (nextProv) await c.update("provider", nextProv, vscode30.ConfigurationTarget.Global);
        }
      } finally {
        syncingProviderCfg = false;
      }
    }),
    vscode30.commands.registerCommand("studioCompanion.selectFastModel", () => void pickModelForSetting(() => provider.client.listModels(), "fastModel", "Fast / Small Model")),
    vscode30.commands.registerCommand("studioCompanion.selectDefaultModel", () => void pickModelForSetting(() => provider.client.listModels(), "defaultModel", "Default Model")),
    vscode30.commands.registerCommand("studioCompanion.editDesignRules", async () => {
      const rulesPath = await ensureRulesFile();
      if (!rulesPath) {
        vscode30.window.showInformationMessage("Open a workspace folder to edit .studio_companion/config/rules.md.");
        return;
      }
      await vscode30.window.showTextDocument(await vscode30.workspace.openTextDocument(vscode30.Uri.file(rulesPath)), { preview: false });
    }),
    vscode30.commands.registerCommand("studioCompanion.editRuleset", async () => {
      const rulesPath = await ensureRulesetFile();
      if (!rulesPath) {
        vscode30.window.showInformationMessage("Open a workspace folder to edit .studio_companion/config/ruleset.md.");
        return;
      }
      await vscode30.window.showTextDocument(await vscode30.workspace.openTextDocument(vscode30.Uri.file(rulesPath)), { preview: false });
    }),
    vscode30.commands.registerCommand("studioCompanion.editSystemPrompt", async () => {
      const root = vscode30.workspace.workspaceFolders?.[0]?.uri;
      if (!root) {
        vscode30.window.showInformationMessage("Open a workspace folder to edit .studio_companion/config/system_prompt.md.");
        return;
      }
      const dirUri = vscode30.Uri.joinPath(root, ".studio_companion", "config");
      const fileUri = vscode30.Uri.joinPath(dirUri, "system_prompt.md");
      const legacyUri = vscode30.Uri.joinPath(root, ".studio_companion", "system_prompt.md");
      await vscode30.workspace.fs.createDirectory(dirUri);
      try {
        await vscode30.workspace.fs.stat(fileUri);
      } catch {
        try {
          const legacyBytes = await vscode30.workspace.fs.readFile(legacyUri);
          await vscode30.workspace.fs.writeFile(fileUri, legacyBytes);
          await vscode30.workspace.fs.delete(legacyUri, { useTrash: false });
        } catch {
          await vscode30.workspace.fs.writeFile(fileUri, Buffer.from("# Project System Instructions\n\nAdd coding conventions, architecture rules, or preferred commands for Studio Companion here.\n", "utf8"));
        }
      }
      await vscode30.window.showTextDocument(await vscode30.workspace.openTextDocument(fileUri), { preview: false });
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
