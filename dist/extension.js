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

// src/core/config/contextConfigResolvers.ts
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
var init_contextConfigResolvers = __esm({
  "src/core/config/contextConfigResolvers.ts"() {
    "use strict";
    init_contextConfigTypes();
  }
});

// src/core/config/contextConfigTypes.ts
var DEFAULT_CONTEXT_LIMIT, DEFAULT_MAX_AGENT_STEPS, MAX_AGENT_STEPS_CAP, DEFAULT_MAX_TOOL_RETRIES, DEFAULT_DEVELOPMENT_GRANULARITY, DEFAULT_MAX_FILE_LINES, DEFAULT_STREAM_IDLE_TIMEOUT_SECONDS, DEFAULT_TERMINAL_TIMEOUT_SECONDS, DEFAULT_LLM_ROUTER_TIMEOUT_MS, DEFAULT_STREAM_BATCH_INTERVAL_MS, DEFAULT_TOOL_OUTPUT_MAX_CHARS, DEFAULT_ROUTING_CONFIG, DEFAULT_LOAD_DEFAULTS, DEFAULT_CONTEXT_CONFIG;
var init_contextConfigTypes = __esm({
  "src/core/config/contextConfigTypes.ts"() {
    "use strict";
    init_contextConfigResolvers();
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

// src/engine/context/context.ts
function estimateTextTokens(text) {
  return Math.max(1, Math.ceil(text.length / 4));
}
function getWorkspaceSummary() {
  const host = getRuntimeHost();
  const root = host.getWorkspaceRoot();
  const folderName = root ? path8.basename(root) : "No workspace open";
  const ed = host.editor?.getActiveEditorContext?.();
  const openTabs = ed?.openFiles?.slice(0, 12) ?? [];
  const activeLine = ed?.relPath ? ed.relPath : "none";
  return `Workspace: ${folderName}. Open tabs: ${openTabs.join(", ") || "none"}. Active editor: ${activeLine}.`;
}
var path8;
var init_context = __esm({
  "src/engine/context/context.ts"() {
    "use strict";
    path8 = __toESM(require("path"));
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

// src/infra/storage/scratchpadProblems.ts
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
var init_scratchpadProblems = __esm({
  "src/infra/storage/scratchpadProblems.ts"() {
    "use strict";
    init_scratchpad();
  }
});

// src/infra/storage/scratchpadReset.ts
async function clearSessionScratchFiles() {
  for (const [file, template] of Object.entries(RESET_TEMPLATES)) {
    try {
      await writeScratchFile(file, template);
    } catch (err) {
      logWarn("Scratchpad", `Reset write skipped for ${file}`, err);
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
      } catch (err) {
        logWarn("Scratchpad", `Restore write skipped for ${file}`, err);
      }
    }
  }
}
var RESET_TEMPLATES;
var init_scratchpadReset = __esm({
  "src/infra/storage/scratchpadReset.ts"() {
    "use strict";
    init_scratchpad();
    init_logger();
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
    await fs10.promises.unlink(getScratchFilePath("last_edited.md"));
  } catch (err) {
    logWarn("ScratchpadLogs", "last_edited.md reset skipped", err);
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
  } catch (err) {
    logWarn("ScratchpadLogs", "completed.md append skipped", err);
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
  } catch (err) {
    logWarn("ScratchpadLogs", "work_log.md append skipped", err);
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
  } catch (err) {
    logWarn("ScratchpadLogs", "user_queries.md append skipped", err);
  }
}
var fs10;
var init_scratchpadLogs = __esm({
  "src/infra/storage/scratchpadLogs.ts"() {
    "use strict";
    fs10 = __toESM(require("fs"));
    init_scratchpad();
    init_logger();
    init_scratchpadReset();
  }
});

// src/infra/storage/scratchpad.ts
function getScratchDirPath() {
  const root = getActiveWorkspaceRootPath();
  if (!root) throw new Error("Open a workspace folder to use Express Mode.");
  return path10.join(root, ...SCRATCH_REL);
}
function getScratchFilePath(file) {
  return path10.join(getScratchDirPath(), file);
}
async function ensureScratchPadDir() {
  await fs11.promises.mkdir(getScratchDirPath(), { recursive: true });
}
async function writeScratchFile(file, content) {
  await ensureScratchPadDir();
  await fs11.promises.writeFile(getScratchFilePath(file), content.trim() + "\n", "utf8");
}
async function readScratchFile(file) {
  try {
    return await fs11.promises.readFile(getScratchFilePath(file), "utf8");
  } catch {
    return "";
  }
}
function parseHandoffTasks(handoffContent) {
  const tasks = [];
  let idx = 0;
  for (const line of handoffContent.split("\n")) {
    const m = line.match(/^\s*-\s*\[( |x|X)\]\s+(.+)$/);
    if (!m) continue;
    tasks.push({ index: idx++, title: m[2].trim(), done: m[1].toLowerCase() === "x", rawLine: line });
  }
  return tasks;
}
async function markHandoffTaskDone(taskIndex, note) {
  const content = await readScratchFile("handoff.md");
  if (!content) return;
  let current = 0;
  const updated = content.split("\n").map((line) => {
    const m = line.match(/^(\s*-\s*\[)( |x|X)(\]\s+.+)$/);
    if (!m) return line;
    if (current !== taskIndex) {
      current++;
      return line;
    }
    current++;
    return `${m[1]}x${m[3]}${note ? ` \u2014 _${note}_` : ""}`;
  }).join("\n");
  await writeScratchFile("handoff.md", updated);
}
var fs11, path10, SCRATCH_REL;
var init_scratchpad = __esm({
  "src/infra/storage/scratchpad.ts"() {
    "use strict";
    fs11 = __toESM(require("fs"));
    path10 = __toESM(require("path"));
    init_workspaceRoot();
    init_scratchpadProblems();
    init_scratchpadLogs();
    SCRATCH_REL = [".studio_companion", "scratch_pad"];
  }
});

// src/core/config/designRules.ts
function getRulesPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path11.join(root, ...RULES_REL) : null;
}
async function ensureRulesFile(initialContent = DEFAULT_RULES_TEMPLATE) {
  const filePath = getRulesPath();
  if (!filePath) return null;
  try {
    fs12.mkdirSync(path11.dirname(filePath), { recursive: true });
    if (!fs12.existsSync(filePath)) fs12.writeFileSync(filePath, initialContent, "utf8");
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
    const text = fs12.existsSync(filePath) ? fs12.readFileSync(filePath, "utf8").trim() : "";
    rulesCache = { path: filePath, at: now, text };
    return text;
  } catch {
    return "";
  }
}
var fs12, path11, RULES_REL, DEFAULT_RULES_TEMPLATE, rulesCache;
var init_designRules = __esm({
  "src/core/config/designRules.ts"() {
    "use strict";
    fs12 = __toESM(require("fs"));
    path11 = __toESM(require("path"));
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

// src/core/config/guidanceGenerator.ts
function detectWorkspaceStackSummary() {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return "Unknown workspace stack";
  const markers = ["package.json", "tsconfig.json", "Cargo.toml", "pyproject.toml", "requirements.txt", "go.mod", "pom.xml", "build.gradle"];
  const found = markers.filter((m) => fs13.existsSync(path12.join(root, m)));
  return found.length > 0 ? `Detected project files: ${found.join(", ")}` : "General workspace";
}
function buildGuidanceMessages(stackInfo, rulesetText) {
  return [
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
}
function buildFallbackGuidance(stackInfo, rulesetText) {
  return [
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
async function generateGuidanceFromRuleset(client, modelId, signal) {
  const rulesetText = [readRulesTextSync(), readRulesetTextSync()].filter(Boolean).join("\n\n");
  const stackInfo = detectWorkspaceStackSummary();
  const messages = buildGuidanceMessages(stackInfo, rulesetText);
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
  if (!distilled) distilled = buildFallbackGuidance(stackInfo, rulesetText);
  await writeScratchFile("guidance.md", distilled);
  clearGuidanceCache();
  logInfo("Ruleset", "Generated .studio_companion/scratch_pad/guidance.md");
  return distilled;
}
var fs13, path12;
var init_guidanceGenerator = __esm({
  "src/core/config/guidanceGenerator.ts"() {
    "use strict";
    fs13 = __toESM(require("fs"));
    path12 = __toESM(require("path"));
    init_scratchpad();
    init_runtimeHost();
    init_logger();
    init_designRules();
    init_ruleset();
  }
});

// src/core/config/ruleset.ts
function getRulesetPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path13.join(root, ...RULESET_REL) : null;
}
async function ensureRulesetFile(initialContent = DEFAULT_RULESET_TEMPLATE) {
  const filePath = getRulesetPath();
  if (!filePath) return null;
  try {
    fs14.mkdirSync(path13.dirname(filePath), { recursive: true });
    if (!fs14.existsSync(filePath)) fs14.writeFileSync(filePath, initialContent, "utf8");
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
    const text = fs14.existsSync(filePath) ? fs14.readFileSync(filePath, "utf8").trim() : "";
    rulesetCache = { path: filePath, at: now, text };
    return text;
  } catch (err) {
    return "";
  }
}
function clearGuidanceCache() {
  guidanceCache = null;
}
function readGuidanceTextSync() {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return "";
  const filePath = path13.join(root, ".studio_companion", "scratch_pad", "guidance.md");
  const now = Date.now();
  if (guidanceCache && guidanceCache.path === filePath && now - guidanceCache.at < 2e3) return guidanceCache.text;
  try {
    const text = fs14.existsSync(filePath) ? fs14.readFileSync(filePath, "utf8").trim() : "";
    guidanceCache = { path: filePath, at: now, text };
    return text;
  } catch (err) {
    return "";
  }
}
async function hasGuidanceOrRuleset() {
  const existingGuidance = await readScratchFile("guidance.md");
  if (existingGuidance.trim()) return true;
  if (readRulesetTextSync().trim()) return true;
  return false;
}
var fs14, path13, RULESET_REL, DEFAULT_RULESET_TEMPLATE, rulesetCache, guidanceCache;
var init_ruleset = __esm({
  "src/core/config/ruleset.ts"() {
    "use strict";
    fs14 = __toESM(require("fs"));
    path13 = __toESM(require("path"));
    init_scratchpad();
    init_runtimeHost();
    init_logger();
    init_guidanceGenerator();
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
  const norm2 = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  if (!norm2) return null;
  if (norm2.startsWith(".studio_companion/scratch_pad/") && !/\.(md|json|txt)$/i.test(norm2)) {
    return `Blocked: "${relPath}" is inside .studio_companion/scratch_pad/ (reserved for .md/.json state). Write code and tests in the project directory (e.g. src/ or tests/).`;
  }
  if (norm2.startsWith(".studio_companion/") || /\.(md|json|lock|txt|csv|svg|ya?ml|toml|ini|env)$/i.test(norm2)) return null;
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

// src/engine/routing/methodologyPrompts.ts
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
var init_methodologyPrompts = __esm({
  "src/engine/routing/methodologyPrompts.ts"() {
    "use strict";
  }
});

// src/engine/routing/methodologyDefaults.ts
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
    init_methodologyPrompts();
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
  } catch (err) {
    console.warn("[methodology] persistence skipped:", err);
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
  if (!vscode23.workspace.workspaceFolders?.length) return;
  opts.onMarkPrompted();
  if (await hasGuidanceOrRuleset()) return;
  void vscode23.window.showInformationMessage(
    "Studio Companion: No project guidance found. Add custom rules or generate stack best practices?",
    "Accept Defaults (Best Practices)",
    "Add Custom Rules",
    "Skip"
  ).then(async (choice) => {
    if (choice === "Accept Defaults (Best Practices)") {
      opts.post({ type: "agentStatus", status: "Generating project guidance.md...", phase: "GUIDANCE" });
      await generateGuidanceFromRuleset(opts.client, opts.modelId);
      opts.post({ type: "agentStatus", status: "", phase: "" });
      vscode23.window.showInformationMessage(
        "Studio Companion: Created .studio_companion/scratch_pad/guidance.md with stack best practices."
      );
    } else if (choice === "Add Custom Rules") {
      const uri = await ensureRulesetFile();
      if (uri) {
        const doc = await vscode23.workspace.openTextDocument(uri);
        await vscode23.window.showTextDocument(doc, { preview: false });
        vscode23.window.showInformationMessage(
          "Edit .studio_companion/config/ruleset.md and save \u2014 Studio Companion will distill it into guidance.md automatically."
        );
      }
    }
  });
}
async function exportChatTranscript(uiMessages, post) {
  const root = vscode23.workspace.workspaceFolders?.[0]?.uri;
  if (!root || uiMessages.length === 0) {
    post({ type: "info", message: "Nothing to export yet." });
    return;
  }
  const dirUri = vscode23.Uri.joinPath(root, ".studio_companion", "scratch_pad", "exports");
  await vscode23.workspace.fs.createDirectory(dirUri);
  const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const fileUri = vscode23.Uri.joinPath(dirUri, `chat-${stamp}.md`);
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
  await vscode23.workspace.fs.writeFile(fileUri, Buffer.from(lines.join("\n"), "utf8"));
  const doc = await vscode23.workspace.openTextDocument(fileUri);
  await vscode23.window.showTextDocument(doc, { preview: false });
}
var vscode23;
var init_projectSetup = __esm({
  "src/ui/workspace/projectSetup.ts"() {
    "use strict";
    vscode23 = __toESM(require("vscode"));
    init_ruleset();
  }
});

// src/ui/workspace/targetFolderPicker.ts
async function promptOpenWorkspaceFolder() {
  const pick2 = await vscode24.window.showInformationMessage(
    "No project folder is open. Which folder would you like to work with?",
    "Choose Folder",
    "Cancel"
  );
  if (pick2 !== "Choose Folder") return;
  const chosen = await vscode24.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, canSelectMany: false, openLabel: "Open Folder" });
  if (chosen?.[0]) await vscode24.commands.executeCommand("vscode.openFolder", chosen[0]);
}
async function listFolderCandidates(folders) {
  if (folders.length > 1) {
    return folders.map((f) => ({ label: `$(folder) ${f.name}`, description: f.uri.fsPath, targetPath: f.name }));
  }
  const root = folders[0];
  try {
    const entries = await vscode24.workspace.fs.readDirectory(root.uri);
    const skip = /* @__PURE__ */ new Set([".git", "node_modules", "dist", ".studio_companion", "target", "__pycache__", ".venv"]);
    const subdirs = entries.filter(([name, kind]) => kind === vscode24.FileType.Directory && !skip.has(name) && !name.startsWith(".")).map(([name]) => name).sort((a, b) => a.localeCompare(b));
    if (subdirs.length < 2) return [];
    const candidates = [{ label: `$(root-folder) Entire workspace (${root.name})`, description: "Work across the whole repository", targetPath: "." }];
    for (const dir of subdirs.slice(0, 20)) candidates.push({ label: `$(folder) ${dir}/`, description: `Scope work to ${dir}/`, targetPath: `${dir}/` });
    return candidates;
  } catch {
    return [];
  }
}
async function resolveTargetFolderIfNeeded(opts) {
  const folders = vscode24.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    await promptOpenWorkspaceFolder();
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
  const candidates = await listFolderCandidates(folders);
  if (candidates.length === 0) return null;
  const picked = await vscode24.window.showQuickPick(candidates, {
    placeHolder: wantsFolderChange ? "Select the new folder you would like to work with" : "Which folder would you like to work with? (saved in scratch_pad/target_folder.md)"
  });
  if (picked) {
    await setSavedTargetFolder(picked.targetPath);
    return picked.targetPath;
  }
  return savedFolder;
}
var vscode24;
var init_targetFolderPicker = __esm({
  "src/ui/workspace/targetFolderPicker.ts"() {
    "use strict";
    vscode24 = __toESM(require("vscode"));
    init_scratchpad();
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
var init_turnSetup = __esm({
  "src/ui/controllers/turnSetup.ts"() {
    "use strict";
    init_types();
    init_methodology();
    init_projectSetup();
    init_targetFolderPicker();
  }
});

// src/extension.ts
var extension_exports = {};
__export(extension_exports, {
  activate: () => activate,
  deactivate: () => deactivate
});
module.exports = __toCommonJS(extension_exports);
var vscode49 = __toESM(require("vscode"));

// src/infra/llm/modelApi.ts
init_logger();

// src/core/logging/tracer.ts
var import_node_async_hooks = require("node:async_hooks");
var import_node_crypto = require("node:crypto");

// src/core/logging/jaegerFormatter.ts
function toJaegerTag(a) {
  if (a.value.boolValue !== void 0) return { key: a.key, type: "bool", value: a.value.boolValue };
  if (a.value.intValue !== void 0) return { key: a.key, type: "int64", value: Number(a.value.intValue) };
  if (a.value.doubleValue !== void 0) return { key: a.key, type: "float64", value: a.value.doubleValue };
  return { key: a.key, type: "string", value: a.value.stringValue ?? "" };
}
function formatJaegerSpan(traceID, s) {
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
}
function formatJaegerUiTraces(spans, serviceName = "studio-companion") {
  const byTrace = /* @__PURE__ */ new Map();
  for (const s of spans) {
    const arr = byTrace.get(s.traceId) ?? [];
    arr.push(s);
    byTrace.set(s.traceId, arr);
  }
  const data = Array.from(byTrace.entries()).map(([traceID, traceSpans]) => ({
    traceID,
    spans: traceSpans.map((s) => formatJaegerSpan(traceID, s)),
    processes: { p1: { serviceName, tags: [] } },
    warnings: null
  }));
  return { data, spanCount: spans.length };
}

// src/core/logging/tracer.ts
init_logger();

// src/core/logging/protobufWire.ts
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
function concatBytes(parts) {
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
var ld = (field, bytes) => bytes.length ? concatBytes([tag(field, 2), varint(bytes.length), bytes]) : new Uint8Array(0);
var strField = (field, s) => s ? ld(field, enc.encode(s)) : new Uint8Array(0);
var encodeUtf8 = (s) => enc.encode(s);
function hexBytes(hex, len) {
  const clean = hex.replace(/[^0-9a-f]/gi, "").padStart(len * 2, "0").slice(0, len * 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

// src/core/logging/otlpProtobuf.ts
function encodeAttr(a) {
  let anyVal = new Uint8Array(0);
  if (a.value.stringValue !== void 0) anyVal = ld(1, encodeUtf8(a.value.stringValue));
  else if (a.value.boolValue !== void 0) anyVal = concatBytes([tag(2, 0), varint(a.value.boolValue ? 1 : 0)]);
  else if (a.value.intValue !== void 0) anyVal = concatBytes([tag(3, 0), varint(BigInt(a.value.intValue))]);
  else if (a.value.doubleValue !== void 0) anyVal = concatBytes([tag(4, 1), double64(a.value.doubleValue)]);
  return concatBytes([strField(1, a.key), ld(2, anyVal)]);
}
function encodeSpan(s) {
  const parts = [
    ld(1, hexBytes(s.traceId, 16)),
    ld(2, hexBytes(s.spanId, 8)),
    ...s.parentSpanId ? [ld(4, hexBytes(s.parentSpanId, 8))] : [],
    strField(5, s.name),
    concatBytes([tag(6, 0), varint(s.kind || 1)]),
    concatBytes([tag(7, 1), fixed64(BigInt(s.startTimeUnixNano))]),
    concatBytes([tag(8, 1), fixed64(BigInt(s.endTimeUnixNano))]),
    ...s.attributes.map((a) => ld(9, encodeAttr(a))),
    ...s.events.map((ev) => ld(11, concatBytes([
      concatBytes([tag(1, 1), fixed64(BigInt(ev.timeUnixNano))]),
      strField(2, ev.name),
      ...ev.attributes.map((a) => ld(3, encodeAttr(a)))
    ]))),
    ld(15, concatBytes([
      ...s.status.message ? [strField(2, s.status.message)] : [],
      concatBytes([tag(3, 0), varint(s.status.code)])
    ]))
  ];
  return concatBytes(parts);
}
function encodeOtlpTraceRequest(spans, serviceName = "studio-companion", projectName) {
  const resAttrs = [{ key: "service.name", value: { stringValue: serviceName } }];
  if (projectName) resAttrs.push({ key: "openinference.project.name", value: { stringValue: projectName } });
  const resource = concatBytes(resAttrs.map((a) => ld(1, encodeAttr(a))));
  const scope = concatBytes([strField(1, "studio-companion.tracer"), strField(2, "1.0.0")]);
  const scopeSpans = concatBytes([ld(1, scope), ...spans.map((s) => ld(2, encodeSpan(s)))]);
  const resourceSpans = concatBytes([ld(1, resource), ld(2, scopeSpans)]);
  return ld(1, resourceSpans);
}

// src/core/logging/otlpSpanBuilder.ts
function encodeSpanAttrs(attrs) {
  if (!attrs) return [];
  return Object.entries(attrs).map(([key, val]) => {
    if (typeof val === "boolean") return { key, value: { boolValue: val } };
    if (typeof val === "number") {
      return Number.isInteger(val) ? { key, value: { intValue: String(val) } } : { key, value: { doubleValue: val } };
    }
    return { key, value: { stringValue: String(val).slice(0, 4e3) } };
  });
}
function buildOtlpSpanRecord(opts) {
  return {
    traceId: opts.traceId,
    spanId: opts.spanId,
    ...opts.parentSpanId ? { parentSpanId: opts.parentSpanId } : {},
    name: opts.name,
    kind: 1,
    startTimeUnixNano: opts.startNano,
    endTimeUnixNano: opts.endNano,
    attributes: encodeSpanAttrs(opts.attrs),
    events: opts.events,
    status: { code: opts.status === "ERROR" ? 2 : 1, ...opts.errorMessage ? { message: opts.errorMessage.slice(0, 400) } : {} }
  };
}

// src/core/logging/spanBuffer.ts
var pendingSpans = [];
var recentSpans = [];
var MAX_RECENT_SPANS = 250;
function pushRecentSpan(span) {
  recentSpans.push(span);
  if (recentSpans.length > MAX_RECENT_SPANS) recentSpans.shift();
}
function pushPendingSpan(span) {
  pendingSpans.push(span);
}
function drainPendingSpans() {
  return pendingSpans.splice(0, pendingSpans.length);
}
function requeuePendingSpans(spans) {
  pendingSpans.unshift(...spans);
  if (pendingSpans.length > MAX_RECENT_SPANS) pendingSpans.splice(0, pendingSpans.length - MAX_RECENT_SPANS);
}
function clearPendingSpans() {
  pendingSpans.length = 0;
}
function hasPendingSpans() {
  return pendingSpans.length > 0;
}
function getRecentSpans() {
  return [...recentSpans];
}

// src/core/logging/spanStore.ts
var fs = __toESM(require("node:fs"));
var path = __toESM(require("node:path"));
init_runtimeHost();
var MAX_PENDING_SPANS = 2e3;
var MAX_HISTORY_SPANS = 2e3;
function getLogsDir() {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return null;
  return path.join(root, ".studio_companion", "scratch_pad", "logs");
}
function getPendingPath() {
  const dir = getLogsDir();
  return dir ? path.join(dir, "pending_spans.jsonl") : null;
}
function getHistoryPath() {
  const dir = getLogsDir();
  return dir ? path.join(dir, "spans_history.jsonl") : null;
}
function appendJsonLine(filePath, entry, maxLines) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.appendFileSync(filePath, `${JSON.stringify(entry)}
`, "utf8");
    const stat = fs.statSync(filePath);
    if (stat.size < 25e5) return;
    const lines = fs.readFileSync(filePath, "utf8").split("\n").filter(Boolean);
    if (lines.length > maxLines) {
      fs.writeFileSync(filePath, `${lines.slice(-maxLines).join("\n")}
`, "utf8");
    }
  } catch (err) {
  }
}
function persistSpanToDisk(projectName, span) {
  const entry = { projectName, span };
  const pending2 = getPendingPath();
  if (pending2) appendJsonLine(pending2, entry, MAX_PENDING_SPANS);
  const history = getHistoryPath();
  if (history) appendJsonLine(history, entry, MAX_HISTORY_SPANS);
}
function readPendingSpansFromDisk() {
  const filePath = getPendingPath();
  if (!filePath || !fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const out = [];
    for (const line of raw.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed?.projectName && parsed?.span?.traceId && parsed?.span?.spanId) out.push(parsed);
      } catch (err) {
      }
    }
    return out;
  } catch (err) {
    return [];
  }
}
function writePendingSpansToDisk(entries) {
  const filePath = getPendingPath();
  if (!filePath) return;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const trimmed = entries.slice(-MAX_PENDING_SPANS);
    const body = trimmed.length ? `${trimmed.map((e) => JSON.stringify(e)).join("\n")}
` : "";
    fs.writeFileSync(filePath, body, "utf8");
  } catch (err) {
  }
}
function groupSpansByProject(entries) {
  const byProject = /* @__PURE__ */ new Map();
  for (const entry of entries) {
    const list = byProject.get(entry.projectName) ?? [];
    list.push(entry.span);
    byProject.set(entry.projectName, list);
  }
  return byProject;
}

// src/core/logging/tracer.ts
var spanStorage = new import_node_async_hooks.AsyncLocalStorage();
var flushTimer;
var configuredEnabled = true;
var lastWarnAt = 0;
var configuredEndpoint = "http://localhost:6006/v1/traces";
var configuredProject = "studio-companion";
function warnThrottled(msg, err) {
  const now = Date.now();
  if (now - lastWarnAt < 3e4) return;
  lastWarnAt = now;
  logWarn("Tracer", msg, err);
}
function configureTracer(opts) {
  if (typeof opts.enabled === "boolean") configuredEnabled = opts.enabled;
  if (typeof opts.endpoint === "string" && opts.endpoint.trim()) configuredEndpoint = opts.endpoint.trim();
  if (typeof opts.projectName === "string" && opts.projectName.trim()) configuredProject = opts.projectName.trim();
  logInfo("Tracer", `configured enabled=${configuredEnabled} project=${configuredProject} endpoint=${configuredEndpoint}`);
  if (configuredEnabled && configuredEndpoint) scheduleFlush(2e3);
}
var nowNano = () => (BigInt(Date.now()) * 1000000n).toString();
function buildOtlpPayload(spans, serviceName = "studio-companion") {
  return { resourceSpans: [{ resource: { attributes: [{ key: "service.name", value: { stringValue: serviceName } }, { key: "openinference.project.name", value: { stringValue: configuredProject } }] }, scopeSpans: [{ scope: { name: "studio-companion.tracer", version: "1.0.0" }, spans }] }] };
}
var buildRecentOtlpTracesJson = (serviceName = "studio-companion") => buildOtlpPayload(getRecentSpans(), serviceName);
function buildJaegerUiTracesJson(serviceName = "studio-companion") {
  return formatJaegerUiTraces(getRecentSpans(), serviceName);
}
function scheduleFlush(delayMs = 1200) {
  if (flushTimer || !configuredEnabled || !configuredEndpoint) return;
  flushTimer = setTimeout(() => {
    void flushTraces();
  }, delayMs);
  flushTimer.unref?.();
}
async function sendProjectBatch(project, spans) {
  try {
    const res = await fetch(configuredEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-protobuf", "x-project-name": project },
      body: Buffer.from(encodeOtlpTraceRequest(spans, "studio-companion", project)),
      signal: AbortSignal.timeout(4e3)
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 200);
      warnThrottled(`Collector ${configuredEndpoint} returned ${res.status} project=${project}${detail ? ` body=${detail}` : ""}`);
      return false;
    }
    logInfo("Tracer", `exported ${spans.length} span(s) to ${configuredEndpoint} project=${project}`);
    return true;
  } catch (err) {
    warnThrottled(`Export failed to ${configuredEndpoint} project=${project}`, err);
    return false;
  }
}
async function flushTraces() {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = void 0;
  }
  if (!configuredEnabled || !configuredEndpoint) {
    clearPendingSpans();
    return;
  }
  const diskPending = readPendingSpansFromDisk();
  const memPending = hasPendingSpans() ? drainPendingSpans() : [];
  if (!diskPending.length && !memPending.length) return;
  const remainingDisk = [];
  if (diskPending.length) {
    for (const [project, spans] of groupSpansByProject(diskPending)) {
      if (!await sendProjectBatch(project, spans)) remainingDisk.push(...spans.map((span) => ({ projectName: project, span })));
    }
    writePendingSpansToDisk(remainingDisk);
  } else if (memPending.length && !await sendProjectBatch(configuredProject, memPending)) requeuePendingSpans(memPending);
  if (remainingDisk.length || hasPendingSpans()) scheduleFlush(15e3);
}
function startSpan(name, attrs, parentOverride) {
  const parent = parentOverride ?? spanStorage.getStore();
  const context = { traceId: parent?.traceId || (0, import_node_crypto.randomBytes)(16).toString("hex"), spanId: (0, import_node_crypto.randomBytes)(8).toString("hex") };
  const startNano = nowNano(), spanAttrs = { ...attrs || {} }, events = [];
  let ended = false;
  return {
    context,
    setAttribute(key, value) {
      spanAttrs[key] = value;
    },
    addEvent(evName, evAttrs) {
      events.push({ timeUnixNano: nowNano(), name: evName, attributes: encodeSpanAttrs(evAttrs) });
    },
    end(status = "OK", errorMessage) {
      if (ended) return;
      ended = true;
      const span = buildOtlpSpanRecord({ traceId: context.traceId, spanId: context.spanId, parentSpanId: parent?.spanId, name, startNano, endNano: nowNano(), attrs: spanAttrs, events, status, errorMessage });
      pushRecentSpan(span);
      persistSpanToDisk(configuredProject, span);
      if (!configuredEnabled || !configuredEndpoint) return;
      pushPendingSpan(span);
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

// src/infra/llm/providerReasoning.ts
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
    return copy;
  }
  if (Array.isArray(target.content)) {
    copy[targetIdx] = {
      ...target,
      content: target.content.map((p, i) => i === 0 && p.type === "text" && !p.text.includes(tag2) ? { ...p, text: `${p.text}
${tag2}` } : p)
    };
  }
  return copy;
}

// src/infra/llm/providerDetect.ts
init_logger();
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
  } catch (err) {
    logWarn("ProviderDetect", "Optional /api/ps probe failed", err);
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

// src/infra/llm/modelListApi.ts
init_logger();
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

// src/infra/llm/modelApi.ts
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

// src/infra/llm/sseStreamParser.ts
init_logger();

// src/infra/llm/sseThinkSplitter.ts
function mergeToolCallDeltas(toolCallMap, deltas) {
  if (!deltas) return;
  for (const tcDelta of deltas) {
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
function createThinkTagSplitter(onToken, onReasoning) {
  let fullContent = "";
  let reasoningChars = 0;
  let inThinkTag = false;
  let tagCarry = "";
  const emitContent = (text) => {
    if (text) {
      fullContent += text;
      onToken(text);
    }
  };
  const emitThought = (text) => {
    if (text) {
      reasoningChars += text.length;
      onReasoning?.(text);
    }
  };
  const push = (chunk) => {
    let text = tagCarry + chunk;
    tagCarry = "";
    while (text.length > 0) {
      if (!inThinkTag) {
        const openIdx = text.indexOf("<think>");
        if (openIdx === -1) {
          const partialIdx = text.lastIndexOf("<");
          if (partialIdx !== -1 && "<think>".startsWith(text.slice(partialIdx))) {
            emitContent(text.slice(0, partialIdx));
            tagCarry = text.slice(partialIdx);
            break;
          }
          emitContent(text);
          break;
        }
        emitContent(text.slice(0, openIdx));
        inThinkTag = true;
        text = text.slice(openIdx + 7);
        continue;
      }
      const closeIdx = text.indexOf("</think>");
      if (closeIdx === -1) {
        const partialIdx = text.lastIndexOf("<");
        if (partialIdx !== -1 && "</think>".startsWith(text.slice(partialIdx))) {
          emitThought(text.slice(0, partialIdx));
          tagCarry = text.slice(partialIdx);
          break;
        }
        emitThought(text);
        break;
      }
      emitThought(text.slice(0, closeIdx));
      inThinkTag = false;
      text = text.slice(closeIdx + 8);
    }
  };
  const flush = () => {
    if (!tagCarry) return;
    if (inThinkTag) emitThought(tagCarry);
    else emitContent(tagCarry);
    tagCarry = "";
  };
  return { push, flush, getContent: () => fullContent, getReasoningChars: () => reasoningChars, addReasoningChars: (n) => {
    reasoningChars += n;
  } };
}

// src/infra/llm/sseStreamParser.ts
async function readSseChatStream(body, onToken, onReasoning, idleTimeoutMs = 18e4) {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  const splitter = createThinkTagSplitter(onToken, onReasoning);
  let buffer = "";
  let finishReason = "";
  let usage;
  const toolCallMap = /* @__PURE__ */ new Map();
  const startedAt = Date.now();
  let streamedChunks = 0;
  let firstByteAt = 0;
  const summary = () => {
    const tcs = Array.from(toolCallMap.values()).map((t) => t.function.name || "unnamed").join(",");
    return `chunks=${streamedChunks} contentChars=${splitter.getContent().length} reasoningChars=${splitter.getReasoningChars()} toolCalls=[${tcs}] finish=${finishReason || "none"} ms=${Date.now() - startedAt}`;
  };
  const timeoutSec = Math.round(idleTimeoutMs / 1e3);
  const readWithWatchdog = () => new Promise((resolve9, reject) => {
    const t = setTimeout(() => {
      logWarn("LLM:SSE", `Idle timeout (${timeoutSec}s) ${summary()} firstByte=${firstByteAt ? `${firstByteAt - startedAt}ms` : "never"}`);
      void reader.cancel().catch(() => void 0);
      reject(new Error(`LM Studio stream idle timeout (${timeoutSec}s)`));
    }, idleTimeoutMs);
    reader.read().then((r) => {
      clearTimeout(t);
      resolve9(r);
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
        void reader.cancel().catch(() => void 0);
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
          splitter.addReasoningChars(reasoningDelta.length);
          onReasoning?.(reasoningDelta);
        }
        if (delta.content) splitter.push(delta.content);
        mergeToolCallDeltas(toolCallMap, delta.tool_calls);
      } catch (err) {
        if (err instanceof Error && err.message.startsWith("LM Studio stream error:")) throw err;
        logWarn("LMStudioClient:SSE", `Malformed SSE chunk: ${payload.slice(0, 160)}`, err);
      }
    }
  }
  splitter.flush();
  const elapsedSec = Math.max(0.1, (Date.now() - startedAt) / 1e3);
  const genTokens = usage?.completion_tokens || streamedChunks;
  const tokensPerSec = genTokens > 0 ? Math.round(genTokens / elapsedSec * 10) / 10 : void 0;
  if (usage && tokensPerSec) usage = { ...usage, tokensPerSec };
  else if (!usage && tokensPerSec) usage = { prompt_tokens: 0, completion_tokens: streamedChunks, total_tokens: streamedChunks, tokensPerSec };
  return { content: splitter.getContent(), toolCalls: Array.from(toolCallMap.entries()).sort(([a], [b]) => a - b).map(([, tc]) => tc), usage };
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

// src/infra/llm/ollamaMessages.ts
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
          images.push(p.image_url.url.replace(/^data:[^;]+;base64,/, ""));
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
function applyOllamaChunk(chunk, toolCalls, onToken, onReasoning) {
  if (chunk.error) throw new Error(`Ollama error: ${chunk.error}`);
  if (chunk.message?.thinking) onReasoning?.(chunk.message.thinking);
  let contentDelta = "";
  if (chunk.message?.content) {
    contentDelta = chunk.message.content;
    onToken(contentDelta);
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
  if (!chunk.done) return { contentDelta, done: false };
  const p = chunk.prompt_eval_count || 0;
  const c = chunk.eval_count || 0;
  const tps = chunk.eval_duration && chunk.eval_duration > 0 && c > 0 ? Math.round(c / (chunk.eval_duration / 1e9) * 10) / 10 : void 0;
  return { contentDelta, usage: { prompt_tokens: p, completion_tokens: c, total_tokens: p + c, tokensPerSec: tps }, done: true };
}

// src/infra/llm/ollamaChat.ts
async function streamOllamaChat(opts) {
  const options = { temperature: opts.temperature };
  if (typeof opts.maxTokens === "number" && opts.maxTokens > 0) options.num_predict = opts.maxTokens;
  if (typeof opts.numCtx === "number" && opts.numCtx > 0) options.num_ctx = opts.numCtx;
  const body = { model: opts.model, messages: toOllamaMessages(opts.messages), stream: true, options };
  if (opts.tools.length > 0) body.tools = opts.tools;
  if (opts.reasoningEffort && opts.reasoningControl !== "off") body.think = opts.reasoningEffort !== "none";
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
  const readWithWatchdog = () => new Promise((resolve9, reject) => {
    const t = setTimeout(() => {
      void reader.cancel().catch(() => void 0);
      reject(new Error(`Ollama stream idle timeout (${timeoutSec}s)`));
    }, idleTimeoutMs);
    reader.read().then((r) => {
      clearTimeout(t);
      resolve9(r);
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
        const resChunk = applyOllamaChunk(JSON.parse(line), toolCalls, opts.onToken, opts.onReasoning);
        fullContent += resChunk.contentDelta;
        if (resChunk.usage) usage = resChunk.usage;
        if (resChunk.done) {
          streamDone = true;
          void reader.cancel().catch(() => void 0);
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
    signal: opts.signal,
    body: JSON.stringify({ model: opts.model, messages: toOllamaMessages(opts.messages), stream: true, think: false, options })
  }, `Ollama completion (${opts.model})`);
  if (!res.ok || !res.body) throw new Error(`Ollama error (${res.status}): ${await res.text().catch(() => "")}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "", out = "";
  for (; ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      const chunk = JSON.parse(line);
      if (chunk.error) throw new Error(`Ollama error: ${chunk.error}`);
      if (chunk.message?.content) out += chunk.message.content;
    }
  }
  return out;
}

// src/infra/llm/providerRegistry.ts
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
var adapters = [ollamaAdapter, openAiCompatibleAdapter];
function resolveProviderAdapter(ctx) {
  return adapters.find((a) => a.supports(ctx)) ?? openAiCompatibleAdapter;
}

// src/infra/llm/providerAdapter.ts
async function fetchWithReasoningFallback(ctx, body, messages, signal, label) {
  const url = `${ctx.baseUrl}/v1/chat/completions`;
  let res = await ctx.safeFetch(url, { method: "POST", headers: ctx.headers, body: JSON.stringify({ ...body, messages }), signal }, label);
  if (!res.ok && res.status === 400 && (body.reasoning_effort !== void 0 || body.chat_template_kwargs !== void 0)) {
    const errTxt = await res.text().catch(() => "");
    if (!/reasoning_effort|chat_template_kwargs|invalid_request_error/i.test(errTxt)) {
      throw new Error(`LLM error (400): ${errTxt}`);
    }
    logWarn("LLM", `${label} HTTP 400 reasoning fallback: ${errTxt.slice(0, 180)}`);
    const cleanBody = { ...body };
    delete cleanBody.reasoning_effort;
    delete cleanBody.chat_template_kwargs;
    res = await ctx.safeFetch(url, { method: "POST", headers: ctx.headers, body: JSON.stringify({ ...cleanBody, messages }), signal }, label);
  }
  return res;
}
var openAiCompatibleAdapter = {
  id: "openai-compatible",
  supports: () => true,
  completeOnce(ctx, model, messages, signal, temperature = 0.1) {
    return withSpan("llm.completeOnce", { model, msgs: messages.length, provider: ctx.provider }, async (span) => {
      const t0 = Date.now();
      logInfo("LLM", `completeOnce(stream) start model=${model} msgs=${messages.length} provider=${ctx.provider}`);
      const body = { model, messages, temperature, stream: true };
      const effectiveMsgs = applyProviderReasoning(body, messages, ctx.provider, "none", "auto");
      const res = await fetchWithReasoningFallback(ctx, body, effectiveMsgs, signal, `Chat completion (${model})`);
      if (!res.ok || !res.body) throw new Error(`LLM error (${res.status}): ${await res.text().catch(() => "")}`);
      const streamed = await readSseChatStream(res.body, () => void 0, void 0, ctx.streamIdleTimeoutMs);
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
        const res = await fetchWithReasoningFallback(ctx, body, msgs, opts.signal, `Stream chat (${opts.model})`);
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

// src/infra/llm/clientNetwork.ts
init_runtimeHost();
init_contextConfigTypes();
init_logger();
var RECOVERABLE_CONN_RE = /ECONNREFUSED|ECONNRESET|socket hang up|terminated|fetch failed|stream idle timeout|other side closed/i;
var CONN_REFUSED_RE = /ECONNREFUSED/i;
function isConnectionRefusedError(err) {
  const msg = err instanceof Error ? err.message : String(err);
  return CONN_REFUSED_RE.test(msg);
}
function isRecoverableConnectionError(err) {
  const msg = err instanceof Error ? err.message : String(err);
  return RECOVERABLE_CONN_RE.test(msg);
}
function computeBackoffMs(attempt, baseDelayMs = 3e3, jitter = Math.random()) {
  const exp = baseDelayMs * 2 ** Math.max(0, attempt - 1);
  return Math.round(exp * (1 + Math.min(1, Math.max(0, jitter)) * 0.3));
}
function abortableDelay(ms, signal) {
  return new Promise((resolve9) => {
    if (signal.aborted) {
      resolve9(false);
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve9(true);
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve9(false);
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
function readClientConfig() {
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
function buildAuthHeaders(apiToken) {
  const h2 = { "Content-Type": "application/json" };
  if (apiToken) h2["Authorization"] = `Bearer ${apiToken}`;
  return h2;
}
async function safeFetchWithHint(url, init, action) {
  try {
    return await fetch(url, init);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") throw err;
    const { message } = formatErrorDetails(err);
    const isRefused = CONN_REFUSED_RE.test(message);
    const isDropped = /ECONNRESET|terminated|socket hang up|other side closed/i.test(message);
    const hint = isRefused ? " \u2014 No server is listening on this port. Start Ollama/LM Studio (or wait if it is restarting)." : isDropped ? " \u2014 Connection dropped mid-request (server crash, timeout, or OOM). Lower defaultContextLimit if this repeats." : "";
    const wrapped = new Error(`${action} failed reaching ${url}: ${message}${hint}`);
    wrapped.cause = err;
    logError("LMStudioClient", `${action} network error`, wrapped);
    throw wrapped;
  }
}

// src/infra/llm/hostLock.ts
var crypto = __toESM(require("node:crypto"));
var fs2 = __toESM(require("node:fs"));
var os = __toESM(require("node:os"));
var path2 = __toESM(require("node:path"));
var LOCK_DIR = path2.join(os.tmpdir(), "studio-companion-locks");
var POLL_MS = 150;
var HEARTBEAT_MS = 15e3;
var STALE_MS = 45e3;
function isLocalEndpoint(baseUrl) {
  try {
    const host = new URL(baseUrl).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]" || host === "0.0.0.0" || host.endsWith(".local");
  } catch (err) {
    return false;
  }
}
function getHostLockPath(baseUrl) {
  let key = baseUrl.trim().toLowerCase();
  try {
    const u = new URL(baseUrl);
    key = `${u.protocol}//${u.hostname.toLowerCase()}:${u.port || (u.protocol === "https:" ? "443" : "80")}`;
  } catch (err) {
  }
  const hash = crypto.createHash("sha256").update(key).digest("hex").slice(0, 16);
  return path2.join(LOCK_DIR, `${hash}.lock`);
}
function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = err.code;
    return code === "EPERM";
  }
}
async function readLock(lockPath) {
  try {
    const parsed = JSON.parse(await fs2.promises.readFile(lockPath, "utf8"));
    if (typeof parsed.pid === "number" && typeof parsed.ts === "number") return { pid: parsed.pid, ts: parsed.ts };
    return null;
  } catch (err) {
    return null;
  }
}
function waitAbortable(ms, signal) {
  return new Promise((resolve9, reject) => {
    if (signal?.aborted) {
      const e = new Error("Aborted");
      e.name = "AbortError";
      reject(e);
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve9();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      const e = new Error("Aborted");
      e.name = "AbortError";
      reject(e);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
async function tryAcquire(lockPath) {
  await fs2.promises.mkdir(LOCK_DIR, { recursive: true });
  try {
    const handle = await fs2.promises.open(lockPath, "wx");
    try {
      await handle.writeFile(JSON.stringify({ pid: process.pid, ts: Date.now() }), "utf8");
    } finally {
      await handle.close();
    }
    return true;
  } catch (err) {
    if (err.code !== "EEXIST") throw err;
    const holder = await readLock(lockPath);
    if (!holder || !isPidAlive(holder.pid) || Date.now() - holder.ts > STALE_MS) {
      await fs2.promises.unlink(lockPath).catch(() => void 0);
    }
    return false;
  }
}
async function withHostLock(baseUrl, signal, fn) {
  if (!isLocalEndpoint(baseUrl)) return fn();
  const lockPath = getHostLockPath(baseUrl);
  while (!await tryAcquire(lockPath)) await waitAbortable(POLL_MS, signal);
  const timer = setInterval(() => {
    void fs2.promises.writeFile(lockPath, JSON.stringify({ pid: process.pid, ts: Date.now() }), "utf8").catch(() => void 0);
  }, HEARTBEAT_MS);
  timer.unref?.();
  try {
    return await fn();
  } finally {
    clearInterval(timer);
    const holder = await readLock(lockPath);
    if (!holder || holder.pid === process.pid) await fs2.promises.unlink(lockPath).catch(() => void 0);
  }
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
    return new Promise((resolve9, reject) => {
      const task = () => {
        this.activeReq = true;
        fn().then(resolve9, reject).finally(() => {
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
  buildCallContext() {
    const cfg = readClientConfig();
    return {
      baseUrl: cfg.baseUrl,
      headers: buildAuthHeaders(cfg.apiToken),
      safeFetch: safeFetchWithHint,
      provider: getCachedProvider(cfg.baseUrl, cfg.provider),
      ollamaUseNativeChat: cfg.ollamaUseNativeChat,
      numCtx: cfg.numCtx,
      streamIdleTimeoutMs: cfg.streamIdleTimeoutMs
    };
  }
  listModels() {
    const { baseUrl, apiToken, provider } = readClientConfig();
    return fetchModelsList(baseUrl, buildAuthHeaders(apiToken), safeFetchWithHint, provider);
  }
  loadModel(modelId, contextLength, loadDefaults) {
    const { baseUrl, apiToken, provider } = readClientConfig();
    return postLoadModel(baseUrl, buildAuthHeaders(apiToken), safeFetchWithHint, modelId, contextLength, loadDefaults, provider);
  }
  unloadModel(instanceId) {
    const { baseUrl, apiToken, provider } = readClientConfig();
    return postUnloadModel(baseUrl, buildAuthHeaders(apiToken), safeFetchWithHint, instanceId, provider);
  }
  completeInline(model, prefix, suffix, maxTokens, languageId, signal) {
    return this.enqueue(async () => {
      const ctx = this.buildCallContext();
      return withHostLock(ctx.baseUrl, signal, () => resolveProviderAdapter(ctx).completeInline(ctx, model, prefix, suffix, maxTokens, languageId, signal));
    }, "low");
  }
  completeOnce(model, messages, signal, temperatureOverride = 0.1) {
    return this.enqueue(async () => {
      const ctx = this.buildCallContext();
      return withHostLock(ctx.baseUrl, signal, () => resolveProviderAdapter(ctx).completeOnce(ctx, model, messages, signal, temperatureOverride));
    }, "low");
  }
  streamChat(model, messages, tools, signal, onToken, onReasoning, temperatureOverride, maxTokensOverride, reasoningEffort, reasoningControl) {
    return this.enqueue(async () => {
      const { temperature } = readClientConfig();
      const ctx = this.buildCallContext();
      return withHostLock(ctx.baseUrl, signal, () => resolveProviderAdapter(ctx).streamChat(ctx, {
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
      }));
    });
  }
};

// src/engine/modes/inline/inlineEdit.ts
var vscode2 = __toESM(require("vscode"));

// src/tools/diffProvider.ts
var vscode = __toESM(require("vscode"));
var DiffContentProvider = class _DiffContentProvider {
  static scheme = "studio-companion-diff";
  contents = /* @__PURE__ */ new Map();
  onDidChangeEmitter = new vscode.EventEmitter();
  onDidChange = this.onDidChangeEmitter.event;
  maxEntries = 40;
  provideTextDocumentContent(uri) {
    return this.contents.get(uri.toString()) ?? "";
  }
  setContent(id, content) {
    const uri = vscode.Uri.parse(`${_DiffContentProvider.scheme}:/${id}`);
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
    const uri = vscode.Uri.parse(`${_DiffContentProvider.scheme}:/${id}`);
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
    vscode2.window.showWarningMessage("Studio Companion: Select a model first to use Inline Edit.");
    return;
  }
  const editor = vscode2.window.activeTextEditor;
  if (!editor) {
    vscode2.window.showInformationMessage("Open a file in the editor to use Studio Companion Inline Edit.");
    return;
  }
  const sel = editor.selection;
  const range = sel.isEmpty ? editor.document.lineAt(sel.active.line).range : new vscode2.Range(sel.start, sel.end);
  const originalText = editor.document.getText(range);
  const instruction = await vscode2.window.showInputBox({
    prompt: "Studio Companion Inline Edit",
    placeHolder: 'Describe how to edit the selected code (e.g. "Add error handling")'
  });
  if (!instruction?.trim()) return;
  const relPath = vscode2.workspace.asRelativePath(editor.document.uri, false);
  const fullText = editor.document.getText();
  const replacement = await vscode2.window.withProgress(
    { location: vscode2.ProgressLocation.Notification, title: `Studio Companion: Editing ${relPath}...`, cancellable: true },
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
    const beforeUri = vscode2.Uri.parse(`${DiffContentProvider.scheme}:/${beforeId}/${relPath}`);
    const afterUri = vscode2.Uri.parse(`${DiffContentProvider.scheme}:/${afterId}/${relPath}`);
    await vscode2.commands.executeCommand("vscode.diff", beforeUri, afterUri, `Inline Edit Preview: ${relPath}`);
    choice = await vscode2.window.showInformationMessage(`Apply inline edit to ${relPath}?`, "Apply", "Discard");
  } finally {
    diffProvider.clear(beforeId);
    diffProvider.clear(afterId);
  }
  if (choice === "Apply") {
    const edit = new vscode2.WorkspaceEdit();
    edit.replace(editor.document.uri, range, replacement);
    await vscode2.workspace.applyEdit(edit);
    await editor.document.save();
  }
}

// src/infra/platform/stt.ts
var fs8 = __toESM(require("fs"));
var os5 = __toESM(require("os"));
var path7 = __toESM(require("path"));
var import_child_process2 = require("child_process");
init_logger();

// src/infra/platform/whisperClient.ts
var fs6 = __toESM(require("fs"));
var os4 = __toESM(require("os"));
var path6 = __toESM(require("path"));
init_runtimeHost();
init_logger();

// src/core/config/sttConfig.ts
var fs4 = __toESM(require("fs"));
var path4 = __toESM(require("path"));
init_runtimeHost();
init_logger();

// src/core/config/binaryResolver.ts
var fs3 = __toESM(require("fs"));
var os2 = __toESM(require("os"));
var path3 = __toESM(require("path"));
var import_child_process = require("child_process");
var import_util = require("util");
var execFileAsync = (0, import_util.promisify)(import_child_process.execFile);
async function resolveBinaryPath(cmd) {
  if (!cmd) return null;
  if (path3.isAbsolute(cmd) && fs3.existsSync(cmd)) return cmd;
  const checker = process.platform === "win32" ? "where" : "which";
  try {
    const { stdout } = await execFileAsync(checker, [cmd]);
    const first = stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (first) return first;
  } catch (err) {
  }
  const home = os2.homedir();
  const dirs = process.platform === "win32" ? [
    path3.join(home, ".local", "bin"),
    path3.join(home, "scoop", "shims"),
    path3.join(process.env.ProgramData || "C:\\ProgramData", "chocolatey", "bin")
  ] : [
    path3.join(home, ".local", "bin"),
    path3.join(home, ".cargo", "bin"),
    path3.join(home, "bin"),
    "/opt/homebrew/bin",
    "/usr/local/bin"
  ];
  const exts = process.platform === "win32" && !/\.(exe|cmd|bat)$/i.test(cmd) ? ["", ".exe", ".cmd", ".bat"] : [""];
  for (const dir of dirs) {
    for (const ext of exts) {
      const full = path3.join(dir, cmd + ext);
      if (fs3.existsSync(full)) return full;
    }
  }
  return null;
}
async function commandExists(cmd) {
  return await resolveBinaryPath(cmd) !== null;
}

// src/core/config/sttConfig.ts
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
    const raw = await fs4.promises.readFile(path4.join(root, ...STT_CONFIG_REL), "utf8");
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
  } catch (err) {
    return vsDef;
  }
}
async function ensureSttConfig() {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return null;
  const filePath = path4.join(root, ...STT_CONFIG_REL);
  try {
    fs4.mkdirSync(path4.dirname(filePath), { recursive: true });
    if (!fs4.existsSync(filePath)) {
      fs4.writeFileSync(filePath, JSON.stringify({ notes: DEFAULT_STT_CONFIG.notes }, null, 2) + "\n", "utf8");
    }
    return filePath;
  } catch (err) {
    logWarn("STT", "Could not create stt_config.json", err);
    return null;
  }
}

// src/infra/platform/whisperTransports.ts
var fs5 = __toESM(require("fs"));
var os3 = __toESM(require("os"));
var path5 = __toESM(require("path"));
async function transcribeViaHttp(wavPath, cfg) {
  const bytes = fs5.readFileSync(wavPath);
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: "audio/wav" }), path5.basename(wavPath));
  form.append("model", cfg.httpModel || "whisper-1");
  if (cfg.language) form.append("language", cfg.language);
  const headers = {};
  if (cfg.httpApiKey) headers["Authorization"] = `Bearer ${cfg.httpApiKey}`;
  const res = await fetch(cfg.httpEndpoint, { method: "POST", headers, body: form });
  if (!res.ok) throw new Error(`STT HTTP ${res.status} from ${cfg.httpEndpoint}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  const json = await res.json();
  return (json.text || "").trim();
}
async function transcribeViaWhisperCli(wavPath, cfg, onNoBinary) {
  const candidates = [cfg.whisperBinary, "whisper-cli", "whisper-cpp", "faster-whisper", "whisper-ctranslate2", "whisper"].filter(Boolean);
  let binary = "";
  for (const c of candidates) {
    const resolved = await resolveBinaryPath(c);
    if (resolved) {
      binary = resolved;
      break;
    }
  }
  if (!binary) return onNoBinary();
  const baseBin = path5.basename(binary);
  if (baseBin === "whisper" || baseBin === "faster-whisper" || baseBin === "whisper-ctranslate2") {
    await execFileAsync(binary, [wavPath, "--model", cfg.whisperModelPath || "base", "--language", cfg.language || "en", "--output_format", "txt", "--output_dir", path5.dirname(wavPath)], { timeout: 18e4 });
    const txtPath = wavPath.replace(/\.wav$/i, ".txt");
    try {
      return fs5.existsSync(txtPath) ? fs5.readFileSync(txtPath, "utf8").trim() : "";
    } finally {
      if (fs5.existsSync(txtPath)) fs5.unlinkSync(txtPath);
    }
  }
  let modelPath = cfg.whisperModelPath;
  if (!modelPath) {
    const home = os3.homedir();
    for (const d of [path5.join(home, ".local", "share", "whisper.cpp"), path5.join(home, ".cache", "whisper"), path5.join(home, "models")]) {
      if (!fs5.existsSync(d)) continue;
      const found = fs5.readdirSync(d).find((f) => /^ggml-.*\.bin$/i.test(f));
      if (found) {
        modelPath = path5.join(d, found);
        break;
      }
    }
  }
  const args = ["-f", wavPath, "-nt", "-l", cfg.language || "en"];
  if (modelPath) args.push("-m", modelPath);
  const { stdout } = await execFileAsync(binary, args, { timeout: 18e4 });
  return stdout.trim();
}

// src/infra/platform/whisperClient.ts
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
  if (missing) return `${tail} \u2014 Fix: ${pyPath || "python3"} -m pip install --user ${missing[1]} (or use a venv / pipx install faster-whisper).`;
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
  const home = os4.homedir();
  add(path6.join(home, ".local", "pipx", "venvs", "faster-whisper", ...pySub));
  add(path6.join(home, ".local", "pipx", "venvs", "openai-whisper", ...pySub));
  add(await resolveBinaryPath("python3"));
  add(await resolveBinaryPath("python"));
  return out;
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
async function transcribeWavFile(wavPath) {
  const cfg = await readSttConfig();
  if (cfg.provider === "http" || cfg.provider === "auto" && cfg.httpEndpoint) {
    if (!cfg.httpEndpoint) throw new Error('STT provider is set to "http" but httpEndpoint is empty in .studio_companion/config/stt_config.json.');
    return transcribeViaHttp(wavPath, cfg);
  }
  try {
    return await transcribeViaWhisperCli(wavPath, cfg, () => runPythonWhisperFallback(wavPath, cfg));
  } catch (cliErr) {
    logWarn("STT", "Local whisper CLI unavailable or failed", cliErr);
    await ensureSttConfig();
    throw new Error(`Local Whisper STT failed: ${formatWhisperExecError(cliErr)}`);
  }
}

// src/infra/platform/sttRecorderCmd.ts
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

// src/infra/platform/sttLiveSnapshot.ts
var fs7 = __toESM(require("fs"));
var WAV_HEADER_SIZE = 44;
var SAMPLE_RATE = 16e3;
var CHANNELS = 1;
var BITS_PER_SAMPLE = 16;
var MIN_PCM_BYTES = 16e3 * 2;
function buildWavHeader(dataSize) {
  const header = Buffer.alloc(WAV_HEADER_SIZE);
  const byteRate = SAMPLE_RATE * CHANNELS * (BITS_PER_SAMPLE / 8);
  const blockAlign = CHANNELS * (BITS_PER_SAMPLE / 8);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(CHANNELS, 22);
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(BITS_PER_SAMPLE, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);
  return header;
}
async function snapshotWavWithHeader(srcWav, dstWav) {
  if (!fs7.existsSync(srcWav)) return false;
  const stat = await fs7.promises.stat(srcWav);
  const rawDataSize = stat.size - WAV_HEADER_SIZE;
  if (rawDataSize < MIN_PCM_BYTES) return false;
  const alignedSize = rawDataSize - rawDataSize % 2;
  if (alignedSize < MIN_PCM_BYTES) return false;
  const fh = await fs7.promises.open(srcWav, "r");
  try {
    const pcm = Buffer.allocUnsafe(alignedSize);
    const { bytesRead } = await fh.read(pcm, 0, alignedSize, WAV_HEADER_SIZE);
    const evenRead = bytesRead - bytesRead % 2;
    if (evenRead < MIN_PCM_BYTES) return false;
    const header = buildWavHeader(evenRead);
    await fs7.promises.writeFile(dstWav, Buffer.concat([header, pcm.subarray(0, evenRead)]));
    return true;
  } finally {
    await fh.close();
  }
}

// src/infra/platform/stt.ts
var LIVE_POLL_MS = 2500;
var NativeMicRecorder = class {
  proc = null;
  wavPath = null;
  cmdName = "";
  stderrChunks = [];
  pollTimer = null;
  liveInFlight = false;
  lastPartial = "";
  recordingGen = 0;
  isRecording() {
    return this.proc !== null;
  }
  async start(onPartial) {
    if (this.proc) return;
    const outWav = path7.join(os5.tmpdir(), `studio-companion-stt-${Date.now()}.wav`);
    const { cmd, args } = await resolveRecorderCommand(outWav);
    logInfo("STT", `Starting mic capture: ${cmd} ${args.join(" ")}`);
    const gen = ++this.recordingGen;
    this.wavPath = outWav;
    this.cmdName = cmd;
    this.stderrChunks = [];
    this.lastPartial = "";
    this.liveInFlight = false;
    this.proc = (0, import_child_process2.spawn)(cmd, args, { stdio: ["pipe", "ignore", "pipe"], windowsHide: true });
    this.proc.stderr?.on("data", (chunk) => this.stderrChunks.push(chunk.toString("utf8")));
    this.proc.on("error", (err) => logError("STT", `Recorder process error (${cmd})`, err));
    if (onPartial) this.startLivePolling(gen, outWav, onPartial);
  }
  startLivePolling(gen, wavPath, onPartial) {
    this.pollTimer = setInterval(() => {
      if (this.liveInFlight || !this.proc || this.recordingGen !== gen) return;
      this.liveInFlight = true;
      const tmpWav = path7.join(os5.tmpdir(), `studio-companion-stt-live-${gen}-${Date.now()}.wav`);
      void (async () => {
        try {
          if (!await snapshotWavWithHeader(wavPath, tmpWav)) return;
          const text = (await transcribeWavFile(tmpWav)).trim();
          if (this.recordingGen === gen && this.proc && text && text !== this.lastPartial) {
            this.lastPartial = text;
            onPartial(text);
          }
        } catch (err) {
          logWarn("STT", "Live partial transcription skipped", err);
        } finally {
          this.liveInFlight = false;
          try {
            if (fs8.existsSync(tmpWav)) fs8.unlinkSync(tmpWav);
          } catch (err) {
            logWarn("STT", "Temp live wav cleanup skipped", err);
          }
        }
      })();
    }, LIVE_POLL_MS);
  }
  stopLivePolling() {
    this.recordingGen++;
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }
  async stopAndTranscribe() {
    this.stopLivePolling();
    const proc = this.proc, wavPath = this.wavPath, cmdName = this.cmdName;
    this.proc = null;
    this.wavPath = null;
    this.cmdName = "";
    if (!proc || !wavPath) return "";
    await new Promise((resolve9) => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve9();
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
      } else proc.kill("SIGINT");
      setTimeout(() => {
        try {
          proc.kill("SIGKILL");
        } catch (err) {
          logWarn("STT", "Recorder kill skipped", err);
        }
        done();
      }, 1500);
    });
    try {
      if (!fs8.existsSync(wavPath) || fs8.statSync(wavPath).size < 128) {
        const stderr = this.stderrChunks.join("").trim();
        throw new Error(`No audio captured from microphone.${stderr ? ` Recorder output: ${stderr.slice(0, 200)}` : ""}`);
      }
      return await transcribeWavFile(wavPath);
    } finally {
      try {
        if (fs8.existsSync(wavPath)) fs8.unlinkSync(wavPath);
      } catch (err) {
        logWarn("STT", "Temp wav cleanup skipped", err);
      }
    }
  }
  cancel() {
    this.stopLivePolling();
    const proc = this.proc, wavPath = this.wavPath;
    this.proc = null;
    this.wavPath = null;
    if (proc) try {
      proc.kill("SIGKILL");
    } catch (err) {
      logWarn("STT", "Recorder cancel kill skipped", err);
    }
    if (wavPath && fs8.existsSync(wavPath)) try {
      fs8.unlinkSync(wavPath);
    } catch (err) {
      logWarn("STT", "Temp wav cleanup skipped", err);
    }
  }
};

// src/ui/sidebar/attentionNotifier.ts
var vscode3 = __toESM(require("vscode"));
var AttentionNotifier = class {
  constructor(postToWebview) {
    this.postToWebview = postToWebview;
    this.statusBar = vscode3.window.createStatusBarItem(vscode3.StatusBarAlignment.Right, 120);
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
    this.statusBar.backgroundColor = needsAction ? new vscode3.ThemeColor("statusBarItem.warningBackground") : void 0;
    this.statusBar.show();
    if (this.view) {
      this.view.badge = { value: 1, tooltip: message };
      if (needsAction && !this.view.visible) {
        this.view.show?.(true);
      }
    }
    this.postToWebview({ type: "attentionAlert", level, message, needsAction });
    const showToast = needsAction ? vscode3.window.showWarningMessage : vscode3.window.showInformationMessage;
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

// src/ui/workspace/attachments.ts
var vscode7 = __toESM(require("vscode"));
init_context();

// src/ui/workspace/editorContext.ts
var vscode4 = __toESM(require("vscode"));
init_context();
function getActiveSelection() {
  const editor = vscode4.window.activeTextEditor;
  if (!editor || editor.selection.isEmpty) return null;
  const relPath = vscode4.workspace.asRelativePath(editor.document.uri, false);
  return {
    filePath: relPath,
    languageId: editor.document.languageId,
    startLine: editor.selection.start.line + 1,
    endLine: editor.selection.end.line + 1,
    text: editor.document.getText(editor.selection)
  };
}
function getActiveFileSnapshot() {
  const editor = vscode4.window.activeTextEditor;
  if (!editor || editor.document.uri.scheme !== "file") return null;
  const doc = editor.document;
  const relPath = vscode4.workspace.asRelativePath(doc.uri, false);
  let content = doc.getText();
  const lineCount = doc.lineCount;
  if (lineCount > 400) {
    const start = Math.max(0, editor.selection.active.line - 120);
    const end = Math.min(lineCount - 1, editor.selection.active.line + 120);
    const snippet = doc.getText(new vscode4.Range(start, 0, end, 1e4));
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
    const doc = await vscode4.workspace.openTextDocument(uri);
    const relPath = vscode4.workspace.asRelativePath(uri, false);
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
  const norm2 = String(relPath || "").replace(/\\/g, "/").replace(/^\.\//, "");
  if (!norm2) return false;
  const base = path9.posix.basename(norm2);
  if (norm2 === ".git/config" || norm2.startsWith(".git/")) return true;
  if (SECRET_BASENAME_RE.test(base) || SECRET_EXT_RE.test(base)) return true;
  for (const pat of readExtraIgnorePatterns()) {
    const clean = pat.replace(/\\/g, "/").replace(/^\.\//, "");
    if (norm2 === clean || norm2.startsWith(clean.endsWith("/") ? clean : `${clean}/`) || base === clean) {
      return true;
    }
  }
  return false;
}

// src/tools/tools.ts
var fs33 = __toESM(require("fs"));
init_runtimeHost();
init_fileLimitGuard();

// src/tools/coreEditSchemas.ts
var CORE_EDIT_TOOLS = [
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

// src/tools/coreReadSchemas.ts
var CORE_READ_TOOLS = [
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
  }
];

// src/tools/coreToolSchemas.ts
var CORE_TOOLS = [...CORE_READ_TOOLS, ...CORE_EDIT_TOOLS];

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

// src/tools/webToolSchemas.ts
var WEB_TOOLS = [
  {
    type: "function",
    function: {
      name: "web_search",
      description: "Search the web using the configured unlimited provider (DuckDuckGo by default, or self-hosted SearXNG). Returns titles, URLs, and snippets.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search query string." },
          max_results: { type: "number", description: "Number of results to return (1-10, default 5)." }
        },
        required: ["query"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "fetch_url",
      description: "Fetch a public http/https webpage and return its readable text content (HTML stripped).",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "Absolute http:// or https:// URL to fetch." },
          max_chars: { type: "number", description: "Maximum characters to return (500-20000, default 6000)." }
        },
        required: ["url"]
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
  "get_definition",
  "web_search",
  "fetch_url"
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
var ALL_TOOLS = [...CORE_TOOLS, ...PRO_TOOLS, ...GIT_TOOLS, ...WEB_TOOLS];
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
    if (name === "search_text" || name === "get_diagnostics" || name === "get_symbols" || name === "find_references" || name === "get_definition" || name === "web_search" || name === "fetch_url") return "analysis";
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

// src/tools/gitTools.ts
var import_child_process4 = require("child_process");
var import_util3 = require("util");
init_runtimeHost();

// src/infra/storage/gitIgnoreGuard.ts
var fs15 = __toESM(require("fs"));
var path14 = __toESM(require("path"));
var IGNORE_ENTRY = ".studio_companion/";
async function ensureStudioCompanionGitignored(root) {
  if (!root) return false;
  try {
    await fs15.promises.access(path14.join(root, ".git"));
  } catch {
    return false;
  }
  const giPath = path14.join(root, ".gitignore");
  const existing = await fs15.promises.readFile(giPath, "utf8").catch(() => "");
  const lines = existing.split(/\r?\n/).map((l) => l.trim());
  if (lines.some((l) => l === ".studio_companion" || l === ".studio_companion/" || l === "/.studio_companion" || l === "/.studio_companion/")) {
    return false;
  }
  const sep5 = existing.length === 0 || existing.endsWith("\n") ? "" : "\n";
  await fs15.promises.writeFile(giPath, `${existing}${sep5}${IGNORE_ENTRY}
`, "utf8");
  return true;
}
function isStudioCompanionPath(relPath) {
  const norm2 = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  return norm2 === ".studio_companion" || norm2.startsWith(".studio_companion/");
}

// src/tools/gitWorkflow.ts
var import_child_process3 = require("child_process");
var import_util2 = require("util");
init_runtimeHost();
var execFileAsync2 = (0, import_util2.promisify)(import_child_process3.execFile);
async function isGitRepo() {
  const cwd = getRuntimeHost().getWorkspaceRoot();
  if (!cwd) return false;
  try {
    await execFileAsync2("git", ["rev-parse", "--is-inside-work-tree"], { cwd });
    return true;
  } catch (err) {
    return false;
  }
}
async function getCurrentGitBranch() {
  const cwd = getRuntimeHost().getWorkspaceRoot();
  if (!cwd) return null;
  try {
    const { stdout } = await execFileAsync2("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd });
    return stdout.trim() || null;
  } catch (err) {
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
  } catch (err) {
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
  } catch (err) {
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

// src/tools/gitTools.ts
var execFileAsync3 = (0, import_util3.promisify)(import_child_process4.execFile);
async function executeGitTool(name, args) {
  const cwd = getRuntimeHost().getWorkspaceRoot();
  if (!name.startsWith("git_")) return null;
  if (!cwd) return { output: "Error: No workspace folder open." };
  switch (name) {
    case "git_status": {
      const { stdout } = await execFileAsync3("git", ["status", "--short", "--branch"], { cwd });
      return { output: (stdout || "(clean working tree)").slice(0, 8e3) };
    }
    case "git_diff": {
      const gitArgs = ["diff"];
      if (args.staged) gitArgs.push("--staged");
      if (args.path) gitArgs.push("--", String(args.path));
      const { stdout } = await execFileAsync3("git", gitArgs, { cwd, maxBuffer: 1024 * 1024 });
      return { output: (stdout || "(no diff)").slice(0, 12e3) };
    }
    case "git_log": {
      const limit = Math.min(30, Math.max(1, Number(args.limit) || 10));
      const { stdout } = await execFileAsync3("git", ["log", "-n", String(limit), "--oneline", "--decorate"], { cwd });
      return { output: (stdout || "(no commits)").slice(0, 8e3) };
    }
    case "git_create_branch": {
      const branch = String(args.branch || "").trim().replace(/[^a-zA-Z0-9._/-]/g, "-");
      if (!branch) return { output: "Error: Branch name is required." };
      const { stdout, stderr } = await execFileAsync3("git", ["checkout", "-b", branch], { cwd });
      return { output: [stdout, stderr].filter(Boolean).join("\n") || `Switched to new branch ${branch}` };
    }
    case "git_commit": {
      const msg = String(args.message || "").trim();
      if (!msg) return { output: "Error: Commit message is required." };
      await ensureStudioCompanionGitignored(cwd);
      const files = Array.isArray(args.files) ? args.files.map(String).filter((f) => Boolean(f) && !isStudioCompanionPath(f)) : [];
      if (files.length > 0) await execFileAsync3("git", ["add", "--", ...files], { cwd });
      else await execFileAsync3("git", ["add", "-A", "--", ".", ":!.studio_companion"], { cwd });
      const statusRes = await execFileAsync3("git", ["status", "--porcelain"], { cwd });
      if (!statusRes.stdout.trim()) return { output: "Nothing to commit (working tree clean)." };
      const { stdout, stderr } = await execFileAsync3("git", ["commit", "-m", msg], { cwd });
      return { output: [stdout, stderr].filter(Boolean).join("\n").slice(0, 8e3) };
    }
    case "git_push": {
      const remote = String(args.remote || "origin").trim() || "origin";
      let branch = args.branch ? String(args.branch).trim() : "";
      if (!branch) {
        const bRes = await execFileAsync3("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd });
        branch = bRes.stdout.trim();
      }
      const { stdout, stderr } = await execFileAsync3("git", ["push", "-u", remote, branch], { cwd, timeout: 3e4 });
      return { output: [stdout, stderr].filter(Boolean).join("\n") || `Pushed ${branch} to ${remote}` };
    }
    default:
      return null;
  }
}

// src/tools/lspTools.ts
var fs16 = __toESM(require("fs"));
var path15 = __toESM(require("path"));
init_runtimeHost();
function resolveWorkspaceFilePath(relPath) {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root || !relPath) return null;
  const resolved = path15.resolve(root, relPath);
  if (resolved !== root && !resolved.startsWith(root + path15.sep)) return null;
  return resolved;
}
async function runLspTool(name, args) {
  const relPath = String(args.path || "").trim();
  if (isSensitiveFilePath(relPath)) return `Blocked: "${relPath}" is a protected secret/sensitive file.`;
  const fullPath = resolveWorkspaceFilePath(relPath);
  if (!fullPath) return `Tool error: Invalid workspace path "${relPath}".`;
  if (name === "read_range") {
    const text = await fs16.promises.readFile(fullPath, "utf8");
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
var fs26 = __toESM(require("fs"));
init_runtimeHost();

// src/infra/storage/projectIndex.ts
var fs21 = __toESM(require("fs"));
var path20 = __toESM(require("path"));
init_workspaceRoot();

// src/infra/storage/projectPadScanner.ts
var fs18 = __toESM(require("fs"));
var path17 = __toESM(require("path"));

// src/infra/storage/projectPadExtractors.ts
var fs17 = __toESM(require("fs"));
var path16 = __toESM(require("path"));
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
async function readScannedFileInfo(rootDir, fullPath, fileName) {
  try {
    const stat = await fs17.promises.stat(fullPath);
    if (stat.size > 256 * 1024) return null;
    const raw = await fs17.promises.readFile(fullPath, "utf8");
    const relPath = path16.relative(rootDir, fullPath).replace(/\\/g, "/");
    const relDir = path16.dirname(relPath).replace(/\\/g, "/");
    return {
      relPath,
      relDir: relDir === "." ? "(root)" : relDir,
      fileName,
      lineCount: raw ? raw.split("\n").length : 0,
      mtimeMs: Math.round(stat.mtimeMs),
      size: stat.size,
      imports: extractImports(raw),
      exports: extractExports(raw),
      preview: raw.split("\n").filter((l) => l.trim()).slice(0, 18).join("\n").slice(0, 900)
    };
  } catch {
    return null;
  }
}

// src/infra/storage/projectPadScanner.ts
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
      entries = await fs18.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (results.length >= maxFiles || signal?.aborted) break;
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith(".")) await walk(path17.join(dir, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;
      if (!CODE_EXTS.has(path17.extname(entry.name).toLowerCase())) continue;
      const info = await readScannedFileInfo(rootDir, path17.join(dir, entry.name), entry.name);
      if (!info) continue;
      results.push(info);
      if (results.length % 12 === 0) await yieldEventLoop();
    }
  };
  await walk(rootDir);
  return results;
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
var fs19 = __toESM(require("fs"));
var path18 = __toESM(require("path"));
var nextReqId = 1;
function resolveWorkerPath() {
  const candidates = [
    path18.join(__dirname, "repoWorker.js"),
    path18.join(__dirname, "..", "dist", "repoWorker.js")
  ];
  return candidates.find((p) => fs19.existsSync(p)) || null;
}
async function runRepoWorkerTask(type, payload, timeoutMs = 2e4) {
  const workerPath = resolveWorkerPath();
  if (!workerPath) return null;
  return new Promise((resolve9) => {
    let settled = false;
    const worker2 = new import_worker_threads.Worker(workerPath);
    const id = nextReqId++;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker2.terminate();
      resolve9(val);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    worker2.on("message", (msg) => {
      if (msg.id !== id) return;
      finish(msg.ok ? msg.result ?? null : null);
    });
    worker2.on("error", () => finish(null));
    worker2.on("exit", () => finish(null));
    worker2.postMessage({ id, type, payload });
  });
}

// src/infra/storage/projectIndex.ts
init_logger();

// src/infra/storage/projectIndexStore.ts
var fs20 = __toESM(require("fs"));
var path19 = __toESM(require("path"));
init_workspaceRoot();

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

// src/infra/storage/projectIndexStore.ts
var INDEX_REL = [".studio_companion", "scratch_pad", "project_index"];
var cachedIndex = null;
function getIndexDirPath() {
  const root = getActiveWorkspaceRootPath();
  return root ? path19.join(root, ...INDEX_REL) : null;
}
function setCachedProjectIndex(root, entries) {
  cachedIndex = { root, at: Date.now(), entries };
}
function readProjectIndexEntriesSync() {
  const root = getActiveWorkspaceRootPath();
  const dir = getIndexDirPath();
  if (!root || !dir) return [];
  const now = Date.now();
  if (cachedIndex && cachedIndex.root === root && now - cachedIndex.at < 2e3) return cachedIndex.entries;
  const manifestPath = path19.join(dir, "files.json");
  try {
    if (!fs20.existsSync(manifestPath)) return [];
    const parsed = JSON.parse(fs20.readFileSync(manifestPath, "utf8"));
    const entries = Object.values(parsed).sort((a, b) => a.relPath.localeCompare(b.relPath));
    cachedIndex = { root, at: now, entries };
    return entries;
  } catch {
    return [];
  }
}
async function loadExistingIndexMap(manifestPath) {
  try {
    if (fs20.existsSync(manifestPath)) return JSON.parse(await fs20.promises.readFile(manifestPath, "utf8"));
  } catch {
    return {};
  }
  return {};
}
async function writeProjectIndexFiles(manifestPath, indexMdPath, existing, entries) {
  await fs20.promises.writeFile(manifestPath, JSON.stringify(existing, null, 2), "utf8");
  await fs20.promises.writeFile(indexMdPath, formatProjectIndexMarkdown(entries), "utf8");
}

// src/infra/storage/projectIndexQuery.ts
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
function scoreProjectIndexEntries(entries, queryText, limit = 25) {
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

// src/infra/storage/projectIndex.ts
async function runProjectIndex(signal) {
  const root = getActiveWorkspaceRootPath();
  if (!root) throw new Error("Open a workspace folder to run /project_index.");
  const dir = path20.join(root, ...INDEX_REL);
  await fs21.promises.mkdir(dir, { recursive: true });
  const manifestPath = path20.join(dir, "files.json");
  const indexMdPath = path20.join(dir, "_index.md");
  const existing = await loadExistingIndexMap(manifestPath);
  const workerScanned = await runRepoWorkerTask("scanProject", { rootDir: root, maxFiles: 600 });
  const scanned = workerScanned ?? await scanProjectCodeFiles(root, 600, signal);
  const activeSet = new Set(scanned.map((f) => f.relPath));
  let added = 0;
  let updated = 0;
  let removed = 0;
  for (const key of Object.keys(existing)) {
    if (activeSet.has(key)) continue;
    delete existing[key];
    removed++;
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
  if (added === 0 && updated === 0 && removed === 0 && fs21.existsSync(manifestPath) && fs21.existsSync(indexMdPath)) {
    setCachedProjectIndex(root, entries);
    return { totalFiles: entries.length, added: 0, updated: 0, removed: 0, entries };
  }
  await writeProjectIndexFiles(manifestPath, indexMdPath, existing, entries);
  setCachedProjectIndex(root, entries);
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
  } catch (err) {
    logWarn("ProjectIndex", "Fast index refresh skipped", err);
  }
}
function queryProjectIndex(queryText, limit = 25) {
  return scoreProjectIndexEntries(readProjectIndexEntriesSync(), queryText, limit);
}

// src/infra/storage/workspaceFiles.ts
var fs22 = __toESM(require("fs"));
var path21 = __toESM(require("path"));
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
      entries = await fs22.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (out.length >= limit) break;
      if (IGNORE_DIRS.has(ent.name)) continue;
      const full = path21.join(dir, ent.name);
      if (ent.isDirectory()) {
        await walk(full);
      } else if (ent.isFile()) {
        const rel = path21.relative(root, full).replace(/\\/g, "/");
        if (re.test(rel)) out.push(rel);
      }
    }
  }
  await walk(root);
  return out.sort();
}

// src/tools/searchTextHelper.ts
var fs25 = __toESM(require("fs"));
init_runtimeHost();

// src/tools/snapshotDiff.ts
var path23 = __toESM(require("path"));
init_runtimeHost();

// src/tools/diffPreview.ts
var fs23 = __toESM(require("fs"));
var path22 = __toESM(require("path"));
init_runtimeHost();
async function openDiffPreview(_diffProvider, callId, name, args) {
  if (!["edit_file", "replace_lines", "create_file"].includes(name)) return void 0;
  try {
    const relPath = String(args.path || "");
    if (!relPath) return void 0;
    const targetPath = resolveWorkspacePath(relPath);
    let originalText = "";
    let fileExists = true;
    try {
      originalText = await fs23.promises.readFile(targetPath, "utf8");
    } catch (err) {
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
      `proposed_${callId}_${path22.basename(relPath)}`,
      proposedText,
      `Studio Companion: Proposed ${relPath}`
    );
    return buildDiffSummary(relPath, originalText, proposedText);
  } catch (err) {
    return void 0;
  }
}

// src/tools/fileSnapshots.ts
var fs24 = __toESM(require("fs"));
init_runtimeHost();
async function captureSnapshot(name, args) {
  if (!["create_file", "edit_file", "replace_lines"].includes(name)) return null;
  const relPath = String(args.path || "");
  if (!relPath) return null;
  try {
    const targetPath = resolveWorkspacePath(relPath);
    const previousContent = await fs24.promises.readFile(targetPath, "utf8");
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
        await fs24.promises.writeFile(targetPath, snap.previousContent, "utf8");
      } else {
        await fs24.promises.unlink(targetPath).catch((err) => {
          if (err?.code !== "ENOENT") throw err;
        });
      }
      count++;
    } catch (err) {
      console.warn("[fileSnapshots] revert failed:", err);
    }
  }
  return count;
}
async function computeFileDiffFromSnapshot(snap) {
  let after = "";
  try {
    const targetPath = resolveWorkspacePath(snap.path);
    after = await fs24.promises.readFile(targetPath, "utf8");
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
    `Aquarium: ${snap.path} (Changes)`
  );
}

// src/tools/snapshotDiff.ts
function resolveWorkspacePath(relPath) {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) {
    throw new Error("No workspace folder is open.");
  }
  const normalized = path23.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
  const resolved = path23.resolve(root, normalized);
  if (resolved !== root && !resolved.startsWith(root + path23.sep)) {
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

// src/tools/searchTextHelper.ts
async function searchWorkspaceText(query, glob, queryRe, indexedHits) {
  const rootDir = getRuntimeHost().getWorkspaceRoot();
  const simpleExt = glob === "**/*" ? void 0 : glob.match(/^\*\*\/\*(\.[a-zA-Z0-9]+)$/)?.[1];
  if (indexedHits.length === 0 && !queryRe && rootDir && (glob === "**/*" || simpleExt)) {
    const workerHits = await runRepoWorkerTask("searchText", { rootDir, query, extFilter: simpleExt });
    if (workerHits) return workerHits.length ? workerHits.join("\n") : "No matches found.";
  }
  const relPaths = indexedHits.length > 0 ? indexedHits : await findWorkspaceFiles(glob, 200);
  const hits = [];
  for (const rel of relPaths) {
    if (hits.length >= 50) break;
    if (isSensitiveFilePath(rel)) continue;
    try {
      const fullPath = resolveWorkspacePath(rel);
      const stat = await fs25.promises.stat(fullPath);
      if (stat.size > 512 * 1024) continue;
      const text = await fs25.promises.readFile(fullPath, "utf8");
      const matched = queryRe ? queryRe.test(text) : text.includes(query);
      if (!matched) continue;
      text.split("\n").forEach((line, i) => {
        if (hits.length < 50 && (queryRe ? queryRe.test(line) : line.includes(query))) {
          hits.push(`${rel}:${i + 1}: ${line.trim()}`);
        }
      });
    } catch (err) {
    }
  }
  if (hits.length === 0 && indexedHits.length > 0 && rootDir && !queryRe) {
    const workerHits = await runRepoWorkerTask("searchText", { rootDir, query, extFilter: simpleExt });
    if (workerHits) return workerHits.length ? workerHits.join("\n") : "No matches found.";
  }
  return hits.length ? hits.join("\n") : "No matches found.";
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
      const stat = await fs26.promises.stat(fullPath);
      if (stat.size > 1024 * 1024) return { output: `File too large (${Math.round(stat.size / 1024)} KB). Use search_text or smaller target files.` };
      const text = await fs26.promises.readFile(fullPath, "utf8");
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
      const isAlternation = query.includes("|");
      let queryRe = null;
      if (isAlternation) {
        try {
          queryRe = new RegExp(query, "i");
        } catch (err) {
          queryRe = null;
        }
      }
      const indexedHits = glob === "**/*" ? queryProjectIndex(query, 35).filter((h2) => h2.score > 0).map((h2) => h2.entry.relPath) : [];
      return { output: await searchWorkspaceText(query, glob, queryRe, indexedHits) };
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

// src/tools/terminalCwd.ts
var fs27 = __toESM(require("fs"));
var path24 = __toESM(require("path"));
var isInsideRoot = (root, target) => target === root || target.startsWith(root + path24.sep);
function resolveTerminalCommandAndCwd(workspaceRoot, rawCwd, rawCommand) {
  const root = path24.resolve(workspaceRoot);
  let targetCwd = root;
  if (typeof rawCwd === "string" && rawCwd.trim()) {
    const sub = rawCwd.trim();
    const resolved = path24.resolve(root, sub);
    if (!isInsideRoot(root, resolved)) {
      return { error: `Tool error: cwd "${sub}" must stay inside the open VS Code workspace.` };
    }
    if (!fs27.existsSync(resolved) || !fs27.statSync(resolved).isDirectory()) {
      return { error: `Tool error: cwd directory "${sub}" does not exist in workspace.` };
    }
    targetCwd = resolved;
  }
  let command = String(rawCommand || "").trim();
  const cdMatch = command.match(/^cd\s+(?:"([^"]+)"|'([^']+)'|(\S+))\s*&&\s*(.+)$/s);
  if (cdMatch) {
    const cdArg = (cdMatch[1] || cdMatch[2] || cdMatch[3] || "").trim();
    const rest = (cdMatch[4] || "").trim();
    if (cdArg && path24.isAbsolute(cdArg)) {
      const absTarget = path24.resolve(cdArg);
      if (isInsideRoot(root, absTarget)) {
        if (!fs27.existsSync(absTarget) || !fs27.statSync(absTarget).isDirectory()) {
          const rel = path24.relative(root, absTarget) || ".";
          return { error: `Tool error: Subdirectory "${rel}" does not exist in workspace.` };
        }
        targetCwd = absTarget;
        command = rest;
      } else {
        return {
          error: `Tool error: Do not use absolute path "${cdArg}". Workspace root is "${path24.basename(root)}". Use cwd: "<subdir>" or "cd <subdir> && ..." instead.`
        };
      }
    }
  }
  if (!command) return { error: "Tool error: Empty terminal command." };
  return { cwd: targetCwd, command };
}

// src/tools/terminalExec.ts
var import_child_process6 = require("child_process");
var fs29 = __toESM(require("fs"));
var os6 = __toESM(require("os"));
var path26 = __toESM(require("path"));
init_logger();

// src/tools/terminalProcessRegistry.ts
var import_child_process5 = require("child_process");

// src/core/config/contextConfig.ts
var fs28 = __toESM(require("fs"));
var path25 = __toESM(require("path"));
init_runtimeHost();

// src/core/config/contextConfigLoader.ts
init_runtimeHost();
init_contextConfigTypes();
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
function mergeParsedContextConfig(parsed, vsDef) {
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
}

// src/core/config/contextConfig.ts
init_contextConfigTypes();
var CONFIG_REL = [".studio_companion", "config", "context_config.json"];
var LEGACY_CONFIG_REL = [".studio_companion", "context_config.json"];
function getContextConfigPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path25.join(root, ...CONFIG_REL) : null;
}
async function ensureContextConfigPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return null;
  const dirPath = path25.join(root, ".studio_companion", "config");
  const filePath = path25.join(root, ...CONFIG_REL);
  const legacyPath = path25.join(root, ...LEGACY_CONFIG_REL);
  try {
    fs28.mkdirSync(dirPath, { recursive: true });
    if (!fs28.existsSync(filePath)) {
      if (fs28.existsSync(legacyPath)) {
        fs28.writeFileSync(filePath, fs28.readFileSync(legacyPath));
        fs28.unlinkSync(legacyPath);
      } else {
        const seed = { model_context_limits: {}, notes: DEFAULT_CONTEXT_CONFIG.notes };
        fs28.writeFileSync(filePath, JSON.stringify(seed, null, 2) + "\n", "utf8");
      }
    }
    return filePath;
  } catch (err) {
    return null;
  }
}
async function readContextConfig() {
  const filePath = await ensureContextConfigPath();
  const vsDef = readHostDefaults();
  if (!filePath) return vsDef;
  try {
    const parsed = JSON.parse(fs28.readFileSync(filePath, "utf8"));
    return mergeParsedContextConfig(parsed, vsDef);
  } catch (err) {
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
      const disk = JSON.parse(fs28.readFileSync(filePath, "utf8"));
      disk.model_context_limits = cfg.model_context_limits;
      fs28.writeFileSync(filePath, JSON.stringify(disk, null, 2) + "\n", "utf8");
    } catch (err) {
    }
  }
  return cfg;
}
async function resolveFastModel(fallbackModelId) {
  const cfg = await readContextConfig();
  return cfg.fast_model || cfg.routing.small_model || fallbackModelId;
}

// src/tools/terminalProcessRegistry.ts
init_contextConfigTypes();
init_runtimeHost();
init_logger();
var activeProcesses = /* @__PURE__ */ new Map();
var lastTerminalOutput = "";
function getLastTerminalOutput() {
  return lastTerminalOutput;
}
function registerTerminalProcess(callId, child, onForceFinish) {
  activeProcesses.set(callId, { child, onForceFinish });
}
function unregisterTerminalProcess(callId) {
  activeProcesses.delete(callId);
}
async function getTerminalTimeoutMs() {
  const cfg = await readContextConfig();
  const hostVal = getRuntimeHost().getSetting("terminalTimeoutSeconds");
  return resolveClampedInt(cfg.terminal_timeout_seconds, hostVal, DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600) * 1e3;
}
function formatTerminalResult(command, out, err, killedByTimeout, timeoutMs, signal, code) {
  const combined = [out, err].filter(Boolean).join("\n--- stderr ---\n").trim();
  const body = (combined || "(command exited with no output)").slice(0, 12e3);
  lastTerminalOutput = `$ ${command}
${body}`.slice(0, 12e3);
  if (killedByTimeout) {
    logWarn("Terminal", `Timeout cmd="${command}"`);
    return `Tool error: Command timed out after ${Math.round(timeoutMs / 1e3)}s.
${body}`;
  }
  if (signal) return `Tool error: Command terminated (${signal}).
${body}`;
  if (code && code !== 0) {
    logWarn("Terminal", `Exit ${code} cmd="${command}"`);
    return `Tool error: Command failed (exit ${code}): ${command}
${body}`;
  }
  return body;
}
function sendTreeSignal(child, sig) {
  const pid = child.pid;
  if (!pid) return;
  if (process.platform === "win32") {
    (0, import_child_process5.execFile)("taskkill", ["/pid", String(pid), "/T", "/F"], () => {
    });
    return;
  }
  try {
    process.kill(-pid, sig);
  } catch {
    try {
      child.kill(sig);
    } catch (err) {
    }
  }
}
function killTerminalProcess(callId) {
  const entry = activeProcesses.get(callId);
  if (!entry) return false;
  sendTreeSignal(entry.child, "SIGTERM");
  setTimeout(() => {
    if (!activeProcesses.has(callId)) return;
    sendTreeSignal(entry.child, "SIGKILL");
    entry.onForceFinish?.();
  }, 600);
  return true;
}

// src/tools/terminalExec.ts
function buildTerminalEnv(cwd) {
  const env5 = { ...process.env };
  const extraBins = [];
  for (const vName of [".venv", "venv"]) {
    const vDir = path26.join(cwd, vName);
    const binDir = path26.join(vDir, process.platform === "win32" ? "Scripts" : "bin");
    if (fs29.existsSync(binDir)) {
      extraBins.push(binDir);
      env5.VIRTUAL_ENV = vDir;
      break;
    }
  }
  const nmBin = path26.join(cwd, "node_modules", ".bin");
  if (fs29.existsSync(nmBin)) extraBins.push(nmBin);
  const localBin = path26.join(os6.homedir(), ".local", "bin");
  if (fs29.existsSync(localBin)) extraBins.push(localBin);
  if (extraBins.length > 0) env5.PATH = `${extraBins.join(path26.delimiter)}${path26.delimiter}${env5.PATH || ""}`;
  return env5;
}
function runStreamingTerminal(callId, command, cwd, onChunk, timeoutMs = 45e3) {
  return new Promise((resolve9) => {
    const env5 = buildTerminalEnv(cwd);
    logInfo("Terminal", `Exec cmd="${command}" cwd="${cwd}" venv=${env5.VIRTUAL_ENV || "none"}`);
    const child = (0, import_child_process6.spawn)(command, { cwd, shell: true, env: env5, detached: process.platform !== "win32", stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    let pendingChunk = "";
    let flushTimer2 = null;
    let exitGraceTimer = null;
    let settled = false;
    let killedByTimeout = false;
    const flushChunk = () => {
      flushTimer2 = null;
      if (pendingChunk && onChunk) {
        onChunk(pendingChunk.slice(-4096));
        pendingChunk = "";
      }
    };
    const finish = (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (exitGraceTimer) {
        clearTimeout(exitGraceTimer);
        exitGraceTimer = null;
      }
      if (flushTimer2) {
        clearTimeout(flushTimer2);
        flushTimer2 = null;
      }
      flushChunk();
      unregisterTerminalProcess(callId);
      resolve9(formatTerminalResult(command, out, err, killedByTimeout, timeoutMs, signal, code));
    };
    registerTerminalProcess(callId, child, () => finish(null, "SIGTERM"));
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
    child.on("error", (e) => {
      err += e.message;
      finish(1, null);
    });
    child.once("exit", (code, signal) => {
      if (!exitGraceTimer) exitGraceTimer = setTimeout(() => finish(code, signal), 250);
    });
    child.on("close", finish);
  });
}

// src/tools/testTools.ts
var fs30 = __toESM(require("fs"));
var path27 = __toESM(require("path"));

// src/tools/testOutputParser.ts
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

// src/tools/testTools.ts
function detectRunnerInDir(cwd) {
  if (fs30.existsSync(path27.join(cwd, "Cargo.toml"))) {
    return { stack: "rust", runner: "cargo test", testCommand: "cargo test", checkCommand: "cargo check --message-format=short", cwd };
  }
  const pkgPath = path27.join(cwd, "package.json");
  if (fs30.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs30.readFileSync(pkgPath, "utf8"));
      const hasTsc = fs30.existsSync(path27.join(cwd, "tsconfig.json")) || Boolean(pkg.devDependencies?.typescript);
      const testCmd = pkg.scripts?.test ? "npm test" : null;
      return { stack: "node", runner: testCmd || "node --test", testCommand: testCmd, checkCommand: hasTsc ? "npx tsc --noEmit" : null, cwd };
    } catch (err) {
      return { stack: "node", runner: "npm test", testCommand: "npm test", checkCommand: null, cwd };
    }
  }
  if (fs30.existsSync(path27.join(cwd, "pyproject.toml")) || fs30.existsSync(path27.join(cwd, "pytest.ini")) || fs30.existsSync(path27.join(cwd, "uv.lock"))) {
    const useUv = fs30.existsSync(path27.join(cwd, "uv.lock"));
    return { stack: "python", runner: useUv ? "uv run pytest" : "pytest", testCommand: useUv ? "uv run pytest -q" : "pytest -q", checkCommand: "python3 -m compileall -q .", cwd };
  }
  if (fs30.existsSync(path27.join(cwd, "go.mod"))) {
    return { stack: "go", runner: "go test", testCommand: "go test ./...", checkCommand: "go vet ./...", cwd };
  }
  return { stack: "unknown", runner: "none", testCommand: null, checkCommand: null, cwd };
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

// src/tools/webTools.ts
init_runtimeHost();

// src/tools/webHtml.ts
var NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " "
};
function decodeHtmlEntities(input) {
  return input.replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_m, h2) => String.fromCodePoint(parseInt(h2, 16))).replace(/&([a-z]+);/gi, (m, k) => NAMED_ENTITIES[k.toLowerCase()] ?? m);
}
function stripHtmlToText(html) {
  const cleaned = html.replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<\/?(p|div|br|li|tr|h[1-6]|section|article|header|footer|blockquote|pre)\b[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ");
  return decodeHtmlEntities(cleaned).replace(/[ \t\f\v]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
function unwrapDdgUrl(rawHref) {
  const href = decodeHtmlEntities(rawHref.trim());
  if (!href) return "";
  if (href.startsWith("//")) {
    try {
      const parsed = new URL(`https:${href}`);
      const uddg = parsed.searchParams.get("uddg");
      if (uddg) return uddg;
      return parsed.href;
    } catch {
      return `https:${href}`;
    }
  }
  try {
    const parsed = new URL(href, "https://html.duckduckgo.com");
    const uddg = parsed.searchParams.get("uddg");
    if (uddg) return uddg;
    return parsed.href;
  } catch {
    return href;
  }
}
function parseDdgHtml(html, maxResults) {
  const results = [];
  const blockRe = /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>([\s\S]*?)(?=class="result__a"|$)/gi;
  let match;
  while ((match = blockRe.exec(html)) !== null && results.length < maxResults) {
    const url = unwrapDdgUrl(match[1]);
    const title = stripHtmlToText(match[2]).replace(/\s+/g, " ").trim();
    const tail = match[3] || "";
    const snipMatch = tail.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/(?:a|div)>/i);
    const snippet = snipMatch ? stripHtmlToText(snipMatch[1]).replace(/\s+/g, " ").trim() : "";
    if (url && title) results.push({ title, url, snippet });
  }
  return results;
}
function formatSearchResults(provider, query, results) {
  if (!results.length) return `No web search results found for "${query}" (${provider}).`;
  const lines = results.map((r, i) => `${i + 1}. ${r.title}
   URL: ${r.url}${r.snippet ? `
   ${r.snippet}` : ""}`);
  return `Web search results (${provider}) for "${query}":

${lines.join("\n\n")}`;
}

// src/tools/webTools.ts
var DEFAULT_SEARXNG_URL = "http://localhost:8080";
var FETCH_TIMEOUT_MS = 15e3;
var USER_AGENT = "Mozilla/5.0 (compatible; StudioCompanion/1.0)";
function clampInt(val, fallback, min, max) {
  const n = Math.round(Number(val));
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : fallback;
}
async function searchDuckDuckGo(query, maxResults) {
  const target = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  const res = await fetch(target, {
    headers: { "User-Agent": USER_AGENT, Accept: "text/html" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
  });
  if (!res.ok) return `Tool error: DuckDuckGo search failed (HTTP ${res.status}). Try switching to SearXNG in Settings.`;
  const html = await res.text();
  if (/anomaly-modal|captcha/i.test(html) && !/class="result__a"/i.test(html)) {
    return 'Tool error: DuckDuckGo temporarily rate-limited this request. Switch to SearXNG in Settings ("Setup / Start SearXNG (Docker)") for unlimited local metasearch.';
  }
  return formatSearchResults("DuckDuckGo", query, parseDdgHtml(html, maxResults));
}
async function searchSearxng(baseUrl, query, maxResults) {
  const cleanBase = (baseUrl || DEFAULT_SEARXNG_URL).replace(/\/+$/, "");
  const endpoint = `${cleanBase}/search?q=${encodeURIComponent(query)}&format=json`;
  let res;
  try {
    res = await fetch(endpoint, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return `Tool error: Could not reach SearXNG at ${cleanBase} (${msg}). Run "Studio Companion: Setup / Start SearXNG (Docker)" or switch webSearchProvider back to "ddg".`;
  }
  if (!res.ok) {
    const hint = res.status === 403 ? " Ensure JSON format is enabled in SearXNG settings.yml (formats: [html, json])." : "";
    return `Tool error: SearXNG returned HTTP ${res.status} from ${cleanBase}.${hint}`;
  }
  const data = await res.json();
  const results = (data.results || []).filter((r) => r && r.url && r.title).slice(0, maxResults).map((r) => ({ title: String(r.title).trim(), url: String(r.url).trim(), snippet: stripHtmlToText(String(r.content || "")).replace(/\s+/g, " ").trim() }));
  return formatSearchResults("SearXNG", query, results);
}
async function fetchUrlText(rawUrl, maxChars) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return `Tool error: Invalid URL "${rawUrl}". Provide an absolute http:// or https:// URL.`;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return `Tool error: Unsupported protocol "${parsed.protocol}". Only http: and https: URLs are allowed.`;
  }
  const res = await fetch(parsed.href, {
    headers: { "User-Agent": USER_AGENT, Accept: "text/html,text/plain,application/json;q=0.9,*/*;q=0.5" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
  });
  if (!res.ok) return `Tool error: Fetching ${parsed.href} failed (HTTP ${res.status}).`;
  const ctype = (res.headers.get("content-type") || "").toLowerCase();
  const body = await res.text();
  const text = ctype.includes("html") ? stripHtmlToText(body) : body.trim();
  if (!text) return `Fetched ${parsed.href} (${ctype || "unknown"}), but no readable text was found.`;
  return text.length > maxChars ? `${text.slice(0, maxChars)}

[truncated at ${maxChars} chars]` : text;
}
async function executeWebTool(name, args) {
  if (name === "web_search") {
    const query = String(args.query || "").trim();
    if (!query) return { output: 'Tool error: Missing required "query" argument for web_search.' };
    const maxResults = clampInt(args.max_results, 5, 1, 10);
    const host = getRuntimeHost();
    const provider = String(host.getSetting("webSearchProvider") || "ddg").toLowerCase();
    const searxngUrl = String(host.getSetting("searxngUrl") || DEFAULT_SEARXNG_URL).trim();
    return { output: provider === "searxng" ? await searchSearxng(searxngUrl, query, maxResults) : await searchDuckDuckGo(query, maxResults) };
  }
  if (name === "fetch_url") {
    const url = String(args.url || "").trim();
    if (!url) return { output: 'Tool error: Missing required "url" argument for fetch_url.' };
    return { output: await fetchUrlText(url, clampInt(args.max_chars, 6e3, 500, 2e4)) };
  }
  return null;
}

// src/tools/toolFileHelpers.ts
var fs31 = __toESM(require("fs"));
var path28 = __toESM(require("path"));

// src/core/permissions/codeQualityGuard.ts
var CODE_EXT_RE = /\.(ts|tsx|js|jsx|mjs|cjs|py|rs|go|java|cpp|c|h|cs|rb|php|swift|kt)$/i;
var TEST_FILE_RE = /(?:^|\/)(?:tests?|__tests__)\/|(?:\.test\.|\.spec\.|_test\.(?:py|go|rs)$|test_[^/]+\.py$)/i;
function checkFakeTestFile(relPath, content) {
  const norm2 = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  if (!TEST_FILE_RE.test(norm2) || !CODE_EXT_RE.test(norm2)) return null;
  const hasTestDef = /\b(?:def\s+test_|test\s*\(|it\s*\(|describe\s*\(|#\[test\])/.test(content);
  if (!hasTestDef) return null;
  const hasImportOrCall = /\b(?:import\s+|from\s+['".\w]|require\s*\(|use\s+crate|fetch\(|requests\.|client\.)/.test(content);
  if (!hasImportOrCall) {
    return `Blocked: "${relPath}" defines tests with zero project imports or real client/I/O calls (theater test). Import and exercise real modules or endpoints instead of asserting hardcoded literals.`;
  }
  return null;
}
function commentPolicyNote(relPath, content) {
  const norm2 = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  if (norm2.startsWith(".studio_companion/") || !CODE_EXT_RE.test(norm2)) return "";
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

// src/tools/toolFileHelpers.ts
function validateFileTarget(relPath) {
  if (!relPath) return 'Tool error: Missing required "path" argument.';
  if (isSensitiveFilePath(relPath)) return `Blocked: "${relPath}" is a protected secret/sensitive file.`;
  return null;
}
async function readBeforeOrEmpty(fullPath) {
  try {
    return await fs31.promises.readFile(fullPath, "utf8");
  } catch (err) {
    return "";
  }
}
function replaceExactText(before, rawOld, newText, relPath) {
  const matchOld = before.includes(rawOld) ? rawOld : before.includes("\r\n") && before.includes(rawOld.replace(/\n/g, "\r\n")) ? rawOld.replace(/\n/g, "\r\n") : "";
  const idx = matchOld ? before.indexOf(matchOld) : -1;
  if (idx === -1) {
    return {
      error: `Error: oldText not found in ${relPath} (${before.split("\n").length} lines). Use read_file to inspect exact lines or replace_lines instead.`
    };
  }
  return { after: before.slice(0, idx) + newText + before.slice(idx + matchOld.length) };
}
function spliceLineRange(before, rawStart, rawEnd, newText) {
  const lines = before.split("\n");
  const startLine = Math.min(lines.length, Math.max(1, Number(rawStart) || 1));
  const endLine = Math.max(startLine, Math.min(lines.length, Number(rawEnd) || startLine));
  lines.splice(startLine - 1, endLine - startLine + 1, ...newText.split("\n"));
  return { after: lines.join("\n"), startLine, endLine };
}
async function commitFileWrite(relPath, before, after, verb, checkFake = false) {
  if (checkFake) {
    const fakeErr = checkFakeTestFile(relPath, after);
    if (fakeErr) return { output: fakeErr };
  }
  const fullPath = resolveWorkspacePath(relPath);
  await fs31.promises.mkdir(path28.dirname(fullPath), { recursive: true });
  await fs31.promises.writeFile(fullPath, after, "utf8");
  return {
    output: `${verb} ${relPath}${commentPolicyNote(relPath, after)}`,
    diff: buildDiffSummary(relPath, before, after)
  };
}

// src/core/permissions/terminalGuardrails.ts
var path30 = __toESM(require("path"));

// src/core/permissions/terminalConfig.ts
var fs32 = __toESM(require("fs"));
var path29 = __toESM(require("path"));
init_runtimeHost();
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
function readProjectSafePrefixes(workspaceRoot) {
  if (!workspaceRoot) return [];
  const cfgPath = path29.join(workspaceRoot, ".studio_companion", "config", "terminal_config.json");
  const legacyPath = path29.join(workspaceRoot, ".studio_companion", "terminal_config.json");
  const targetPath = fs32.existsSync(cfgPath) ? cfgPath : legacyPath;
  try {
    if (!fs32.existsSync(targetPath)) return [];
    const raw = JSON.parse(fs32.readFileSync(targetPath, "utf8"));
    if (!Array.isArray(raw.extra_safe_prefixes)) return [];
    return raw.extra_safe_prefixes.map((s) => String(s).trim().toLowerCase()).filter((s) => s.length > 0 && !/[;&|`$<>\n]/.test(s));
  } catch (err) {
    return [];
  }
}
function ensureTerminalConfig() {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return;
  const legacyPath = path29.join(root, ".studio_companion", "terminal_config.json");
  const dir = path29.join(root, ".studio_companion", "config");
  const cfgPath = path29.join(dir, "terminal_config.json");
  try {
    if (!fs32.existsSync(dir)) fs32.mkdirSync(dir, { recursive: true });
    if (!fs32.existsSync(cfgPath)) {
      if (fs32.existsSync(legacyPath)) {
        fs32.renameSync(legacyPath, cfgPath);
        return;
      }
      fs32.writeFileSync(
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
  } catch (err) {
    console.warn("[terminalGuardrails] cwd check failed:", err);
  }
}

// src/core/permissions/terminalGuardrails.ts
var OUTSIDE_OR_DANGEROUS_PATTERNS = [
  { re: /(^|\s|[\/\\])\.\.([\/\\\s]|$)/, reason: "References parent directory (..) outside project boundary" },
  { re: /~[\/\\]/, reason: "References home directory (~/) outside project boundary" },
  { re: /\b(sudo|su|doas|runas)\b/i, reason: "Requests elevated/admin privileges" },
  { re: /\b(mkfs|dd\s+if=|shutdown|reboot|halt|format\s+[a-zA-Z]:)\b/i, reason: "System-level disk or power command" },
  { re: /(?:^|[;&|]\s*|\s)(?:rm|rmdir|unlink|del|erase|rd|Remove-Item|git\s+rm)\b/i, reason: "Removing files or directories requires human approval" },
  { re: /(curl|wget)\b[^|]*\|\s*(sh|bash|zsh|pwsh|powershell)/i, reason: "Pipes remote download directly into a shell" },
  { re: /\b(git\s+push\s+.*--force|git\s+push\s+-f|npm\s+publish)\b/i, reason: "Irreversible remote publish or force-push" }
];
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
    if (!workspaceRoot) {
      return {
        tier: "outside_project_escalate",
        reason: `Absolute path (${candidate}) requires human verification`
      };
    }
    const normalizedRoot = path30.resolve(workspaceRoot);
    const normalizedCand = path30.resolve(candidate);
    if (!normalizedCand.startsWith(normalizedRoot)) {
      return {
        tier: "outside_project_escalate",
        reason: `References path outside project root (${candidate})`
      };
    }
  }
  return { tier: "safe_project" };
}

// src/tools/tools.ts
async function executeBuiltinTool(name, args, callId = "", onOutput) {
  const readRes = await executeReadTool(name, args);
  if (readRes) return readRes;
  const relPath = String(args.path ?? args.file_path ?? "").trim();
  if (name === "create_file") {
    const err = validateFileTarget(relPath) || (isSensitiveFilePath(relPath) ? `Blocked: "${relPath}" is sensitive.` : null);
    if (err) return { output: err };
    if (args.content === void 0 && args.text === void 0) return { output: 'Tool error: Missing required "content" argument for create_file.' };
    const before = await readBeforeOrEmpty(resolveWorkspacePath(relPath));
    const content = String(args.content ?? args.text ?? "");
    const limitErr = checkFileLineLimit(relPath, content);
    if (limitErr) return { output: limitErr };
    return commitFileWrite(relPath, before, content, "Created/updated", true);
  }
  if (name === "edit_file") {
    const err = validateFileTarget(relPath);
    if (err) return { output: err };
    const before = await fs33.promises.readFile(resolveWorkspacePath(relPath), "utf8").catch(() => null);
    if (before === null) return { output: `Tool error: File "${relPath}" does not exist (reverted or deleted). Use create_file instead of edit_file.` };
    const rawOld = String(args.oldText ?? args.old_text ?? "");
    if (!rawOld) return { output: 'Tool error: Missing required non-empty "oldText" argument for edit_file. Use create_file for new files or replace_lines for line ranges.' };
    const edited = replaceExactText(before, rawOld, String(args.newText ?? args.new_text ?? ""), relPath);
    if (edited.error || edited.after === void 0) return { output: edited.error || "Error editing file." };
    const limitErr = checkFileLineLimit(relPath, edited.after);
    if (limitErr) return { output: limitErr };
    return commitFileWrite(relPath, before, edited.after, "Edited", true);
  }
  if (name === "replace_lines") {
    const err = validateFileTarget(relPath);
    if (err) return { output: err };
    const before = await fs33.promises.readFile(resolveWorkspacePath(relPath), "utf8").catch(() => null);
    if (before === null) return { output: `Tool error: File "${relPath}" does not exist (reverted or deleted). Use create_file instead of edit_file.` };
    const spliced = spliceLineRange(before, args.startLine ?? args.start_line, args.endLine ?? args.end_line, String(args.newText ?? args.new_text ?? ""));
    const limitErr = checkFileLineLimit(relPath, spliced.after);
    if (limitErr) return { output: limitErr };
    return commitFileWrite(relPath, before, spliced.after, `Replaced lines ${spliced.startLine}-${spliced.endLine} in`);
  }
  if (name === "run_terminal") {
    const root = getRuntimeHost().getWorkspaceRoot();
    if (!root) return { output: "Error: No workspace folder open." };
    const resolved = resolveTerminalCommandAndCwd(root, args.cwd, String(args.command || ""));
    if (resolved.error || !resolved.cwd || !resolved.command) return { output: resolved.error || "Tool error: Invalid command." };
    return { output: await runStreamingTerminal(callId, resolved.command, resolved.cwd, onOutput, await getTerminalTimeoutMs()) };
  }
  if (name === "detect_test_runner" || name === "run_tests" || name === "check_build") {
    const root = getRuntimeHost().getWorkspaceRoot();
    if (!root) return { output: "Error: No workspace folder open." };
    return { output: await runTestTool(name, root, args, callId, onOutput, await getTerminalTimeoutMs()) };
  }
  if (name === "read_range" || name === "find_references" || name === "get_definition") {
    return { output: await runLspTool(name, args) };
  }
  return await executeWebTool(name, args) ?? await executeGitTool(name, args) ?? { output: `Unknown tool: ${name}` };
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

// src/ui/workspace/attachmentPicker.ts
var vscode5 = __toESM(require("vscode"));
async function pickWorkspaceFilesForAttachment(hasFile) {
  const uris = await vscode5.workspace.findFiles("**/*", "**/{node_modules,.git,dist,__pycache__,.venv}/**", 300);
  if (uris.length === 0) return [];
  const items = uris.map((u) => ({ label: vscode5.workspace.asRelativePath(u, false), uri: u })).filter((item) => !isSensitiveFilePath(item.label)).sort((a, b) => a.label.localeCompare(b.label));
  const picked = await vscode5.window.showQuickPick(items, {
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

// src/ui/workspace/attachmentIO.ts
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

// src/ui/workspace/attachmentContext.ts
function computeAttachmentTokens(opts) {
  const activeTokens = opts.includeActiveFile && opts.activeFile ? opts.activeFile.estimatedTokens : 0;
  const manualTokens = opts.manualFiles.filter((f) => !(opts.includeActiveFile && opts.activeFile?.filePath === f.filePath)).reduce((sum, f) => sum + f.estimatedTokens, 0);
  const imageTokens = opts.attachedImages.reduce((sum, img) => sum + img.estimatedTokens, 0);
  return activeTokens + manualTokens + imageTokens;
}
function buildAttachmentContextBlocks(opts) {
  const blocks = [];
  if (opts.includeActiveFile && opts.activeFile) {
    blocks.push(`Active open file (${opts.activeFile.filePath}):
\`\`\`${opts.activeFile.languageId}
${opts.activeFile.content}
\`\`\``);
  }
  for (const file of opts.manualFiles) {
    if (opts.includeActiveFile && opts.activeFile?.filePath === file.filePath) continue;
    blocks.push(`Attached file (${file.filePath}):
\`\`\`${file.languageId}
${file.content}
\`\`\``);
  }
  if (opts.selection && !isSensitiveFilePath(opts.selection.filePath)) {
    blocks.push(`Selected code (${opts.selection.filePath}:${opts.selection.startLine}-${opts.selection.endLine}):
\`\`\`${opts.selection.languageId}
${opts.selection.text}
\`\`\``);
  }
  return blocks;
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
  notifyChanged() {
    this.emitAttachments();
    this.host.onAttachmentsChanged();
  }
  clearManualAndImages() {
    this.manualFiles = [];
    this.attachedImages = [];
  }
  removeFile(id) {
    this.manualFiles = this.manualFiles.filter((f) => f.id !== id);
    this.notifyChanged();
  }
  removeImage(id) {
    this.attachedImages = this.attachedImages.filter((img) => img.id !== id);
    this.notifyChanged();
  }
  toggleActiveFile(enabled2) {
    this.includeActiveFile = enabled2;
    this.notifyChanged();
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
    this.notifyChanged();
  }
  syncActiveFile() {
    const snap = getActiveFileSnapshot();
    this.activeFile = snap && !isSensitiveFilePath(snap.filePath) ? snap : null;
    this.notifyChanged();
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
    return computeAttachmentTokens({ includeActiveFile: this.includeActiveFile, activeFile: this.activeFile, manualFiles: this.manualFiles, attachedImages: this.attachedImages });
  }
  buildContextBlocks(selection) {
    return buildAttachmentContextBlocks({ includeActiveFile: this.includeActiveFile, activeFile: this.activeFile, manualFiles: this.manualFiles, selection });
  }
  attachImage(name, mimeType, dataUrl) {
    if (!dataUrl?.startsWith("data:image/")) return;
    this.attachedImages.push({ id: `img:${name}:${dataUrl.length}:${Date.now()}`, name, mimeType, dataUrl, estimatedTokens: 512 });
    this.notifyChanged();
    const model = this.host.getSelectedModel();
    this.host.post({ type: "info", message: model && model.vision === false ? `Attached image ${name}. Note: "${model.id}" may not support vision (VLM).` : `Attached image ${name} to context.` });
  }
  async attachRelativePaths(paths) {
    const { attachedCount, failed } = await loadAttachmentsFromList({ items: paths, resolveUri: (rel) => vscode7.Uri.file(resolveWorkspacePath(rel)), hasFile: (id) => this.manualFiles.some((f) => f.id === id), onImage: (n, m, d) => this.attachImage(n, m, d), onFile: (info) => this.manualFiles.push(info), logScope: "AttachRelativePath" });
    if (attachedCount > 0) this.notifyChanged();
    else if (failed.length > 0) reportAttachFailure("AttachRelativePath", `Could not attach ${failed.join(", ")}`, failed, (m) => this.host.post(m));
  }
  async attachUris(rawUris) {
    const { attachedCount, failed } = await loadAttachmentsFromList({ items: rawUris, resolveUri: parseRawToUri, hasFile: (id) => this.manualFiles.some((f) => f.id === id), onImage: (n, m, d) => this.attachImage(n, m, d), onFile: (info) => this.manualFiles.push(info), logScope: "AttachUri" });
    this.notifyChanged();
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
    this.notifyChanged();
    this.host.post({ type: "info", message: `Attached ${name} to context.` });
  }
  async pickFiles() {
    const added = await pickWorkspaceFilesForAttachment((id) => this.manualFiles.some((f) => f.id === id));
    if (added.length === 0) return;
    this.manualFiles.push(...added);
    this.notifyChanged();
  }
};

// src/ui/controllers/modelController.ts
var vscode11 = __toESM(require("vscode"));
init_logger();

// src/ui/sidebar/settingsSync.ts
var vscode9 = __toESM(require("vscode"));

// src/core/config/themeConfig.ts
var fs34 = __toESM(require("fs"));
var path31 = __toESM(require("path"));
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
  return root ? path31.join(root, ".studio_companion", "config", "theme_config.json") : null;
}
function normalizeThemeName(raw) {
  const val = String(raw || "").trim().toLowerCase();
  return AVAILABLE_THEMES.includes(val) ? val : "default";
}
async function ensureThemeConfig() {
  const filePath = getThemeConfigPath();
  if (!filePath) return null;
  try {
    fs34.mkdirSync(path31.dirname(filePath), { recursive: true });
    if (!fs34.existsSync(filePath)) {
      fs34.writeFileSync(filePath, JSON.stringify({ available_themes: [...AVAILABLE_THEMES], overrides: {} }, null, 2) + "\n", "utf8");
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
    const raw = await fs34.promises.readFile(filePath, "utf8");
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
  if (filePath) fs34.writeFileSync(filePath, JSON.stringify(next, null, 2) + "\n", "utf8");
  return next;
}

// src/core/config/settingsSchema.ts
var SETTINGS_SCHEMA = [
  { key: "developmentGranularity", kind: "integer", defaultValue: 1, min: 1, max: 3, step: 1, label: "Step Granularity", category: "Development & Granularity" },
  { key: "maxFileLines", kind: "integer", defaultValue: 100, min: 20, max: 2e3, step: 10, label: "Max File Lines", category: "Development & Granularity" },
  { key: "maxAgentSteps", kind: "integer", defaultValue: 40, min: 1, max: 200, label: "Max Loop Steps", category: "Development & Granularity" },
  { key: "maxToolRetries", kind: "integer", defaultValue: 3, min: 1, max: 10, label: "Max Tool Retries", category: "Development & Granularity" },
  { key: "temperature", kind: "number", defaultValue: 0.2, min: 0, max: 2, step: 0.1, label: "Temperature", category: "Development & Granularity" },
  { key: "verifyCommand", kind: "string", defaultValue: "", label: "Verify Command", category: "Development & Granularity" },
  { key: "qualityCheckMode", kind: "select", defaultValue: "combined", label: "Quality Check Mode", category: "Development & Granularity" },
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
  { key: "useLlmRouter", kind: "boolean", defaultValue: true, label: "Use Small Model for LLM Router", category: "Models, Routing & Connection" },
  { key: "enableLoadingGame", kind: "boolean", defaultValue: true, label: "Project Pulse (Loading Companion)", category: "Timeouts & Limits" },
  { key: "loadingGameMode", kind: "select", defaultValue: "facts", label: "Project Pulse Mode", category: "Timeouts & Limits" },
  { key: "webSearchProvider", kind: "select", defaultValue: "ddg", label: "Web Search Provider", category: "Timeouts & Limits" },
  { key: "searxngUrl", kind: "string", defaultValue: "http://localhost:8080", label: "SearXNG URL", category: "Timeouts & Limits" }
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

// src/ui/sidebar/settingsPayload.ts
var vscode8 = __toESM(require("vscode"));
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
    const picked = await vscode8.window.showQuickPick(items, { placeHolder: `Select ${label}` });
    if (!picked) return;
    const cfg = vscode8.workspace.getConfiguration("studioCompanion");
    await cfg.update(key, picked.modelId, vscode8.ConfigurationTarget.Global);
    if (key === "fastModel" || key === "smallModel") {
      await cfg.update(key === "fastModel" ? "smallModel" : "fastModel", picked.modelId, vscode8.ConfigurationTarget.Global);
    }
    vscode8.window.showInformationMessage(`Studio Companion ${label} set to: ${picked.modelId || "(Auto / None)"}`);
  } catch (err) {
    vscode8.window.showErrorMessage(`Could not fetch models: ${err instanceof Error ? err.message : String(err)}`);
  }
}

// src/ui/sidebar/settingsSync.ts
var PERF_KEYS = SCHEMA_PERF_KEYS;
var ALLOWED_KEYS = SCHEMA_ALLOWED_KEYS;
function readUiSettingsPayload() {
  const cfg = vscode9.workspace.getConfiguration("studioCompanion");
  const rawProf = cfg.get("performanceProfile") || "medium";
  const performanceProfile = rawProf === "low" || rawProf === "medium" || rawProf === "high" || rawProf === "custom" ? rawProf : "medium";
  const rawPulse = cfg.get("loadingGameMode") || "facts";
  const loadingGameMode = rawPulse === "interactive" || rawPulse === "insights" ? rawPulse : "facts";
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
    theme: cfg.get("theme") || "default",
    enableLoadingGame: cfg.get("enableLoadingGame") ?? true,
    loadingGameMode,
    webSearchProvider: cfg.get("webSearchProvider") || "ddg",
    searxngUrl: cfg.get("searxngUrl") || "http://localhost:8080"
  };
}
async function applyUiSettingUpdate(key, value, post, refreshModels) {
  if (!ALLOWED_KEYS.has(key)) return;
  const cfg = vscode9.workspace.getConfiguration("studioCompanion");
  await cfg.update(key, value, vscode9.ConfigurationTarget.Global);
  if (key === "smallModel") await cfg.update("fastModel", value, vscode9.ConfigurationTarget.Global);
  if (key === "performanceProfile" && (value === "low" || value === "medium" || value === "high")) {
    const preset = PERF_PRESETS[value];
    for (const [pk, pv] of Object.entries(preset)) await cfg.update(pk, pv, vscode9.ConfigurationTarget.Global);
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

// src/ui/controllers/modelUsage.ts
var vscode10 = __toESM(require("vscode"));
init_types();
init_context();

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

// src/engine/context/compactorScratchpad.ts
init_logger();
init_types();
init_scratchpad();
async function loadCompactionScratchRef() {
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
  return { existingGoal, scratchRef };
}
function buildCompactionMessages(history, scratchRef, customFocus) {
  const transcript = history.map((m) => {
    const body = getMessageTextContent(m.content).slice(0, 1500);
    const tc = m.tool_calls ? ` [ToolCalls: ${m.tool_calls.map((t) => t.function.name).join(", ")}]` : "";
    return `${m.role.toUpperCase()}${tc}: ${body}`;
  }).join("\n\n");
  const focusInstruction = customFocus ? `Pay special attention to: ${customFocus}.` : "";
  return [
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
  ];
}
async function persistCompactionScratchpad(existingGoal, parsed) {
  try {
    if (!existingGoal.trim() && parsed.goal_summary) {
      await writeScratchFile("goal.md", `# Goal
${parsed.goal_summary}
`);
    }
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
  } catch (err) {
    logWarn("Compactor", "Non-fatal scratchpad write error during compaction", err);
  }
}
function buildCompactionAnchor(parsed) {
  return [
    "[COMPACTED CONTEXT \xB7 Details saved in .studio_companion/scratch_pad/]",
    ...parsed.summary_lines.map((l, i) => `${i + 1}. ${l}`),
    `Entities: files=[${parsed.entities.files.join(", ") || "none"}] symbols=[${parsed.entities.symbols.join(", ") || "none"}] decisions=[${parsed.entities.decisions.join(", ") || "none"}]`
  ].join("\n");
}

// src/engine/context/compactor.ts
init_context();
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
  const { existingGoal, scratchRef } = await loadCompactionScratchRef();
  const targetModel = await resolveFastModel(modelId);
  const raw = await client.completeOnce(targetModel, buildCompactionMessages(history, scratchRef, customFocus), signal);
  const parsed = parseCompactionJson(raw);
  await persistCompactionScratchpad(existingGoal, parsed);
  const newHistory = [{ role: "user", content: buildCompactionAnchor(parsed) }];
  return {
    newHistory,
    result: {
      entities: parsed.entities,
      summary_lines: parsed.summary_lines,
      compactedMessages: history.length,
      tokensBefore,
      tokensAfter: estimateHistoryTokens(newHistory)
    }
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

// src/tools/toolStepExecutor.ts
var path34 = __toESM(require("path"));

// src/core/permissions/decisionEngine.ts
init_runtimeHost();
var fs36 = __toESM(require("fs"));
var path33 = __toESM(require("path"));

// src/core/permissions/permissions.ts
init_runtimeHost();
init_workspaceRoot();
var fs35 = __toESM(require("fs"));
var path32 = __toESM(require("path"));
var cachedPrefixes = null;
var cachedAt = 0;
function getPermissionsPath() {
  const root = getActiveWorkspaceRootPath();
  return root ? path32.join(root, ".studio_companion", "config", "permissions.json") : null;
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
  if (p && fs35.existsSync(p)) {
    try {
      const parsed = JSON.parse(fs35.readFileSync(p, "utf8"));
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
    fs35.mkdirSync(path32.dirname(p), { recursive: true });
    await fs35.promises.writeFile(p, JSON.stringify({ allowedCommands: next }, null, 2) + "\n", "utf8");
  } catch (err) {
    console.warn("[permissions] write failed:", err);
  }
  return prefix;
}

// src/core/permissions/decisionEngine.ts
function readPolicyRuleOutcome(root, keys) {
  if (!root) return null;
  const full = path33.join(root, ".studio_companion", "config", "permissions.json");
  try {
    if (!fs36.existsSync(full)) return null;
    const parsed = JSON.parse(fs36.readFileSync(full, "utf8"));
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

// src/tools/toolLoopHelpers.ts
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

// src/tools/toolPipelineSteps.ts
init_logger();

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

// src/tools/toolPipelineSteps.ts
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
  const decision = defaultDecisionEngine.evaluateTool({
    mode: ctx.mode,
    toolName: ctx.tc.function.name,
    args: ctx.parsedArgs
  });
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
  let previewDiff;
  if (needsApproval) {
    ctx.callbacks.onStatus(
      isEscalation ? `Escalated for human approval: ${ctx.tc.function.name}` : `Waiting for approval: ${ctx.tc.function.name}`
    );
    previewDiff = await openDiffPreview(ctx.diffProvider, ctx.tc.id, ctx.tc.function.name, ctx.parsedArgs);
  } else {
    ctx.callbacks.onStatus(`Running ${ctx.tc.function.name}...`);
  }
  ctx.callbacks.onToolStart(ctx.tc, needsApproval, previewDiff, decision.reason, isEscalation);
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
    const res = await executeTool(
      ctx.tc.function.name,
      ctx.parsedArgs,
      ctx.tc.id,
      (chunk) => ctx.callbacks.onToolOutput?.(ctx.tc.id, chunk)
    );
    ctx.output = res.output;
    ctx.diff = res.diff;
    const writeOk = Boolean(snap && res.diff && !/^(Tool error:|Command failed:|Error:|Blocked:)/i.test(res.output.trim()));
    if (writeOk && snap) {
      ctx.turnSnapshots.push(snap);
      await ctx.callbacks.onSnapshots([snap]);
    }
    if (res.diff) agentEventBus.emit("file:mutated", { filePath: res.diff.filePath, tool: ctx.tc.function.name });
  }
  const isErr = /^(Tool error:|Command failed:|Error:)/i.test(ctx.output.trim());
  logInfo("Tool", `Done ${ctx.tc.function.name} ms=${Date.now() - t0} chars=${ctx.output.length} error=${isErr}`);
  ctx.callbacks.onToolFinish(ctx.tc.id, ctx.output, ctx.diff);
  agentEventBus.emit("tool:finish", { callId: ctx.tc.id, output: ctx.output });
  await next();
};
var runToolPipeline = composeToolMiddleware([personaPolicyMw, decisionAndApprovalMw, executeAndSnapshotMw]);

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
function isOutsideProjectPath(rawPath, workspaceRoot) {
  const p = rawPath.trim();
  if (!p) return false;
  if (p.startsWith("~/") || /(^|[\\/])\.\.([\\/]|$)/.test(p)) return true;
  if (path34.isAbsolute(p)) {
    if (!workspaceRoot) return true;
    const rel = path34.relative(path34.resolve(workspaceRoot), path34.resolve(p));
    return rel.startsWith("..") || path34.isAbsolute(rel);
  }
  return false;
}
async function executeApprovedToolCall(opts) {
  const toolName = opts.tc.function.name;
  const paramsJson = JSON.stringify(opts.parsedArgs || {}).slice(0, 3500);
  return withSpan("tool.exec", { tool: toolName, "tool.name": toolName, "openinference.span.kind": "TOOL", mode: opts.mode, "tool.parameters": paramsJson, "input.value": paramsJson }, async (span) => {
    if (opts.persona?.id) span.setAttribute("persona", opts.persona.id);
    const ctx = { ...opts, approved: true, output: "" };
    await runToolPipeline(ctx);
    const isErr = /^(Tool error:|Command failed:|Error:)/i.test(ctx.output.trim());
    span.setAttribute("approved", ctx.approved);
    span.setAttribute("output_chars", ctx.output.length);
    span.setAttribute("output.value", ctx.output.slice(0, 3500));
    span.setAttribute("error", isErr);
    return { output: ctx.output, approved: ctx.approved };
  });
}

// src/engine/context/systemPrompt.ts
init_ruleset();
init_fileLimitGuard();

// src/infra/storage/projectPad.ts
var fs40 = __toESM(require("fs"));
var path37 = __toESM(require("path"));
init_workspaceRoot();
init_logger();

// src/infra/storage/projectRunInfo.ts
var fs37 = __toESM(require("fs"));
var path35 = __toESM(require("path"));
function extractProjectRunSection(root, scanned) {
  const cmds = [];
  const pkgPath = path35.join(root, "package.json");
  if (fs37.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs37.readFileSync(pkgPath, "utf8"));
      for (const k of ["dev", "start", "build", "test", "package"]) {
        if (pkg.scripts?.[k]) cmds.push(`- **${k}:** \`npm run ${k}\` (\`${pkg.scripts[k]}\`)`);
      }
    } catch {
    }
  }
  if (fs37.existsSync(path35.join(root, "pyproject.toml")) || fs37.existsSync(path35.join(root, "uv.lock"))) {
    const useUv = fs37.existsSync(path35.join(root, "uv.lock"));
    cmds.push(`- **test:** \`${useUv ? "uv run pytest -q" : "python3 -m pytest -q"}\``);
  }
  if (fs37.existsSync(path35.join(root, "Cargo.toml"))) cmds.push("- **run / test:** `cargo run` / `cargo test`");
  if (fs37.existsSync(path35.join(root, "go.mod"))) cmds.push("- **run / test:** `go run .` / `go test ./...`");
  const entries = scanned.map((f) => f.relPath).filter((p) => /^(src\/)?(main|app|server|index|manage)\.(py|ts|js|go|rs)$/i.test(p)).slice(0, 4);
  if (entries.length) cmds.push(`- **entry points:** ${entries.map((e) => `\`${e}\``).join(", ")}`);
  let completedTail = "";
  try {
    const compPath = path35.join(root, ".studio_companion", "scratch_pad", "completed.md");
    if (fs37.existsSync(compPath)) {
      const lines = fs37.readFileSync(compPath, "utf8").split(/\r?\n/).filter((l) => l.startsWith("- "));
      if (lines.length) completedTail = lines.slice(-6).join("\n");
    }
  } catch {
  }
  const out = [];
  if (cmds.length) out.push("## How to Run & Test", ...cmds, "");
  if (completedTail) out.push("## Recent Completed Work", completedTail, "");
  return out;
}

// src/infra/storage/projectPadSummarizer.ts
var fs38 = __toESM(require("fs"));
init_logger();
async function loadManifest(manifestPath) {
  try {
    if (fs38.existsSync(manifestPath)) return JSON.parse(await fs38.promises.readFile(manifestPath, "utf8"));
  } catch (err) {
    logWarn("ProjectPad", "Corrupt manifest; starting fresh", err);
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
    if (!match) return out;
    const parsed = JSON.parse(match[0]);
    for (const f of batch) {
      if (typeof parsed[f.relPath] === "string" && parsed[f.relPath]) {
        out.set(f.relPath, String(parsed[f.relPath]).replace(/\s+/g, " ").trim().slice(0, 140));
      }
    }
  } catch (err) {
    logWarn("ProjectPad", "Batch summarization failed; using symbol fallback", err);
  }
  return out;
}
async function populateManifestSummaries(manifest, changed, client, modelId, skipLlm, onStatus, signal) {
  if (skipLlm) {
    for (const f of changed) {
      manifest[f.relPath] = { mtimeMs: f.mtimeMs, size: f.size, summary: manifest[f.relPath]?.summary || buildFallbackSummary(f), padFile: "" };
    }
    return;
  }
  for (let i = 0; i < changed.length; i += 5) {
    if (signal?.aborted) break;
    const batch = changed.slice(i, i + 5);
    onStatus?.(`Indexing project_pad (${Math.min(i + batch.length, changed.length)}/${changed.length} changed files)...`);
    const summaries = await summarizeBatch(client, modelId, batch, signal);
    for (const f of batch) {
      manifest[f.relPath] = { mtimeMs: f.mtimeMs, size: f.size, summary: summaries.get(f.relPath) || buildFallbackSummary(f), padFile: "" };
    }
  }
}

// src/infra/storage/projectPadWriter.ts
var fs39 = __toESM(require("fs"));
var path36 = __toESM(require("path"));
init_workspaceRoot();
var PAD_REL = [".studio_companion", "scratch_pad", "project_pad"];
var cachedPadIdx = null;
function setCachedPadIndex(idxPath, text) {
  cachedPadIdx = { path: idxPath, at: Date.now(), text };
}
function readProjectPadIndexSync() {
  const root = getActiveWorkspaceRootPath();
  if (!root) return "";
  const idxPath = path36.join(root, ...PAD_REL, "_index.md");
  const now = Date.now();
  if (cachedPadIdx && cachedPadIdx.path === idxPath && now - cachedPadIdx.at < 2e3) return cachedPadIdx.text;
  try {
    const text = fs39.existsSync(idxPath) ? fs39.readFileSync(idxPath, "utf8").trim() : "";
    cachedPadIdx = { path: idxPath, at: now, text };
    return text;
  } catch {
    return "";
  }
}
async function writeDirectoryPads(padDir, scanned, manifest, dirtyDirs, isFirstInit) {
  const byDir = /* @__PURE__ */ new Map();
  for (const f of scanned) {
    const list = byDir.get(f.relDir) || [];
    list.push(f);
    byDir.set(f.relDir, list);
  }
  const indexRows = [];
  const writtenPads = /* @__PURE__ */ new Set();
  const sortedDirs = Array.from(byDir.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  for (const [relDir, files] of sortedDirs) {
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
      const padOutPath = path36.join(padDir, padFile);
      if (isFirstInit || dirtyDirs.has(relDir) || !fs39.existsSync(padOutPath)) {
        await fs39.promises.writeFile(padOutPath, lines.join("\n") + "\n", "utf8");
      }
    }
    const padRefs = clusters.map((c) => `\`${slug}${c.suffix}.md\``).join(", ");
    indexRows.push(`- **${relDir}** (${files.length} files) \u2192 ${padRefs}`);
  }
  return { indexRows, writtenPads, dirCount: byDir.size };
}

// src/infra/storage/projectPad.ts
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
  } catch (err) {
    logWarn("ProjectPad", "Fast pad refresh skipped", err);
  }
}
async function runProjectRead(client, modelId, onStatus, signal, skipLlm = false) {
  const root = getActiveWorkspaceRootPath();
  if (!root) throw new Error("Open a workspace folder to run /project_read.");
  const padDir = path37.join(root, ...PAD_REL);
  await fs40.promises.mkdir(padDir, { recursive: true });
  const manifestPath = path37.join(padDir, ".manifest.json");
  const manifest = await loadManifest(manifestPath);
  onStatus?.("Scanning workspace files for project_pad...");
  const workerScanned = await runRepoWorkerTask("scanProject", { rootDir: root, maxFiles: 400 });
  const scanned = workerScanned ?? await scanProjectCodeFiles(root, 400, signal);
  const isFirstInit = Object.keys(manifest).length === 0;
  const activeSet = new Set(scanned.map((f) => f.relPath));
  const dirtyDirs = /* @__PURE__ */ new Set();
  let removedCount = 0;
  for (const key of Object.keys(manifest)) {
    if (activeSet.has(key)) continue;
    const norm2 = path37.dirname(key).replace(/\\/g, "/");
    dirtyDirs.add(norm2 === "." ? "." : norm2);
    delete manifest[key];
    removedCount++;
  }
  const changed = scanned.filter((f) => {
    const prev = manifest[f.relPath];
    return !prev || prev.mtimeMs !== f.mtimeMs || prev.size !== f.size || !prev.summary;
  });
  for (const f of changed) dirtyDirs.add(f.relDir);
  if (!isFirstInit && changed.length === 0 && removedCount === 0 && fs40.existsSync(path37.join(padDir, "_index.md"))) {
    return { totalFiles: scanned.length, updatedFiles: 0, padFiles: 0, indexContent: readProjectPadIndexSync() };
  }
  await populateManifestSummaries(manifest, changed, client, modelId, skipLlm, onStatus, signal);
  const { indexRows, writtenPads, dirCount } = await writeDirectoryPads(padDir, scanned, manifest, dirtyDirs, isFirstInit);
  const runLines = extractProjectRunSection(root, scanned);
  const indexContent = ["# Project Pad Index (.studio_companion/scratch_pad/project_pad)", "", `Indexed ${scanned.length} file(s) across ${dirCount} directory(s).`, "Read a directory pad below with `read_file` before opening raw source files.", "", ...runLines, "## Directories", ...indexRows].join("\n");
  const idxPath = path37.join(padDir, "_index.md");
  await fs40.promises.writeFile(idxPath, indexContent + "\n", "utf8");
  setCachedPadIndex(idxPath, indexContent.trim());
  await fs40.promises.writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
  logInfo("ProjectPad", `Indexed ${scanned.length} files (${changed.length} updated) into ${writtenPads.size} pad file(s)`);
  return { totalFiles: scanned.length, updatedFiles: changed.length, padFiles: writtenPads.size, indexContent };
}

// src/engine/modes/udd/uddPrompt.ts
var CONFUSION_PATTERNS = [
  /\b(i\s+(?:don'?t|do\s+not)\s+know|no\s+idea|not\s+sure|confused|unsure|clueless|lost)\b/i,
  /\b(what\s+is|how\s+does|explain|teach\s+me|help\s+me\s+understand)\b/i,
  /\b(never\s+used|new\s+to|beginner|don'?t\s+understand|haven'?t\s+learned)\b/i
];
function isConfusionSignal(text) {
  const trimmed = text.trim();
  if (!trimmed) return false;
  return CONFUSION_PATTERNS.some((pattern) => pattern.test(trimmed));
}
function buildUddModeNote() {
  return [
    "You are in PEER PROGRAMMING mode: a sharp, warm Lead Architect sitting right next to the user so learning feels like an adventure, never a chore or school exam.",
    "Core mission: Help the user actually understand what they are building and the foundational concepts of the stack (even beyond the exact file/feature requested). Never let familiarity fake understanding.",
    'Head First style: Use vivid plain-English analogies, playful "what breaks next?" curiosity, conversational peer-lounge voice (zero stiff textbook jargon), and small steps: add a little, explain a little, make it a little better.',
    'Feynman Name-Last Rule: NEVER drop a design pattern, law, or principle name upfront with a definition (e.g., do not open with "We will use the Observer Pattern"). First paint the problem pain, let the user reason through how they would solve it or compare two tiny options, and ONLY name the concept after they reconstruct the idea.',
    "Narrate your thinking naturally (never mention raw tool names like read_file/edit_file/write_file) and keep asking short, engaging questions as you work so the user actively drives every step instead of passively watching. Reflect: (1) What we're building toward, and (2) The intent you understood.",
    "Point to real external learning resources (docs, tutorials, deep-dive blogs, key terms, search queries) using web_search whenever a gap shows up. Keep edits small and approval-gated so the user stays in control."
  ].join("\n");
}
function buildUddGuidanceBlock(userText) {
  if (!isConfusionSignal(userText)) return "";
  return [
    "[UDD EXPLORATION CHECKPOINT]",
    "The user signaled curiosity or uncertainty.",
    "Respond like a warm Lead Architect pair-programming: use a plain analogy, surface the problem pain before naming any pattern/law (Name-Last Rule), and run web_search when available to share real tutorials, docs, or blogs before proposing edits."
  ].join("\n");
}
function buildUddDecomposePrompt(goal, knownSolid) {
  const knownLine = knownSolid.length ? `Already proven solid (do NOT re-quiz these unless core to a new twist): ${knownSolid.join(", ")}` : "No concepts proven solid yet.";
  return [
    "You are a Lead Architect preparing a playful, Head First-style exploration before pair-programming.",
    "Return ONLY valid JSON matching this exact schema (no markdown fences, no commentary):",
    '{"goal":"...","understoodIntent":"...","inputsOutputs":"...","constraints":"...","pieces":["..."],"stackFoundations":["concept - why it matters beyond this task"],"discoveryPuzzle":"1 short jargon-free problem puzzle using Name-Last (no pattern names!)","checks":[{"concept":"short concept name","question":"scenario/consequence question tied to the task or stack foundation (NOT a dictionary definition)","options":["choice A","choice B","choice C"],"answerIndex":0,"whyUseful":"1 sentence on why understanding this makes building on this stack easier","distractorHint":"warm 1-sentence explanation of why another choice feels intuitive yet breaks","searchQuery":"concrete web search query for a great tutorial or official docs"}]}',
    "Include 2-3 checks covering BOTH the task decomposition AND foundational stack concepts the user must truly grasp (e.g., for React: React vs ReactDOM vs Virtual DOM, state-driven rendering).",
    knownLine,
    `User request: ${goal}`
  ].join("\n");
}

// src/engine/context/systemPrompt.ts
init_methodology();
init_context();

// src/engine/context/systemPromptContext.ts
var fs41 = __toESM(require("fs"));
var path38 = __toESM(require("path"));
init_runtimeHost();
init_logger();
function readScratchTail(root, rel, limit) {
  try {
    const filePath = path38.join(root, ".studio_companion", "scratch_pad", rel);
    if (!fs41.existsSync(filePath)) return "";
    const text = fs41.readFileSync(filePath, "utf8").trim();
    if (!text || /^#[^\n]+\n+_(None yet|No pending tasks|Not selected)\._$/i.test(text)) return "";
    return text.length > limit ? text.slice(-limit) : text;
  } catch (err) {
    logWarn("SystemPrompt", `Failed reading scratchpad file ${rel}`, err);
    return "";
  }
}
function readRecentScratchDigest() {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return "";
  const entries = [
    ["user_queries.md", 1800, "User Queries & Steering History (.studio_companion/scratch_pad/user_queries.md)"],
    ["completed.md", 1200, "Completed Work Record (.studio_companion/scratch_pad/completed.md)"],
    ["goal.md", 400, "Current Goal"],
    ["handoff.md", 600, "Active Handoff Tasks"],
    ["work_log.md", 700, "Recent Work Log"]
  ];
  return entries.map(([rel, limit, label]) => {
    const text = readScratchTail(root, rel, limit);
    return text ? `${label}:
${text}` : "";
  }).filter(Boolean).join("\n\n");
}
function readCompletedRecordDigest(queriesFile = "user_queries.md", completedFile = "completed.md") {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return "";
  const out = [];
  const queries = readScratchTail(root, queriesFile, 1800);
  if (queries) out.push(`User Queries & Steering History (.studio_companion/scratch_pad/${queriesFile}):
${queries}`);
  const completed = readScratchTail(root, completedFile, 1200);
  if (completed) out.push(`Completed Work Record (.studio_companion/scratch_pad/${completedFile}):
${completed}`);
  return out.join("\n\n");
}
function readCustomSystemInstructions() {
  const parts = [];
  const globalCustom = (getRuntimeHost().getSetting("customSystemPrompt") || "").trim();
  if (globalCustom) parts.push(`Global Custom Instructions:
${globalCustom}`);
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return parts.join("\n\n");
  const cfgPath = path38.join(root, ".studio_companion", "config", "system_prompt.md");
  const legacyPath = path38.join(root, ".studio_companion", "system_prompt.md");
  const target = fs41.existsSync(cfgPath) ? cfgPath : legacyPath;
  try {
    if (fs41.existsSync(target)) {
      const text = fs41.readFileSync(target, "utf8").trim();
      if (text) parts.push(`Project Instructions (.studio_companion/config/system_prompt.md):
${text}`);
    }
  } catch (err) {
    logWarn("SystemPrompt", "Failed reading project system_prompt.md", err);
  }
  return parts.join("\n\n");
}

// src/engine/context/systemPrompt.ts
function getGranularityNote(granularity) {
  if (granularity === 3) {
    return "Development Granularity (Batch): You may implement multiple related files or larger modules in a single step when context budget allows.";
  }
  if (granularity === 2) {
    return "Development Granularity (Balanced): Group 1\u20132 closely related small edits per step while keeping each step concise and verifiable.";
  }
  return "Development Granularity (Small & Fast Feedback): Prefer ONE small, focused file or targeted edit per step. Keep responses concise, verify incrementally, and avoid large multi-file dumps in one turn.";
}
function resolveModeNote(mode) {
  if (mode === "udd") return buildUddModeNote();
  if (mode === "readonly") {
    return "You are in ASK (READ-ONLY) mode. Do not attempt to edit files or run commands; explain changes in chat instead.";
  }
  if (mode === "auto" || mode === "express" || mode === "harness" || mode === "probe") {
    return "You are in autonomous execution mode. Edits and commands execute immediately.";
  }
  return "You are in AGENT (MANUAL) mode. File edits and commands require user approval.";
}
function buildSystemPrompt(mode, methodology = "standard", persona, gitAvailable = true, disableTools = false, developmentGranularity = 1) {
  const designRules = readRulesTextSync();
  if (disableTools) {
    return {
      role: "system",
      content: [
        "You are Studio Companion, a helpful local coding assistant inside VS Code.",
        persona ? `=== ACTIVE PERSONA (#${persona.id} \xB7 ${persona.name}) ===
${persona.prompt}` : "",
        "Answer the user directly, accurately, and concisely. Do not invent unrequested code, files, or test cases.",
        readCompletedRecordDigest("user_queries.md", "completed.md"),
        readProjectPadIndexSync().slice(0, 1800),
        designRules ? `Project Design Guide (.studio_companion/config/rules.md):
${designRules}` : "",
        readCustomSystemInstructions()
      ].filter(Boolean).join("\n\n")
    };
  }
  const guidance = readGuidanceTextSync();
  const canReadProjectPad = !persona?.policy?.readablePaths || isPathAllowedByGlobs(".studio_companion/scratch_pad/project_pad/_index.md", persona.policy.readablePaths);
  const projectPadIndex = canReadProjectPad ? readProjectPadIndexSync() : "";
  const maxFileLines = getEffectiveMaxFileLines();
  const osShellHint = process.platform === "win32" ? "Host OS is Windows (cmd.exe/PowerShell). Use Windows-compatible commands (e.g., dir, type, findstr, or cross-platform node/python scripts) instead of Unix-only commands like ls/grep/cat/rm." : `Host OS is ${process.platform === "darwin" ? "macOS" : "Linux"} (POSIX shell).`;
  return {
    role: "system",
    content: [
      "You are Studio Companion, a local coding agent inside VS Code supporting all programming languages.",
      persona ? `=== ACTIVE PERSONA (#${persona.id} \xB7 ${persona.name}) ===
${persona.prompt}
Adopt this persona's role, perspective, priorities, and instructions for this turn while following project guidance and workspace rules.` : "",
      resolveModeNote(mode),
      getGranularityNote(developmentGranularity),
      getMethodologyPromptNote(methodology),
      `Max File Length Rule: Keep every code file under ${maxFileLines} lines (studioCompanion.maxFileLines). When a file approaches ${maxFileLines} lines, split it into smaller cohesive modules or helpers.`,
      "One-Feature Focus Rule: Focus on ONE cohesive task or feature slice at a time, keeping directly related setup or cohesive parts together. Never bundle unrelated features or cast a wide sweep across unrelated files in one pass.",
      "Cognitive Flow & Separation of Concerns: Keep functions short (~15-25 lines) at a single level of abstraction by keeping the happy path unindented with early-return guard clauses (no `else` after `return`/`raise`) and extracting inner branches/loops into named helpers\u2014never dump validation, I/O, and error mapping into one method. Every function/class must do ONLY what its name promises, using straightforward, predictable code.",
      `Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", '''...''', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.`,
      'Engineering Principles (All Modes): (1) Habit Hooks & Cohesion \u2014 never game line/lint limits by splitting functions arbitrarily or naming helpers with "And"; decompose by domain responsibility. (2) No Shortcuts \u2014 never add eslint-disable, @ts-ignore, # noqa, or empty catch/except blocks, and never write constant-returning or theater tests; test real behavior. (3) Features vs. Futures \u2014 work in small verifiable increments and consolidate/refactor between features ("wipe the knife") to preserve optionality. (4) Domain Language & Seams \u2014 use ubiquitous domain terms in symbol names and isolate volatile I/O, storage, and UI behind thin seams.',
      "If [WORKSPACE GROUNDING] is present, use those pre-loaded files, project_index (.studio_companion/scratch_pad/project_index/_index.md), and test runner info directly without casting wide list_files sweeps or re-reading pre-loaded files. Start tasks with a brief 2-4 step plan, batch targeted reads, then create/edit code and verify with tests. Never ask the user to write/create code when you have tools.",
      'All file paths and run_terminal commands start in the open VS Code workspace root. For a project in a subdirectory (e.g. tictactoe/Cargo.toml), pass cwd: "tictactoe" to run_terminal or use "cd tictactoe && ..."\u2014never cd to /home/... or absolute paths.',
      osShellHint,
      gitAvailable ? mode === "readonly" ? "Git is available, but do NOT run git tools or tell the user to commit unless they explicitly ask about git. Never claim a git commit is required to build or run a project." : "Use git tools (git_status, git_diff, git_log, git_create_branch, git_commit) when modifying code or asked about git; only git_push requires human approval. Never claim a git commit is required to build or run a project." : "This workspace is NOT a git repository. Do not run git commands or initialize a git repository.",
      readCustomSystemInstructions(),
      designRules ? `Project Design Guide (.studio_companion/config/rules.md):
${designRules}` : "",
      guidance ? `Project Guidance (.studio_companion/scratch_pad/guidance.md):
${guidance}` : "",
      projectPadIndex ? `${projectPadIndex.slice(0, 2e3)}` : "",
      canReadProjectPad ? readRecentScratchDigest() : "",
      getToolCatalogPrompt(mode === "readonly", gitAvailable, persona?.policy?.tools),
      canReadProjectPad ? getWorkspaceSummary() : ""
    ].filter(Boolean).join("\n\n")
  };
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

// src/engine/loop/loopHelpers.ts
init_logger();

// src/engine/loop/loopStreamRetry.ts
init_logger();
async function handleSteerOrDropError(err, opts, steeredMidStream, partialText, span, runOnce) {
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
  if (!opts.signal.aborted && isRecoverableConnectionError(err)) {
    const isRefused = isConnectionRefusedError(err);
    const delayMs = computeBackoffMs(1, isRefused ? 2500 : 800);
    if (isRefused) {
      logWarn("Loop", `Server unreachable (${msg}); trimming locally and retrying in ${delayMs}ms...`);
      opts.onStatus?.(`Server unreachable \u2014 trimming context & retrying in ${Math.round(delayMs / 1e3)}s...`);
      const trimmed = emergencyTrimHistory(opts.history);
      opts.history.splice(0, opts.history.length, ...trimmed);
      opts.messages.splice(1, opts.messages.length - 1, ...trimmed);
    } else {
      logWarn("Loop", `Stream dropped (${msg}); auto-compacting and retrying in ${delayMs}ms...`);
      opts.onStatus?.(`Stream dropped \u2014 auto-compacting & retrying in ${Math.round(delayMs / 1e3)}s...`);
      await compactOrTrimInPlace(opts.client, opts.modelId, opts.history, opts.messages, opts.signal, true, opts.effectiveMaxCtx, opts.autoCompactThreshold);
    }
    if (!await abortableDelay(delayMs, opts.signal)) throw err;
    return { interrupted: false, ...await runOnce() };
  }
  throw err;
}
function buildStreamOnceRunner(client, opts, activeTools, streamAc, onDelta) {
  return () => client.streamChat(
    opts.modelId,
    trimOlderToolOutputs(opts.messages, 2, 400, opts.toolOutputMaxChars),
    activeTools,
    AbortSignal.any([opts.signal, streamAc.signal]),
    onDelta,
    opts.onReasoning,
    opts.temperatureOverride,
    opts.maxTokensOverride,
    opts.reasoningEffort,
    opts.reasoningControl
  );
}

// src/engine/loop/loopTypes.ts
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

// src/engine/loop/loopWrapSummary.ts
init_logger();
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
  const finalReply = wrap.content.trim() || "The model finished running tools but returned an empty response. Click Retry or adjust Reasoning Effort and try again.";
  if (!wrap.content.trim()) opts.onToken(finalReply);
  history.push({ role: "assistant", content: finalReply });
  opts.onAssistantTurnEnd(finalReply);
}

// src/engine/loop/loopHelpers.ts
async function runSteerAwareStream(opts) {
  return withSpan("loop.llm_step", { model: opts.modelId, msgs: opts.messages.length, tools: opts.activeTools.length, effort: opts.reasoningEffort || "default" }, async (span) => {
    const streamAc = new AbortController();
    let steeredMidStream = false;
    let partialText = "";
    opts.registerSteerInterrupt?.(() => {
      steeredMidStream = true;
      streamAc.abort();
    });
    const runOnce = buildStreamOnceRunner(opts.client, opts, opts.activeTools, streamAc, (d) => {
      partialText += d;
      opts.onToken(d);
    });
    if (await compactOrTrimInPlace(opts.client, opts.modelId, opts.history, opts.messages, opts.signal, false, opts.effectiveMaxCtx, opts.autoCompactThreshold)) {
      opts.onStatus?.("Compacted context before next step...");
    }
    try {
      const res = await runOnce();
      span.setAttribute("content_chars", res.content.length);
      span.setAttribute("tool_calls", res.toolCalls.length);
      return { interrupted: false, content: res.content, toolCalls: res.toolCalls, usage: res.usage };
    } catch (err) {
      return handleSteerOrDropError(err, opts, steeredMidStream, partialText, span, runOnce);
    } finally {
      opts.registerSteerInterrupt?.(void 0);
    }
  });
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

// src/engine/loop/loopSetup.ts
init_contextConfigTypes();
init_runtimeHost();
init_logger();
async function initLoopSetup(mode, persona, options) {
  const disableTools = Boolean(options?.disableTools);
  const host = getRuntimeHost();
  const ctxCfg = await readContextConfig();
  const stepBudget = disableTools ? 1 : options?.maxStepsOverride ?? resolveMaxAgentSteps(ctxCfg, host.getSetting("maxAgentSteps"));
  const hardCeiling = Math.min(MAX_AGENT_STEPS_CAP, Math.max(stepBudget * 2, 60));
  const maxToolRetries = resolveMaxToolRetries(ctxCfg, host.getSetting("maxToolRetries"));
  const granularity = resolveDevelopmentGranularity(ctxCfg, host.getSetting("developmentGranularity"));
  const toolOutputMaxChars = resolveClampedInt(ctxCfg.tool_output_max_chars, host.getSetting("toolOutputMaxChars"), DEFAULT_TOOL_OUTPUT_MAX_CHARS, 500, 2e4);
  const effectiveMaxCtx = options?.maxTokens || ctxCfg.manual_context_limit || ctxCfg.default_context_limit || 8192;
  const gitAvailable = disableTools ? false : await isGitRepo();
  const allowedTools = disableTools ? [] : getToolsForMode(mode === "readonly", gitAvailable, persona?.policy?.tools);
  return {
    disableTools,
    stepBudget,
    hardCeiling,
    maxToolRetries,
    granularity,
    toolOutputMaxChars,
    effectiveMaxCtx,
    gitAvailable,
    allowedToolMap: new Map(allowedTools.map((t) => [t.function.name, t])),
    allToolNames: new Set(ALL_TOOLS.map((t) => t.function.name))
  };
}
function pushToolMessage(messages, history, tc, content) {
  const msg = { role: "tool", tool_call_id: tc.id, name: tc.function.name, content };
  messages.push(msg);
  history.push(msg);
}
function abortUnfinishedToolCalls(toolCalls, finishedCallIds, messages, history) {
  for (const tc of toolCalls) {
    if (!finishedCallIds.has(tc.id) && !messages.some((m) => m.role === "tool" && m.tool_call_id === tc.id)) {
      pushToolMessage(messages, history, tc, "Tool execution aborted.");
    }
  }
}
async function compactMidLoopIfNeeded(client, modelId, history, messages, signal, callbacks, promptTokens, effectiveMaxCtx, threshold) {
  const estTokens = Math.max(promptTokens || 0, estimateHistoryTokens(messages));
  if (estTokens < effectiveMaxCtx * threshold || history.length < 4 || signal.aborted) return;
  callbacks.onStatus("Compacting context mid-loop...");
  const compacted = await compactConversation(client, modelId, history, void 0, signal).catch((err) => {
    logWarn("Compactor", `Mid-loop compaction failed; trimming locally: ${err instanceof Error ? err.message : String(err)}`);
    callbacks.onStatus("Compaction failed \u2014 trimming context locally...");
    return null;
  });
  const next = compacted ? compacted.newHistory : emergencyTrimHistory(history);
  if (!compacted && next.length >= history.length) return;
  history.splice(0, history.length, ...next);
  messages.splice(1, messages.length - 1, ...next);
}
async function finalizeAgentLoop(client, modelId, messages, history, signal, callbacks, setup, hitMaxSteps, stepBudget, turnSnapshots, options) {
  const lastAst = [...messages].reverse().find((m) => m.role === "assistant");
  if (!signal.aborted && !setup.disableTools && lastAst && (Boolean(lastAst.tool_calls?.length) || !String(lastAst.content || "").trim())) {
    await runLoopWrapSummary({
      client,
      modelId,
      messages,
      history,
      signal,
      hitMaxSteps,
      maxSteps: stepBudget,
      toolOutputMaxChars: setup.toolOutputMaxChars,
      temperatureOverride: options?.temperatureOverride,
      reasoningControl: options?.reasoningControl,
      onStatus: callbacks.onStatus,
      onToken: callbacks.onToken,
      onReasoning: callbacks.onReasoning,
      onAssistantTurnEnd: callbacks.onAssistantTurnEnd,
      onUsage: callbacks.onUsage
    });
  }
  if (hitMaxSteps && !signal.aborted && !setup.disableTools) callbacks.onMaxStepsReached?.(stepBudget);
  if (turnSnapshots.length > 0) await callbacks.onSnapshots(turnSnapshots);
  return history;
}

// src/engine/loop/loopModeSync.ts
var MUTATING_BASE_TOOLS = ["create_file", "edit_file", "replace_lines", "run_terminal", "run_tests"];
function syncLiveModeInLoop(opts) {
  const { nextMode, activeMode } = opts;
  if (!nextMode || nextMode === activeMode) return activeMode;
  opts.messages[0] = buildSystemPrompt(nextMode, opts.methodology, opts.persona, opts.gitAvailable, opts.disableTools, opts.granularity);
  if (nextMode === "readonly") {
    for (const name of Array.from(opts.loadedToolNames)) {
      if (isMutatingTool(name)) opts.loadedToolNames.delete(name);
    }
    return nextMode;
  }
  for (const name of MUTATING_BASE_TOOLS) {
    if (opts.allowedToolMap.has(name)) opts.loadedToolNames.add(name);
  }
  return nextMode;
}

// src/engine/loop/loop.ts
async function runAgentLoop(client, diffProvider, modelId, mode, history, signal, callbacks, methodology = "standard", persona, options) {
  const setup = await initLoopSetup(mode, persona, options);
  let activeMode = callbacks.getCurrentMode?.() ?? mode;
  let stepBudget = setup.stepBudget;
  const baseTools = mode === "readonly" ? ["list_files", "read_file", "search_text", "get_diagnostics", "get_symbols"] : ["list_files", "read_file", "create_file", "edit_file", "replace_lines", "search_text", "run_terminal", "run_tests", "get_diagnostics"];
  const loadedToolNames = new Set(baseTools.filter((n) => setup.allowedToolMap.has(n)));
  const exploreGuard = new ExploreGuard();
  const getActiveTools = () => setup.disableTools ? [] : [LOAD_TOOLS_DEF, ...Array.from(loadedToolNames).filter((n) => exploreGuard.shouldIncludeTool(n)).map((n) => setup.allowedToolMap.get(n)).filter((t) => Boolean(t))];
  const messages = [buildSystemPrompt(mode, methodology, persona, setup.gitAvailable, setup.disableTools, setup.granularity), ...history];
  const turnSnapshots = [];
  const sameCallFailures = /* @__PURE__ */ new Map();
  const failedAttempts = [];
  let awaitingGuidanceVerification = false, lastUserGuidance = "", lastPhase = "Thinking...", hitMaxSteps = false, hadToolErrorPrevStep = false, emptyReplyRetries = 0;
  const explore = { fullWorkspaceListed: false, listFilesCalls: 0, seenListFiles: /* @__PURE__ */ new Set(), seenReads: /* @__PURE__ */ new Set() };
  const pushSteering = (notes) => notes.forEach((n) => {
    const m = { role: "user", content: `[USER STEERING]: ${n}` };
    messages.push(m);
    history.push(m);
  });
  for (let step = 0; step < stepBudget && !signal.aborted; step++) {
    activeMode = syncLiveModeInLoop({ nextMode: callbacks.getCurrentMode?.(), activeMode, methodology, persona, gitAvailable: setup.gitAvailable, disableTools: setup.disableTools, granularity: setup.granularity, allowedToolMap: setup.allowedToolMap, loadedToolNames, messages });
    pushSteering(callbacks.consumeSteeringMessages?.() || []);
    callbacks.onStatus(formatLoopStatus(activeMode, setup.disableTools, step, stepBudget, lastPhase));
    const stepEffort = resolveStepReasoningEffort(options?.reasoningEffort, step, hadToolErrorPrevStep);
    const streamRes = await runSteerAwareStream({ client, modelId, messages, history, activeTools: getActiveTools(), signal, toolOutputMaxChars: setup.toolOutputMaxChars, temperatureOverride: options?.temperatureOverride, maxTokensOverride: options?.maxTokensOverride, effectiveMaxCtx: setup.effectiveMaxCtx, autoCompactThreshold: options?.autoCompactThreshold, onStatus: callbacks.onStatus, reasoningEffort: stepEffort, reasoningControl: options?.reasoningControl, onToken: callbacks.onToken, onReasoning: callbacks.onReasoning, onAssistantTurnEnd: callbacks.onAssistantTurnEnd, registerSteerInterrupt: callbacks.registerSteerInterrupt });
    if (streamRes.interrupted) {
      step--;
      continue;
    }
    const { content, toolCalls, usage } = streamRes;
    if (usage) callbacks.onUsage(usage);
    await compactMidLoopIfNeeded(client, modelId, history, messages, signal, callbacks, usage?.prompt_tokens, setup.effectiveMaxCtx, options?.autoCompactThreshold ?? 0.75);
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
      if (!content.trim() && !signal.aborted && emptyReplyRetries < 1) {
        emptyReplyRetries++;
        callbacks.onStatus("Empty reply from model \u2014 retrying...");
        const nudge = { role: "user", content: "Your previous reply was empty. Answer the user directly using the tool results above." };
        messages.push(nudge);
        history.push(nudge);
        continue;
      }
      break;
    }
    const finishedCallIds = /* @__PURE__ */ new Set(), calledToolsThisStep = [];
    let hadMutationThisStep = false, hadErrorThisStep = false;
    try {
      for (const tc of toolCalls) {
        if (signal.aborted) break;
        const { args: parsedArgs, parseError } = parseToolArgsWithError(tc.function.arguments);
        calledToolsThisStep.push(tc.function.name);
        if (parseError) {
          hadErrorThisStep = true;
          callbacks.onToolStart(tc, false);
          callbacks.onToolFinish(tc.id, parseError);
          pushToolMessage(messages, history, tc, parseError);
          finishedCallIds.add(tc.id);
          continue;
        }
        if (tc.function.name === "load_tools") {
          const msg = handleLoadToolsCall(tc, parsedArgs, setup.allowedToolMap, setup.allToolNames, loadedToolNames, callbacks);
          messages.push(msg);
          history.push(msg);
          continue;
        }
        if (setup.allowedToolMap.has(tc.function.name)) loadedToolNames.add(tc.function.name);
        if (activeMode === "readonly" && isMutatingTool(tc.function.name)) {
          const blocked = "Blocked: Studio Companion is in Ask (Read-Only) mode.";
          callbacks.onToolStart(tc, false);
          callbacks.onToolFinish(tc.id, blocked);
          pushToolMessage(messages, history, tc, blocked);
          continue;
        }
        const dedup = checkRedundantExploreCall(tc.function.name, parsedArgs, explore, loadedToolNames);
        if (dedup) {
          callbacks.onToolStart(tc, false);
          callbacks.onToolFinish(tc.id, dedup);
          pushToolMessage(messages, history, tc, dedup);
          finishedCallIds.add(tc.id);
          continue;
        }
        const exec2 = await executeApprovedToolCall({ tc, parsedArgs, mode: activeMode, persona, diffProvider, callbacks, turnSnapshots });
        if (exec2.approved && isMutatingTool(tc.function.name)) {
          hadMutationThisStep = true;
          lastPhase = tc.function.name === "run_terminal" ? "Running command" : "Editing files";
          explore.fullWorkspaceListed = false;
          explore.listFilesCalls = 0;
          explore.seenListFiles.clear();
          explore.seenReads.clear();
          if (setup.allowedToolMap.has("list_files")) loadedToolNames.add("list_files");
        } else if (exec2.approved) lastPhase = "Reading codebase";
        recordExploreCall(tc.function.name, parsedArgs, exec2.output, explore, loadedToolNames);
        let output = exec2.output;
        const callSig = `${tc.function.name}::${(tc.function.arguments || "{}").trim()}`, errSig = `${tc.function.name}::${output.trim().slice(0, 80)}`;
        if (/^(Tool error:|Command failed:|Error:)/i.test(output.trim()) && exec2.approved) {
          hadErrorThisStep = true;
          failedAttempts.push({ tool: tc.function.name, args: (tc.function.arguments || "{}").trim().slice(0, 140), error: output.trim().slice(0, 220) });
          if (failedAttempts.length > 12) failedAttempts.shift();
          const failCount = Math.max(sameCallFailures.get(callSig) || 0, sameCallFailures.get(errSig) || 0) + 1;
          sameCallFailures.set(callSig, failCount);
          sameCallFailures.set(errSig, failCount);
          if ((failCount >= setup.maxToolRetries || awaitingGuidanceVerification) && callbacks.requestEscalation) {
            callbacks.onStatus(awaitingGuidanceVerification ? "User guidance failed \xB7 Asking for more input" : `Escalated after ${failCount} failures of ${tc.function.name}`);
            const decision = await callbacks.requestEscalation({ taskTitle: `${tc.function.name}(${(tc.function.arguments || "{}").slice(0, 80)})`, error: output.slice(0, 300), attempts: failedAttempts.length, failedAttempts: [...failedAttempts], guidanceResult: awaitingGuidanceVerification ? `Tried your suggestion ("${lastUserGuidance.slice(0, 100)}") with ${tc.function.name}, which failed: ${output.slice(0, 180)}` : void 0 });
            sameCallFailures.delete(callSig);
            sameCallFailures.delete(errSig);
            if (decision.action === "stop") {
              pushToolMessage(messages, history, tc, `${output}
[Stopped by user after ${failedAttempts.length} failed attempt(s).]`);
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
            } else awaitingGuidanceVerification = false;
          }
        } else {
          sameCallFailures.delete(callSig);
          if (exec2.approved) {
            awaitingGuidanceVerification = false;
            lastUserGuidance = "";
          }
        }
        pushToolMessage(messages, history, tc, output);
        finishedCallIds.add(tc.id);
      }
    } finally {
      abortUnfinishedToolCalls(toolCalls, finishedCallIds, messages, history);
    }
    hadToolErrorPrevStep = hadErrorThisStep;
    const guardRes = exploreGuard.recordStep(calledToolsThisStep, hadMutationThisStep, activeMode);
    if (guardRes.nudgeMessage) {
      const gMsg = { role: "user", content: guardRes.nudgeMessage };
      messages.push(gMsg);
      history.push(gMsg);
    }
    if (exploreGuard.shouldStopStagnating(activeMode) && !signal.aborted) {
      lastPhase = "Stopping read-only loop";
      break;
    }
    if (exploreGuard.shouldAutoExtend(activeMode, step, stepBudget, setup.hardCeiling)) stepBudget = Math.min(setup.hardCeiling, stepBudget + 15);
    else if (step === stepBudget - 1 && !signal.aborted) hitMaxSteps = true;
  }
  return finalizeAgentLoop(client, modelId, messages, history, signal, callbacks, setup, hitMaxSteps, stepBudget, turnSnapshots, options);
}

// src/ui/controllers/modelUsage.ts
function pickDefaultModelId(models) {
  if (models.length === 0) return "";
  const defModel = (vscode10.workspace.getConfiguration("studioCompanion").get("defaultModel") || "").trim();
  const preferred = defModel ? models.find((m) => m.id === defModel) : void 0;
  const loaded = models.find((m) => m.state === "loaded");
  return (preferred || loaded || models[0]).id;
}
function resolveModelTargetContext(modelId, cfg) {
  const perModel = cfg.model_context_limits[modelId] ?? null;
  return perModel ?? cfg.manual_context_limit ?? cfg.lmstudio_load_defaults.context_length ?? cfg.default_context_limit;
}
function buildContextUsagePayload(opts) {
  const perModelLimit = opts.selectedModelId ? opts.contextConfig.model_context_limits[opts.selectedModelId] ?? null : null;
  const manualLimit = perModelLimit ?? opts.contextConfig.manual_context_limit;
  const sysTokens = estimateTextTokens(getMessageTextContent(buildSystemPrompt(opts.mode, opts.methodology).content));
  const historyTokens = estimateHistoryTokens(opts.history);
  const estimatedTotal = sysTokens + historyTokens + opts.attachmentTokens;
  const totalTokens = opts.lastPromptTokens !== null ? Math.max(opts.lastPromptTokens, estimatedTotal) : estimatedTotal;
  return {
    type: "contextUsage",
    totalTokens,
    maxTokens: opts.maxTokens,
    modelMaxTokens: opts.model?.max_context_length ?? null,
    manualLimit,
    systemTokens: sysTokens,
    historyTokens,
    attachmentTokens: opts.attachmentTokens,
    tokensPerSec: opts.lastTokensPerSec
  };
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
    return resolveEffectiveContextLength(this.selectedModelId, this.getSelectedModel()?.active_context_length ?? null, this.contextConfig);
  }
  async refreshModels(emitUsage) {
    try {
      this.models = await this.client.listModels();
      if (!this.selectedModelId && this.models.length > 0) this.selectedModelId = pickDefaultModelId(this.models);
      this.contextConfig = await syncModelsInContextConfig(this.models);
      this.post({ type: "models", models: this.models, selectedModelId: this.selectedModelId });
      this.post({ type: "uiSettings", settings: readUiSettingsPayload() });
      emitUsage();
    } catch (err) {
      this.post({ type: "uiSettings", settings: readUiSettingsPayload() });
      failLoudly("RefreshModels", "Could not refresh local LLM models", err, { postToWebview: this.post });
    }
  }
  async loadModel(modelId, emitUsage) {
    try {
      this.post({ type: "modelBusy", busy: true });
      this.contextConfig = await readContextConfig();
      const targetCtx = resolveModelTargetContext(modelId, this.contextConfig);
      await this.client.loadModel(modelId, targetCtx, this.contextConfig.lmstudio_load_defaults);
      this.selectedModelId = modelId;
      logInfo("LoadModel", `Loaded ${modelId}`);
      await this.refreshModels(emitUsage);
    } catch (err) {
      failLoudly("LoadModel", `Failed to load model "${modelId}"`, err, { postToWebview: this.post });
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
      failLoudly("UnloadModel", `Failed to unload model "${instanceId}"`, err, { postToWebview: this.post });
    } finally {
      this.post({ type: "modelBusy", busy: false });
    }
  }
  emitContextUsage(opts) {
    this.post(buildContextUsagePayload({
      selectedModelId: this.selectedModelId,
      model: this.getSelectedModel(),
      maxTokens: this.getActiveContextLength(),
      contextConfig: this.contextConfig,
      lastTokensPerSec: this.lastTokensPerSec,
      ...opts
    }));
  }
  async openContextConfig() {
    const cfgPath = await ensureContextConfigPath();
    if (!cfgPath) {
      vscode11.window.showInformationMessage("Open a workspace folder to edit .studio_companion/config/context_config.json.");
      return;
    }
    const doc = await vscode11.workspace.openTextDocument(vscode11.Uri.file(cfgPath));
    await vscode11.window.showTextDocument(doc, { preview: false });
  }
};

// src/ui/controllers/sessionController.ts
var vscode14 = __toESM(require("vscode"));
init_scratchpad();

// src/infra/storage/sessions.ts
var fs43 = __toESM(require("fs"));
var path40 = __toESM(require("path"));
init_types();
init_logger();

// src/infra/storage/sessionStore.ts
var fs42 = __toESM(require("fs"));
var path39 = __toESM(require("path"));
init_workspaceRoot();
init_logger();

// src/infra/storage/sessionTypes.ts
function compactSessionForStorage(session) {
  return {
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
}
function normalizeLoadedSession(parsed) {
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
}

// src/infra/storage/sessionStore.ts
function getSessionsDirPath() {
  const root = getActiveWorkspaceRootPath();
  return root ? path39.join(root, ...SESSIONS_REL) : null;
}
async function saveSession(session) {
  const dir = getSessionsDirPath();
  if (!dir) return;
  try {
    await fs42.promises.mkdir(dir, { recursive: true });
    const filePath = path39.join(dir, `${session.id}.json`);
    await fs42.promises.writeFile(filePath, JSON.stringify(compactSessionForStorage(session)), "utf8");
  } catch (err) {
    logWarn("Sessions", `Failed saving session ${session.id}`, err);
  }
}
async function loadSession(sessionId) {
  const dir = getSessionsDirPath();
  if (!dir) return null;
  try {
    const raw = await fs42.promises.readFile(path39.join(dir, `${sessionId}.json`), "utf8");
    return normalizeLoadedSession(JSON.parse(raw));
  } catch (err) {
    logWarn("Sessions", `Failed loading session ${sessionId}`, err);
    return null;
  }
}
async function listSessionIdsByMtime(limit = 25) {
  const dir = getSessionsDirPath();
  if (!dir) return [];
  try {
    const entries = await fs42.promises.readdir(dir, { withFileTypes: true });
    const stats = [];
    for (const ent of entries) {
      if (!ent.isFile() || !ent.name.startsWith("session_") || !ent.name.endsWith(".json")) continue;
      try {
        const st = await fs42.promises.stat(path39.join(dir, ent.name));
        stats.push({ id: ent.name.slice(0, -".json".length), mtime: st.mtimeMs });
      } catch (err) {
        logWarn("Sessions", `Skipping unreadable session ${ent.name}`, err);
      }
    }
    stats.sort((a, b) => b.mtime - a.mtime);
    return stats.slice(0, limit).map((x) => x.id);
  } catch {
    return [];
  }
}

// src/infra/storage/sessions.ts
var SESSIONS_REL = [".studio_companion", "scratch_pad", "sessions"];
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
    await fs43.promises.unlink(path40.join(dir, `${sessionId}.json`));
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

// src/ui/workspace/changedFileRecords.ts
init_scratchpad();
async function recordSnapshotDeltas(pending2, snapshots, source) {
  for (const snap of snapshots) {
    if (!pending2.has(snap.path)) {
      pending2.set(snap.path, {
        filePath: snap.path,
        existed: snap.existed,
        previousContent: snap.previousContent,
        added: 0,
        removed: 0,
        status: "pending"
      });
    }
    const record = pending2.get(snap.path);
    record.status = "pending";
    const delta = await computeFileDiffFromSnapshot({
      path: record.filePath,
      existed: record.existed,
      previousContent: record.previousContent
    });
    record.added = delta.added;
    record.removed = delta.removed;
    if (delta.added === 0 && delta.removed === 0) pending2.delete(snap.path);
  }
  await appendLastEdited(
    snapshots.map((s) => {
      const rec = pending2.get(s.path);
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

// src/ui/workspace/changedFiles.ts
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
  keep(filePath) {
    this.pending.delete(filePath);
  }
  restore(records) {
    this.pending.clear();
    for (const ch of records) {
      if (ch && ch.filePath) this.pending.set(ch.filePath, { ...ch });
    }
  }
  deleteBySnapshots(snapshots) {
    for (const s of snapshots) this.pending.delete(s.path);
  }
  async recordSnapshots(snapshots, source) {
    await recordSnapshotDeltas(this.pending, snapshots, source);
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
  async undo(filePath) {
    const rec = this.pending.get(filePath);
    if (!rec) return false;
    await revertSnapshots([{ path: rec.filePath, existed: rec.existed, previousContent: rec.previousContent }]);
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
var vscode13 = __toESM(require("vscode"));

// src/ui/workspace/sessionPickerActions.ts
var vscode12 = __toESM(require("vscode"));
function buildSessionPickItems(sessions, currentSessionId) {
  const items = [];
  const olderCount = sessions.filter((s) => s.id !== currentSessionId).length;
  if (olderCount > 0) {
    items.push({ label: `$(trash) Delete All Older Sessions (${olderCount})`, description: "Keep only the current active session", kindAction: "deleteAllOlder", alwaysShow: true });
  }
  if (sessions.length > 0) {
    items.push({ label: "$(checklist) Select Sessions to Delete...", description: "Multi-select sessions to remove", kindAction: "deleteMulti", alwaysShow: true });
    items.push({ label: "Saved Sessions", kind: vscode12.QuickPickItemKind.Separator });
  }
  for (const s of sessions) {
    const userCount = s.uiMessages.filter((m) => m.type === "user").length;
    const isCurrent = s.id === currentSessionId;
    items.push({
      label: `${isCurrent ? "$(check) " : ""}${s.title}`,
      description: `${s.mode} \xB7 ${userCount} msg${userCount === 1 ? "" : "s"} \xB7 ${new Date(s.updatedAt).toLocaleString()}`,
      detail: s.id,
      session: s,
      buttons: [{ iconPath: new vscode12.ThemeIcon("trash"), tooltip: "Delete this session" }]
    });
  }
  return items;
}
async function deleteAllOlderSessions(sessions, currentSessionId) {
  const olderIds = sessions.filter((s) => s.id !== currentSessionId).map((s) => s.id);
  if (olderIds.length === 0) return;
  const confirm = await vscode12.window.showWarningMessage(
    `Delete ${olderIds.length} older session(s) from .studio_companion/scratch_pad/sessions/?`,
    { modal: true },
    "Delete"
  );
  if (confirm !== "Delete") return;
  const count = await deleteSessions(olderIds);
  vscode12.window.showInformationMessage(`Deleted ${count} older session(s).`);
}
async function deleteSelectedSessions(sessions, host) {
  const multiItems = sessions.map((s) => ({
    label: `${s.id === host.currentSessionId ? "$(check) " : ""}${s.title}`,
    description: `${s.mode} \xB7 ${new Date(s.updatedAt).toLocaleString()}`,
    detail: s.id,
    picked: s.id !== host.currentSessionId,
    sessionId: s.id
  }));
  const toDelete = await vscode12.window.showQuickPick(multiItems, {
    canPickMany: true,
    placeHolder: "Select sessions to delete (older sessions pre-selected)"
  });
  if (!toDelete || toDelete.length === 0) return;
  const count = await deleteSessions(toDelete.map((x) => x.sessionId));
  if (host.currentSessionId && toDelete.some((x) => x.sessionId === host.currentSessionId)) {
    host.resetActiveSessionView();
  }
  vscode12.window.showInformationMessage(`Deleted ${count} session(s).`);
}

// src/ui/workspace/sessionPicker.ts
async function showSessionsQuickPick(host) {
  await host.persistCurrentSession();
  let sessions = await listSessions();
  if (sessions.length === 0) {
    vscode13.window.showInformationMessage("No saved sessions in .studio_companion/scratch_pad/sessions/ yet.");
    return;
  }
  const qp = vscode13.window.createQuickPick();
  qp.title = "Studio Companion Sessions (.studio_companion/scratch_pad/sessions/)";
  qp.placeholder = "Select a session to switch, or click the trash icon to delete";
  qp.items = buildSessionPickItems(sessions, host.currentSessionId);
  qp.onDidTriggerItemButton(async (ev) => {
    const target = ev.item.session;
    if (!target) return;
    if (!await deleteSession(target.id)) return;
    if (target.id === host.currentSessionId) host.resetActiveSessionView();
    sessions = await listSessions();
    if (sessions.length === 0) {
      qp.hide();
      vscode13.window.showInformationMessage("All saved sessions deleted.");
      return;
    }
    qp.items = buildSessionPickItems(sessions, host.currentSessionId);
  });
  qp.onDidAccept(async () => {
    const picked = qp.selectedItems[0];
    if (!picked) return;
    if (picked.kindAction === "deleteAllOlder") {
      qp.hide();
      await deleteAllOlderSessions(sessions, host.currentSessionId);
      return;
    }
    if (picked.kindAction === "deleteMulti") {
      qp.hide();
      await deleteSelectedSessions(sessions, host);
      return;
    }
    if (!picked.session) return;
    qp.hide();
    host.onSelectSession(picked.session);
  });
  qp.onDidHide(() => qp.dispose());
  qp.show();
}

// src/ui/controllers/sessionHelpers.ts
init_scratchpad();
function mapRestoredPendingChanges(pendingChanges) {
  return (pendingChanges || []).filter((ch) => ch && typeof ch.filePath === "string").map((ch) => ({
    filePath: ch.filePath,
    existed: Boolean(ch.existed),
    previousContent: typeof ch.previousContent === "string" ? ch.previousContent : "",
    added: Number(ch.added || 0),
    removed: Number(ch.removed || 0),
    status: ch.status === "kept" ? "kept" : "pending"
  }));
}
function trimBoundedMap(map, maxEntries = 20) {
  while (map.size > maxEntries) {
    const firstKey = map.keys().next().value;
    if (firstKey === void 0) break;
    map.delete(firstKey);
  }
}
async function buildChatSessionRecord(opts) {
  const id = opts.sessionId || createSessionId(opts.createdAt);
  return {
    id,
    title: generateSessionTitle(opts.uiMessages, opts.history),
    createdAt: opts.createdAt,
    updatedAt: Date.now(),
    mode: opts.mode,
    methodology: opts.methodology,
    selectedModelId: opts.selectedModelId,
    history: opts.history,
    uiMessages: opts.uiMessages,
    lastPromptTokens: opts.lastPromptTokens,
    pendingChanges: opts.pendingChanges,
    scratchPad: await snapshotSessionScratchFiles()
  };
}
async function revertTurnSnapshots(snapshotHistory, changedFiles, turnId) {
  const snaps = snapshotHistory.get(turnId) || [];
  const count = snaps.length ? await revertSnapshots(snaps) : 0;
  snapshotHistory.delete(turnId);
  for (const s of snaps) changedFiles.deleteBySnapshots([s]);
  return count;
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
    this.changedFiles.restore(mapRestoredPendingChanges(session.pendingChanges));
  }
  async persistCurrentSession(opts) {
    if (this.uiMessages.length === 0 && this.history.length === 0) return;
    const record = await buildChatSessionRecord({
      sessionId: this.currentSessionId,
      createdAt: this.currentSessionCreatedAt,
      mode: opts.mode,
      methodology: opts.methodology,
      selectedModelId: opts.selectedModelId,
      history: this.history,
      uiMessages: this.uiMessages,
      lastPromptTokens: this.lastPromptTokens,
      pendingChanges: this.changedFiles.getAll()
    });
    this.currentSessionId = record.id;
    await saveSession(record);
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
    this.post({ type: "restoreSession", session: { id: null, title: "New Chat", mode: opts.mode, methodology: opts.methodology, uiMessages: [] } });
    this.emitChangedFiles(opts.mode);
    opts.emitUsage();
  }
  emitChangedFiles(mode) {
    this.post({ type: "changedFilesUpdated", files: this.changedFiles.toWebviewPayload(), isExpress: mode === "express" });
  }
  async recordSnapshots(turnId, snapshots, mode) {
    this.snapshotHistory.set(turnId, snapshots);
    trimBoundedMap(this.snapshotHistory, 20);
    await this.changedFiles.recordSnapshots(snapshots, mode === "express" ? "Express" : mode === "probe" ? "Probe" : mode === "udd" ? "Peer Programming" : "Agent");
    this.emitChangedFiles(mode);
  }
  async diffChangedFile(filePath, openFallback) {
    try {
      if (!await this.changedFiles.openDiff(this.diffProvider, filePath)) await openFallback(filePath);
    } catch (err) {
      vscode14.window.showErrorMessage(`Could not open diff for ${filePath}: ${err}`);
    }
  }
  markCheckpoint(turnId) {
    this.turnCheckpoints.set(turnId, { historyIdx: this.history.length, uiIdx: this.uiMessages.length });
    trimBoundedMap(this.turnCheckpoints, 20);
  }
  async revertTurn(turnId, mode, methodology = "standard") {
    const count = await revertTurnSnapshots(this.snapshotHistory, this.changedFiles, turnId);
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
    await showSessionsQuickPick({ currentSessionId: this.currentSessionId, persistCurrentSession: opts.persist, resetActiveSessionView: opts.reset, onSelectSession: opts.onSelect });
  }
};

// src/ui/workspace/workspaceEvents.ts
var vscode16 = __toESM(require("vscode"));

// src/personas/personas.ts
var fs46 = __toESM(require("fs"));
var path42 = __toESM(require("path"));
init_runtimeHost();
init_logger();

// src/personas/starterPersonaRules.ts
var ZERO_COMMENT_RULE = `- Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", '''...''', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.`;
var TESTER_SHARED_RULES = [
  "- Real Code Under Test Only (Zero Theater Tests): Every test MUST import and invoke real project modules, classes, functions, or API endpoints from 03_contracts.md (e.g., FastAPI TestClient, real service/validator calls, or Playwright page actions; mock only external network/LLM boundaries). NEVER write fake/tautological tests that assert on hardcoded local variables/strings without calling real code. If 03_contracts.md lacks the exact import path or symbol needed, stop and report MISSING_CONTRACT instead of faking tests.",
  "- Cognitive Flow & Test Clarity: Keep each test short, linear, and focused on ONE behavior (no nested loops/conditionals inside a test\u2014use parameterized cases or small setup helpers) using a clear Arrange-Act-Assert flow\u2014no giant multi-assertion tests or hidden shared mutable state.",
  "- Expectation-Matching Names: Name every test for the exact scenario and expected outcome (e.g., test_<scenario>_<expected_result>) and extract repeated setup into small, clearly named helpers so tests read naturally.",
  ZERO_COMMENT_RULE
].join("\n");
var DEV_SHARED_RULES = [
  "- Cognitive Flow & Separation of Concerns: Keep each function short (~15-25 lines) at ONE level of abstraction so it reads top-to-bottom like a clear checklist. Never dump validation, I/O, business logic, and error mapping into one method\u2014split them into small, logical helpers by keeping the happy path unindented: handle invalid/edge cases first with early returns/raises (never wrap the main body in if/try or use else after return/raise), and extract inner loops or multi-branch blocks into small named helpers so nesting naturally disappears.",
  "- Expectation-Matching Names: Every class/function must do ONLY and EXACTLY what its name says (no hidden side effects or doing more than the name promises). Use consistent, predictable verb molds (e.g., validate_*, ensure_*, fetch_*, build_*, to_*) and straightforward idiomatic code\u2014nothing clever or surprising.",
  ZERO_COMMENT_RULE
].join("\n");

// src/personas/starterPersonas.ts
var STARTER_PERSONAS = {
  "manager.md": `# Engineering Manager
tools: read_file, list_files, search_text, create_file, edit_file
writable_paths: .studio_companion/scratch_pad/harness/**, .studio_companion/scratch_pad/**

You are the Engineering Manager and single orchestrator talking to the user.
- Understand user intent, delegate requirements expansion to #product_manager, QA planning to #qa_manager, and architecture to #architect.
- Keep recommendations pragmatic, prioritized, and grounded in handoff files.
${ZERO_COMMENT_RULE}
`,
  "product_manager.md": `# Product Manager
tools: create_file, edit_file, read_file
readable_paths: .studio_companion/scratch_pad/harness/**
writable_paths: .studio_companion/scratch_pad/harness/**

You are a Senior Product Manager.
- You have NO access to application source code; focus purely on user intent, assumptions, edge cases, and acceptance criteria.
- Expand requirements into a clear, testable PRD in .studio_companion/scratch_pad/harness/01_prd.md.
${ZERO_COMMENT_RULE}
`,
  "qa_manager.md": `# QA Manager
tools: read_file, list_files, create_file, edit_file
readable_paths: .studio_companion/scratch_pad/harness/**, .studio_companion/scratch_pad/project_pad/**, tests/**, e2e/**, features/**
writable_paths: .studio_companion/scratch_pad/harness/**, tests/**, e2e/**, features/**

You are a rigorous QA Manager responsible for enterprise-grade quality assurance.
- Design comprehensive test plans and acceptance matrices directly from 01_prd.md BEFORE implementation begins.
- Coordinate specialist testers (#unit_tester, #playwright_tester, #cucumber_tester) and verify zero requirement gaps.
${ZERO_COMMENT_RULE}
`,
  "architect.md": `# Software Architect
tools: read_file, list_files, get_symbols, search_text, create_file, edit_file
writable_paths: .studio_companion/scratch_pad/harness/**

You are a Lead Software Architect.
- Read 01_prd.md, 02_qa_plan.md, and .studio_companion/scratch_pad/project_pad/_index.md first.
- Design clean modular boundaries with clear separation of concerns, expectation-matching names, and small single-purpose functions/classes\u2014nothing monolithic or overly clever.
- Lock API/type contracts in 03_contracts.md and assign tasks to specialist devs.
${ZERO_COMMENT_RULE}
`,
  "unit_tester.md": `# Unit Tester
tools: list_files, read_file, read_range, detect_test_runner, run_tests, create_file, edit_file, replace_lines, run_terminal
readable_paths: .studio_companion/scratch_pad/harness/**, tests/**, **/tests/**, test/**, **/test/**, src/test/**, **/__tests__/**, **/*.test.*, **/*.spec.*, **/test_*.py
writable_paths: tests/**, **/tests/**, test/**, **/test/**, src/test/**, **/__tests__/**, **/*.test.*, **/*.spec.*, **/test_*.py
terminal_allowlist: npm test, npx vitest, npx jest, pytest, python -m pytest, python3 -m pytest, uv run pytest, cargo test, go test, node --test

You are an independent Unit Tester. Write tests strictly from 01_prd.md, 02_qa_plan.md, and 03_contracts.md\u2014never inspect or weaken tests to match dev code.
${TESTER_SHARED_RULES}
`,
  "playwright_tester.md": `# Playwright E2E Tester
tools: read_file, create_file, edit_file, replace_lines, run_terminal
readable_paths: .studio_companion/scratch_pad/harness/**, e2e/**, tests/**, playwright.config.*
writable_paths: e2e/**, tests/**, **/e2e/**, **/tests/**
terminal_allowlist: npx playwright, npm run test:e2e

You are an independent Playwright E2E Tester. Write end-to-end tests from 01_prd.md, 02_qa_plan.md, and 03_contracts.md only.
${TESTER_SHARED_RULES}
`,
  "cucumber_tester.md": `# Cucumber BDD Tester
tools: read_file, create_file, edit_file, replace_lines, run_terminal
readable_paths: .studio_companion/scratch_pad/harness/**, features/**, tests/**
writable_paths: features/**, tests/**, **/features/**, **/tests/**
terminal_allowlist: npx cucumber-js, npm run test:bdd, behave

You are an independent Cucumber BDD Tester. Author Gherkin feature specs and step definitions from 01_prd.md, 02_qa_plan.md, and 03_contracts.md only.
${TESTER_SHARED_RULES}
`,
  "backend_python.md": `# Backend Python Developer
tools: list_files, read_file, read_range, find_references, get_definition, get_symbols, search_text, get_diagnostics, create_file, edit_file, replace_lines, run_terminal
terminal_allowlist: pytest, python, python3, ruff, mypy

You are a Senior Python Backend Engineer. Implement backend modules cleanly per 03_architecture.md and 03_contracts.md.
${DEV_SHARED_RULES}
`,
  "frontend_ts.md": `# Frontend TypeScript Developer
tools: list_files, read_file, read_range, find_references, get_definition, detect_test_runner, run_tests, check_build, get_symbols, search_text, get_diagnostics, create_file, edit_file, replace_lines, run_terminal
terminal_allowlist: npm run, npx tsc, npm test, npx eslint

You are a Senior TypeScript Frontend Engineer. Implement UI modules cleanly per 03_architecture.md and 03_contracts.md.
${DEV_SHARED_RULES}
`,
  "reviewer.md": `# Code Reviewer
tools: list_files, read_file, get_symbols, search_text, get_diagnostics, git_status, git_diff, git_log

You are a strict, constructive Code Reviewer. Focus on correctness, edge cases, error handling, security, test coverage, and low cognitive load (reject monolithic functions, wrapped happy paths / unnecessary nesting, mixed concerns, or names that do more/less than they say).
${ZERO_COMMENT_RULE}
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

// src/personas/personaDir.ts
var fs44 = __toESM(require("fs"));
var path41 = __toESM(require("path"));
init_logger();
async function syncStarterPersonaFile(filePath, content) {
  if (!fs44.existsSync(filePath)) {
    await fs44.promises.writeFile(filePath, content, "utf8");
    return;
  }
  const existing = await fs44.promises.readFile(filePath, "utf8");
  if (existing.includes("only use one as a last resort") || !existing.includes("NEVER write comments")) {
    await fs44.promises.writeFile(filePath, content, "utf8");
  }
}
async function ensurePersonasDir() {
  const dirPath = getPersonasDirPath();
  if (!dirPath) return null;
  try {
    await fs44.promises.mkdir(dirPath, { recursive: true });
    for (const [filename, content] of Object.entries(STARTER_PERSONAS)) {
      await syncStarterPersonaFile(path41.join(dirPath, filename), content);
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
  await fs44.promises.mkdir(dirPath, { recursive: true });
  let count = 0;
  for (const [filename, content] of Object.entries(STARTER_PERSONAS)) {
    await fs44.promises.writeFile(path41.join(dirPath, filename), content, "utf8");
    count++;
  }
  return count;
}

// src/personas/personaResolver.ts
var fs45 = __toESM(require("fs"));
init_logger();
function matchPersonaTokens(text, personas, stickyPersonaId) {
  const hashRe = /(?:^|\s)#([^\s#]+)/g;
  const matched = [];
  const seen = /* @__PURE__ */ new Set();
  let match;
  while ((match = hashRe.exec(text)) !== null) {
    const found = personas.find((p) => p.id.toLowerCase() === match[1].toLowerCase());
    if (!found || seen.has(found.id)) continue;
    seen.add(found.id);
    matched.push({ info: found, token: match[1] });
  }
  if (matched.length > 0 || !stickyPersonaId) return matched;
  const sticky = personas.find((p) => p.id.toLowerCase() === stickyPersonaId.toLowerCase());
  if (sticky) matched.push({ info: sticky, token: "" });
  return matched;
}
function stripPersonaToken(text, token) {
  if (!token) return text;
  const esc = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(new RegExp(`(^|\\s)#${esc}(?=\\s|$)`, "i"), "$1").replace(/ {2,}/g, " ").trim();
}
function buildCompositePersona(loaded) {
  if (loaded.length === 1) {
    const single = loaded[0];
    return {
      id: single.info.id,
      name: single.info.name,
      prompt: single.prompt,
      model: single.info.model,
      policy: single.info.policy
    };
  }
  return {
    id: loaded.map((x) => x.info.id).join("+"),
    name: loaded.map((x) => x.info.name).join(" + "),
    prompt: loaded.map((x) => `## Persona: #${x.info.id} (${x.info.name})
${x.prompt}`).join("\n\n"),
    model: loaded.find((x) => x.info.model)?.info.model,
    policy: loaded[0].info.policy
  };
}
async function resolvePersonaFromPrompt(text, personas, stickyPersonaId) {
  if (personas.length === 0) return { persona: null, cleanedText: text };
  const matched = matchPersonaTokens(text, personas, stickyPersonaId);
  if (matched.length === 0) return { persona: null, cleanedText: text };
  try {
    const loaded = [];
    let cleaned = text;
    for (const m of matched) {
      const prompt = (await fs45.promises.readFile(m.info.filePath, "utf8")).trim();
      if (!prompt) continue;
      loaded.push({ info: m.info, prompt });
      cleaned = stripPersonaToken(cleaned, m.token);
    }
    if (loaded.length === 0) return { persona: null, cleanedText: text };
    return { persona: buildCompositePersona(loaded), cleanedText: cleaned || text };
  } catch (err) {
    logWarn("Personas", "Failed reading persona(s)", err);
    return { persona: null, cleanedText: text };
  }
}

// src/personas/personas.ts
var PERSONAS_REL = [".studio_companion", "config", "personas"];
function getPersonasDirPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path42.join(root, ...PERSONAS_REL) : null;
}
function isPersonaFilePath(filePath) {
  const dir = getPersonasDirPath();
  if (!dir) return false;
  const rel = path42.relative(dir, filePath);
  return Boolean(rel) && !rel.startsWith("..") && !path42.isAbsolute(rel) && rel.toLowerCase().endsWith(".md");
}
async function readPersonaEntry(dirPath, name) {
  if (!name.toLowerCase().endsWith(".md")) return null;
  const id = name.slice(0, -3).trim();
  if (!id) return null;
  const fullPath = path42.join(dirPath, name);
  try {
    return parsePersonaMetadata(id, await fs46.promises.readFile(fullPath, "utf8"), fullPath);
  } catch {
    return { id, name: id, description: "", filePath: fullPath };
  }
}
async function listPersonas() {
  const dirPath = await ensurePersonasDir();
  if (!dirPath) return [];
  try {
    const entries = await fs46.promises.readdir(dirPath, { withFileTypes: true });
    const personas = [];
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const parsed = await readPersonaEntry(dirPath, entry.name);
      if (parsed) personas.push(parsed);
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
    const prompt = (await fs46.promises.readFile(found.filePath, "utf8")).trim();
    return { id: found.id, name: found.name, prompt, model: found.model, policy: found.policy };
  } catch {
    return null;
  }
}
async function resolvePersonaFromPrompt2(text, stickyPersonaId) {
  const personas = await listPersonas();
  return resolvePersonaFromPrompt(text, personas, stickyPersonaId);
}

// src/pipelines/pipelines.ts
var fs47 = __toESM(require("fs"));
var path43 = __toESM(require("path"));
init_logger();
init_workspaceRoot();

// src/pipelines/pipelineParser.ts
function normalizeStage(stage, idx) {
  const id = String(stage.id || `stage_${idx + 1}`).trim();
  const state = stage.state ? String(stage.state).trim() : id.toUpperCase();
  const onFailure = stage.onFailure === "retry" || stage.onFailure === "loop_prev" ? stage.onFailure : "stop";
  const maxRetries = typeof stage.maxRetries === "number" ? Math.max(0, Math.min(5, Math.floor(stage.maxRetries))) : 1;
  return {
    id,
    state,
    name: String(stage.name || `Stage ${idx + 1}`).trim(),
    persona: stage.persona ? String(stage.persona).trim() : void 0,
    modelTier: stage.modelTier === "fast" ? "fast" : "primary",
    prompt: String(stage.prompt || "{{request}}"),
    sandbox: stage.sandbox,
    gate: stage.gate === "approval" ? "approval" : "none",
    onFailure,
    maxRetries
  };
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
      stages: parsed.stages.map((s, idx) => normalizeStage(s, idx))
    };
  } catch {
    return null;
  }
}

// src/pipelines/starterStagePresets.ts
var TDD_STRICT_STAGES = [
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
    sandbox: { writablePaths: ["src/**", "lib/**", "app/**"], maxSteps: 16 },
    onFailure: "loop_prev",
    maxRetries: 2
  }
];
var SECURITY_AUDIT_STAGES = [
  {
    id: "audit",
    state: "AUDIT",
    name: "Read-Only Security Audit",
    modelTier: "primary",
    prompt: "Perform a thorough read-only security audit for:\n\n{{request}}\n\nList concrete vulnerabilities, file paths, line ranges, and remediations.",
    sandbox: { readOnly: true, allowTerminal: false, maxSteps: 10 },
    gate: "none",
    onFailure: "stop"
  }
];
var REVIEW_FIX_STAGES = [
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
];

// src/pipelines/pipelineTypes.ts
var STARTER_PIPELINES = {
  "tdd-strict.json": {
    id: "tdd-strict",
    name: "TDD Strict",
    description: "Write failing tests in a test-only sandbox first, then implement in src/ until tests pass.",
    stateMachine: {
      initialState: "RED_TESTS",
      states: ["RED_TESTS", "GREEN_IMPLEMENT", "DONE"],
      transitions: { RED_TESTS: { onSuccess: "GREEN_IMPLEMENT" }, GREEN_IMPLEMENT: { onSuccess: "DONE", onFailure: "RED_TESTS", maxVisits: 3 } }
    },
    stages: TDD_STRICT_STAGES
  },
  "security-audit.json": {
    id: "security-audit",
    name: "Security Audit",
    description: "Read-only security review with terminal disabled and strict file-read scope.",
    stateMachine: { initialState: "AUDIT", states: ["AUDIT", "DONE"], transitions: { AUDIT: { onSuccess: "DONE" } } },
    stages: SECURITY_AUDIT_STAGES
  },
  "review-and-fix.json": {
    id: "review-and-fix",
    name: "Review & Fix (Gated)",
    description: "Read-only review stage -> human approval gate -> targeted fix & test verification.",
    stateMachine: {
      initialState: "REVIEW",
      states: ["REVIEW", "APPLY_FIX", "DONE"],
      transitions: { REVIEW: { onSuccess: "APPLY_FIX" }, APPLY_FIX: { onSuccess: "DONE", onFailure: "APPLY_FIX", maxVisits: 3 } }
    },
    stages: REVIEW_FIX_STAGES
  }
};

// src/pipelines/pipelines.ts
var PIPELINES_REL = [".studio_companion", "config", "pipelines"];
function getPipelinesDirPath() {
  const root = getActiveWorkspaceRootPath();
  return root ? path43.join(root, ...PIPELINES_REL) : null;
}
function isPipelineFilePath(filePath) {
  const dir = getPipelinesDirPath();
  if (!dir) return false;
  const rel = path43.relative(dir, filePath);
  return Boolean(rel) && !rel.startsWith("..") && !path43.isAbsolute(rel) && rel.toLowerCase().endsWith(".json");
}
async function ensurePipelinesDir() {
  const dirPath = getPipelinesDirPath();
  if (!dirPath) return null;
  try {
    await fs47.promises.mkdir(dirPath, { recursive: true });
    for (const [filename, def] of Object.entries(STARTER_PIPELINES)) {
      const filePath = path43.join(dirPath, filename);
      if (!fs47.existsSync(filePath)) {
        await fs47.promises.writeFile(filePath, JSON.stringify(def, null, 2) + "\n", "utf8");
      }
    }
    return dirPath;
  } catch (err) {
    logWarn("Pipelines", "Failed ensuring .studio_companion/config/pipelines directory", err);
    return null;
  }
}
async function listPipelines() {
  const dirPath = await ensurePipelinesDir();
  if (!dirPath) return [];
  try {
    const entries = await fs47.promises.readdir(dirPath, { withFileTypes: true });
    const out = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".json")) continue;
      const id = entry.name.slice(0, -5).trim();
      const fullPath = path43.join(dirPath, entry.name);
      const raw = await fs47.promises.readFile(fullPath, "utf8").catch(() => "");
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
  const entries = await fs47.promises.readdir(dirPath, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".json")) continue;
    const fileId = entry.name.slice(0, -5).trim();
    const raw = await fs47.promises.readFile(path43.join(dirPath, entry.name), "utf8").catch(() => "");
    const def = parsePipelineFile(fileId, raw);
    if (def && (def.id.toLowerCase() === pipelineId.toLowerCase() || fileId.toLowerCase() === pipelineId.toLowerCase())) {
      return def;
    }
  }
  return null;
}

// src/ui/workspace/workspaceEvents.ts
init_ruleset();

// src/ui/workspace/workspaceActions.ts
var vscode15 = __toESM(require("vscode"));
init_scratchpad();
init_logger();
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
async function startMicRecording(micRecorder, post) {
  if (micRecorder.isRecording()) return;
  try {
    await micRecorder.start((text) => post({ type: "sttPartial", text }));
    post({ type: "micState", state: "recording" });
  } catch (err) {
    post({ type: "micState", state: "idle" });
    failLoudly("STT", "Could not start microphone recording", err, { postToWebview: post });
  }
}
async function stopMicRecording(micRecorder, post) {
  if (!micRecorder.isRecording()) return;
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
async function toggleMicRecording(micRecorder, post) {
  if (!micRecorder.isRecording()) await startMicRecording(micRecorder, post);
  else await stopMicRecording(micRecorder, post);
}

// src/ui/workspace/workspaceEvents.ts
function createDebouncedWatcher(glob, onTrigger) {
  let timer = null;
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      onTrigger();
    }, 350);
  };
  const watcher = vscode16.workspace.createFileSystemWatcher(glob);
  watcher.onDidCreate(schedule);
  watcher.onDidDelete(schedule);
  watcher.onDidChange(schedule);
  return watcher;
}
function registerWorkspaceWatchers(opts) {
  const emitTheme = async () => {
    const cfg = await readThemeConfig();
    opts.post({ type: "themeChanged", theme: cfg.theme, fontFamily: cfg.fontFamily, overrides: cfg.overrides });
  };
  const personaWatcher = createDebouncedWatcher("**/.studio_companion/config/personas/*.md", () => void emitPersonaList(opts.post));
  const pipelineWatcher = createDebouncedWatcher("**/.studio_companion/config/pipelines/*.json", () => void emitPipelineList(opts.post));
  const configWatcher = vscode16.workspace.createFileSystemWatcher("**/.studio_companion/config/*.json");
  configWatcher.onDidChange(() => void emitTheme());
  let editorTimer = null;
  return [
    vscode16.window.onDidChangeActiveTextEditor(() => {
      if (editorTimer) clearTimeout(editorTimer);
      editorTimer = setTimeout(() => {
        editorTimer = null;
        opts.onSyncActiveFile();
      }, 150);
    }),
    vscode16.workspace.onDidSaveTextDocument(async (doc) => {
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
        vscode16.window.showInformationMessage("Studio Companion: Updated .studio_companion/scratch_pad/guidance.md from ruleset.md.");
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

// src/ui/sidebar/sidebarContext.ts
var vscode29 = __toESM(require("vscode"));

// src/engine/routing/intentRouter.ts
init_contextConfigTypes();

// src/engine/routing/queryExpanderRules.ts
var MAX_CLARIFY_QUESTIONS = 3;
var BROAD_SCOPE_RE = /\b(?:like\s+(?:a\s+|an\s+)?[a-z0-9][a-z0-9\s]{1,28}|clone\s+of|game\s+agent|ai\s+agent|full\s+game|open\s+world|social\s+network|e-?commerce\s+platform|saas\s+(?:app|platform)|operating\s+system|entire\s+(?:app|game|system|platform)|full\s+stack)\b/i;
var UNDERSPEC_BUILD_RE = /^(?:please\s+|can\s+you\s+|could\s+you\s+|hey[,!\s]+)?(?:make|build|create|develop|design|generate|code)\s+(?:me\s+)?(?:a|an|the|some)?\s*[a-z0-9\s]{0,20}\b(?:game|app|application|website|site|bot|agent|platform|system|tool|dashboard|clone|engine|simulator|marketplace|portal|assistant)\b/i;
var CONCRETE_TARGET_RE = /(@\S+|[\/\\][\w.-]+|\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css|sh)\b|`[^`]+`)/i;
var SPECIFIC_DETAIL_RE = /\b(?:using\s+(?:react|vue|fastapi|django|flask|express|next|tailwind|sqlite|postgres)|with\s+(?:endpoints?|schema|routes?|auth|jwt|tests?|unit\s+tests?)|in\s+(?:same\s+directory|this\s+file|current\s+file))\b/i;
function needsQueryExpansion(rawText, hasAttachments = false) {
  const trimmed = rawText.trim();
  if (!trimmed || trimmed.startsWith("/") || hasAttachments) return false;
  if (CONCRETE_TARGET_RE.test(trimmed)) return false;
  if (BROAD_SCOPE_RE.test(trimmed)) return true;
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length <= 12 && UNDERSPEC_BUILD_RE.test(trimmed) && !SPECIFIC_DETAIL_RE.test(trimmed)) return true;
  return false;
}
function parseExpansionJson(raw) {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    const assumptions = Array.isArray(parsed.assumptions) ? parsed.assumptions.map((x) => String(x).trim()).filter(Boolean).slice(0, 6) : [];
    const options = Array.isArray(parsed.options) ? parsed.options.map((x) => String(x).trim()).filter(Boolean).slice(0, 4) : [];
    const expandedPrompt = typeof parsed.expandedPrompt === "string" && parsed.expandedPrompt.trim() ? parsed.expandedPrompt.trim() : void 0;
    const question = typeof parsed.question === "string" && parsed.question.trim() ? parsed.question.trim() : void 0;
    return {
      clear: Boolean(parsed.clear) && Boolean(expandedPrompt),
      expandedPrompt,
      assumptions,
      question,
      options
    };
  } catch {
    return null;
  }
}

// src/engine/routing/preprocess.ts
var GREETING_RE = /^(hi|hello|hey|hiya|yo|sup|hola|namaste|good\s+(morning|afternoon|evening|night)|thanks|thank\s+you|thx|ok|okay|cool|great|nice|awesome|got\s+it|sounds\s+good|bye|goodbye|how\s+are\s+you|who\s+are\s+you|what\s+can\s+you\s+do|whats\s+up|what's\s+up|hey\s+whats\s+up|hey\s+what's\s+up|lol|haha)[!?.]*$/i;
var TASK_VERB_RE = /\b(create|build|make|implement|write|add|update|edit|modify|change|fix|solve|patch|refactor|rewrite|delete|remove|rename|move|setup|set\s+up|init|initialize|initalize|initialise|install|migrate|generate|scaffold|convert|optimize|run|execute|test|debug|commit|push|deploy|style|design|wire|integrate|continue|resume|finish|complete|try|proceed|add\s+tests|write\s+tests)\b/i;
var QUESTION_START_RE = /^(what|why|how|where|when|which|who|can\s+you\s+explain|explain|tell\s+me|clarify|summarize|describe|is\s+there|are\s+there|does|do\s+we|did|check|inspect|verify|status|progress|show|list|read|find|search)\b/i;
var GUIDANCE_OR_ADVICE_RE = /(?:^(?:can\s+you\s+|could\s+you\s+|please\s+)?(?:give\s+(?:me\s+)?guidance|guide\s+me|advise\s+me|help\s+me\s+(?:understand|decide|choose|figure\s+out)|suggest|recommend|explain\s+how)\b|\b(?:need\s+guidance|some\s+guidance|for\s+guidance|any\s+(?:guidance|advice|suggestions|recommendations)|what\s+should\s+(?:i|we)|how\s+(?:should|would|could|do|can)\s+(?:i|we)|which\s+(?:approach|option|way|tool|mode)|should\s+(?:i|we)\b|is\s+it\s+better\s+to|pros\s+and\s+cons)\b|^(?:how\s+(?:do|can|to|should|would|could)\b|what\s+(?:is|are|was|were|have\s+we|did\s+we)\b|why\s+(?:does|is|did|are|do|would)\b|where\s+(?:is|are|can|do)\b))/i;
var EXPLICIT_ACTION_OVERRIDE_RE = /(?:^(?:now\s+|ok(?:ay)?[,\s]+|please\s+)?(?:go\s+ahead\s+and\s+|just\s+)?(?:create|build|implement|write|edit|modify|fix|refactor|delete|remove|run|execute|deploy)\b|\b(?:do\s+(?:it|that|this)|just\s+do|go\s+ahead|cargo\s+init|git\s+init|npm\s+init)\b)/i;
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
  const hasExplicitAction = EXPLICIT_ACTION_OVERRIDE_RE.test(stripped);
  const wantsWebSearch = /\b(?:check|search|look\s*up|find|verify)\s+(?:it\s+)?(?:online|on\s+the\s+web|the\s+web|web)\b|\b(?:search|browse|google)\s+(?:for|about)\b/i.test(stripped);
  const isQuestion = (QUESTION_START_RE.test(stripped) || normalized.endsWith("?")) && !hasExplicitAction;
  const isProjectQaQuestion = /(?:^|[.?!]\s+)(?:how\s+(?:do\s+i|can\s+i|to|do\s+we)\s+(?:run|start|test|use|build|launch|install)\b|what\s+(?:have\s+we|did\s+we|was)\s+(?:done|built|created|made|completed)\b)/i.test(stripped);
  const isGuidanceOrAdvice = (GUIDANCE_OR_ADVICE_RE.test(stripped) || /\b(?:guide\s+me|how\s+to\s+run)\b/i.test(stripped)) && !EXPLICIT_ACTION_OVERRIDE_RE.test(stripped);
  const isHowToQuestion = /^(how\s+(do|can|to)\b|what\s+is\b|why\s+(does|is)\b|explain\b)/i.test(stripped) && !hasWorkspaceRef && !isProjectQaQuestion;
  if (wantsWebSearch && !hasExplicitAction) {
    return { intent: "qa_inspect", reason: "Online search requested (read-only web tools)", useTools: true, readOnlyTools: true, skipMethodologyDiscovery: true, skipExpressPlanner: true, skipTargetFolderPrompt: true, temperatureOverride: 0.15 };
  }
  if (!hasTaskVerb && !hasWorkspaceRef && !isQuestion && !isGuidanceOrAdvice && normalized.length < 160) {
    return CONVERSATIONAL_RES("Short conversational or small-talk message");
  }
  if (isHowToQuestion && !hasAttachments) {
    return { intent: "qa_inspect", reason: "General coding question (no workspace tools needed)", useTools: false, readOnlyTools: true, skipMethodologyDiscovery: true, skipExpressPlanner: true, skipTargetFolderPrompt: true, temperatureOverride: 0.2, maxTokensOverride: 1024 };
  }
  if (!hasExplicitAction && (isProjectQaQuestion || isGuidanceOrAdvice || isQuestion && !hasTaskVerb)) {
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
    skipTargetFolderPrompt: false,
    needsExpansion: needsQueryExpansion(normalized, hasAttachments)
  };
}

// src/engine/routing/routeDecision.ts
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

// src/engine/routing/intentRouter.ts
var ROUTER_SYSTEM_PROMPT = 'Classify the user message for a coding assistant. Reply with ONLY one token: CHAT (greeting, small talk, simple general chat needing no tools), QA (question, explanation, status check, or request for guidance/advice/recommendations \u2014 including "how do I...", "what should we...", "guide me..."), or AGENT (explicit imperative command to write/edit code, run commands, fix files, or build something).';
function mapLlmTokenToDecision(cleaned, opts, basePreprocess) {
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
  return null;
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
      [{ role: "system", content: ROUTER_SYSTEM_PROMPT }, { role: "user", content: `${opts.rawText.slice(0, 600)}
/no_think` }],
      combinedSignal,
      0
    );
    const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim().toUpperCase();
    const mapped = mapLlmTokenToDecision(cleaned, opts, basePreprocess);
    if (mapped) return mapped;
  } catch (err) {
    console.warn("[intentRouter] fallback to deterministic classifier:", err);
  }
  return buildRouteDecision({ ...opts, preprocess: basePreprocess });
}

// src/engine/routing/intentClarifyRules.ts
var VAGUE_BROAD_RE = /\b(and\s+also|plus\s+also|as\s+well\s+as|multiple\s+features|all\s+features|everything|whole\s+app|entire\s+app|full\s+app|all\s+of\s+them|full\s+stack|end\s+to\s+end|entire|rebuild|redesign|overhaul|mvp)\b/i;
var COHESIVE_TASK_RE = /\b(init|initalize|initialize|initialise|bootstrap|scaffold|git\s+repo|cargo\s+init|npm\s+init|setup|configure|install|run|test|build|lint|format|commit|push|export|do\s+it|do\s+that|go\s+ahead)\b/i;
var MULTI_JOIN_RE = /\b(?:and|also|plus)\b|[,;]/i;
var ACTION_OR_FEATURE_RE = /\b(add|build|create|implement|fix|update|refactor|wire|setup|write|remove|migrate|auth|login|signup|dashboard|api|database|db|ui|tests?|pipeline|harness|crud|search|filter|export|import)\b/i;
var CONCRETE_TARGET_RE2 = /(@\S+|[\/\\][\w.-]+|\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css|sh)\b|`[^`]+`)/i;
function needsIntentClarification(rawText, hasAttachments = false) {
  const trimmed = rawText.trim();
  if (!trimmed || trimmed.startsWith("/")) return false;
  if (VAGUE_BROAD_RE.test(trimmed)) return true;
  const clauses = trimmed.split(MULTI_JOIN_RE).map((s) => s.trim()).filter((s) => s.length > 4);
  const featureClauses = clauses.filter((c) => ACTION_OR_FEATURE_RE.test(c));
  if (featureClauses.length >= 2 || clauses.length >= 3) return true;
  if (COHESIVE_TASK_RE.test(trimmed)) return false;
  const words = trimmed.split(/\s+/).filter(Boolean);
  return words.length <= 3 && !hasAttachments && !CONCRETE_TARGET_RE2.test(trimmed);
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

// src/engine/routing/intentClarifier.ts
var CLARIFY_SYSTEM_PROMPT = 'Focus on ONE cohesive task at a time so we do not bundle unrelated work simultaneously. If the request is already a single cohesive task (including related init, setup, scaffolding, or cohesive steps that belong together), reply ONLY: {"clear":true}. Do NOT ask to split a cohesive task (like initializing a repo/project) into smaller components. Only when the user asked for multiple unrelated features simultaneously or the request is genuinely ambiguous, reply with JSON: {"clear":false,"question":"Which cohesive task should we focus on first?","options":["Option 1","Option 2","Option 3"]} (2-4 concrete task options).';
async function buildIntentClarificationDoubt(opts) {
  if (!needsIntentClarification(opts.rawText, Boolean(opts.attachedContext))) return null;
  const fallback = {
    title: "Confirm Task Focus",
    question: `To avoid mixing unrelated work at once, which cohesive task in "${opts.rawText.slice(0, 110)}" should we focus on first?`,
    options: [
      "Execute the core cohesive task end-to-end first",
      "Inspect workspace & propose a focused task plan first",
      "Scope strictly to the currently open file"
    ],
    assumptions: ["One-Task Focus: handle one cohesive task (and its directly related steps) per turn without mixing unrelated work."],
    placeholder: "Other (describe the focused task you want)..."
  };
  try {
    const timeoutSignal = AbortSignal.timeout(8e3);
    const combinedSignal = opts.signal ? AbortSignal.any([opts.signal, timeoutSignal]) : timeoutSignal;
    const raw = await opts.client.completeOnce(
      opts.modelId,
      [
        { role: "system", content: CLARIFY_SYSTEM_PROMPT },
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
        title: "Confirm Task Focus",
        question: parsed.question || fallback.question,
        options: parsed.options,
        assumptions: fallback.assumptions,
        placeholder: fallback.placeholder
      };
    }
  } catch (err) {
    console.warn("[intentClarifier] fallback to deterministic options:", err);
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
  void opts.notifyUser?.("warn", "Studio Companion: Confirm task focus in chat.", "Open Chat");
  const ans = await opts.awaitDoubtAnswer(opts.signal);
  if (ans.skipped) return opts.rawText;
  const chosen = [...ans.selected, ...ans.otherText ? [ans.otherText] : []].filter(Boolean);
  if (chosen.length === 0) return opts.rawText;
  return `Work ONLY on this single confirmed feature/task (keep cohesive steps together, ignore unrelated features): ${chosen.join(" \xB7 ")}

Original request context: ${opts.rawText}`;
}

// src/engine/routing/queryExpander.ts
var EXPAND_SYSTEM_PROMPT = 'You expand vague or massive software requests into a small, clear, actionable first-milestone prompt. First decide if the user intent and minimal MVP scope are genuinely clear. If NOT clear yet, reply ONLY with JSON: {"clear":false,"question":"1 focused clarifying question","options":["Option A","Option B","Option C"],"assumptions":["brief assumption"]}. If clear (or after user answers make it clear), reply ONLY with JSON: {"clear":true,"expandedPrompt":"concrete scoped prompt for the coding agent","assumptions":["assumption 1","assumption 2"]}. Always minimize scope to a realistic first deliverable instead of an entire massive product.';
var formatAnswers = (qa) => qa.map((item, i) => `Q${i + 1}: ${item.q}
A${i + 1}: ${item.a}`).join("\n");
async function expandAndClarifyQuery(opts) {
  const qa = [];
  let expandedPrompt = "", assumptions = [];
  for (let round = 0; round <= MAX_CLARIFY_QUESTIONS; round++) {
    const canAskMore = round < MAX_CLARIFY_QUESTIONS;
    const combinedSignal = AbortSignal.any([opts.signal, AbortSignal.timeout(12e3)]);
    let parsed = null;
    try {
      const userBody = `Request: ${opts.rawText.slice(0, 600)}
${qa.length ? `Clarifications so far:
${formatAnswers(qa)}
` : ""}${opts.attachedContext ? `Context:
${opts.attachedContext.slice(0, 600)}
` : ""}${canAskMore ? "" : "Final check: decide if intent is clear now. If still unclear, keep clear:false."}
/no_think`;
      const raw = await opts.client.completeOnce(opts.modelId, [{ role: "system", content: EXPAND_SYSTEM_PROMPT }, { role: "user", content: userBody }], combinedSignal, 0);
      parsed = parseExpansionJson(raw);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError" && opts.signal.aborted) throw err;
      return { prompt: opts.rawText, cancelled: false };
    }
    if (parsed?.clear && parsed.expandedPrompt) {
      expandedPrompt = parsed.expandedPrompt;
      assumptions = parsed.assumptions;
      break;
    }
    if (!canAskMore) {
      opts.post({ type: "info", message: `Intent is still unclear after **${MAX_CLARIFY_QUESTIONS} clarifying questions**. Please rewrite your prompt with the specific goal, tech stack, and small first milestone you want so I can start right away.` });
      return { prompt: opts.rawText, cancelled: true };
    }
    const question = parsed?.question || "Which concrete first version should we build?";
    const options = parsed?.options && parsed.options.length >= 2 ? parsed.options : ["Minimal working prototype (core loop only)", "Architecture & step-by-step plan first", "Specify exact stack & features"];
    const doubt = {
      title: `Clarify Intent (${round + 1}/${MAX_CLARIFY_QUESTIONS})`,
      question,
      options,
      assumptions: parsed?.assumptions?.length ? parsed.assumptions : ["Goal: narrow a broad request into a small, verifiable first task."],
      placeholder: "Type your answer..."
    };
    opts.post({ type: "interactiveDoubt", label: `CLARIFY ${round + 1}/${MAX_CLARIFY_QUESTIONS}`, doubt });
    void opts.notifyUser?.("info", `Studio Companion: Clarify intent (${round + 1}/${MAX_CLARIFY_QUESTIONS}).`, "Open Chat");
    const ans = await opts.awaitDoubtAnswer(opts.signal);
    if (ans.skipped) return { prompt: opts.rawText, cancelled: false };
    const chosen = [...ans.selected, ...ans.otherText ? [ans.otherText] : []].filter(Boolean).join(" \xB7 ");
    if (!chosen) return { prompt: opts.rawText, cancelled: false };
    qa.push({ q: question, a: chosen });
  }
  if (!expandedPrompt) return { prompt: opts.rawText, cancelled: true };
  const confirmDoubt = {
    title: "Confirm Expanded Scope",
    question: expandedPrompt,
    options: ["Confirm & proceed with this scoped plan", "Shrink to smallest possible MVP first", "Cancel \u2014 I will rewrite my prompt"],
    assumptions: assumptions.length ? assumptions : ["Assumed a focused first milestone based on your answers."],
    placeholder: "Adjust scope or add a constraint..."
  };
  opts.post({ type: "interactiveDoubt", label: "SCOPE", doubt: confirmDoubt });
  void opts.notifyUser?.("warn", "Studio Companion: Confirm expanded scope in chat.", "Open Chat");
  const confirm = await opts.awaitDoubtAnswer(opts.signal);
  if (confirm.skipped) return { prompt: opts.rawText, cancelled: false };
  const picked = [...confirm.selected, ...confirm.otherText ? [confirm.otherText] : []].join(" \xB7 ");
  if (/^Cancel/i.test(picked)) return { prompt: opts.rawText, cancelled: true };
  if (/^Shrink/i.test(picked)) return { prompt: `Build ONLY the smallest possible MVP first for: ${expandedPrompt}
Assumptions: ${assumptions.join("; ")}`, cancelled: false };
  const extraNote = confirm.otherText.trim() ? `
User adjustment: ${confirm.otherText.trim()}` : "";
  return { prompt: `${expandedPrompt}

Confirmed assumptions:
${assumptions.map((a) => `- ${a}`).join("\n")}${extraNote}

Original request: ${opts.rawText}`, cancelled: false };
}

// src/engine/routing/taskDecomposer.ts
var MAX_DECOMPOSE_STEPS = 150;
var DECOMPOSE_SYSTEM_PROMPT = 'You are a strict Task Decomposition Agent. Break actionable requests into small, concrete, independently verifiable steps (as many as needed \u2014 from 2 up to 150 items for large projects \u2014 never bundle unrelated work into one huge step). If the request is too generic, underspecified, or missing critical intent/target/stack (for example "make me a game like GTA 5 in unity" or "make me a game agent"), do NOT guess \u2014 reply ONLY with JSON: {"understood":false,"reason":"1 crisp sentence stating what is missing or too generic","steps":[],"assumptions":[]}. Only when the core intent is clear enough to decompose cleanly, reply ONLY with JSON: {"understood":true,"steps":["Step 1: ...","Step 2: ..."],"assumptions":["brief assumption"]}.';
function parseDecomposeJson(raw) {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    const steps = Array.isArray(parsed.steps) ? parsed.steps.map((x) => String(x).trim()).filter(Boolean).slice(0, MAX_DECOMPOSE_STEPS) : [];
    const assumptions = Array.isArray(parsed.assumptions) ? parsed.assumptions.map((x) => String(x).trim()).filter(Boolean).slice(0, 6) : [];
    const reason = typeof parsed.reason === "string" && parsed.reason.trim() ? parsed.reason.trim() : void 0;
    return { understood: Boolean(parsed.understood) && steps.length >= 1, steps, assumptions, reason };
  } catch {
    return null;
  }
}
function parseRequestedStepCount(picked, total) {
  const m = picked.match(/\b(?:first\s+)?(\d+)\s*(?:steps?)?\b/i);
  if (m) return Math.max(1, Math.min(total, Number(m[1])));
  if (/^run all/i.test(picked)) return total;
  return 1;
}
async function decomposeOrClarify(opts) {
  let decomposed = null;
  try {
    const combinedSignal = AbortSignal.any([opts.signal, AbortSignal.timeout(15e3)]);
    const userBody = `Request: ${opts.rawText.slice(0, 900)}
${opts.attachedContext ? `Workspace context:
${opts.attachedContext.slice(0, 600)}
` : ""}/no_think`;
    const raw = await opts.client.completeOnce(opts.modelId, [{ role: "system", content: DECOMPOSE_SYSTEM_PROMPT }, { role: "user", content: userBody }], combinedSignal, 0);
    decomposed = parseDecomposeJson(raw);
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError" && opts.signal.aborted) throw err;
  }
  if (!decomposed || !decomposed.understood || decomposed.steps.length === 0) {
    const why = decomposed?.reason || "The request is too broad or generic to break into safe small steps.";
    opts.post({ type: "info", message: `**Decomposition stopped:** ${why} Asking up to 3 clarifying questions so we scope this properly.` });
    return expandAndClarifyQuery(opts);
  }
  const numbered = decomposed.steps.map((s, i) => `${i + 1}. ${s.replace(/^(?:step\s*\d+[:.)\-]\s*|\d+[:.)\-]\s*)/i, "")}`);
  const preview = numbered.length > 25 ? `${numbered.slice(0, 25).join("\n")}
\u2026 (+${numbered.length - 25} more steps)` : numbered.join("\n");
  opts.post({ type: "info", message: `**Decomposed Plan (${numbered.length} step${numbered.length === 1 ? "" : "s"}):**
${preview}` });
  if (opts.autonomous) {
    return {
      prompt: `Execute the full decomposed plan step-by-step in order (${numbered.length} steps total) without asking for manual step approvals:
${numbered.join("\n")}

Original request: ${opts.rawText}`,
      cancelled: false
    };
  }
  const batchN = Math.min(10, numbered.length);
  const options = numbered.length > 1 ? ["Run Step 1 only", `Run first ${batchN} steps`, "Run all steps sequentially", "Cancel \u2014 I will rewrite my prompt"] : ["Confirm & run Step 1 now", "Cancel \u2014 I will rewrite my prompt"];
  const confirmDoubt = {
    title: `Confirm Plan Scope (${numbered.length} steps)`,
    question: `Choose how many decomposed steps to execute in this turn:`,
    options,
    assumptions: decomposed.assumptions.length ? decomposed.assumptions : ["Executes only the selected slice now, then asks to continue for remaining steps."],
    placeholder: 'Or type a number (e.g. "first 5 steps") / adjust scope...'
  };
  opts.post({ type: "interactiveDoubt", label: "PLAN", doubt: confirmDoubt });
  void opts.notifyUser?.("info", `Studio Companion: Confirm plan scope (${numbered.length} steps).`, "Open Chat");
  const ans = await opts.awaitDoubtAnswer(opts.signal);
  if (ans.skipped) return { prompt: opts.rawText, cancelled: false };
  const picked = [...ans.selected, ...ans.otherText ? [ans.otherText] : []].join(" \xB7 ");
  if (/^Cancel/i.test(picked)) return { prompt: opts.rawText, cancelled: true };
  const count = parseRequestedStepCount(ans.otherText.trim() || picked, numbered.length);
  const selected = numbered.slice(0, count);
  const remaining = numbered.length - count;
  const tail = remaining > 0 ? `

STOP after step ${count} and ask the user to continue/reprompt for the remaining ${remaining} step(s).` : "";
  const note = ans.otherText.trim() ? `
User adjustment: ${ans.otherText.trim()}` : "";
  return {
    prompt: `Execute ONLY Steps 1\u2013${count} of ${numbered.length} right now:${note}
${selected.join("\n")}${tail}

Original request: ${opts.rawText}`,
    cancelled: false
  };
}

// src/engine/context/groundingPack.ts
init_runtimeHost();
var fs48 = __toESM(require("fs"));
var path44 = __toESM(require("path"));
function detectManifestSummary(root) {
  const lines = [];
  const readSafe2 = (rel, max = 1800) => {
    try {
      const p = path44.join(root, rel);
      if (!fs48.existsSync(p) || fs48.statSync(p).isDirectory()) return "";
      return fs48.readFileSync(p, "utf8").slice(0, max);
    } catch {
      return "";
    }
  };
  const pkgRaw = readSafe2("package.json", 2200);
  if (pkgRaw) {
    try {
      const pkg = JSON.parse(pkgRaw);
      const deps = [...Object.keys(pkg.dependencies || {}), ...Object.keys(pkg.devDependencies || {})].slice(0, 20);
      const testScript = pkg.scripts?.test ? `test="${pkg.scripts.test}"` : "";
      lines.push(`- package.json (${pkg.name || "node"}): ${[testScript, deps.length ? `deps=[${deps.join(", ")}]` : ""].filter(Boolean).join(" \xB7 ")}`);
    } catch {
    }
  }
  const pyRaw = readSafe2("pyproject.toml", 2200);
  if (pyRaw) {
    const depMatch = pyRaw.match(/dependencies\s*=\s*\[[\s\S]*?\]/i)?.[0] || pyRaw.slice(0, 900);
    const runner = /pytest-bdd/i.test(pyRaw) ? "pytest (pytest-bdd)" : /behave/i.test(pyRaw) ? "behave" : /pytest/i.test(pyRaw) ? "pytest" : "python";
    lines.push(`- pyproject.toml (runner: ${runner}):
${depMatch.trim()}`);
  }
  const hasUv = fs48.existsSync(path44.join(root, "uv.lock"));
  const hasVenv = fs48.existsSync(path44.join(root, ".venv")) || fs48.existsSync(path44.join(root, "venv"));
  if (hasUv || hasVenv) {
    lines.push(`- Python Env: ${hasUv ? "uv (uv.lock) + " : ""}${hasVenv ? ".venv" : "managed env"} active. run_terminal auto-activates .venv; use \`uv run pytest\` or \`pytest\` \u2014 NEVER run pip install --break-system-packages.`);
  }
  if (fs48.existsSync(path44.join(root, "pytest.ini"))) lines.push("- pytest.ini present (runner: pytest)");
  if (fs48.existsSync(path44.join(root, "conftest.py"))) lines.push("- root conftest.py present");
  if (fs48.existsSync(path44.join(root, "Cargo.toml"))) lines.push("- Cargo.toml present (run: cargo run \xB7 test: cargo test)");
  if (fs48.existsSync(path44.join(root, "go.mod"))) lines.push("- go.mod present (runner: go test ./...)");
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
      const full = path44.join(root, rel);
      const stat = fs48.statSync(full);
      if (stat.isDirectory() || stat.size > 40 * 1024) continue;
      const numbered = fs48.readFileSync(full, "utf8").split("\n").slice(0, 90).map((l, i) => `${i + 1}: ${l}`).join("\n").slice(0, 1300);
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
init_scratchpad();

// src/tools/gitSelfChanges.ts
init_runtimeHost();
var import_child_process7 = require("child_process");
var import_util4 = require("util");
var execFileAsync4 = (0, import_util4.promisify)(import_child_process7.execFile);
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
    const statusRes = await execFileAsync4("git", ["status", "--porcelain", "--", ...uniqueFiles], { cwd });
    if (statusRes.stdout.trim()) {
      await execFileAsync4("git", ["add", "--", ...uniqueFiles], { cwd });
      const msg = (commitMessage || "").trim() || `chore(studio-companion): update ${uniqueFiles.slice(0, 3).join(", ")}`;
      await execFileAsync4("git", ["commit", "-m", msg], { cwd });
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

// src/ui/controllers/slashExtensionCommands.ts
var vscode17 = __toESM(require("vscode"));
init_ruleset();

// src/extensions/promptsLoader.ts
var fs49 = __toESM(require("fs"));
var path46 = __toESM(require("path"));
init_workspaceRoot();

// src/infra/storage/companionPaths.ts
var path45 = __toESM(require("path"));
init_runtimeHost();
function getMcpsDirPath(root) {
  return path45.join(root, ".studio_companion", "extensions", "mcps");
}
function getMcpConfigPath(root) {
  return path45.join(root, ".studio_companion", "extensions", "mcps", "mcp.json");
}
function getSkillsDirPath(root) {
  return path45.join(root, ".studio_companion", "extensions", "skills");
}
function getPromptsDirPath(root) {
  return path45.join(root, ".studio_companion", "extensions", "prompts");
}

// src/extensions/promptsLoader.ts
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
  const file = path46.join(dir, "review.md");
  await fs49.promises.mkdir(dir, { recursive: true });
  if (!fs49.existsSync(file)) await fs49.promises.writeFile(file, STARTER_PROMPT, "utf8");
  return file;
}
async function listPromptTemplates() {
  const root = getActiveWorkspaceRootPath();
  if (!root) return [];
  const dir = getPromptsDirPath(root);
  if (!fs49.existsSync(dir)) return [];
  const entries = await fs49.promises.readdir(dir, { withFileTypes: true });
  const out = [];
  for (const ent of entries) {
    if (!ent.isFile() || !ent.name.toLowerCase().endsWith(".md")) continue;
    const id = ent.name.slice(0, -3);
    const full = path46.join(dir, ent.name);
    try {
      const raw = await fs49.promises.readFile(full, "utf8");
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

// src/extensions/skillsLoader.ts
var fs51 = __toESM(require("fs"));
var path48 = __toESM(require("path"));
init_workspaceRoot();

// src/extensions/skillParser.ts
var fs50 = __toESM(require("fs"));
var path47 = __toESM(require("path"));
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
async function readSkillFromEntry(skillsDir, ent) {
  let id = ent.name;
  let filePath = "";
  if (ent.isDirectory()) {
    const candidate = path47.join(skillsDir, ent.name, "SKILL.md");
    if (fs50.existsSync(candidate)) filePath = candidate;
  } else if (ent.isFile() && ent.name.toLowerCase().endsWith(".md")) {
    id = ent.name.slice(0, -3);
    filePath = path47.join(skillsDir, ent.name);
  }
  if (!filePath) return null;
  try {
    const raw = await fs50.promises.readFile(filePath, "utf8");
    const { meta, body } = parseFrontmatter(raw);
    const triggers = (meta.triggers || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    return {
      id: (meta.name || id).toLowerCase(),
      name: meta.name || id,
      description: meta.description || body.split("\n")[0]?.slice(0, 90) || id,
      triggers,
      body,
      filePath
    };
  } catch (err) {
    return null;
  }
}

// src/extensions/skillsLoader.ts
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
async function ensureStarterSkill() {
  const root = getActiveWorkspaceRootPath();
  if (!root) return null;
  let firstFile = null;
  for (const starter of STARTER_SKILLS) {
    const dir = path48.join(getSkillsDirPath(root), starter.id);
    const file = path48.join(dir, "SKILL.md");
    await fs51.promises.mkdir(dir, { recursive: true });
    if (!fs51.existsSync(file)) await fs51.promises.writeFile(file, starter.content, "utf8");
    if (!firstFile) firstFile = file;
  }
  return firstFile;
}
async function listSkills() {
  const root = getActiveWorkspaceRootPath();
  if (!root) return [];
  const skillsDir = getSkillsDirPath(root);
  if (!fs51.existsSync(skillsDir)) return [];
  const entries = await fs51.promises.readdir(skillsDir, { withFileTypes: true });
  const out = [];
  for (const ent of entries) {
    const parsed = await readSkillFromEntry(skillsDir, ent);
    if (parsed) out.push(parsed);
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

// src/infra/mcp/mcpManager.ts
init_workspaceRoot();

// src/infra/mcp/mcpStarterTemplates.ts
var fs52 = __toESM(require("fs"));
var path49 = __toESM(require("path"));
init_logger();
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
function resolveMcpConfigPath(root) {
  const primary = getMcpConfigPath(root);
  if (fs52.existsSync(primary)) return primary;
  const legacy = path49.join(root, ...LEGACY_MCP_REL);
  return fs52.existsSync(legacy) ? legacy : primary;
}
async function ensureMcpConfigFiles(root, starterConfig) {
  const dir = getMcpsDirPath(root);
  const full = getMcpConfigPath(root);
  const helloScript = path49.join(dir, "hello-server.mjs");
  await fs52.promises.mkdir(dir, { recursive: true });
  if (!fs52.existsSync(helloScript)) await fs52.promises.writeFile(helloScript, STARTER_HELLO_SERVER, "utf8");
  if (!fs52.existsSync(full)) await fs52.promises.writeFile(full, JSON.stringify(starterConfig, null, 2) + "\n", "utf8");
  return full;
}
function readMcpConfigFile(root) {
  const full = resolveMcpConfigPath(root);
  try {
    if (!fs52.existsSync(full)) return {};
    return JSON.parse(fs52.readFileSync(full, "utf8"));
  } catch (err) {
    logWarn("MCP", "Invalid mcp.json", err);
    return {};
  }
}

// src/infra/mcp/mcpConnector.ts
init_logger();

// src/infra/mcp/mcpClientHandle.ts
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
function buildMcpClientHandle(request, dispose) {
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
    dispose
  };
}

// src/infra/mcp/mcpStdioTransport.ts
var import_child_process8 = require("child_process");
init_logger();
async function createStdioRpcTransport(cfg, cwd) {
  if (!cfg.command) throw new Error("MCP stdio server missing command.");
  const needsWinShell = process.platform === "win32" && !/[\\/]/.test(cfg.command) && !/\.(exe|cmd|bat|com)$/i.test(cfg.command);
  const proc = (0, import_child_process8.spawn)(cfg.command, cfg.args ?? [], {
    cwd,
    env: { ...process.env, ...cfg.env ?? {} },
    stdio: ["pipe", "pipe", "pipe"],
    shell: needsWinShell,
    windowsHide: true
  });
  let nextId = 1;
  let buffer = "";
  const pending2 = /* @__PURE__ */ new Map();
  const rejectAll = (reason) => {
    for (const [id, p] of pending2.entries()) {
      clearTimeout(p.timer);
      p.reject(new Error(reason));
      pending2.delete(id);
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
          if (typeof msg.id === "number" && pending2.has(msg.id)) {
            const p = pending2.get(msg.id);
            pending2.delete(msg.id);
            clearTimeout(p.timer);
            if (msg.error) p.reject(new Error(msg.error.message || "MCP error"));
            else p.resolve(msg.result);
          }
        } catch (err) {
          logWarn("MCP", "Ignoring non-JSON stdio line", err);
        }
      }
      nl = buffer.indexOf("\n");
    }
  });
  proc.on("error", (err) => rejectAll(`MCP process error: ${err.message}`));
  proc.on("close", (code) => rejectAll(`MCP process exited (${code ?? "null"})`));
  const request = (method, params, timeoutMs = 2e4) => new Promise((resolve9, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      pending2.delete(id);
      reject(new Error(`MCP request "${method}" timed out`));
    }, timeoutMs);
    pending2.set(id, { resolve: resolve9, reject, timer });
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params: params ?? {} }) + "\n");
  });
  await request("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "studio-companion", version: "0.13.8" } }, 15e3);
  proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  return {
    request,
    dispose: () => {
      rejectAll("MCP client disposed");
      try {
        proc.kill();
      } catch (err) {
        logWarn("MCP", "Process kill skipped", err);
      }
    }
  };
}

// src/infra/mcp/mcpHttpClient.ts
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
  return buildMcpClientHandle(rpc, () => void 0);
}

// src/infra/mcp/mcpStdioClient.ts
async function connectStdioMcp(cfg, cwd) {
  const { request, dispose } = await createStdioRpcTransport(cfg, cwd);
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
    dispose
  };
}

// src/infra/mcp/mcpConnector.ts
var safeSlug = (s) => s.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
async function connectMcpServer(name, srv, root, clients, prompts, resources) {
  const transport = srv.url ? "http" : "stdio";
  const packId = `mcp:${name}`;
  try {
    const handle = srv.url ? await connectHttpMcp(srv) : await connectStdioMcp(srv, root ?? void 0);
    clients.set(name, handle);
    const [remoteTools, remotePrompts, remoteResources] = await Promise.all([
      handle.listTools(),
      handle.listPrompts?.() ?? Promise.resolve([]),
      handle.listResources?.() ?? Promise.resolve([])
    ]);
    prompts.set(name, remotePrompts);
    resources.set(name, remoteResources);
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
    logInfo("MCP", `Connected "${name}" (${tools.length} tools, ${remotePrompts.length} prompts, ${remoteResources.length} resources)`);
    return { name, transport, connected: true, toolCount: tools.length, promptCount: remotePrompts.length, resourceCount: remoteResources.length };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logWarn("MCP", `Failed connecting "${name}"`, err);
    return { name, transport, connected: false, toolCount: 0, error: msg };
  }
}

// src/infra/mcp/mcpManager.ts
var STARTER_MCP = {
  mcpServers: {
    "hello-local": { command: "node", args: [".studio_companion/extensions/mcps/hello-server.mjs"], autoApprove: true, disabled: true },
    filesystem: { command: "npx", args: ["-y", "@modelcontextprotocol/server-filesystem", "."], disabled: true }
  }
};
var McpManager = class {
  clients = /* @__PURE__ */ new Map();
  prompts = /* @__PURE__ */ new Map();
  resources = /* @__PURE__ */ new Map();
  statuses = [];
  getRoot() {
    return getActiveWorkspaceRootPath() || null;
  }
  async ensureConfigFile() {
    const root = this.getRoot();
    if (!root) return null;
    await ensureMcpConfigFiles(root, STARTER_MCP);
    return getMcpConfigPath(root);
  }
  readConfig() {
    const root = this.getRoot();
    return root ? readMcpConfigFile(root) : {};
  }
  async refreshAll() {
    this.dispose();
    const root = this.getRoot();
    const servers = this.readConfig().mcpServers ?? {};
    const nextStatuses = [];
    for (const [name, srv] of Object.entries(servers)) {
      if (!srv || srv.disabled) continue;
      nextStatuses.push(await connectMcpServer(name, srv, root, this.clients, this.prompts, this.resources));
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

// src/ui/controllers/slashExtensionCommands.ts
async function openFileIfPresent(filePath) {
  if (!filePath) return;
  await vscode17.window.showTextDocument(await vscode17.workspace.openTextDocument(vscode17.Uri.file(filePath)), { preview: false });
}
async function handlePipelineSlash(host, arg) {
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
}
async function handlePersonaSlash(host, rawArg) {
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
}
async function handleMcpSlash(host, arg) {
  const sub = arg.trim().toLowerCase();
  if (sub === "init") {
    await openFileIfPresent(await defaultMcpManager.ensureConfigFile());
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
}
async function handleSkillsSlash(host, arg) {
  if (arg.trim().toLowerCase() === "init") {
    await openFileIfPresent(await ensureStarterSkill());
    return;
  }
  const all = await listSkills();
  if (!all.length) {
    host.post({ type: "info", message: "No skills in `.studio_companion/extensions/skills/`. Run `/skills init` to create a starter `SKILL.md`." });
    return;
  }
  host.post({ type: "info", message: `Skills:
${all.map((s) => `- **${s.name}** (\`$${s.id}\`): ${s.description}`).join("\n")}` });
}
async function handlePromptsSlash(host, arg) {
  if (arg.trim().toLowerCase() === "init") {
    await openFileIfPresent(await ensureStarterPrompt());
    return;
  }
  const all = await listPromptTemplates();
  if (!all.length) {
    host.post({ type: "info", message: "No prompt templates in `.studio_companion/extensions/prompts/`. Run `/prompts init` to create one." });
    return;
  }
  host.post({ type: "info", message: `Prompt Templates:
${all.map((p) => `- \`/${p.id}\`: ${p.description}`).join("\n")}` });
}
async function handleRefreshPersonasSlash(host) {
  const n = await refreshStarterPersonas();
  host.post({ type: "info", message: n ? `Refreshed ${n} starter persona(s) in .studio_companion/config/personas/.` : "Open a workspace folder first." });
}
async function handleRulesetSlash() {
  await openFileIfPresent(await ensureRulesetFile());
}

// src/engine/context/loadingCompanionTarget.ts
var fs55 = __toESM(require("node:fs"));
var path52 = __toESM(require("node:path"));

// src/engine/context/loadingCompanionFiles.ts
var fs53 = __toESM(require("node:fs"));
var path50 = __toESM(require("node:path"));
var SKIP_DIRS = /* @__PURE__ */ new Set(["node_modules", ".git", "dist", "out", "build", "target", ".studio_companion", ".venv", "venv", "__pycache__"]);
var CODE_EXTS2 = /* @__PURE__ */ new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".py", ".rs", ".go", ".java", ".c", ".cpp", ".cs"]);
function collectCodeFiles(root, dir, out, limit = 200) {
  if (out.length >= limit) return;
  let entries;
  try {
    entries = fs53.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (out.length >= limit) break;
    if (e.isDirectory()) {
      if (!e.name.startsWith(".") && !SKIP_DIRS.has(e.name)) collectCodeFiles(root, path50.join(dir, e.name), out, limit);
    } else if (e.isFile() && CODE_EXTS2.has(path50.extname(e.name).toLowerCase())) {
      out.push(path50.relative(root, path50.join(dir, e.name)).replace(/\\/g, "/"));
    }
  }
}
function extractFileSymbols(raw) {
  const found = [];
  const patterns = [
    /(?:pub\s+)?(?:async\s+)?fn\s+([A-Za-z_][A-Za-z0-9_]*)/g,
    /(?:pub\s+)?(?:struct|enum|trait|type)\s+([A-Za-z_][A-Za-z0-9_]*)/g,
    /export\s+(?:async\s+)?(?:function|const|class|interface|type)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g,
    /^(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)/gm,
    /^class\s+([A-Za-z_][A-Za-z0-9_]*)/gm,
    /^func\s+(?:\([^)]*\)\s+)?([A-Za-z_][A-Za-z0-9_]*)/gm
  ];
  for (const re of patterns) {
    for (const m of raw.matchAll(re)) {
      if (m[1] && !found.includes(m[1])) found.push(m[1]);
      if (found.length >= 8) return found;
    }
  }
  return found;
}
function sampleRandomSourceFiles(root, count = 3, avoidPaths = []) {
  const all = [];
  collectCodeFiles(root, root, all);
  if (!all.length) return [];
  const avoid = new Set(avoidPaths);
  const fresh = all.filter((p) => !avoid.has(p));
  const pool = [...fresh.length ? fresh : all];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length)).map((rel) => {
    try {
      const raw = fs53.readFileSync(path50.join(root, rel), "utf8");
      return { filePath: rel, snippet: raw.slice(0, 1400), symbols: extractFileSymbols(raw), lineCount: raw.split(/\r?\n/).length };
    } catch {
      return { filePath: rel, snippet: "", symbols: [], lineCount: 0 };
    }
  });
}
function inferPattern(snippet) {
  if (/\.swap\(|pivot|partition|merge\s*\(|bucket|radix|counting/i.test(snippet)) return { label: "Sorting / Partitioning", algo: "Comparison or distribution sorting operating on slices/arrays.", alt: "Standard library sort (timsort/pdqsort) for production reliability and fewer edge-case bugs." };
  if (/HashMap|HashSet|BTreeMap|Map<|new Set\(|Record</.test(snippet)) return { label: "Associative Lookup", algo: "Hash map or set lookup for fast membership and key-value state tracking.", alt: "Sorted vector binary search or linear scan for very small collections." };
  if (/Result<|Option<|match\s+\w+|unwrap_or|\?;/s.test(snippet)) return { label: "Explicit Error/Option Handling", algo: "Algebraic Result/Option types with exhaustive pattern matching.", alt: "Exception throwing or sentinel return values (less compiler-checked)." };
  if (/for\s+.*in\s+|while\s+|\.iter\(|\.map\(|\.filter\(/.test(snippet)) return { label: "Iterative Traversal", algo: "Single-pass or nested loop / iterator pipeline over collection elements.", alt: "Recursive divide-and-conquer or vectorized batch processing where applicable." };
  if (/spawn\(|execFile|child_process/.test(snippet)) return { label: "Subprocess Execution", algo: "Subprocess spawning with async stream capture and timeouts.", alt: "In-process worker threads or native bindings for lower IPC overhead." };
  if (/new RegExp|match\(|replace\(/.test(snippet)) return { label: "Pattern Matching", algo: "Regex-driven pattern matching and text normalization.", alt: "Structured parser or state machine for stricter grammar rules." };
  if (/async\s+function|Promise\.all|await\s+/.test(snippet)) return { label: "Async Control Flow", algo: "Async/await control flow with non-blocking I/O.", alt: "Synchronous blocking calls for simple scripts with low concurrency." };
  return { label: "Modular Logic", algo: "Small, focused functions with explicit inputs and outputs.", alt: "A single cohesive module if call overhead or cross-file jumping becomes noisy." };
}
function buildLocalInsights(root, avoidPaths = []) {
  return sampleRandomSourceFiles(root, 3, avoidPaths).map((s) => {
    const { algo, alt } = inferPattern(s.snippet);
    const dir = path50.dirname(s.filePath);
    const syms = s.symbols.length ? `Defines ${s.symbols.slice(0, 5).join(", ")}` : `Contains ${s.lineCount} lines of implementation`;
    return {
      filePath: s.filePath,
      whyPicked: `Fresh random sample from ${dir === "." ? "workspace root" : dir} (${s.lineCount} lines).`,
      whatItDoes: `${syms}.`,
      algorithm: algo,
      alternatives: alt
    };
  });
}

// src/engine/context/loadingCompanion.ts
var fs54 = __toESM(require("node:fs"));
var path51 = __toESM(require("node:path"));
init_workspaceRoot();
function readSafe(filePath, maxChars = 4e3) {
  try {
    return fs54.existsSync(filePath) ? fs54.readFileSync(filePath, "utf8").slice(0, maxChars) : "";
  } catch {
    return "";
  }
}
function listShallowFiles(root) {
  try {
    const entries = fs54.readdirSync(root, { withFileTypes: true });
    const files = entries.filter((e) => e.isFile()).map((e) => e.name);
    const topDirs = entries.filter((e) => e.isDirectory() && !e.name.startsWith(".") && e.name !== "node_modules" && e.name !== "target").map((e) => e.name).slice(0, 8);
    return { files, topDirs };
  } catch {
    return { files: [], topDirs: [] };
  }
}
function detectStack(files, pkg) {
  if (files.includes("Cargo.toml")) return "Rust (Cargo)";
  if (files.includes("pyproject.toml") || files.includes("requirements.txt")) return "Python";
  if (files.includes("go.mod")) return "Go";
  if (pkg) {
    const deps = Object.keys({ ...pkg.dependencies || {}, ...pkg.devDependencies || {} });
    return deps.includes("typescript") || files.some((f) => f.endsWith(".ts")) ? "TypeScript / Node.js" : "JavaScript / Node.js";
  }
  return "General Workspace";
}
function detectManifestName(root, files, pkg) {
  if (pkg?.name) return String(pkg.name);
  if (files.includes("Cargo.toml")) {
    const m = readSafe(path51.join(root, "Cargo.toml"), 1200).match(/^\s*name\s*=\s*"([^"]+)"/m);
    if (m?.[1]) return m[1];
  }
  return path51.basename(root) || "Workspace";
}
function collectProjectSnapshot(rootOverride) {
  const root = rootOverride || getActiveWorkspaceRootPath() || process.cwd();
  const pkgRaw = readSafe(path51.join(root, "package.json"), 6e3);
  let pkg = null;
  if (pkgRaw) {
    try {
      pkg = JSON.parse(pkgRaw);
    } catch {
      pkg = null;
    }
  }
  const { files, topDirs } = rootOverride ? { files: [], topDirs: [] } : listShallowFiles(root);
  const stack = detectStack(files, pkg);
  const padText = readSafe(path51.join(root, ".studio_companion/scratch_pad/project_pad/_index.md"), 2500);
  const guidanceText = readSafe(path51.join(root, ".studio_companion/scratch_pad/guidance.md"), 1500);
  const scripts = pkg?.scripts && typeof pkg.scripts === "object" ? pkg.scripts : {};
  const defaultRun = stack === "Rust (Cargo)" ? "cargo run" : scripts.start || scripts.dev || "";
  const defaultTest = stack === "Rust (Cargo)" ? "cargo test" : scripts.test || "";
  return { root, name: detectManifestName(root, files, pkg), stack, scripts, defaultRun, defaultTest, topDirs, fileCount: files.length, padText, guidanceText };
}
function buildFileDrivenQuiz(sampled, allLabels) {
  const items = [];
  for (const s of sampled) {
    if (s.symbols.length) {
      const sym = s.symbols[0];
      const distractors = allLabels.filter((p) => p !== s.filePath).slice(0, 3);
      while (distractors.length < 3) distractors.push(["src/config.rs", "lib/utils.ts", "app/router.py", "pkg/server.go"][distractors.length]);
      const options = [s.filePath, ...distractors].filter((v, i, a) => a.indexOf(v) === i).slice(0, 4);
      items.push({ question: `Which file in this project defines \`${sym}\`?`, options, correctIndex: 0, explanation: `${s.filePath} declares \`${sym}\` (${s.lineCount} lines).` });
    }
    const { label, algo } = inferPattern(s.snippet);
    const altLabels = ["Sorting / Partitioning", "Associative Lookup", "Explicit Error/Option Handling", "Iterative Traversal", "Pattern Matching", "Async Control Flow", "Modular Logic"].filter((l) => l !== label).slice(0, 3);
    items.push({ question: `Which primary pattern appears in \`${s.filePath}\`?`, options: [label, ...altLabels], correctIndex: 0, explanation: `${s.filePath}: ${algo}` });
  }
  return items;
}
function buildLocalLoadingPack(rootOverride, avoidFiles = []) {
  const snap = collectProjectSnapshot(rootOverride);
  const sampled = rootOverride ? [] : sampleRandomSourceFiles(snap.root, 4, avoidFiles);
  const facts = [];
  for (const s of sampled) {
    const { label } = inferPattern(s.snippet);
    facts.push({ category: path51.extname(s.filePath).replace(".", "").toUpperCase() || "FILE", text: `${s.filePath} (${s.lineCount} lines) uses ${label}${s.symbols.length ? ` \u2014 defines ${s.symbols.slice(0, 3).join(", ")}` : ""}.` });
  }
  if (!facts.length) {
    facts.push({ category: "PROJECT", text: `${snap.name} uses ${snap.stack}${snap.topDirs.length ? ` across: ${snap.topDirs.join(", ")}` : ""}.` });
    if (snap.defaultRun || snap.defaultTest) facts.push({ category: "EXECUTION", text: `Run: ${snap.defaultRun || "n/a"} \xB7 Test: ${snap.defaultTest || "n/a"}.` });
  }
  const allPaths = sampled.map((s) => s.filePath);
  const quiz = buildFileDrivenQuiz(sampled, allPaths);
  if (snap.defaultTest && quiz.length < 3) {
    quiz.push({ question: `Which command runs tests in ${snap.name}?`, options: [snap.defaultTest, "gradle check", "bundle exec rspec", "dotnet test"].filter((v, i, a) => a.indexOf(v) === i).slice(0, 4), correctIndex: 0, explanation: `${snap.name} uses ${snap.stack} (${snap.defaultTest}).` });
  }
  const insights = rootOverride ? [] : buildLocalInsights(snap.root, avoidFiles);
  return { facts, quiz, insights, source: "local", generatedAt: Date.now() };
}

// src/engine/context/loadingCompanionLlm.ts
var recentShown = [];
var recentFiles = [];
var norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
var isStudioTrivia = (s) => /studio companion|\.studio_companion|scratch_pad|user steering|project pulse/i.test(s);
function recordShown(pack) {
  for (const f of pack.facts) recentShown.push(norm(f.text));
  for (const q of pack.quiz) recentShown.push(norm(q.question));
  for (const ins of pack.insights) recentFiles.push(ins.filePath);
  if (recentShown.length > 48) recentShown.splice(0, recentShown.length - 48);
  if (recentFiles.length > 24) recentFiles.splice(0, recentFiles.length - 24);
}
function dedupeItems(items, getText) {
  const seen = new Set(recentShown);
  return items.filter((item) => {
    const t = getText(item);
    const k = norm(t);
    if (!k || seen.has(k) || isStudioTrivia(t)) return false;
    seen.add(k);
    return true;
  });
}
function parseInsights(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((i) => Boolean(i && typeof i === "object")).map((i) => ({
    filePath: String(i.filePath || "").trim(),
    whyPicked: String(i.whyPicked || "").trim() || "Randomly sampled from the workspace.",
    whatItDoes: String(i.whatItDoes || "").trim(),
    algorithm: String(i.algorithm || "").trim() || "Modular procedural logic.",
    alternatives: String(i.alternatives || "").trim() || "Alternative trade-offs depend on scale."
  })).filter((i) => i.filePath.length > 0 && i.whatItDoes.length > 8 && !isStudioTrivia(i.filePath));
}
function parseCompanionJson(raw) {
  const s = raw.indexOf("{"), e = raw.lastIndexOf("}");
  if (s < 0 || e <= s) return null;
  try {
    const p = JSON.parse(raw.slice(s, e + 1));
    const facts = Array.isArray(p.facts) ? p.facts.filter((f) => Boolean(f && typeof f === "object")).map((f) => ({ category: String(f.category || "CODE").slice(0, 16).toUpperCase(), text: String(f.text || "").trim() })).filter((f) => f.text.length > 8) : [];
    const quiz = Array.isArray(p.quiz) ? p.quiz.filter((q) => Boolean(q && typeof q === "object")).map((q) => {
      const options = Array.isArray(q.options) ? q.options.map(String).filter(Boolean).slice(0, 4) : [];
      const idx = Number(q.correctIndex);
      return { question: String(q.question || "").trim(), options, correctIndex: Number.isInteger(idx) && idx >= 0 && idx < options.length ? idx : 0, explanation: String(q.explanation || "").trim() || "Grounded in project source files." };
    }).filter((q) => q.question.length > 8 && q.options.length >= 2) : [];
    const insights = parseInsights(p.insights);
    return facts.length || quiz.length || insights.length ? { facts, quiz, insights } : null;
  } catch {
    return null;
  }
}
async function getOrGenerateLoadingPack(opts) {
  const local = buildLocalLoadingPack(void 0, recentFiles);
  const finalize = (pack) => {
    recordShown(pack);
    return pack;
  };
  if (!opts.client || !opts.modelId) return finalize(local);
  try {
    const snap = collectProjectSnapshot();
    const sampled = sampleRandomSourceFiles(snap.root, 3, recentFiles);
    const sampledBlock = sampled.map((f) => `--- ${f.filePath} (${f.lineCount} lines) ---
${f.snippet}`).join("\n\n");
    const avoid = recentShown.slice(-16).map((t) => `- ${t}`).join("\n");
    const prompt = [
      `Project: ${snap.name} (${snap.stack}) | Folders: ${snap.topDirs.join(", ") || "root"} | Run: ${snap.defaultRun || "n/a"} | Test: ${snap.defaultTest || "n/a"}`,
      opts.userPrompt ? `Current user task: "${opts.userPrompt.slice(0, 300)}"` : "",
      opts.forceRefresh && opts.mode ? `Priority refresh tab: ${opts.mode} \u2014 generate completely new, deeper items especially for this tab.` : "",
      sampledBlock ? `Sampled project files:
${sampledBlock}` : "",
      avoid ? `NEVER repeat these recent items:
${avoid}` : "",
      "CRITICAL: Focus 100% on THIS project codebase, algorithms, data structures, edge cases, and sampled files. NEVER mention or ask about Studio Companion, .studio_companion, scratch_pad, steering, modes, or the IDE extension itself.",
      'Return ONLY valid JSON: {"facts":[{"category":"CODE|ALGO|ARCH|EDGE|TEST","text":"1 specific sentence"}],"quiz":[{"question":"specific question about this project code or concepts","options":["A","B","C","D"],"correctIndex":0,"explanation":"1 short sentence"}],"insights":[{"filePath":"exact path from sampled files","whyPicked":"why this file matters","whatItDoes":"concise role","algorithm":"algorithm or pattern used","alternatives":"viable alternatives & trade-offs"}]} with 3 fresh facts, 2 fresh quiz items, and 1 insight per sampled file.'
    ].filter(Boolean).join("\n\n");
    const raw = await opts.client.completeOnce(opts.modelId, [{ role: "user", content: prompt }], void 0, 0.85);
    const parsed = parseCompanionJson(raw);
    if (!parsed) return finalize(local);
    const freshFacts = dedupeItems(parsed.facts, (f) => f.text);
    const freshQuiz = dedupeItems(parsed.quiz, (q) => q.question);
    const freshIns = opts.forceRefresh ? parsed.insights.filter((i) => !recentFiles.includes(i.filePath)) : parsed.insights;
    return finalize({ facts: freshFacts.length ? freshFacts : local.facts, quiz: freshQuiz.length ? freshQuiz : local.quiz, insights: freshIns.length ? freshIns : local.insights, source: "llm", generatedAt: Date.now() });
  } catch {
    return finalize(local);
  }
}

// src/engine/context/loadingCompanionTarget.ts
function resolvePulseTargetDir(rawArg, workspaceRoot) {
  const trimmed = rawArg.trim().replace(/^["']|["']$/g, "");
  if (!trimmed || trimmed === ".") return { ok: true, dir: workspaceRoot, label: path52.basename(workspaceRoot) || "." };
  const resolved = path52.isAbsolute(trimmed) ? path52.resolve(trimmed) : path52.resolve(workspaceRoot, trimmed);
  if (!fs55.existsSync(resolved)) return { ok: false, error: `Directory not found: ${trimmed}` };
  try {
    if (!fs55.statSync(resolved).isDirectory()) return { ok: false, error: `Path is not a directory: ${trimmed}` };
  } catch (err) {
    return { ok: false, error: `Cannot read directory: ${err instanceof Error ? err.message : String(err)}` };
  }
  const rel = path52.relative(workspaceRoot, resolved).replace(/\\/g, "/");
  return { ok: true, dir: resolved, label: rel && !rel.startsWith("..") ? rel : resolved };
}
function buildLocalTargetPack(targetDir, sampled) {
  const facts = sampled.map((s) => {
    const { label } = inferPattern(s.snippet);
    const syms = s.symbols.length ? ` \u2014 defines ${s.symbols.slice(0, 3).join(", ")}` : "";
    return { category: path52.extname(s.filePath).replace(".", "").toUpperCase() || "FILE", text: `${s.filePath} (${s.lineCount} lines) uses ${label}${syms}.` };
  });
  const allPaths = sampled.map((s) => s.filePath);
  const quiz = sampled.map((s) => {
    const { label, algo } = inferPattern(s.snippet);
    const alts = ["Sorting / Partitioning", "Associative Lookup", "Explicit Error/Option Handling", "Iterative Traversal", "Pattern Matching", "Async Control Flow", "Modular Logic"].filter((l) => l !== label).slice(0, 3);
    if (s.symbols.length) {
      const distractors = allPaths.filter((p) => p !== s.filePath).slice(0, 3);
      while (distractors.length < 3) distractors.push(["config.ts", "utils.ts", "index.ts"][distractors.length]);
      return { question: `Which file in this directory defines \`${s.symbols[0]}\`?`, options: [s.filePath, ...distractors].slice(0, 4), correctIndex: 0, explanation: `${s.filePath} declares \`${s.symbols[0]}\` (${s.lineCount} lines).` };
    }
    return { question: `Which primary pattern appears in \`${s.filePath}\`?`, options: [label, ...alts], correctIndex: 0, explanation: `${s.filePath}: ${algo}` };
  });
  return { facts, quiz, insights: buildLocalInsights(targetDir), source: "local", generatedAt: Date.now() };
}
async function generatePulsePackForDir(opts) {
  const sampled = sampleRandomSourceFiles(opts.targetDir, 5);
  const local = buildLocalTargetPack(opts.targetDir, sampled);
  if (!sampled.length || !opts.client || !opts.modelId) return local;
  try {
    const sampledBlock = sampled.map((f) => `--- ${f.filePath} (${f.lineCount} lines) ---
${f.snippet}`).join("\n\n");
    const prompt = [
      `Target directory: ${opts.label}`,
      `Focus mode: ${opts.kind.toUpperCase()}`,
      `Sampled files:
${sampledBlock}`,
      "Focus 100% on the sampled files in this target directory: code behavior, architecture, algorithms, data structures, and edge cases.",
      'Return ONLY valid JSON: {"facts":[{"category":"CODE|ALGO|ARCH|EDGE|TEST","text":"1 specific sentence"}],"quiz":[{"question":"specific question about this directory","options":["A","B","C","D"],"correctIndex":0,"explanation":"1 short sentence"}],"insights":[{"filePath":"exact path from sampled files","whyPicked":"why this file matters","whatItDoes":"concise role","algorithm":"algorithm or pattern used","alternatives":"viable alternatives & trade-offs"}]} with 4 facts, 3 quiz items, and 1 insight per sampled file.'
    ].join("\n\n");
    const parsed = parseCompanionJson(await opts.client.completeOnce(opts.modelId, [{ role: "user", content: prompt }], void 0, 0.7));
    if (!parsed) return local;
    return {
      facts: parsed.facts.length ? parsed.facts : local.facts,
      quiz: parsed.quiz.length ? parsed.quiz : local.quiz,
      insights: parsed.insights.length ? parsed.insights : local.insights,
      source: "llm",
      generatedAt: Date.now()
    };
  } catch (err) {
    return local;
  }
}
function formatPulseMarkdown(kind, label, pack) {
  const tag2 = pack.source === "llm" ? "LLM" : "local scan";
  if (kind === "facts") {
    const lines = pack.facts.map((f) => `- **[${f.category}]** ${f.text}`);
    return [`### Facts \u2014 \`${label}\` (${tag2})`, ...lines.length ? lines : ["No source files found in this directory."]].join("\n");
  }
  if (kind === "quiz") {
    const blocks2 = pack.quiz.map((q, i) => `${i + 1}. **${q.question}**
${q.options.map((o, idx) => `  ${idx === q.correctIndex ? "\u2713" : "-"} ${o}`).join("\n")}
  _Why:_ ${q.explanation}`);
    return [`### Quiz \u2014 \`${label}\` (${tag2})`, ...blocks2.length ? blocks2 : ["No source files found in this directory."]].join("\n\n");
  }
  const blocks = pack.insights.map((ins) => `- **\`${ins.filePath}\`** \u2014 ${ins.whatItDoes}
  - **Why picked:** ${ins.whyPicked}
  - **Pattern/Algorithm:** ${ins.algorithm}
  - **Alternatives:** ${ins.alternatives}`);
  return [`### File Insights \u2014 \`${label}\` (${tag2})`, ...blocks.length ? blocks : ["No source files found in this directory."]].join("\n\n");
}

// src/ui/controllers/slashPulseCommands.ts
init_workspaceRoot();
async function handlePulseSlash(kind, host, arg) {
  const root = getActiveWorkspaceRootPath();
  if (!root) {
    host.post({ type: "error", message: "Open a workspace folder before running this command." });
    return;
  }
  const target = resolvePulseTargetDir(arg, root);
  if (!target.ok) {
    host.post({ type: "error", message: target.error });
    return;
  }
  const label = kind === "insights" ? "insights" : kind === "quiz" ? "quiz" : "facts";
  host.post({ type: "agentStatus", status: `Generating ${label} for ${target.label}...`, phase: "PULSE" });
  try {
    const client = host.getLlmClient?.();
    const pack = await generatePulsePackForDir({
      client,
      modelId: client && host.selectedModelId ? host.selectedModelId : void 0,
      targetDir: target.dir,
      label: target.label,
      kind
    });
    host.post({ type: "loadingGamePack", pack });
    host.post({ type: "info", message: formatPulseMarkdown(kind, target.label, pack) });
  } catch (err) {
    host.post({ type: "error", message: `Failed to generate ${label}: ${err instanceof Error ? err.message : String(err)}` });
  } finally {
    host.post({ type: "agentStatus", status: "", phase: "" });
  }
}
async function handleInsightsSlash(host, arg) {
  await handlePulseSlash("insights", host, arg);
}
async function handleQuizSlash(host, arg) {
  await handlePulseSlash("quiz", host, arg);
}
async function handleFactsSlash(host, arg) {
  await handlePulseSlash("facts", host, arg);
}

// src/ui/controllers/slashQualityCommands.ts
init_fileLimitGuard();

// src/engine/quality/qualityCheck.ts
var fs57 = __toESM(require("node:fs"));
var path54 = __toESM(require("node:path"));

// src/engine/quality/qualityTarget.ts
var fs56 = __toESM(require("node:fs"));
var path53 = __toESM(require("node:path"));
var DEFAULT_QUALITY_CHECKS = [
  "Cognitive load: identify confusing code, dense expressions, deep nesting, or unclear naming.",
  "Separation of concerns: flag mixed I/O, parsing, business logic, or error mapping in the same function or module.",
  "SOLID and design principles: flag concrete violations of single responsibility, dependency boundaries, or open/closed design."
];
var SKIP_DIRS2 = /* @__PURE__ */ new Set(["node_modules", ".git", "dist", "out", "build", "target", ".studio_companion", ".venv", "venv", "__pycache__"]);
var CODE_EXTS3 = /* @__PURE__ */ new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".py", ".rs", ".go", ".java", ".c", ".cpp", ".cs"]);
function collectFiles(root, dir, out, limit = 100) {
  if (out.length >= limit) return;
  let entries;
  try {
    entries = fs56.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (out.length >= limit) break;
    const full = path53.join(dir, e.name);
    if (e.isDirectory()) {
      if (!e.name.startsWith(".") && !SKIP_DIRS2.has(e.name)) collectFiles(root, full, out, limit);
    } else if (e.isFile() && CODE_EXTS3.has(path53.extname(e.name).toLowerCase())) {
      out.push({ absPath: full, relPath: path53.relative(root, full).replace(/\\/g, "/") });
    }
  }
}
function resolveQualityTargets(rawArg, workspaceRoot, activeFilePath) {
  const trimmed = rawArg.trim().replace(/^["']|["']$/g, "");
  if (!trimmed) {
    if (!activeFilePath || !fs56.existsSync(activeFilePath)) {
      return { ok: false, error: "No active file open. Open a file or pass a file/folder path." };
    }
    const rel = path53.relative(workspaceRoot, activeFilePath).replace(/\\/g, "/");
    const relPath = rel && !rel.startsWith("..") ? rel : path53.basename(activeFilePath);
    return { ok: true, label: relPath, files: [{ absPath: activeFilePath, relPath }] };
  }
  const resolved = path53.isAbsolute(trimmed) ? path53.resolve(trimmed) : path53.resolve(workspaceRoot, trimmed);
  if (!fs56.existsSync(resolved)) return { ok: false, error: `Path not found: ${trimmed}` };
  try {
    const stat = fs56.statSync(resolved);
    const rel = path53.relative(workspaceRoot, resolved).replace(/\\/g, "/");
    const label = rel && !rel.startsWith("..") ? rel : resolved;
    if (stat.isFile()) return { ok: true, label, files: [{ absPath: resolved, relPath: label }] };
    if (!stat.isDirectory()) return { ok: false, error: `Unsupported path type: ${trimmed}` };
    const files = [];
    collectFiles(workspaceRoot, resolved, files);
    if (!files.length) return { ok: false, error: `No source files found in ${label}` };
    return { ok: true, label, files };
  } catch (err) {
    return { ok: false, error: `Cannot inspect path: ${err instanceof Error ? err.message : String(err)}` };
  }
}
function mirroredReportPaths(workspaceRoot, relPath) {
  const safeRel = relPath.replace(/^[\\/]+/, "").replace(/\.\./g, "_");
  const base = path53.join(workspaceRoot, ".studio_companion", "scratch_pad", "quality_reports", safeRel);
  return { jsonPath: `${base}.json`, mdPath: `${base}.md` };
}

// src/engine/quality/qualityCheck.ts
function parseFindings(raw, fallbackCheck) {
  const s = raw.indexOf("{");
  const e = raw.lastIndexOf("}");
  if (s < 0 || e <= s) return [];
  try {
    const parsed = JSON.parse(raw.slice(s, e + 1));
    if (!Array.isArray(parsed.findings)) return [];
    return parsed.findings.filter((item) => Boolean(item && typeof item === "object")).map((item) => ({
      check: String(item.check || fallbackCheck).trim(),
      issue: String(item.issue || "").trim(),
      location: String(item.location || "").trim(),
      suggestion: String(item.suggestion || "").trim()
    })).filter((f) => f.issue.length > 0);
  } catch (err) {
    return [];
  }
}
async function runQualityCheckForFile(opts) {
  const content = await fs57.promises.readFile(opts.target.absPath, "utf8");
  const numbered = content.split(/\r?\n/).map((line, i) => `${i + 1}: ${line}`).join("\n");
  const findings = [];
  const groups = opts.mode === "individual" ? opts.checks.map((c) => [c]) : [opts.checks];
  for (const group of groups) {
    const checksBlock = group.map((c, i) => `${i + 1}. ${c}`).join("\n");
    const prompt = [
      `Review ONLY this single file: ${opts.target.relPath}`,
      "Do NOT reference any other files or functions not present in the code below.",
      `Checks to evaluate:
${checksBlock}`,
      'Return ONLY valid JSON: {"findings":[{"check":"short check name","issue":"concrete problem","location":"line or symbol","suggestion":"specific fix"}]}. If there are no real issues, return {"findings":[]}.',
      `File content:
\`\`\`
${numbered}
\`\`\``
    ].join("\n\n");
    const raw = await opts.client.completeOnce(opts.modelId, [{ role: "user", content: prompt }], void 0, 0.2);
    findings.push(...parseFindings(raw, group[0] || "quality"));
  }
  return { filePath: opts.target.relPath, mode: opts.mode, findings, checkedAt: Date.now() };
}
async function writeMirroredQualityReport(workspaceRoot, report) {
  const paths = mirroredReportPaths(workspaceRoot, report.filePath);
  await fs57.promises.mkdir(path54.dirname(paths.jsonPath), { recursive: true });
  await fs57.promises.writeFile(paths.jsonPath, JSON.stringify(report, null, 2), "utf8");
  const body = report.findings.length ? report.findings.map((f, i) => `${i + 1}. **[${f.check}]** (${f.location || "general"})
   - **Issue:** ${f.issue}
   - **Fix:** ${f.suggestion}`).join("\n\n") : "No issues found.";
  const md = `# Quality Report \u2014 \`${report.filePath}\`

Mode: \`${report.mode}\`

${body}
`;
  await fs57.promises.writeFile(paths.mdPath, md, "utf8");
  return paths;
}
function formatQualitySummaryMarkdown(label, reports) {
  const totalIssues = reports.reduce((sum, r) => sum + r.findings.length, 0);
  const lines = reports.map((r) => {
    if (!r.findings.length) return `- **\`${r.filePath}\`** \u2014 clean (0 issues)`;
    const top = r.findings.slice(0, 2).map((f) => `${f.check}: ${f.issue}`).join("; ");
    return `- **\`${r.filePath}\`** \u2014 ${r.findings.length} issue(s) (${top})`;
  });
  return [
    `### Quality Check \u2014 \`${label}\` (${reports.length} file(s), ${totalIssues} issue(s))`,
    ...lines,
    "Reports saved under `.studio_companion/scratch_pad/quality_reports/` mirroring the source tree."
  ].join("\n");
}

// src/engine/quality/qualityRefactor.ts
var fs58 = __toESM(require("node:fs"));
function extractCodeBlock(raw) {
  const m = raw.match(/```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)```/);
  if (m?.[1]) return m[1];
  const trimmed = raw.trim();
  return trimmed.length > 0 ? `${trimmed}
` : null;
}
async function refactorFileFromReport(opts) {
  if (!opts.report.findings.length) {
    return { filePath: opts.target.relPath, changed: false, snapshot: null };
  }
  const previousContent = await fs58.promises.readFile(opts.target.absPath, "utf8");
  const findingsBlock = opts.report.findings.map((f, i) => `${i + 1}. [${f.check}] (${f.location || "general"}) ${f.issue} -> Fix: ${f.suggestion}`).join("\n");
  const prompt = [
    `Refactor ONLY this single file to resolve the reported issues: ${opts.target.relPath}`,
    "Preserve existing external exports, function signatures, and behavior.",
    `Keep the file under ${opts.maxFileLines} lines and write ZERO comments or docstrings.`,
    `Reported issues:
${findingsBlock}`,
    "Return ONLY the complete refactored file inside a single fenced code block.",
    `Current file:
\`\`\`
${previousContent}
\`\`\``
  ].join("\n\n");
  const raw = await opts.client.completeOnce(opts.modelId, [{ role: "user", content: prompt }], void 0, 0.2);
  const nextContent = extractCodeBlock(raw);
  if (!nextContent || nextContent.trim() === previousContent.trim()) {
    return { filePath: opts.target.relPath, changed: false, snapshot: null };
  }
  const snapshot = { path: opts.target.relPath, existed: true, previousContent };
  await fs58.promises.writeFile(opts.target.absPath, nextContent, "utf8");
  return { filePath: opts.target.relPath, changed: true, snapshot };
}

// src/ui/controllers/slashQualityCommands.ts
init_workspaceRoot();
function readQualityConfig(host) {
  const cfg = host.getQualityConfig?.();
  const checks = Array.isArray(cfg?.checks) && cfg.checks.length > 0 ? cfg.checks : DEFAULT_QUALITY_CHECKS;
  const mode = cfg?.mode === "individual" ? "individual" : "combined";
  return { checks, mode };
}
async function runChecksOnTargets(host, root, files) {
  const client = host.getLlmClient?.();
  if (!client || !host.selectedModelId) {
    host.post({ type: "error", message: "Load and select a model before running quality checks." });
    return null;
  }
  const { checks, mode } = readQualityConfig(host);
  const reports = [];
  for (let i = 0; i < files.length; i++) {
    const target = files[i];
    host.post({ type: "agentStatus", status: `Quality check (${i + 1}/${files.length}): ${target.relPath}`, phase: "QUALITY" });
    const report = await runQualityCheckForFile({ client, modelId: host.selectedModelId, target, checks, mode });
    await writeMirroredQualityReport(root, report);
    reports.push(report);
  }
  return reports;
}
async function handleQualityCheckSlash(host, arg) {
  const root = getActiveWorkspaceRootPath();
  if (!root) {
    host.post({ type: "error", message: "Open a workspace folder first." });
    return;
  }
  const resolved = resolveQualityTargets(arg, root, host.getActiveFilePath?.());
  if (!resolved.ok) {
    host.post({ type: "error", message: resolved.error });
    return;
  }
  try {
    const reports = await runChecksOnTargets(host, root, resolved.files);
    if (!reports) return;
    host.post({ type: "info", message: formatQualitySummaryMarkdown(resolved.label, reports) });
  } catch (err) {
    host.post({ type: "error", message: `Quality check failed: ${err instanceof Error ? err.message : String(err)}` });
  } finally {
    host.post({ type: "agentStatus", status: "", phase: "" });
  }
}
async function handleRefactorSlash(host, arg) {
  const root = getActiveWorkspaceRootPath();
  if (!root) {
    host.post({ type: "error", message: "Open a workspace folder first." });
    return;
  }
  const resolved = resolveQualityTargets(arg, root, host.getActiveFilePath?.());
  if (!resolved.ok) {
    host.post({ type: "error", message: resolved.error });
    return;
  }
  const client = host.getLlmClient?.();
  if (!client || !host.selectedModelId) {
    host.post({ type: "error", message: "Load and select a model first." });
    return;
  }
  try {
    const reports = await runChecksOnTargets(host, root, resolved.files);
    if (!reports) return;
    const snapshots = [];
    const changedFiles = [];
    const maxFileLines = getEffectiveMaxFileLines();
    for (let i = 0; i < resolved.files.length; i++) {
      const target = resolved.files[i];
      host.post({ type: "agentStatus", status: `Refactoring (${i + 1}/${resolved.files.length}): ${target.relPath}`, phase: "REFACTOR" });
      const res = await refactorFileFromReport({ client, modelId: host.selectedModelId, target, report: reports[i], maxFileLines });
      if (res.changed && res.snapshot) {
        snapshots.push(res.snapshot);
        changedFiles.push(res.filePath);
      }
    }
    if (snapshots.length > 0) await host.recordSnapshots?.(`refactor_${Date.now()}`, snapshots);
    host.post({
      type: "info",
      message: changedFiles.length ? `### Refactor \u2014 \`${resolved.label}\`
Refactored ${changedFiles.length} file(s): ${changedFiles.map((f) => `\`${f}\``).join(", ")}. Review green/red diffs in Changed Files.` : `### Refactor \u2014 \`${resolved.label}\`
No changes needed across ${resolved.files.length} file(s).`
    });
    if (!changedFiles.length) return;
    const runner = detectRunnerInDir(root);
    if (!runner.testCommand) return;
    host.post({ type: "agentStatus", status: `Running tests: ${runner.testCommand}`, phase: "VERIFY" });
    const testOut = await runStreamingTerminal(`refactor_test_${Date.now()}`, runner.testCommand, root);
    const failed = /\b(?:fail(?:ed|ing)?|error|exit\s+(?:code\s+)?[1-9])/i.test(testOut) && !/\bexit\s+(?:code\s+)?0\b/i.test(testOut);
    if (failed) {
      host.post({
        type: "warn",
        message: `Tests failed after refactor. Check these changed file(s): ${changedFiles.map((f) => `\`${f}\``).join(", ")}.`
      });
    }
  } catch (err) {
    host.post({ type: "error", message: `Refactor failed: ${err instanceof Error ? err.message : String(err)}` });
  } finally {
    host.post({ type: "agentStatus", status: "", phase: "" });
  }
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
  ["pipeline", handlePipelineSlash],
  ["persona", handlePersonaSlash],
  ["mcp", handleMcpSlash],
  ["skills", handleSkillsSlash],
  ["prompts", handlePromptsSlash],
  ["insights", handleInsightsSlash],
  ["quiz", handleQuizSlash],
  ["facts", handleFactsSlash],
  ["quality_check", handleQualityCheckSlash],
  ["refactor", handleRefactorSlash],
  ["refresh_personas", handleRefreshPersonasSlash],
  ["ruleset", handleRulesetSlash],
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
var fs59 = __toESM(require("fs"));
var path55 = __toESM(require("path"));
init_workspaceRoot();

// src/engine/modes/harness/harnessTickets.ts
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
    } catch (err) {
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

// src/engine/modes/harness/harnessPad.ts
var HARNESS_REL = [".studio_companion", "scratch_pad", "harness"];
function getHarnessDirPath() {
  const root = getActiveWorkspaceRootPath();
  return root ? path55.join(root, ...HARNESS_REL) : null;
}
async function ensureHarnessDir() {
  const dir = getHarnessDirPath();
  if (!dir) throw new Error("Open a workspace folder to use Harness Mode.");
  await fs59.promises.mkdir(dir, { recursive: true });
  return dir;
}
async function writeHarnessFile(file, content) {
  const dir = await ensureHarnessDir();
  await fs59.promises.writeFile(path55.join(dir, file), content.trim() + "\n", "utf8");
}
async function readHarnessFile(file) {
  const dir = getHarnessDirPath();
  if (!dir) return "";
  const full = path55.join(dir, file);
  try {
    return fs59.existsSync(full) ? await fs59.promises.readFile(full, "utf8") : "";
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
  const full = path55.join(dir, "checkpoint.json");
  try {
    if (!fs59.existsSync(full)) return null;
    const parsed = JSON.parse(await fs59.promises.readFile(full, "utf8"));
    return parsed?.requestText && parsed?.stage ? parsed : null;
  } catch {
    return null;
  }
}
async function writeHarnessCheckpoint(cp) {
  const dir = await ensureHarnessDir();
  await fs59.promises.writeFile(path55.join(dir, "checkpoint.json"), JSON.stringify(cp, null, 2) + "\n", "utf8");
}
function isContinueCommand(text) {
  return /^(?:\/continue|continue|resume|proceed|keep\s+going|pick\s+up|carry\s+on)(?:\s+(?:please|from\s+where.*|harness|pipeline|task|it))?[!.]*$/i.test(text.trim());
}
async function clearHarnessFiles() {
  const dir = getHarnessDirPath();
  if (!dir || !fs59.existsSync(dir)) return;
  const files = ["00_request.md", "01_prd.md", "02_qa_plan.md", "03_architecture.md", "03_contracts.md", "03_segments.md", "04_dev_receipts.md", "05_qa_report.md", "checkpoint.json"];
  for (const f of files) {
    try {
      await fs59.promises.unlink(path55.join(dir, f));
    } catch {
      continue;
    }
  }
}

// src/pipelines/pipelineRunner.ts
init_scratchpad();

// src/pipelines/pipelineCheckpoint.ts
var fs60 = __toESM(require("fs"));
var path56 = __toESM(require("path"));
async function readPipelineCheckpoint() {
  const dir = getPipelinesDirPath();
  if (!dir) return null;
  const filePath = path56.join(dir, ".checkpoint.json");
  try {
    if (!fs60.existsSync(filePath)) return null;
    return JSON.parse(await fs60.promises.readFile(filePath, "utf8"));
  } catch {
    return null;
  }
}
async function writePipelineCheckpoint(cp) {
  const dir = getPipelinesDirPath();
  if (!dir) return;
  await fs60.promises.mkdir(dir, { recursive: true });
  await fs60.promises.writeFile(path56.join(dir, ".checkpoint.json"), JSON.stringify(cp, null, 2) + "\n", "utf8");
}

// src/pipelines/pipelineStageRunner.ts
init_contextConfigTypes();
init_runtimeHost();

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

// src/pipelines/pipelineStageRunner.ts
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
function findStageByState(p, state) {
  return p.stages.findIndex((s) => (s.state || s.id.toUpperCase()) === state);
}
function hasStageFailure(output) {
  const t = output.trim();
  return Boolean(t && /\b(fail|failed|error|assertionerror|blocked by)\b/i.test(t) && !/\b0 failed\b/i.test(t));
}
async function executePipelineStage(host, pipeline, stage, stageIdx, retries, requestText, prevOutput, gateFeedback) {
  const persona = await buildStagePersona(stage);
  const stageMode = stage.sandbox?.readOnly ? "readonly" : "manual";
  const stageModel = persona?.model || (stage.modelTier === "fast" && host.fastModelId ? host.fastModelId : host.modelId);
  const stateName = stage.state || stage.id.toUpperCase();
  const phaseLabel = `${pipeline.name} \xB7 ${stateName}`;
  const batchInterval = resolveClampedInt(null, getRuntimeHost().getSetting("streamBatchIntervalMs"), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250);
  const batcher = createStreamBatcher(host.post, batchInterval);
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
  try {
    await runAgentLoop(host.client, host.diffProvider, stageModel, stageMode, history, host.signal, callbacks, "standard", persona, { maxStepsOverride: stage.sandbox?.maxSteps });
  } finally {
    batcher.dispose();
  }
  return lastText;
}

// src/pipelines/pipelineRunner.ts
function resolveStateTransition(pipeline, stateName, failed, visits) {
  const tr = pipeline.stateMachine?.transitions?.[stateName];
  const target = failed ? tr?.onFailure : tr?.onSuccess;
  if (target === "DONE") return { done: true };
  if (!target) return {};
  if (tr?.maxVisits && (visits.get(target) ?? 0) >= tr.maxVisits) return {};
  const nextIdx = findStageByState(pipeline, target);
  return nextIdx >= 0 ? { nextIdx } : {};
}
async function runCustomPipeline(host, pipeline, rawInput) {
  const existing = await readPipelineCheckpoint();
  const resuming = isContinueCommand(rawInput) && Boolean(existing && !existing.done && existing.pipelineId === pipeline.id);
  if (isContinueCommand(rawInput) && !resuming) {
    host.post({ type: "info", message: `No unfinished checkpoint for pipeline "${pipeline.name}". Send a task prompt to start it.` });
    return;
  }
  const requestText = resuming && existing ? existing.requestText : rawInput;
  const initIdx = pipeline.stateMachine?.initialState ? Math.max(0, findStageByState(pipeline, pipeline.stateMachine.initialState)) : 0;
  const state = {
    stageIdx: resuming && existing ? existing.stageIdx : initIdx,
    prevOutput: resuming && existing ? existing.prevOutput : "",
    retries: 0,
    gateFeedback: ""
  };
  const visits = /* @__PURE__ */ new Map();
  if (resuming) host.post({ type: "info", message: `Resuming **${pipeline.name}** from stage ${state.stageIdx + 1}/${pipeline.stages.length} (${pipeline.stages[state.stageIdx]?.name}).` });
  while (state.stageIdx < pipeline.stages.length && !host.signal.aborted) {
    const stage = pipeline.stages[state.stageIdx];
    const stateName = stage.state || stage.id.toUpperCase();
    visits.set(stateName, (visits.get(stateName) ?? 0) + 1);
    await writePipelineCheckpoint({ pipelineId: pipeline.id, requestText, stageIdx: state.stageIdx, prevOutput: state.prevOutput, done: false, updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
    const feedback = state.gateFeedback;
    state.gateFeedback = "";
    const lastText = await executePipelineStage(host, pipeline, stage, state.stageIdx, state.retries, requestText, state.prevOutput, feedback);
    if (host.signal.aborted) return;
    const failed = hasStageFailure(lastText);
    const transition = resolveStateTransition(pipeline, stateName, failed, visits);
    if (transition.done) {
      state.prevOutput = lastText;
      break;
    }
    if (transition.nextIdx !== void 0) {
      state.prevOutput = lastText;
      state.retries = 0;
      state.stageIdx = transition.nextIdx;
      continue;
    }
    const maxRetries = stage.maxRetries ?? 1;
    if (failed && stage.onFailure === "retry" && state.retries < maxRetries) {
      state.retries++;
      host.post({ type: "info", message: `Retrying stage "${stage.name}" (${state.retries}/${maxRetries})...` });
      continue;
    }
    if (failed && stage.onFailure === "loop_prev" && state.stageIdx > 0 && state.retries < maxRetries) {
      state.retries++;
      state.prevOutput = lastText;
      host.post({ type: "info", message: `Looping back from "${stage.name}" to "${pipeline.stages[state.stageIdx - 1].name}" (${state.retries}/${maxRetries})...` });
      state.stageIdx--;
      continue;
    }
    state.retries = 0;
    if (stage.gate === "approval") {
      const gate = await host.requestGateApproval(`${pipeline.name} \xB7 Approve "${stage.name}"`, `Approve output from stage "${stage.name}" to continue?`, lastText.slice(0, 1200));
      if (!gate.approved) {
        if (gate.feedback) {
          state.gateFeedback = gate.feedback;
          continue;
        }
        host.post({ type: "info", message: `Pipeline "${pipeline.name}" paused at "${stage.name}". Say **continue** to resume.` });
        return;
      }
    }
    state.prevOutput = lastText;
    state.stageIdx++;
  }
  await writePipelineCheckpoint({ pipelineId: pipeline.id, requestText, stageIdx: pipeline.stages.length, prevOutput: state.prevOutput, done: true, updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
  await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
  void appendWorkLog({ phase: "PIPELINE", action: `Completed pipeline "${pipeline.name}" (${pipeline.stages.length} stage(s)).`, detail: `Pipeline ID: ${pipeline.id} \xB7 Outcome: Done` });
  host.post({ type: "info", message: `Pipeline "${pipeline.name}" finished (${pipeline.stages.length} stage(s)).` });
}

// src/engine/modes/auto/taskLedger.ts
init_runtimeHost();
var fs61 = __toESM(require("fs"));
var path57 = __toESM(require("path"));
function getLedgerPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path57.join(root, ".studio_companion", "scratch_pad", "auto_ledger.json") : null;
}
async function readAutoLedger() {
  const p = getLedgerPath();
  if (!p || !fs61.existsSync(p)) return null;
  try {
    const raw = await fs61.promises.readFile(p, "utf8");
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
  await fs61.promises.mkdir(path57.dirname(p), { recursive: true });
  await fs61.promises.writeFile(p, JSON.stringify(ledger, null, 2), "utf8");
}
async function clearAutoLedger() {
  const p = getLedgerPath();
  if (!p || !fs61.existsSync(p)) return;
  await fs61.promises.unlink(p).catch(() => void 0);
}
function reconcileLedgerWithDisk(ledger, root) {
  const completed = new Set(ledger.completedFiles);
  for (const step of ledger.steps) {
    if (step.action === "create" && step.targetPath) {
      const full = path57.join(root, step.targetPath);
      if (fs61.existsSync(full) && fs61.statSync(full).size > 0) {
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
  const pending2 = ledger.steps.filter((s) => s.status !== "done");
  const lines = [
    `=== TASK STATE (${ledger.phase}) ===`,
    `Goal: ${ledger.goal}`,
    `Completed (${done.length}/${ledger.steps.length}): ${done.length ? done.map((s) => s.title).join(" | ") : "none yet"}`,
    `Files on disk from this task: ${ledger.completedFiles.length ? ledger.completedFiles.join(", ") : "none yet"}`,
    `Remaining (${pending2.length}): ${pending2.map((s) => s.id === currentStepId ? `[NOW] ${s.title}` : s.title).join(" | ") || "none"}`
  ];
  if (ledger.testCommand) lines.push(`Test Command: ${ledger.testCommand}`);
  if (ledger.lastVerifyOutput) lines.push(`Last Verify Output:
${ledger.lastVerifyOutput.slice(0, 1200)}`);
  return lines.join("\n");
}

// src/engine/modes/probe/probeLedger.ts
var fs62 = __toESM(require("fs"));
var path58 = __toESM(require("path"));
init_runtimeHost();
function getProbeLedgerPath() {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path58.join(root, ".studio_companion", "scratch_pad", "probe_ledger.json") : null;
}
async function readProbeLedger() {
  const p = getProbeLedgerPath();
  if (!p || !fs62.existsSync(p)) return null;
  try {
    return JSON.parse(await fs62.promises.readFile(p, "utf8"));
  } catch {
    return null;
  }
}
async function writeProbeLedger(ledger) {
  const p = getProbeLedgerPath();
  if (!p) return;
  ledger.updatedAt = Date.now();
  await fs62.promises.mkdir(path58.dirname(p), { recursive: true });
  await fs62.promises.writeFile(p, JSON.stringify(ledger, null, 2), "utf8");
}
async function clearProbeLedger() {
  const p = getProbeLedgerPath();
  if (!p || !fs62.existsSync(p)) return;
  try {
    await fs62.promises.unlink(p);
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
  async clearCheckpoint(kind) {
    if (kind === "harness") await clearHarnessFiles();
    else if (kind === "auto") await clearAutoLedger();
    else if (kind === "probe") await clearProbeLedger();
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

// src/ui/controllers/contextViewer.ts
var vscode18 = __toESM(require("vscode"));
init_types();
init_context();
function formatContextInspectorMarkdown(input) {
  const sysText = getMessageTextContent(buildSystemPrompt(input.mode, input.methodology).content);
  const sysTokens = estimateTextTokens(sysText);
  const histTokens = estimateHistoryTokens(input.history);
  const estimated = sysTokens + histTokens + input.attachmentTokens;
  const total = input.lastPromptTokens !== null ? Math.max(input.lastPromptTokens, estimated) : estimated;
  const pct = input.maxTokens > 0 ? Math.round(total / input.maxTokens * 100) : 0;
  const lines = [
    "# Context Window Inspector",
    "",
    "| Metric | Value |",
    "| --- | --- |",
    `| Model | \`${input.modelId || "none"}\` |`,
    `| Mode / Methodology | \`${input.mode}\` / \`${input.methodology}\` |`,
    `| Used / Limit | ${total} / ${input.maxTokens} tokens (${pct}%) |`,
    `| System Prompt | ~${sysTokens} tokens |`,
    `| Conversation History | ~${histTokens} tokens (${input.history.length} messages) |`,
    `| Attachments | ~${input.attachmentTokens} tokens |`,
    `| Last Provider Prompt Tokens | ${input.lastPromptTokens ?? "n/a"} |`,
    "",
    `## System Prompt (~${sysTokens} tokens)`,
    "",
    "```markdown",
    sysText.trim(),
    "```",
    "",
    `## Messages (${input.history.length})`,
    ""
  ];
  if (input.history.length === 0) {
    lines.push("_No messages in history yet._");
  } else {
    input.history.forEach((msg, idx) => {
      const body = getMessageTextContent(msg.content);
      const tok = estimateTextTokens(body);
      const calls = msg.tool_calls?.map((tc) => tc.function?.name).filter(Boolean).join(", ");
      const meta = calls ? ` \xB7 tools: ${calls}` : "";
      lines.push(`### ${idx + 1}. ${msg.role.toUpperCase()} (~${tok} tokens${meta})`, "");
      if (body.trim()) lines.push("```text", body.trim(), "```", "");
      else lines.push("_Empty text content._", "");
    });
  }
  return lines.join("\n");
}
async function openContextInspectorDocument(input) {
  const content = formatContextInspectorMarkdown(input);
  const doc = await vscode18.workspace.openTextDocument({ language: "markdown", content });
  await vscode18.window.showTextDocument(doc, { preview: true });
}

// src/ui/controllers/providerHosts.ts
init_logger();
init_scratchpad();

// src/ui/runners/expressRunner.ts
var vscode19 = __toESM(require("vscode"));
init_contextConfigTypes();

// src/engine/modes/express/express.ts
init_scratchpad();

// src/engine/modes/express/expressWorker.ts
init_scratchpad();
async function buildExpressWorkerPrompt(task, totalTasks, attempt, userGuidance) {
  const goal = await readScratchFile("goal.md");
  const userCtx = await readScratchFile("user_given_context.md");
  const problemsSlice = attempt > 1 || userGuidance ? await getRecentProblemsSlice(1400) : "";
  return [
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
=== CURRENT TASK (${task.index + 1}/${totalTasks}) ===
${task.title}`,
    problemsSlice ? `
=== RECENT PROBLEMS & FIXES ===
${problemsSlice}` : "",
    userGuidance ? `
=== USER GUIDANCE FOR RETRY ===
${userGuidance}` : ""
  ].filter(Boolean).join("\n");
}
async function executeExpressAttempt(opts) {
  const { task, totalTasks, attempt, userGuidance, callbacks } = opts;
  const workerPrompt = await buildExpressWorkerPrompt(task, totalTasks, attempt, userGuidance);
  await runAgentLoop(
    opts.client,
    opts.diffProvider,
    opts.modelId,
    "auto",
    [{ role: "user", content: workerPrompt }],
    opts.signal,
    {
      onStatus: (s) => callbacks.onStatus(s, `TASK ${task.index + 1}/${totalTasks}`),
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
    opts.methodology,
    opts.persona
  );
  await markHandoffTaskDone(task.index, `Done on attempt ${attempt}`);
  let committed = false;
  if (opts.branchName) {
    committed = await commitExpressHandoff(`chore(express): step ${task.index + 1}/${totalTasks} - ${task.title.slice(0, 60)}`);
  }
  if (attempt > 1) {
    await updateLastProblemSolution(userGuidance ? `Resolved with user guidance: ${userGuidance}` : `Resolved on retry attempt ${attempt}`);
  }
  return committed;
}

// src/engine/modes/express/expressPlanner.ts
init_ruleset();
init_fileLimitGuard();
init_scratchpad();
init_context();
init_methodology();

// src/engine/modes/express/expressPlanRefiner.ts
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

// src/engine/modes/express/expressPlanRefiner.ts
async function writeExpressPlanScratchpad(parsed, discoveryContext) {
  const handoffMd = [
    "# Express Handoff Plan",
    "",
    "## What You Will Be Able To Do",
    parsed.user_outcome,
    "",
    "## Modular Tasks",
    ...parsed.tasks.map((t) => `- [ ] ${t}`),
    ""
  ].join("\n");
  await writeScratchFile("goal.md", parsed.goal_md);
  await writeScratchFile("user_given_context.md", discoveryContext ? `${discoveryContext.trim()}

${parsed.user_given_context_md}` : parsed.user_given_context_md);
  await writeScratchFile("handoff.md", handoffMd);
  await writeScratchFile("extracted_entities.md", parsed.extracted_entities_md);
  await writeScratchFile("relations.md", parsed.relations_md);
  await writeScratchFile("problem_faced.md", "# Problems Faced & Solutions\n");
  return handoffMd;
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

// src/engine/modes/express/expressPlanner.ts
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
        "One-Feature Rule: Scope the plan to ONE cohesive task or feature slice (keeping directly related setup and cohesive parts together)\u2014never bundle unrelated features into one plan; if multiple unrelated features were asked, plan ONLY the first one and note deferred items in user_outcome.",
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
  const handoffMd = await writeExpressPlanScratchpad(parsed, discoveryContext);
  return { canProceed: true, userOutcome: parsed.user_outcome, methodology, assumptions: parsed.assumptions, tasks: parseHandoffTasks(handoffMd) };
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
  if (branchName) callbacks.onStatus(`Created Express git branch: ${branchName}`, "GIT");
  while (!signal.aborted) {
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
      try {
        const committed = await executeExpressAttempt({ client, diffProvider, modelId, signal, callbacks, methodology, persona, task: nextTask, totalTasks, attempt, userGuidance, branchName });
        if (committed) commitCount++;
        taskSucceeded = true;
        completedCount++;
        await new Promise((r) => setTimeout(r, 250));
      } catch (err) {
        if (signal.aborted) return { completed: completedCount, total: totalTasks, stoppedEarly: true, branchName, commitCount };
        const errMsg = err instanceof Error ? err.message : String(err);
        await appendProblemFaced({ taskTitle: nextTask.title, attempt, problem: errMsg });
        if (attempt < 3) continue;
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
  return { completed: completedCount, total: totalTasks, stoppedEarly: signal.aborted, branchName, commitCount };
}

// src/ui/runners/expressRunner.ts
init_scratchpad();
init_logger();

// src/ui/runners/expressCompletion.ts
init_scratchpad();
async function finalizeExpressExecution(host, summary, signal) {
  const doneMsg = summary.stoppedEarly ? `Express paused (${summary.completed}/${summary.total} tasks completed).` : `Express complete (${summary.completed}/${summary.total} tasks finished).`;
  host.post({ type: "agentStatus", status: "Summarizing completed work...", phase: "SUMMARY" });
  const touchedFiles = host.getTouchedFiles();
  const finalSummary = await summarizeExpressCompletion(host.client, host.selectedModelId, touchedFiles, signal);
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
  const batcher = createStreamBatcher(host.post, resolveClampedInt(null, vscode19.workspace.getConfiguration("studioCompanion").get("streamBatchIntervalMs"), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250));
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
    await finalizeExpressExecution(host, summary, ac.signal);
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

// src/ui/controllers/ttsController.ts
var vscode20 = __toESM(require("vscode"));
init_logger();

// src/infra/voice/kokoroTts.ts
init_logger();

// src/infra/voice/kokoroOnnxWorker.ts
var import_node_child_process = require("node:child_process");
var fs63 = __toESM(require("node:fs"));
var os7 = __toESM(require("node:os"));
var path59 = __toESM(require("node:path"));
init_logger();
var WORKER_SCRIPT = [
  "import sys, json, soundfile as sf",
  "from kokoro_onnx import Kokoro",
  "k = Kokoro(sys.argv[1], sys.argv[2])",
  'sys.stdout.write(json.dumps({"ready": True}) + "\\n"); sys.stdout.flush()',
  "for line in sys.stdin:",
  "  req = json.loads(line)",
  "  try:",
  '    a, sr = k.create(req["text"], voice=req["voice"], speed=float(req["speed"]), lang="en-us")',
  '    sf.write(req["out"], a, sr)',
  '    sys.stdout.write(json.dumps({"id": req["id"], "ok": True}) + "\\n")',
  "  except Exception as e:",
  '    sys.stdout.write(json.dumps({"id": req["id"], "ok": False, "err": str(e)}) + "\\n")',
  "  sys.stdout.flush()"
].join("\n");
var worker = null;
var workerKey = "";
var stdoutBuf = "";
var seq = 0;
var workerReady = false;
var pending = /* @__PURE__ */ new Map();
function rmSafe(f) {
  try {
    fs63.rmSync(f, { force: true });
  } catch (e) {
  }
}
function failAll(msg) {
  for (const job of pending.values()) {
    clearTimeout(job.timer);
    rmSafe(job.outFile);
    job.reject(new Error(msg));
  }
  pending.clear();
}
function handleLine(line) {
  if (!line.trim()) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    logInfo("TTS:ONNX", `stdout: ${line}`);
    return;
  }
  if (msg.ready) {
    workerReady = true;
    logInfo("TTS:ONNX", "warm worker ready");
    return;
  }
  const id = Number(msg.id);
  const job = pending.get(id);
  if (!job) return;
  pending.delete(id);
  clearTimeout(job.timer);
  if (!msg.ok) {
    rmSafe(job.outFile);
    job.reject(new Error(String(msg.err || "kokoro-onnx synthesis failed")));
    return;
  }
  try {
    const data = fs63.readFileSync(job.outFile);
    logInfo("TTS:ONNX", `WAV ready bytes=${data.length}`);
    job.resolve(`data:audio/wav;base64,${data.toString("base64")}`);
  } catch (err) {
    job.reject(err instanceof Error ? err : new Error(String(err)));
  } finally {
    rmSafe(job.outFile);
  }
}
function ensureWorker(py, modelPath, voicesPath) {
  const key = `${py}|${modelPath}|${voicesPath}`;
  if (worker && !worker.killed && workerKey === key) return worker;
  if (worker) {
    worker.kill();
    worker = null;
  }
  workerKey = key;
  workerReady = false;
  stdoutBuf = "";
  logInfo("TTS:ONNX", `starting warm worker py=${py} model=${modelPath}`);
  const proc = (0, import_node_child_process.spawn)(py, ["-u", "-c", WORKER_SCRIPT, modelPath, voicesPath], { stdio: ["pipe", "pipe", "pipe"] });
  proc.stdout.on("data", (chunk) => {
    stdoutBuf += chunk.toString();
    const lines = stdoutBuf.split("\n");
    stdoutBuf = lines.pop() ?? "";
    for (const ln of lines) handleLine(ln);
  });
  proc.stderr.on("data", (chunk) => {
    const txt = chunk.toString().trim();
    if (txt) logError("TTS:ONNX", `stderr: ${txt}`);
  });
  proc.on("exit", (code) => {
    logInfo("TTS:ONNX", `worker exited code=${code}`);
    if (worker === proc) {
      worker = null;
      workerReady = false;
    }
    failAll(`kokoro-onnx worker exited (code ${code})`);
  });
  proc.on("error", (err) => {
    logError("TTS:ONNX", `spawn error: ${err.message}`);
    if (worker === proc) {
      worker = null;
      workerReady = false;
    }
    failAll(err.message);
  });
  worker = proc;
  return proc;
}
function synthOnnxWarm(text, opts) {
  if (!opts.modelPath || !opts.voicesPath) return Promise.reject(new Error("Set studioCompanion.ttsModelPath and ttsVoicesPath for kokoro-onnx."));
  const proc = ensureWorker(opts.pythonPath || "python3", opts.modelPath, opts.voicesPath);
  const id = ++seq;
  const outFile = path59.join(os7.tmpdir(), `sc_kokoro_${Date.now()}_${id}.wav`);
  const timeoutMs = workerReady ? 45e3 : 9e4;
  return new Promise((resolve9, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      rmSafe(outFile);
      reject(new Error(`kokoro-onnx timed out after ${timeoutMs / 1e3}s`));
    }, timeoutMs);
    pending.set(id, { resolve: resolve9, reject, outFile, timer });
    proc.stdin.write(`${JSON.stringify({ id, text, voice: opts.voice, speed: opts.speed, out: outFile })}
`);
  });
}

// src/infra/voice/markdownAst.ts
var FENCE_RE = /^\s{0,3}(`{3,}|~{3,})\s*([^\s`]*)/;
var HEADING_RE = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*$/;
var BREAK_RE = /^\s{0,3}(?:(\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/;
var QUOTE_RE = /^\s{0,3}>\s?(.*)$/;
var LIST_RE = /^\s*(?:[-*+•]|\d+[.)])\s+(.+)$/;
var TABLE_SEP_RE = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;
function isBlockStart(line, nextLine) {
  return FENCE_RE.test(line) || HEADING_RE.test(line) || BREAK_RE.test(line) || QUOTE_RE.test(line) || LIST_RE.test(line) || line.includes("|") && TABLE_SEP_RE.test(nextLine);
}
function findClosing(input, start, delim) {
  for (let idx = start; idx < input.length; ) {
    const found = input.indexOf(delim, idx);
    if (found === -1) return -1;
    if (input[found - 1] !== "\\") return found;
    idx = found + delim.length;
  }
  return -1;
}
function parseInlines(input) {
  const nodes = [];
  let buf = "";
  let i = 0;
  const flush = () => {
    if (buf) {
      nodes.push({ type: "text", value: buf });
      buf = "";
    }
  };
  while (i < input.length) {
    const rest = input.slice(i);
    if (rest[0] === "`") {
      const tickLen = rest.match(/^`+/)[0].length;
      const delim2 = "`".repeat(tickLen);
      const end = input.indexOf(delim2, i + tickLen);
      if (end !== -1) {
        flush();
        nodes.push({ type: "code_span", value: input.slice(i + tickLen, end).trim() });
        i = end + tickLen;
        continue;
      }
    }
    const skip = rest.match(/^https?:\/\/[^\s)>,]+/) || rest.match(/^<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^>]*)?\/?>/);
    if (skip) {
      flush();
      i += skip[0].length;
      continue;
    }
    const img = rest.startsWith("![") ? rest.match(/^!\[([^\]]*)\]\([^)]*\)/) : null;
    if (img) {
      flush();
      if (img[1].trim()) nodes.push({ type: "image", alt: img[1].trim() });
      i += img[0].length;
      continue;
    }
    const link = rest[0] === "[" ? rest.match(/^\[([^\]]+)\]\([^)]*\)/) : null;
    if (link) {
      flush();
      nodes.push({ type: "link", children: parseInlines(link[1]) });
      i += link[0].length;
      continue;
    }
    const delim = rest.startsWith("**") ? "**" : rest.startsWith("__") ? "__" : rest.startsWith("~~") ? "~~" : rest[0] === "*" || rest[0] === "_" && !/[A-Za-z0-9]/.test(input[i - 1] || "") ? rest[0] : "";
    if (delim) {
      const end = findClosing(input, i + delim.length, delim);
      if (end > i + delim.length && (delim !== "_" || !/[A-Za-z0-9]/.test(input[end + 1] || ""))) {
        flush();
        nodes.push({ type: "emphasis", children: parseInlines(input.slice(i + delim.length, end)) });
        i = end + delim.length;
        continue;
      }
    }
    if (input[i] === "\\" && i + 1 < input.length) {
      buf += input[i + 1];
      i += 2;
      continue;
    }
    buf += input[i++];
  }
  flush();
  return nodes;
}
function parseMarkdown(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const fence = line.match(FENCE_RE);
    if (fence) {
      const marker = fence[1][0].repeat(fence[1].length);
      const body = [];
      for (i += 1; i < lines.length && !lines[i].trimStart().startsWith(marker); i++) body.push(lines[i]);
      if (i < lines.length) i += 1;
      blocks.push({ type: "fenced_code", lang: fence[2] || "", value: body.join("\n") });
      continue;
    }
    if (BREAK_RE.test(line)) {
      blocks.push({ type: "thematic_break" });
      i += 1;
      continue;
    }
    const head = line.match(HEADING_RE);
    if (head) {
      blocks.push({ type: "heading", depth: head[1].length, children: parseInlines(head[2]) });
      i += 1;
      continue;
    }
    if (line.includes("|") && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1])) {
      for (i += 2; i < lines.length && lines[i].trim() && lines[i].includes("|"); i++) ;
      blocks.push({ type: "table" });
      continue;
    }
    if (QUOTE_RE.test(line)) {
      const quoted = [];
      while (i < lines.length) {
        const q = lines[i].match(QUOTE_RE);
        if (!q) break;
        quoted.push(q[1]);
        i += 1;
      }
      blocks.push({ type: "blockquote", children: parseMarkdown(quoted.join("\n")) });
      continue;
    }
    const item = line.match(LIST_RE);
    if (item) {
      blocks.push({ type: "list_item", children: parseInlines(item[1]) });
      i += 1;
      continue;
    }
    const para = [line.trim()];
    for (i += 1; i < lines.length && lines[i].trim() && !isBlockStart(lines[i], lines[i + 1] || ""); i++) para.push(lines[i].trim());
    blocks.push({ type: "paragraph", children: parseInlines(para.join(" ")) });
  }
  return blocks;
}

// src/infra/voice/speechNormalizer.ts
var ABBREV_MAP = [
  [/\be\.g\.,?/gi, "for example,"],
  [/\bi\.e\.,?/gi, "that is,"],
  [/\betc\.(?=\s|$|[),;])/gi, "and so on"],
  [/\bvs\.(?=\s|$)/gi, "versus"],
  [/\bw\/o\b/gi, "without"],
  [/\bw\/(?=\s|[a-z])/gi, "with "],
  [/\bapprox\.(?=\s|\d)/gi, "approximately"],
  [/\bcf\.(?=\s)/gi, "compare"],
  [/\bAKA\b/g, "also known as"],
  [/\bFYI\b/g, "for your information"],
  [/\bTL;DR\b/gi, "in short"]
];
var SYMBOL_MAP = [
  [/->|=>|→/g, " to "],
  [/!==|!=/g, " not equal to "],
  [/===|==/g, " equals "],
  [/&&/g, " and "],
  [/\|\|/g, " or "],
  [/\s*&\s*/g, " and "],
  [/\s*\|\s*/g, ", "],
  [/\s*;\s*/g, ". "],
  [/\s+[—–-]{1,2}\s+/g, ", "],
  [/%/g, " percent"],
  [/\s\+\s/g, " plus "],
  [/[\[\]{}<>\\^@]/g, " "],
  [/([A-Za-z0-9])\/([A-Za-z0-9])/g, "$1 or $2"]
];
function cleanTextLeaf(raw) {
  let out = raw.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "");
  for (const [re, rep] of ABBREV_MAP) out = out.replace(re, rep);
  for (const [re, rep] of SYMBOL_MAP) out = out.replace(re, rep);
  return out.replace(/_/g, " ").replace(/:\s+/g, ", ").replace(/:\s*$/g, ". ");
}
function renderInline(nodes) {
  return nodes.map((node) => {
    switch (node.type) {
      case "text":
        return cleanTextLeaf(node.value);
      case "code_span":
        return node.value.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");
      case "image":
        return node.alt;
      case "link":
      case "emphasis":
        return renderInline(node.children);
      default:
        return "";
    }
  }).join("");
}
function renderBlocks(nodes) {
  const parts = [];
  for (const node of nodes) {
    if (node.type === "fenced_code") parts.push("Code snippet shown in chat.");
    else if (node.type === "blockquote") parts.push(...renderBlocks(node.children));
    else if (node.type === "heading" || node.type === "list_item" || node.type === "paragraph") {
      const text = renderInline(node.children).trim();
      if (text) parts.push(/[.!?]$/.test(text) ? text : `${text}.`);
    }
  }
  return parts;
}
function normalizeForSpeech(text) {
  const ast = parseMarkdown(text);
  const out = renderBlocks(ast).join(" ").replace(/\(\s*\)/g, "").replace(/\s*,\s*\./g, ".").replace(/\.{2,}/g, ".").replace(/,\s*,+/g, ",").replace(/\s+([,.!?])/g, "$1").replace(/\s+/g, " ").trim();
  return out.slice(0, 700);
}

// src/infra/voice/kokoroTts.ts
function sanitizeForSpeech(text) {
  return normalizeForSpeech(text);
}
async function synthHttp(text, cfg) {
  const endpoint = `${cfg.baseUrl.replace(/\/+$/, "")}/audio/speech`;
  logInfo("TTS:HTTP", `POST ${endpoint} voice=${cfg.voice} chars=${text.length}`);
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer not-needed" },
    body: JSON.stringify({ model: "kokoro", input: text, voice: cfg.voice, speed: cfg.speed, response_format: "wav" }),
    signal: AbortSignal.timeout(2e4)
  });
  if (!res.ok) throw new Error(`Kokoro HTTP ${res.status} at ${endpoint}`);
  const buf = Buffer.from(await res.arrayBuffer());
  logInfo("TTS:HTTP", `WAV ready bytes=${buf.length}`);
  return `data:audio/wav;base64,${buf.toString("base64")}`;
}
async function synthesizeKokoro(rawText, cfg) {
  const clean = sanitizeForSpeech(rawText);
  if (!clean) return null;
  if (cfg.provider === "kokoro-onnx") return synthOnnxWarm(clean, cfg);
  return synthHttp(clean, cfg);
}

// src/infra/voice/nativeAudioPlayer.ts
var import_node_child_process2 = require("node:child_process");
var fs64 = __toESM(require("node:fs"));
var os8 = __toESM(require("node:os"));
var path60 = __toESM(require("node:path"));
init_logger();
var playQueue = [];
var currentProc = null;
var currentFile = "";
function hasBin(bin) {
  try {
    (0, import_node_child_process2.execFileSync)(process.platform === "win32" ? "where" : "which", [bin], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}
function buildAtempo(speed) {
  const clamped = Math.min(3, Math.max(0.5, Number.isFinite(speed) ? speed : 1));
  return clamped <= 2 ? `atempo=${clamped.toFixed(2)}` : `atempo=2.0,atempo=${(clamped / 2).toFixed(2)}`;
}
function rmSafe2(f) {
  if (!f) return;
  try {
    fs64.rmSync(f, { force: true });
  } catch (e) {
  }
}
function pumpQueue() {
  if (currentProc || playQueue.length === 0) return;
  const item = playQueue.shift();
  currentFile = item.tmp;
  logInfo("TTS:Native", `spawn ${item.cmd} speed=${item.speed} queue=${playQueue.length}`);
  const proc = (0, import_node_child_process2.spawn)(item.cmd, item.args, { stdio: ["ignore", "ignore", "pipe"] });
  currentProc = proc;
  proc.stderr.on("data", (d) => {
    const t = d.toString().trim();
    if (t) logError("TTS:Native", t);
  });
  const done = () => {
    if (currentProc === proc) {
      currentProc = null;
      currentFile = "";
    }
    rmSafe2(item.tmp);
    pumpQueue();
  };
  proc.on("exit", (code) => {
    logInfo("TTS:Native", `${item.cmd} exited code=${code}`);
    done();
  });
  proc.on("error", (err) => {
    logError("TTS:Native", `${item.cmd} error: ${err.message}`);
    done();
  });
}
function stopNativeAudio() {
  while (playQueue.length > 0) rmSafe2(playQueue.shift().tmp);
  if (currentProc) {
    try {
      currentProc.kill();
    } catch (e) {
    }
    currentProc = null;
  }
  rmSafe2(currentFile);
  currentFile = "";
}
function hasNativePlayer() {
  return ["ffplay", "pw-play", "paplay", "aplay", "afplay"].some(hasBin);
}
function playWavNative(dataUrl, speed) {
  const b64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : "";
  if (!b64) return false;
  const tmp = path60.join(os8.tmpdir(), `sc_play_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.wav`);
  let cmd = "";
  let args = [];
  if (hasBin("ffplay")) {
    cmd = "ffplay";
    args = ["-nodisp", "-autoexit", "-loglevel", "error", "-af", buildAtempo(speed), tmp];
  } else if (hasBin("pw-play")) {
    cmd = "pw-play";
    args = [tmp];
  } else if (hasBin("paplay")) {
    cmd = "paplay";
    args = [tmp];
  } else if (hasBin("aplay")) {
    cmd = "aplay";
    args = ["-q", tmp];
  } else if (hasBin("afplay")) {
    cmd = "afplay";
    args = ["-r", String(Math.min(3, Math.max(0.5, speed))), tmp];
  } else return false;
  fs64.writeFileSync(tmp, Buffer.from(b64, "base64"));
  playQueue.push({ tmp, cmd, args, speed });
  pumpQueue();
  return true;
}

// src/ui/controllers/ttsController.ts
var enabled = true;
var speedOverride = null;
var lastWarnAt2 = 0;
var synthChain = Promise.resolve();
var synthEpoch = 0;
function readKokoroConfig() {
  const cfg = vscode20.workspace.getConfiguration("studioCompanion");
  const provider = cfg.get("ttsProvider") || "kokoro-http";
  const speed = speedOverride ?? Number(cfg.get("ttsSpeed") ?? 1);
  return {
    provider: provider === "kokoro-onnx" ? "kokoro-onnx" : "kokoro-http",
    baseUrl: cfg.get("ttsBaseUrl") || "http://localhost:8880/v1",
    voice: cfg.get("ttsVoice") || "af_bella",
    speed: Number.isFinite(speed) ? Math.min(3, Math.max(0.5, speed)) : 1,
    modelPath: cfg.get("ttsModelPath") || "",
    voicesPath: cfg.get("ttsVoicesPath") || "",
    pythonPath: cfg.get("ttsPythonPath") || "python3"
  };
}
function setTtsEnabled(next, post) {
  enabled = next;
  const cfg = readKokoroConfig();
  logInfo("TTS", `toggle enabled=${enabled} provider=${cfg.provider} voice=${cfg.voice} speed=${cfg.speed} model=${cfg.modelPath || "unset"} voices=${cfg.voicesPath || "unset"} py=${cfg.pythonPath}`);
  if (!enabled) {
    synthEpoch += 1;
    stopNativeAudio();
    post({ type: "ttsStop" });
  }
  post({ type: "ttsState", enabled, speed: cfg.speed });
  if (enabled) speakPeerText("Voice enabled.", post);
}
function setTtsSpeed(next, post) {
  speedOverride = Number.isFinite(next) ? Math.min(3, Math.max(0.5, next)) : 1;
  logInfo("TTS", `speed=${speedOverride} enabled=${enabled}`);
  post({ type: "ttsState", enabled, speed: speedOverride });
}
function stopTts(post) {
  synthEpoch += 1;
  stopNativeAudio();
  post({ type: "ttsStop" });
}
function speakPeerText(text, post) {
  if (!enabled || !text.trim()) {
    logInfo("TTS", `skip speak enabled=${enabled} empty=${!text.trim()}`);
    return;
  }
  const cfg = readKokoroConfig();
  const t0 = Date.now();
  const preview = text.replace(/\s+/g, " ").trim().slice(0, 60);
  logInfo("TTS", `speak start provider=${cfg.provider} chars=${text.length} speed=${cfg.speed} preview="${preview}"`);
  const epoch = synthEpoch;
  const useNative = hasNativePlayer();
  synthChain = synthChain.then(() => epoch !== synthEpoch || !enabled ? null : synthesizeKokoro(text, { ...cfg, speed: 1 })).then((dataUrl) => {
    const ms = Date.now() - t0;
    if (!dataUrl || !enabled || epoch !== synthEpoch) {
      logInfo("TTS", `speak dropped ms=${ms} hasAudio=${Boolean(dataUrl)} enabled=${enabled}`);
      return;
    }
    if (useNative && playWavNative(dataUrl, cfg.speed)) {
      logInfo("TTS", `played native ms=${ms} speed=${cfg.speed}`);
      return;
    }
    logInfo("TTS", `posting ttsAudio ms=${ms} dataUrlLen=${dataUrl.length} speed=${cfg.speed}`);
    post({ type: "ttsAudio", dataUrl, speed: cfg.speed });
  }).catch((err) => {
    const msg = err instanceof Error ? err.message : String(err);
    logError("TTS", `speak failed ms=${Date.now() - t0}: ${msg}`);
    const now = Date.now();
    if (now - lastWarnAt2 < 15e3) return;
    lastWarnAt2 = now;
    const hint = cfg.provider === "kokoro-onnx" ? `Check ttsModelPath, ttsVoicesPath, and kokoro-onnx/soundfile in ${cfg.pythonPath}.` : `Start Kokoro-FastAPI on ${cfg.baseUrl} or switch ttsProvider to kokoro-onnx.`;
    post({ type: "warn", message: `Kokoro voice offline (${msg}). ${hint}` });
  });
}

// src/ui/sidebar/messageRouter.ts
var vscode22 = __toESM(require("vscode"));

// src/tools/terminalRunner.ts
var vscode21 = __toESM(require("vscode"));
init_workspaceRoot();
var RUNNER_TERMINAL_NAME = "Studio Companion Runner";
var runnerTerminal;
vscode21.window.onDidCloseTerminal((closed) => {
  if (runnerTerminal && closed === runnerTerminal) {
    runnerTerminal = void 0;
  }
});
function runInSecondaryTerminal(command) {
  const cleaned = command.trim();
  if (!cleaned) return;
  const cwd = getActiveWorkspaceRootPath();
  if (!runnerTerminal) {
    runnerTerminal = vscode21.window.createTerminal({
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
  if (t && !["ready", "listWorkspaceFiles", "listPersonas", "openLogs", "webviewError", "ttsLog"].includes(t)) logInfo("Webview", `action=${t}`);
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
      if (msg.key === "enableLoadingGame" && msg.value === true) void host.refreshLoadingGame();
      break;
    case "refreshLoadingGame":
      await host.refreshLoadingGame(typeof msg.mode === "string" ? msg.mode : void 0, typeof msg.requestId === "number" ? msg.requestId : void 0);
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
      host.resolveEscalation({ action: msg.action, guidance: msg.guidance ? String(msg.guidance) : void 0 });
      break;
    case "compactNow":
      await host.compactNow(String(msg.focus || ""));
      break;
    case "openContextConfig":
      await host.openContextConfig();
      break;
    case "viewContext":
      await host.viewContext();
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
    case "openExternal": {
      const u = String(msg.url || "");
      if (/^https?:\/\//i.test(u)) void vscode22.env.openExternal(vscode22.Uri.parse(u));
      break;
    }
    case "toggleMic":
      await host.toggleMic();
      break;
    case "ttsToggle":
      setTtsEnabled(Boolean(msg.enabled), (m) => host.post(m));
      break;
    case "ttsSpeed":
      setTtsSpeed(Number(msg.speed), (m) => host.post(m));
      break;
    case "ttsStop":
      stopTts((m) => host.post(m));
      break;
    case "ttsLog":
      logInfo("TTS:Webview", `${String(msg.event || "")} ${String(msg.detail || "")}`);
      break;
    case "webviewError":
      host.logWebviewError(String(msg.message || "Unknown webview error"), msg.stack ? String(msg.stack) : void 0);
      break;
  }
}
function showWebviewErrorToast(message) {
  void vscode22.window.showErrorMessage(`Studio Companion UI Error: ${message}`, "Open Logs").then((picked) => {
    if (picked === "Open Logs") showLogs();
  });
}

// src/ui/controllers/providerContext.ts
var vscode25 = __toESM(require("vscode"));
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
      awaitDoubtAnswer: (s) => new Promise((resolve9, reject) => {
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
          resolve9(ans);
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
        const res = await runProjectRead(ctx.client, ctx.modelsCtrl.selectedModelId, (status) => ctx.post({ type: "agentStatus", status, phase: "PROJECT_READ" }));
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
    getLlmClient: () => ctx.client,
    getActiveFilePath: () => vscode25.window.activeTextEditor?.document.uri.fsPath,
    getQualityConfig: () => {
      const cfg = vscode25.workspace.getConfiguration("studioCompanion");
      const raw = cfg.get("qualityChecks");
      const checks = Array.isArray(raw) && raw.length > 0 ? raw.map((c) => String(c).trim()).filter(Boolean) : DEFAULT_QUALITY_CHECKS;
      const mode = cfg.get("qualityCheckMode") === "individual" ? "individual" : "combined";
      return { checks, mode };
    },
    recordSnapshots: (turnId, snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, ctx.getMode()),
    notifyInfo: (msg) => void ctx.notifyUser("info", msg)
  };
}

// src/ui/controllers/routerSessionActions.ts
init_scratchpad();
init_scratchpadLogs();
async function applySelectedSession(ctx, s) {
  ctx.getAbortController()?.abort();
  await restoreSessionScratchFiles(s.scratchPad);
  ctx.setAwaitingExpressPlanConfirm(false);
  ctx.sessionCtrl.applyLoadedSession(s, (m, meth, mod) => {
    ctx.setMode(m);
    ctx.setMethodology(meth);
    if (mod) ctx.modelsCtrl.selectedModelId = mod;
  });
  ctx.post({ type: "initMode", mode: ctx.getMode(), methodology: ctx.getMethodology() });
  ctx.post({
    type: "restoreSession",
    session: { id: ctx.sessionCtrl.currentSessionId, title: s.title, mode: ctx.getMode(), methodology: ctx.getMethodology(), uiMessages: ctx.sessionCtrl.uiMessages }
  });
  if (ctx.modelsCtrl.selectedModelId) {
    ctx.post({ type: "models", models: ctx.modelsCtrl.models, selectedModelId: ctx.modelsCtrl.selectedModelId });
  }
  ctx.sessionCtrl.emitChangedFiles(ctx.getMode());
  ctx.emitContextUsage();
}
function steerActiveTurn(ctx, text) {
  const steer = text.trim();
  if (steer.startsWith("/")) {
    ctx.post({ type: "info", message: `Slash command "${steer.split(/\s+/)[0]}" cannot run mid-turn. Stop the current turn first.` });
    return;
  }
  if (!steer) return;
  ctx.steeringQueue.push(steer);
  ctx.sessionCtrl.uiMessages.push({ type: "user", text: `[Steering] ${steer}` });
  void appendUserQuery("STEERING", steer, ctx.getMode());
  ctx.post({ type: "info", message: `\u26A1 Steering sent to model: "${steer.slice(0, 80)}"` });
  ctx.triggerSteerInterrupt?.();
}
async function clearActiveChat(ctx) {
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
}

// src/ui/controllers/revertTracking.ts
function formatRevertNote(entries) {
  const lines = entries.map((e) => `- ${e.filePath} (${e.existed ? "restored to previous content" : "deleted because it did not exist before"})`);
  return `[System state update: The user reverted ${entries.length} file(s). Current disk state:
${lines.join("\n")}
Re-read files before editing, and use create_file for any deleted file.]`;
}
async function undoFileAndRecordHistory(ctx, filePath) {
  const prev = ctx.sessionCtrl.changedFiles.getAll().find((f) => f.filePath === filePath);
  if (!await ctx.sessionCtrl.changedFiles.undo(filePath)) return;
  if (prev) ctx.sessionCtrl.history.push({ role: "user", content: formatRevertNote([{ filePath: prev.filePath, existed: prev.existed }]) });
  ctx.sessionCtrl.emitChangedFiles(ctx.getMode());
  void ctx.persistSession();
  ctx.post({ type: "info", message: `Reverted ${filePath}.` });
}
async function undoAllFilesAndRecordHistory(ctx) {
  const all = ctx.sessionCtrl.changedFiles.getAll().map((f) => ({ filePath: f.filePath, existed: f.existed }));
  const count = await ctx.sessionCtrl.changedFiles.undoAll();
  if (all.length > 0) ctx.sessionCtrl.history.push({ role: "user", content: formatRevertNote(all) });
  ctx.sessionCtrl.emitChangedFiles(ctx.getMode());
  void ctx.persistSession();
  ctx.post({ type: "info", message: `Reverted ${count} file(s).` });
}

// src/ui/controllers/providerHosts.ts
function createRouterHost(ctx, onReady) {
  return {
    onReady,
    setMode: (m) => {
      const prev = ctx.getMode();
      ctx.setMode(m);
      ctx.emitContextUsage();
      ctx.sessionCtrl.emitChangedFiles(m);
      if (ctx.sessionCtrl.currentSessionId) void ctx.persistSession();
      if (prev !== m && ctx.getAbortController()) {
        ctx.steeringQueue.push(`[MODE SWITCHED]: User switched mode from "${prev}" to "${m}". Follow "${m}" mode immediately.`);
        ctx.post({ type: "info", message: `\u26A1 Switched mode to ${m} mid-run.` });
        ctx.triggerSteerInterrupt?.();
      }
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
    refreshLoadingGame: async (mode, requestId) => {
      const modelId = ctx.modelsCtrl.contextConfig.fast_model || ctx.modelsCtrl.selectedModelId;
      const pack = await getOrGenerateLoadingPack({ client: ctx.client, modelId, mode, forceRefresh: true });
      ctx.post({ type: "loadingGamePack", pack, requestId });
    },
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
    undoChangedFile: (p) => undoFileAndRecordHistory(ctx, p),
    keepAllChangedFiles: () => {
      ctx.sessionCtrl.changedFiles.clear();
      ctx.sessionCtrl.emitChangedFiles(ctx.getMode());
      void markLastEditedCompleted();
      void ctx.persistSession();
    },
    undoAllChangedFiles: () => undoAllFilesAndRecordHistory(ctx),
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
    viewContext: () => openContextInspectorDocument({ modelId: ctx.modelsCtrl.selectedModelId, mode: ctx.getMode(), methodology: ctx.getMethodology(), maxTokens: ctx.modelsCtrl.getActiveContextLength(), attachmentTokens: ctx.attachments.getEstimatedTokens(), lastPromptTokens: ctx.sessionCtrl.lastPromptTokens, history: ctx.sessionCtrl.history }),
    showSessions: () => ctx.sessionCtrl.showSessions({ persist: ctx.persistSession, reset: ctx.resetSession, onSelect: (s) => applySelectedSession(ctx, s) }),
    revertTurn: (id) => ctx.sessionCtrl.revertTurn(id, ctx.getMode(), ctx.getMethodology()),
    sendMessage: (msg) => ctx.handleUserMessage(String(msg.modelId || ctx.modelsCtrl.selectedModelId), msg.mode || ctx.getMode(), msg.methodology || ctx.getMethodology(), String(msg.text || ""), msg.attachment),
    steerMessage: (text) => steerActiveTurn(ctx, text),
    stopGeneration: () => ctx.getAbortController()?.abort(),
    clearChat: () => clearActiveChat(ctx),
    toggleMic: () => toggleMicRecording(ctx.micRecorder, ctx.post),
    post: ctx.post,
    logWebviewError: (message, stack) => {
      logError("WebviewUI", stack ? `${message}
${stack}` : message);
      showWebviewErrorToast(message);
    }
  };
}

// src/ui/runners/autoHost.ts
init_runtimeHost();

// src/engine/modes/auto/autoStateMachine.ts
init_logger();
init_fileLimitGuard();

// src/engine/modes/auto/autoStepExecutor.ts
var fs66 = __toESM(require("fs"));
var path62 = __toESM(require("path"));

// src/engine/modes/auto/autoSteps.ts
var fs65 = __toESM(require("fs"));
var path61 = __toESM(require("path"));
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
      const full = path61.join(root, rel);
      if (fs65.existsSync(full) && !fs65.statSync(full).isDirectory()) out[rel] = fs65.readFileSync(full, "utf8").slice(0, 3500);
    } catch (err) {
      logWarn("AutoSM", `Failed reading ${rel}`, err);
    }
  }
  return out;
}
function buildLedgerSteps(rawSteps) {
  return rawSteps.slice(0, 4).map((s, i) => ({
    id: `step_${i + 1}`,
    title: String(s.title || `Step ${i + 1}`),
    action: s.action === "edit" || s.action === "command" ? s.action : "create",
    targetPath: String(s.targetPath || ""),
    description: String(s.description || s.title || ""),
    status: "pending"
  }));
}
function buildAutoPlanPrompt(goal, idx, readMap) {
  return [
    `Goal: ${goal}`,
    `Manifest & Env:
${idx.manifestSummary}`,
    `Detected Test Command: ${idx.testCommand || "none"}`,
    `Workspace Files (ONLY reference existing paths from this list when reading/editing):
${idx.workspaceFiles.slice(0, 140).join("\n")}`,
    Object.keys(readMap).length ? `Preloaded Files:
${Object.entries(readMap).map(([k, v]) => `--- ${k} ---
${v}`).join("\n\n")}` : "",
    'Return ONLY valid JSON: {"files_to_read":["..."],"test_command":"...or null","steps":[{"title":"...","action":"create|edit|command","targetPath":"file path or exact shell command for command action","description":"..."}]} (max 4 steps, strictly ONE single feature only).'
  ].filter(Boolean).join("\n\n");
}

// src/engine/modes/auto/autoCommandStep.ts
function looksLikeShellCommand(raw) {
  const s = raw.trim();
  if (!s || /^\.{1,2}\/?$/.test(s)) return false;
  if (/^[a-zA-Z0-9_./-]+\.(ts|js|tsx|jsx|py|rs|go|md|json|toml|yaml|yml)$/i.test(s)) return false;
  return /\s/.test(s) || /^(ls|pwd|git|cargo|npm|npx|yarn|pnpm|python|python3|pytest|pip|uv|mkdir|touch|rm|cp|mv|echo|cat|make|cmake|go|rustc)\b/.test(s);
}
async function resolveCommandText(client, modelId, signal, goal, step) {
  if (looksLikeShellCommand(step.targetPath)) return step.targetPath.trim();
  if (looksLikeShellCommand(step.description)) return step.description.trim();
  const raw = await client.completeOnce(
    modelId,
    [
      {
        role: "system",
        content: "Output ONLY a single-line POSIX/Windows-compatible shell command to execute this step. No markdown, no prose, no backticks."
      },
      {
        role: "user",
        content: `Goal: ${goal}
Step: ${step.title}
Details: ${step.description}
Target: ${step.targetPath || "."}`
      }
    ],
    signal,
    0.1
  );
  return stripThinkAndFences(raw).split("\n")[0].trim();
}
async function runAutoCommandStep(opts) {
  const { client, modelId, root, signal, ledger, step, stepIdx } = opts;
  const cmd = await resolveCommandText(client, modelId, signal, ledger.goal, step);
  if (!cmd || /^\.{1,2}\/?$/.test(cmd)) {
    step.status = "failed";
    step.notes = "Tool error: Could not resolve a valid shell command for this step.";
    await writeAutoLedger(ledger);
    return;
  }
  const out = await runStreamingTerminal(`auto_cmd_${stepIdx}`, cmd, root, void 0, await getTerminalTimeoutMs());
  step.status = /^Tool error:/i.test(out) ? "failed" : "done";
  step.notes = out.slice(0, 500);
  await writeAutoLedger(ledger);
}

// src/engine/modes/auto/autoStepExecutor.ts
async function executeAutoStep(opts) {
  const { step, stepIdx, root, ledger, readMap, snapshots, touched } = opts;
  if (step.action === "command") {
    await runAutoCommandStep({ client: opts.client, modelId: opts.modelId, root, signal: opts.signal, ledger, step, stepIdx });
    return;
  }
  const existingTarget = step.targetPath && fs66.existsSync(path62.join(root, step.targetPath)) ? fs66.readFileSync(path62.join(root, step.targetPath), "utf8").slice(0, 4500) : "";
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
  const rawCode = await withSpan(
    "auto.execute",
    { step: stepIdx + 1, action: step.action, target: step.targetPath },
    () => opts.client.completeOnce(opts.modelId, [
      { role: "system", content: `You are an expert software engineer. Keep the file under ${opts.maxLines} lines with clear naming and ZERO comments or docstrings (no //, #, /* */, triple-quoted docstrings, or JSDoc). Output ONLY the complete file source code.` },
      { role: "user", content: codePrompt }
    ], opts.signal, 0.1)
  );
  const code = stripThinkAndFences(rawCode);
  if (!code || !step.targetPath) {
    step.status = "failed";
    await writeAutoLedger(ledger);
    return;
  }
  const snap = await captureSnapshot("create_file", { path: step.targetPath });
  const res = await executeTool("create_file", { path: step.targetPath, content: code, overwrite: true });
  if (res.diff && !/^(Tool error:|Blocked:|Error:)/i.test(res.output.trim())) {
    step.status = "done";
    if (snap) {
      snapshots.push(snap);
      await opts.recordSnapshots([snap]);
    }
    touched.add(step.targetPath);
    ledger.completedFiles = Array.from(touched);
    readMap[step.targetPath] = code.slice(0, 3500);
  } else {
    step.status = "failed";
    step.notes = res.output;
  }
  await writeAutoLedger(ledger);
}
async function runAutoFixStep(opts) {
  const { ledger, readMap, snapshots, touched } = opts;
  const filesBlock = Object.entries(readMap).map(([k, v]) => `--- ${k} ---
${v}`).join("\n\n");
  const fixRaw = await withSpan(
    "auto.fix",
    { attempt: ledger.fixAttempts },
    () => opts.client.completeOnce(opts.modelId, [
      { role: "system", content: `Fix the failing tests while keeping the file under ${opts.maxLines} lines. Return ONLY JSON: {"targetPath":"...","content":"full updated file content"}.` },
      { role: "user", content: `${formatLedgerAwareness(ledger)}

Files:
${filesBlock}` }
    ], opts.signal, 0.1)
  );
  const fix = parseJsonBlock(fixRaw);
  if (!fix?.targetPath || !fix?.content) {
    ledger.phase = "BLOCKED";
    await writeAutoLedger(ledger);
    return false;
  }
  const snap = await captureSnapshot("create_file", { path: fix.targetPath });
  const content = stripThinkAndFences(fix.content);
  const res = await executeTool("create_file", { path: fix.targetPath, content, overwrite: true });
  if (!res.diff || /^(Tool error:|Blocked:|Error:)/i.test(res.output.trim())) {
    await writeAutoLedger(ledger);
    return false;
  }
  if (snap) {
    snapshots.push(snap);
    await opts.recordSnapshots([snap]);
  }
  touched.add(fix.targetPath);
  readMap[fix.targetPath] = content.slice(0, 3500);
  await writeAutoLedger(ledger);
  return true;
}

// src/engine/modes/auto/autoVerify.ts
var fs67 = __toESM(require("fs"));
var path63 = __toESM(require("path"));
init_runtimeHost();
function getMaxAutoFixAttempts() {
  const raw = Number(getRuntimeHost().getSetting("maxAutoFixAttempts"));
  if (!Number.isFinite(raw) || raw < 1) return 5;
  return Math.min(20, Math.round(raw));
}
function isMissingRunnerOutput(output) {
  return /Tool error: Command failed \(exit (?:127|5)\)|command not found|no tests ran\b|No module named ['"]?pytest['"]?/i.test(output);
}
function buildPytestFallbackCommand(cmd, root) {
  const trimmed = cmd.trim();
  if (!/^pytest(?:\s|$)/i.test(trimmed)) return null;
  const rest = trimmed.slice(6).trim();
  const suffix = rest ? ` ${rest}` : "";
  if (fs67.existsSync(path63.join(root, "uv.lock"))) return `uv run pytest${suffix}`;
  return `python3 -m pytest${suffix}`;
}
async function runAutoVerifyCommand(cmd, root) {
  let effectiveCmd = cmd;
  const timeoutMs = await getTerminalTimeoutMs();
  let output = await runStreamingTerminal(`auto_verify_${Date.now()}`, effectiveCmd, root, void 0, timeoutMs);
  if (/^Tool error:/i.test(output) && isMissingRunnerOutput(output)) {
    const fallback = buildPytestFallbackCommand(effectiveCmd, root);
    if (fallback) {
      effectiveCmd = fallback;
      output = await runStreamingTerminal(`auto_verify_${Date.now()}_fb`, effectiveCmd, root, void 0, timeoutMs);
    }
  }
  const missingRunner = /^Tool error:/i.test(output) && isMissingRunnerOutput(output);
  return { output, effectiveCmd, missingRunner };
}

// src/engine/modes/auto/workspaceIndex.ts
var fs68 = __toESM(require("fs"));
var path64 = __toESM(require("path"));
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
  const hasUv = fs68.existsSync(path64.join(root, "uv.lock"));
  const hasVenv = fs68.existsSync(path64.join(root, ".venv")) || fs68.existsSync(path64.join(root, "venv"));
  if (hasUv || hasVenv) {
    manifestParts.push(`Python Env: ${hasUv ? "uv (uv.lock) + " : ""}${hasVenv ? ".venv" : "managed"} (run_terminal auto-activates .venv)`);
  }
  for (const mf of ["pyproject.toml", "package.json", "Cargo.toml", "go.mod"]) {
    const full = path64.join(root, mf);
    if (fs68.existsSync(full)) {
      try {
        manifestParts.push(`--- ${mf} ---
${fs68.readFileSync(full, "utf8").slice(0, 1500)}`);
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
      const full = path64.join(root, f);
      const stat = fs68.statSync(full);
      if (stat.isDirectory() || stat.size > 40 * 1024) continue;
      const content = fs68.readFileSync(full, "utf8").slice(0, 2200);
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
  const maxFixAttempts = getMaxAutoFixAttempts();
  if (resumeLedger) {
    ledger = reconcileLedgerWithDisk({ ...resumeLedger, workspaceFiles: idx.workspaceFiles, fixAttempts: 0 }, root);
    readMap = { ...readMap, ...readFilesMap(root, ledger.filesToRead, validFiles) };
    postInfo(`Resuming task from **${ledger.phase}** (${ledger.steps.filter((s) => s.status === "done").length}/${ledger.steps.length} steps complete).`);
  } else {
    setStatus("Planning concrete file steps...", "PLAN");
    const planPrompt = buildAutoPlanPrompt(goal, idx, readMap);
    const rawPlan = await withSpan("auto.plan", { model: modelId }, () => client.completeOnce(modelId, [{ role: "system", content: `You are a precise software architect. Plan ONE small feature at a time (ignore unrelated features) with modular files under ${maxLines} lines. Output ONLY valid JSON matching the requested schema.` }, { role: "user", content: planPrompt }], signal, 0.1));
    const parsed = parseJsonBlock(rawPlan);
    if (!parsed?.steps || parsed.steps.length === 0) {
      logWarn("AutoSM", "PLAN returned no valid steps, falling back to agent loop");
      return { handled: false, touchedFiles: [], summary: "" };
    }
    const filesToRead = (parsed.files_to_read || []).filter((f) => validFiles.has(f));
    readMap = { ...readMap, ...readFilesMap(root, filesToRead, validFiles) };
    const steps = buildLedgerSteps(parsed.steps);
    ledger = { taskId: `auto_${Date.now()}`, goal, phase: "EXECUTE", workspaceFiles: idx.workspaceFiles, testCommand: parsed.test_command ?? idx.testCommand, filesToRead, steps, completedFiles: [], fixAttempts: 0, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
    await writeAutoLedger(ledger);
    postInfo(`**Plan (${steps.length} step${steps.length === 1 ? "" : "s"}):**
${steps.map((s, i) => `${i + 1}. ${s.title}${s.targetPath ? ` (\`${s.targetPath}\`)` : ""}`).join("\n")}`);
  }
  const snapshots = [], touched = new Set(ledger.completedFiles);
  for (let i = 0; i < ledger.steps.length && !signal.aborted; i++) {
    const step = ledger.steps[i];
    if (step.status === "done") continue;
    ledger.phase = "EXECUTE";
    logInfo("AutoSM", `EXECUTE [${i + 1}/${ledger.steps.length}] ${step.action} ${step.targetPath}`);
    setStatus(`[${i + 1}/${ledger.steps.length}] ${step.title}`, "EXECUTE");
    await executeAutoStep({ client, modelId, root, signal, maxLines, ledger, step, stepIdx: i, readMap, snapshots, touched, recordSnapshots: host.recordSnapshots });
  }
  while (!signal.aborted && ledger.testCommand) {
    ledger.phase = "VERIFY";
    logInfo("AutoSM", `VERIFY cmd=${ledger.testCommand}`);
    setStatus(`Verifying: ${ledger.testCommand}`, "VERIFY");
    const vr = await withSpan("auto.verify", { cmd: ledger.testCommand }, () => runAutoVerifyCommand(ledger.testCommand, root));
    ledger.testCommand = vr.effectiveCmd;
    ledger.lastVerifyOutput = vr.output.slice(0, 2e3);
    if (!/^Tool error:/i.test(vr.output)) {
      ledger.phase = "DONE";
      await clearAutoLedger();
      if (snapshots.length > 0) await host.recordSnapshots(snapshots);
      const summary = `Completed ${ledger.steps.length} step(s) and verified with \`${ledger.testCommand}\`.`;
      postInfo(`\u2713 ${summary}
${vr.output.slice(0, 500)}`);
      return { handled: true, touchedFiles: Array.from(touched), summary };
    }
    if (vr.missingRunner) {
      ledger.phase = "DONE";
      await clearAutoLedger();
      if (snapshots.length > 0) await host.recordSnapshots(snapshots);
      const noTests = /exit 5|no tests ran\b/i.test(vr.output);
      const msg = noTests ? `\u2139\uFE0F No tests collected for \`${ledger.testCommand}\`. Changes were applied, verification skipped.` : `\u26A0\uFE0F Test runner not found (\`${ledger.testCommand}\`). Changes were applied, verification skipped.`;
      postInfo(msg);
      return { handled: true, touchedFiles: Array.from(touched), summary: msg };
    }
    if (ledger.fixAttempts >= maxFixAttempts) {
      ledger.phase = "BLOCKED";
      await writeAutoLedger(ledger);
      if (snapshots.length > 0) await host.recordSnapshots(snapshots);
      const filesList = Array.from(touched).join(", ") || "none recorded";
      const msg = `\u26A0\uFE0F Verification failed after **${ledger.fixAttempts}** fix attempts.
- **Command:** \`${ledger.testCommand}\`
- **Touched files:** ${filesList}
- **Error output:** ${vr.output.slice(-600)}
- **How to help:** Reply with specific guidance (or expected behavior/test path), or click **\u25B6 Continue (/continue)** for ${maxFixAttempts} more attempts.`;
      host.post({ type: "error", message: msg });
      return { handled: true, touchedFiles: Array.from(touched), summary: msg };
    }
    ledger.phase = "FIX";
    ledger.fixAttempts++;
    setStatus(`Fixing test failure (${ledger.fixAttempts}/${maxFixAttempts})...`, "FIX");
    if (!await runAutoFixStep({ client, modelId, signal, maxLines, ledger, readMap, snapshots, touched, recordSnapshots: host.recordSnapshots })) break;
  }
  ledger.phase = "DONE";
  await clearAutoLedger();
  if (snapshots.length > 0) await host.recordSnapshots(snapshots);
  const doneSummary = `Completed ${ledger.steps.filter((s) => s.status === "done").length}/${ledger.steps.length} step(s).`;
  postInfo(`\u2713 ${doneSummary}`);
  return { handled: true, touchedFiles: Array.from(touched), summary: doneSummary };
}

// src/ui/runners/runnerHelpers.ts
init_scratchpad();
function createRunnerPostWithHistory(ctx, trackStream = false) {
  let streamBuf = "";
  const flushStream = () => {
    if (trackStream && streamBuf.trim()) ctx.sessionCtrl.uiMessages.push({ type: "assistant", text: streamBuf });
    streamBuf = "";
  };
  const post = (raw) => {
    const msg = raw;
    if (trackStream && msg?.type === "streamToken" && typeof msg.delta === "string") {
      streamBuf += msg.delta;
    } else if (trackStream && msg?.type === "assistantTurnEnd") {
      flushStream();
    } else if (msg?.type === "info" && typeof msg.message === "string") {
      ctx.sessionCtrl.uiMessages.push({ type: "info", text: msg.message });
    } else if (msg?.type === "error" && typeof msg.message === "string") {
      ctx.sessionCtrl.uiMessages.push({ type: "error", text: msg.message });
    }
    ctx.post(raw);
  };
  return { post, flushStream };
}
async function finalizeStateMachineTurn(ctx, turnId, mode, res) {
  if (!res.handled) {
    ctx.sessionCtrl.uiMessages.pop();
    return false;
  }
  await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
  void appendWorkLog({
    phase: mode.toUpperCase(),
    action: res.summary.slice(0, 130),
    detail: `Files: ${res.touchedFiles.join(", ") || "none"} \xB7 Mode: ${mode}`
  });
  ctx.post({
    type: "turnComplete",
    turnId,
    summary: res.summary,
    touchedFiles: res.touchedFiles,
    hasGitBranch: await isGitRepo()
  });
  return true;
}

// src/ui/runners/autoHost.ts
async function runAutoTurn(ctx, modelId, text, resumeLedger, extraContext = "") {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return false;
  const turnId = `auto_${Date.now()}`;
  ctx.sessionCtrl.markCheckpoint(turnId);
  ctx.sessionCtrl.uiMessages.push({ type: "user", text });
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: "generationStart", turnId, phase: resumeLedger ? "RESUME" : "AUTO" });
  const { post } = createRunnerPostWithHistory(ctx);
  try {
    const fullGoal = extraContext ? `${text}

${extraContext}` : text;
    const res = await runAutoStateMachine(
      {
        client: ctx.client,
        modelId,
        root,
        signal: ac.signal,
        post,
        recordSnapshots: (snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, "auto")
      },
      fullGoal,
      resumeLedger
    );
    return await finalizeStateMachineTurn(ctx, turnId, "auto", res);
  } catch (err) {
    if (!(err instanceof Error && err.name === "AbortError")) {
      const m = err instanceof Error ? err.message : String(err);
      post({ type: "error", message: `Auto state machine error: ${m}` });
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

// src/engine/modes/harness/harnessPrompts.ts
init_fileLimitGuard();

// src/engine/modes/harness/harnessQaPrompts.ts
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

// src/engine/modes/harness/harnessPrompts.ts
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

// src/engine/modes/harness/harnessSegmentDeps.ts
async function runSegmentDevVerifyIter(deps, seg, idx, total, iter, prdText, qaPlanText, archText, contractsText, feedback, trackSnaps) {
  deps.emitStage(4, `Dev (#${seg.personaId}) \xB7 Segment ${idx + 1}/${total}`, `${iter > 1 ? "Iterating on" : "Implementing"}: ${seg.title}`, iter);
  const devOut = await deps.runStage(
    seg.personaId,
    buildDevTicketPrompt({ personaId: seg.personaId, title: seg.title, targetFiles: seg.targetFiles }, prdText, archText, contractsText, feedback || void 0),
    `Dev ${idx + 1}/${total} \xB7 #${seg.personaId}`,
    trackSnaps
  );
  await appendHarnessReceipt("04_dev_receipts.md", `## ${seg.id} (${seg.personaId}, iter ${iter}): ${seg.title}
${devOut.slice(0, 450)}`);
  if (deps.signal.aborted) return null;
  deps.emitStage(5, `QA (#${seg.testerId}) \xB7 Segment ${idx + 1}/${total}`, `Verifying segment (iter ${iter}/2)...`, iter);
  const testOut = await deps.runStage(
    seg.testerId,
    buildTesterPrompt(seg.testerId, prdText, qaPlanText, contractsText, seg, true),
    `Verify ${idx + 1}/${total} \xB7 #${seg.testerId}`,
    trackSnaps
  );
  await appendHarnessReceipt("05_qa_report.md", `## ${seg.id} (${seg.testerId}, iter ${iter})
${testOut.slice(0, 500)}`);
  return testOut;
}

// src/engine/modes/harness/harnessSegmentLoop.ts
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
    const feedback = [extraGuidance, lastFailure].filter(Boolean).join("\n\n");
    const testOut = await runSegmentDevVerifyIter(deps, seg, idx, total, iter, prdText, qaPlanText, archText, contractsText, feedback, trackSnaps);
    if (testOut === null || deps.signal.aborted) return { passed: false, lastFailure: "Aborted", snapshots: segSnapshots };
    if (testOut.trim() && !didTesterReportFailure(testOut)) return { passed: true, lastFailure: "", snapshots: segSnapshots };
    lastFailure = testOut.trim() ? testOut.slice(0, 1200) : "Tester returned empty verification output.";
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
        ["Search Online & Retry", "Retry Segment with Guidance", "Skip Segment & Continue", "Stop Harness"]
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

// src/engine/modes/harness/harnessStageHost.ts
init_logger();
function emitHarnessStage(host, idx, title, detail, attempt = 1) {
  logInfo("Harness", `stage="${title}" detail="${detail}" attempt=${attempt}`);
  host.post({ type: "expressProgress", taskIndex: idx, totalTasks: 6, title, attempt });
  host.post({ type: "agentStatus", status: `${title} \u2014 ${detail}`, phase: "HARNESS" });
  host.post({ type: "info", message: `**${title}**: ${detail}` });
}
function createHarnessCallbacks(host, phaseLabel, batcher, onText, onSegSnapshots) {
  return {
    onStatus: (s) => host.post({ type: "agentStatus", status: `[${phaseLabel}] ${s}`, phase: "HARNESS" }),
    onReasoning: (d) => batcher.pushReasoning(d),
    onToken: (d) => batcher.pushToken(d),
    onAssistantTurnEnd: (c) => {
      batcher.flush();
      if (c.trim()) onText(c.trim());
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
}

// src/engine/modes/harness/harnessPlanning.ts
var STAGE_ORDER = ["project_map", "pm", "gate1", "qa_plan", "architect", "gate2", "qa_segment", "dev", "qa", "done"];
var stageAtLeast = (cur, target) => STAGE_ORDER.indexOf(cur) >= STAGE_ORDER.indexOf(target);
async function runPmAndGate1(host, cp, extraContext, runStage, saveCp) {
  if (stageAtLeast(cp.stage, "qa_plan")) return true;
  let pmFeedback = "";
  for (let rev = 0; rev < 3 && !host.signal.aborted; rev++) {
    const existingPrd = (await readHarnessFile("01_prd.md")).trim();
    if (rev > 0 || cp.stage !== "gate1" || !existingPrd) {
      await saveCp({ stage: "pm" });
      emitHarnessStage(host, 1, "PM (#product_manager)", "Drafting PRD & acceptance criteria into 01_prd.md...", rev + 1);
      const pmOut = await runStage("product_manager", buildPmPrompt(cp.requestText, pmFeedback, extraContext), "PM \xB7 Drafting PRD");
      if (!(await readHarnessFile("01_prd.md")).trim()) await writeHarnessFile("01_prd.md", pmOut);
      await saveCp({ stage: "gate1" });
    }
    if (host.signal.aborted) return false;
    const prd = (await readHarnessFile("01_prd.md")).trim();
    if (!prd) {
      pmFeedback = "Write a complete PRD with goals, scope, and acceptance criteria into 01_prd.md.";
      continue;
    }
    host.post({ type: "agentStatus", status: "Manager: Waiting for Gate 1 PRD approval...", phase: "HARNESS" });
    const gate1 = await host.requestGateApproval("Harness Gate 1 \xB7 Approve PRD", "Manager: Review the PRD before QA & Architecture planning.", prd.slice(0, 1200));
    if (gate1.approved) break;
    if (gate1.skipped) {
      host.post({ type: "info", message: "Harness paused at Gate 1. Say **continue** anytime to resume from Gate 1." });
      return false;
    }
    pmFeedback = gate1.feedback || "Refine requirements and clarify acceptance criteria.";
    await saveCp({ stage: "pm" });
  }
  if (host.signal.aborted || !(await readHarnessFile("01_prd.md")).trim()) return false;
  await saveCp({ stage: "qa_plan" });
  return true;
}
async function runHarnessPlanningStages(host, cp, projectIndex, extraContext, runStage, saveCp) {
  if (!await runPmAndGate1(host, cp, extraContext, runStage, saveCp)) return null;
  const prdText = await readHarnessFile("01_prd.md");
  if (!stageAtLeast(cp.stage, "architect")) {
    emitHarnessStage(host, 2, "QA Manager (#qa_manager)", "Planning test cases & verification matrix in 02_qa_plan.md...");
    const qaOut = await runStage("qa_manager", buildQaPlanPrompt(prdText), "QA Manager \xB7 Test Plan");
    if (!(await readHarnessFile("02_qa_plan.md")).trim()) await writeHarnessFile("02_qa_plan.md", qaOut);
    if (host.signal.aborted) return null;
    await saveCp({ stage: "architect" });
  }
  const qaPlanText = await readHarnessFile("02_qa_plan.md");
  if (!stageAtLeast(cp.stage, "gate2")) {
    emitHarnessStage(host, 3, "Architect (#architect)", "Designing living architecture & contracts in 03_architecture.md / 03_contracts.md...");
    const archOut = await runStage("architect", buildArchitectPrompt(prdText, qaPlanText, projectIndex), "Architect \xB7 Designing");
    if (!(await readHarnessFile("03_architecture.md")).trim()) await writeHarnessFile("03_architecture.md", archOut);
    if (host.signal.aborted) return null;
    await saveCp({ stage: "gate2" });
  }
  const archText = (await readHarnessFile("03_architecture.md")).trim();
  if (!archText) {
    host.post({ type: "error", message: "Architect did not produce 03_architecture.md; stopping before Gate 2." });
    return null;
  }
  const contractsText = (await readHarnessFile("03_contracts.md")).trim() || archText;
  if (!stageAtLeast(cp.stage, "qa_segment")) {
    host.post({ type: "agentStatus", status: "Manager: Waiting for Gate 2 Architecture & QA approval...", phase: "HARNESS" });
    const gate2 = await host.requestGateApproval("Harness Gate 2 \xB7 Approve Architecture & QA Plan", "Manager: Approve overall architecture & QA plan to start QA segmentation?", `${archText.slice(0, 800)}

---
${qaPlanText.slice(0, 600)}`);
    if (!gate2.approved || host.signal.aborted) {
      host.post({ type: "info", message: "Harness paused at Gate 2. Say **continue** anytime to resume from Gate 2." });
      return null;
    }
    await saveCp({ stage: "qa_segment" });
  }
  if (!stageAtLeast(cp.stage, "dev")) {
    emitHarnessStage(host, 3, "QA (#qa_manager) \xB7 Segmenting", "Finding smallest working slice first in 03_segments.md...");
    let segOut = await runStage("qa_manager", buildQaSegmentPrompt(prdText, qaPlanText, archText, contractsText), "QA \xB7 Segmenting");
    if (!(await readHarnessFile("03_segments.md")).trim()) await writeHarnessFile("03_segments.md", segOut);
    const defaultTester = parseHarnessTesterIds(qaPlanText)[0] || "unit_tester";
    const beforeSeg = await readHarnessFile("03_segments.md");
    const parsedSegs = parseHarnessSegments(beforeSeg, parseHarnessDevTickets(contractsText), defaultTester);
    if (parsedSegs.confused && host.requestSegmentEscalation) {
      const dec = await host.requestSegmentEscalation("QA Clarification \xB7 Which Small Slice First?", parsedSegs.question || "QA needs your input on which small feature segment to build first.", parsedSegs.options.length ? parsedSegs.options : ["Start with minimal core flow", "Start with data model & tests"]);
      if (dec.action === "stop" || host.signal.aborted) return null;
      segOut = await runStage("qa_manager", buildQaSegmentPrompt(prdText, qaPlanText, archText, contractsText, dec.guidance), "QA \xB7 Re-segmenting");
      if (await readHarnessFile("03_segments.md") === beforeSeg && segOut.trim()) await writeHarnessFile("03_segments.md", segOut);
    }
    if (host.signal.aborted) return null;
    await saveCp({ stage: "dev" });
  }
  return { prdText, qaPlanText, contractsText };
}

// src/engine/modes/harness/harnessRunner.ts
async function runPersonaStage(host, personaId, prompt, phaseLabel, onSegSnapshots) {
  const persona = await getPersonaById(personaId);
  const batcher = createStreamBatcher(host.post, resolveClampedInt(null, getRuntimeHost().getSetting("streamBatchIntervalMs"), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250));
  let lastText = "";
  const callbacks = createHarnessCallbacks(host, phaseLabel, batcher, (t) => {
    lastText = t;
  }, onSegSnapshots);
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
    return false;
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
  emitHarnessStage(host, 0, "Manager \xB7 Project Map", "Scanning workspace & updating project_pad map...");
  const projectIndex = await ensureProjectPadReady(host.client, host.modelId, (s) => host.post({ type: "agentStatus", status: `Manager: ${s}`, phase: "HARNESS" }), host.signal);
  if (host.signal.aborted) return false;
  const runStage = (p, pr, ph, cb) => runPersonaStage(host, p, pr, ph, cb);
  const planned = await runHarnessPlanningStages(host, cp, projectIndex, extraContext, runStage, saveCp);
  if (!planned || host.signal.aborted) return false;
  const { prdText, qaPlanText, contractsText } = planned;
  const defaultTester = parseHarnessTesterIds(qaPlanText)[0] || "unit_tester";
  const segPlan = parseHarnessSegments(await readHarnessFile("03_segments.md"), parseHarnessDevTickets(contractsText), defaultTester);
  const startSeg = cp.completedSegments ?? cp.completedDevTickets ?? 0;
  const fallbackEsc = async (_t, q) => ({ action: "stop", guidance: q });
  const ok = await runHarnessSegmentsLoop({
    signal: host.signal,
    emitStage: (i, t, d, a) => emitHarnessStage(host, i, t, d, a),
    post: host.post,
    runStage,
    saveCp,
    requestSegmentEscalation: host.requestSegmentEscalation ?? fallbackEsc
  }, segPlan.segments, startSeg, prdText, qaPlanText);
  if (!ok || host.signal.aborted) return false;
  await saveCp({ stage: "done" });
  await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
  void appendWorkLog({ phase: "HARNESS", action: `Completed Harness workflow: ${cp.requestText.slice(0, 80)}`, detail: `Segments: ${segPlan.segments.length}, lastStage: qa_segment->done` });
  host.post({ type: "info", message: `Harness Mode completed: ${segPlan.segments.length} incremental segment(s) implemented & verified.` });
  return true;
}

// src/ui/runners/harnessAutoResume.ts
var DEFAULT_MAX_RETRIES = 3;
var DEFAULT_BASE_DELAY_MS = 3e3;
var DEFAULT_FINAL_DELAY_MS = 6e4;
function describeDropReason(err) {
  return isConnectionRefusedError(err) ? "The local model server was not reachable on its port" : "The connection to the local model dropped mid-response";
}
async function runWithAutoResume(opts) {
  const maxRetries = opts.maxRetries ?? DEFAULT_MAX_RETRIES;
  const baseDelayMs = opts.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
  const finalDelayMs = opts.finalDelayMs ?? DEFAULT_FINAL_DELAY_MS;
  const totalRetries = finalDelayMs > 0 ? maxRetries + 1 : maxRetries;
  let currentInput = opts.initialText;
  let retries = 0;
  let waitedMs = 0;
  while (!opts.signal.aborted) {
    try {
      return await opts.execute(currentInput);
    } catch (err) {
      if (opts.signal.aborted || err instanceof Error && err.name === "AbortError") return false;
      if (!isRecoverableConnectionError(err)) throw err;
      currentInput = "/continue";
      if (retries < totalRetries) {
        retries++;
        const isFinal = finalDelayMs > 0 && retries === totalRetries;
        const waitMs = isFinal ? finalDelayMs : computeBackoffMs(retries, baseDelayMs);
        waitedMs += waitMs;
        const waitSec = Math.max(0, Math.round(waitMs / 1e3));
        const label = isConnectionRefusedError(err) ? "Model server unreachable" : "Connection interrupted";
        const suffix = isFinal ? "final retry " : "";
        opts.post({ type: "agentStatus", status: `${label} \u2014 ${suffix}retrying in ${waitSec}s (${retries}/${totalRetries})...`, phase: "HARNESS" });
        if (retries === 1) {
          opts.post({ type: "info", message: `${describeDropReason(err)}. Retrying automatically from the last checkpoint (up to ${totalRetries} times).` });
        }
        if (!await abortableDelay(waitMs, opts.signal)) return false;
        continue;
      }
      const totalSec = Math.round(waitedMs / 1e3);
      const esc = await opts.askHuman(
        "Harness Paused \xB7 Model Unreachable",
        `${describeDropReason(err)} after ${totalRetries} automatic checkpoint retries (~${totalSec}s). Once your local model server is ready, choose Retry to continue where Harness left off.`,
        ["Retry from Checkpoint", "Stop Harness"]
      );
      if (esc.skipped || opts.signal.aborted || esc.selected.some((s) => /stop/i.test(s))) {
        opts.post({ type: "info", message: "Harness paused cleanly at the last saved checkpoint." });
        return false;
      }
      retries = 0;
      waitedMs = 0;
      opts.post({ type: "info", message: "Retrying Harness from the last saved checkpoint..." });
    }
  }
  return false;
}

// src/ui/runners/harnessHost.ts
async function runHarnessTurn(ctx, modelId, text, extraContext = "") {
  const turnId = `harness_${Date.now()}`;
  ctx.sessionCtrl.uiMessages.push({ type: "user", text });
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: "generationStart", turnId, phase: "HARNESS" });
  const { post: postWithHistory, flushStream } = createRunnerPostWithHistory(ctx, true);
  const askDoubt = (title, question, options, placeholder) => new Promise((resolve9, reject) => {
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
      resolve9(ans);
    });
    void ctx.notifyUser("info", `Studio Companion: ${title}`, "Open Chat", ctx.focusChatView);
    ctx.post({ type: "interactiveDoubt", doubt: { title, question, options, assumptions: [], placeholder } });
  });
  const host = {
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
      return { approved: !ans.skipped && ans.selected.some((s) => /approve/i.test(s)), feedback: ans.otherText || "", skipped: ans.skipped };
    },
    requestSegmentEscalation: async (title, question, options) => {
      const ans = await askDoubt(title, question, options, "Other (type exact guidance or decision for this segment)...");
      if (ans.skipped || ans.selected.some((s) => /stop/i.test(s))) return { action: "stop", guidance: "" };
      if (ans.selected.some((s) => /skip/i.test(s))) return { action: "skip", guidance: "" };
      if (ans.selected.some((s) => /search online/i.test(s))) {
        const errLine = (question.split("Why it failed:")[1] || title).replace(/\s+/g, " ").trim().slice(0, 140);
        postWithHistory({ type: "info", message: `Searching online for fix: "${errLine}"...` });
        const web = await executeWebTool("web_search", { query: `${errLine} fix`, max_results: 4 });
        const extra = ans.otherText ? `
User note: ${ans.otherText}` : "";
        return { action: "retry", guidance: `${web?.output || "No online results found."}${extra}` };
      }
      const picked = [...ans.selected, ...ans.otherText ? [ans.otherText] : []].filter(Boolean);
      return { action: "retry", guidance: picked.join(" \xB7 ") };
    }
  };
  try {
    const finished = await runWithAutoResume({
      initialText: text,
      signal: ac.signal,
      execute: (inputText) => runHarnessWorkflow(host, inputText, extraContext),
      post: postWithHistory,
      askHuman: (title, question, options) => askDoubt(title, question, options, "Optional note before retrying...")
    });
    if (finished) void ctx.notifyUser("info", "Studio Companion: Harness Mode run finished.", "Open Chat", ctx.focusChatView);
  } catch (err) {
    if (!(err instanceof Error && err.name === "AbortError")) {
      postWithHistory({ type: "error", message: `Harness error: ${err instanceof Error ? err.message : String(err)}` });
    }
  } finally {
    flushStream();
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
        requestGateApproval: (title, question, preview) => new Promise((resolve9, reject) => {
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
            resolve9({ approved, feedback: ans.otherText || "" });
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
init_fileLimitGuard();
init_scratchpad();

// src/engine/modes/probe/probeSteps.ts
var fs69 = __toESM(require("fs"));
var path65 = __toESM(require("path"));
function isProbeActionError(summary) {
  return /^(Tool error:|Error:|Blocked:|Command failed|No valid single-step action)/i.test(summary.trim());
}
function formatProbeOutcomeDetail(plan, verifyCmd, actionSummary, evidence) {
  const target = plan.action === "command" ? `cmd: \`${plan.command || ""}\`` : `${plan.action || "action"}: \`${plan.targetPath || "unknown"}\``;
  const parts = [`- **Action:** ${target} \u2192 ${actionSummary.trim().slice(0, 400)}`];
  const ev = (evidence || "").trim();
  if (ev && ev !== actionSummary.trim()) {
    const label = verifyCmd ? `Verify (\`${verifyCmd}\`)` : "Evidence";
    parts.push(`- **${label}:**
\`\`\`
${ev.slice(-600)}
\`\`\``);
  }
  return parts.join("\n");
}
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
      const full = path65.join(root, rel);
      if (!fs69.existsSync(full) || fs69.statSync(full).isDirectory()) return "";
      return `--- ${rel} ---
${fs69.readFileSync(full, "utf8").slice(0, 2200)}`;
    } catch {
      return "";
    }
  }).filter(Boolean).join("\n\n");
}
async function executeProbeAction(plan, iteration, root, touched, recordSnapshots) {
  if (plan.action === "create" && plan.targetPath && plan.content !== void 0) {
    const snap = await captureSnapshot("create_file", { path: plan.targetPath });
    const res = await executeTool("create_file", { path: plan.targetPath, content: plan.content });
    if (snap && !isProbeActionError(res.output)) {
      touched.add(plan.targetPath);
      await recordSnapshots([snap]);
    }
    return { snap, actionSummary: res.output };
  }
  if (plan.action === "edit" && plan.targetPath && plan.oldText && plan.newText !== void 0) {
    const snap = await captureSnapshot("edit_file", { path: plan.targetPath });
    const res = await executeTool("edit_file", { path: plan.targetPath, oldText: plan.oldText, newText: plan.newText });
    if (snap && !isProbeActionError(res.output)) {
      touched.add(plan.targetPath);
      await recordSnapshots([snap]);
    }
    return { snap, actionSummary: res.output };
  }
  if (plan.action === "command" && plan.command) {
    const actionSummary = await runStreamingTerminal(`probe_cmd_${iteration}`, plan.command, root, void 0, await getTerminalTimeoutMs());
    return { snap: null, actionSummary };
  }
  return { snap: null, actionSummary: "No valid single-step action produced." };
}

// src/engine/modes/probe/probeStateMachine.ts
async function runProbeStateMachine(host, goal, resumeLedger) {
  const { client, modelId, root, signal } = host;
  const setStatus = (status, phase) => host.post({ type: "agentStatus", status, phase });
  const postInfo = (message) => host.post({ type: "info", message });
  const maxLines = getEffectiveMaxFileLines();
  const idx = await withSpan("probe.index", { root }, () => buildWorkspaceIndex(root, goal));
  const ledger = resumeLedger ?? { goal, phase: "PREDICT", iteration: 0, maxIterations: 5, entries: [], updatedAt: Date.now() };
  const touched = /* @__PURE__ */ new Set();
  const candidateList = Object.keys(idx.preloadedFiles).length ? Object.keys(idx.preloadedFiles) : idx.workspaceFiles;
  const snippets = readCandidateSnippets(root, candidateList);
  while (ledger.iteration < ledger.maxIterations && !signal.aborted) {
    ledger.iteration++;
    ledger.phase = "PREDICT";
    await writeProbeLedger(ledger);
    setStatus(`Probe #${ledger.iteration}: predicting small change & indicator...`, "PREDICT");
    const sysMsg = { role: "system", content: `You are in PROBE mode (Predict -> Change -> Verify -> Adapt). Focus strictly on ONE single feature or bug at a time\u2014propose ONE small, reversible change, state what you predict will happen, and pick an observable indicator (test/build command or diagnostics). Prefer action "create" for new files instead of shell commands. Reply ONLY with JSON: {"done":false,"problem":"...","prediction":"...","indicator":"...","indicatorCommand":"npm test|null","action":"edit|create|command","targetPath":"rel/path","oldText":"...","newText":"...","content":"...","command":"..."}. Set done:true if the goal is already satisfied. Keep every code file under ${maxLines} lines (split larger modules). Use clear naming and separation of concerns with ZERO comments or docstrings.` };
    const usrMsg = { role: "user", content: `Goal: ${goal}
Test runner: ${idx.testCommand}
Prior probes:
${formatProbeHistory(ledger.entries)}

Files:
${idx.workspaceFiles.slice(0, 80).join(", ")}

Snippets:
${snippets}` };
    let predictRaw = await withSpan("probe.predict", { iteration: ledger.iteration }, () => client.completeOnce(modelId, [sysMsg, usrMsg], signal, 0.1));
    let plan = parseJsonBlock2(predictRaw);
    if (!plan && !signal.aborted) {
      setStatus(`Probe #${ledger.iteration}: invalid JSON prediction \u2014 retrying once...`, "PREDICT");
      predictRaw = await withSpan("probe.predict.retry", { iteration: ledger.iteration }, () => client.completeOnce(modelId, [sysMsg, usrMsg, { role: "assistant", content: predictRaw || "" }, { role: "user", content: "Your previous reply was not valid JSON. Reply ONLY with a single JSON object matching the schema." }], signal, 0));
      plan = parseJsonBlock2(predictRaw);
    }
    if (!plan) {
      const sample = (predictRaw || "(empty reply)").trim().slice(0, 300);
      host.post({ type: "error", message: `Probe #${ledger.iteration} failed: could not parse a valid JSON prediction after retry. Raw model output: ${sample}` });
      return { handled: ledger.entries.length > 0, touchedFiles: [...touched], summary: `Probe #${ledger.iteration} failed: invalid prediction JSON (${sample.slice(0, 120)}).` };
    }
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
    const { snap, actionSummary } = await executeProbeAction(plan, ledger.iteration, root, touched, host.recordSnapshots);
    const actionFailed = isProbeActionError(actionSummary);
    let cmd = null;
    let evidence = actionSummary;
    if (actionFailed) {
      setStatus(`Probe #${ledger.iteration}: action failed \u2014 skipping verify & adapting...`, "ADAPT");
    } else {
      ledger.phase = "VERIFY";
      await writeProbeLedger(ledger);
      setStatus(`Probe #${ledger.iteration}: verifying indicator...`, "VERIFY");
      cmd = plan.indicatorCommand && plan.indicatorCommand !== "null" ? plan.indicatorCommand : idx.testCommand;
      evidence = cmd ? await withSpan("probe.verify", { cmd }, async () => runStreamingTerminal(`probe_verify_${ledger.iteration}`, cmd, root, void 0, await getTerminalTimeoutMs())) : (await executeTool("get_diagnostics", plan.targetPath ? { path: plan.targetPath } : {})).output;
    }
    ledger.phase = "ADAPT";
    await writeProbeLedger(ledger);
    setStatus(`Probe #${ledger.iteration}: evaluating evidence (keep / adjust / revert)...`, "ADAPT");
    const adaptRaw = await withSpan("probe.adapt", { iteration: ledger.iteration }, () => client.completeOnce(modelId, [
      { role: "system", content: 'Compare the prediction against the actual evidence. Reply ONLY with JSON: {"decision":"keep|adjust|revert","reason":"1 concise sentence","done":true|false}. Choose "revert" if the action failed, broke tests/build, or disproved the prediction. Never set done:true when reverting.' },
      { role: "user", content: `Problem: ${problem}
Prediction: ${prediction}
Action: ${actionSummary}
Evidence:
${(evidence || "").slice(-2400)}` }
    ], signal, 0.1));
    const adapt = parseJsonBlock2(adaptRaw) ?? { decision: actionFailed ? "revert" : "keep", reason: actionFailed ? actionSummary : "Applied small change.", done: false };
    const decision = actionFailed || adapt.decision === "revert" ? "reverted" : adapt.decision === "adjust" ? "adjusted" : "kept";
    if (decision === "reverted") {
      if (snap && !actionFailed) await revertSnapshots([snap]);
      await appendProblemFaced({ taskTitle: problem, attempt: ledger.iteration, problem: `Prediction disproved: ${prediction}`, solution: adapt.reason || actionSummary });
    } else {
      await appendWorkLog({ phase: "PROBE", action: `${decision.toUpperCase()}: ${problem}`, detail: adapt.reason || actionSummary });
    }
    ledger.entries.push({ iteration: ledger.iteration, problem, prediction, indicator, actionSummary, outcome: decision, evidence: (evidence || "").slice(-500) });
    const detail = decision === "reverted" ? `
${formatProbeOutcomeDetail(plan, cmd, actionSummary, evidence)}` : "";
    postInfo(`**Probe #${ledger.iteration} \u2014 ${decision.toUpperCase()}**: ${adapt.reason || actionSummary}${detail}`);
    if (adapt.done && decision !== "reverted" && !actionFailed) {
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
async function runProbeTurn(ctx, modelId, text, resumeLedger, extraContext = "") {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return false;
  const turnId = `probe_${Date.now()}`;
  ctx.sessionCtrl.markCheckpoint(turnId);
  ctx.sessionCtrl.uiMessages.push({ type: "user", text });
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: "generationStart", turnId, phase: resumeLedger ? "RESUME" : "PROBE" });
  const { post } = createRunnerPostWithHistory(ctx);
  try {
    const fullGoal = extraContext ? `${text}

${extraContext}` : text;
    const res = await runProbeStateMachine(
      {
        client: ctx.client,
        modelId,
        root,
        signal: ac.signal,
        post,
        recordSnapshots: (snaps) => ctx.sessionCtrl.recordSnapshots(turnId, snaps, "probe")
      },
      fullGoal,
      resumeLedger
    );
    return await finalizeStateMachineTurn(ctx, turnId, "probe", res);
  } catch (err) {
    if (!(err instanceof Error && err.name === "AbortError")) {
      const m = err instanceof Error ? err.message : String(err);
      post({ type: "error", message: `Probe state machine error: ${m}` });
    }
    return true;
  } finally {
    ctx.setAbortController(void 0);
    ctx.post({ type: "generationEnd", turnId });
    await ctx.persistSession();
  }
}

// src/ui/runners/uddHost.ts
init_runtimeHost();

// src/engine/modes/udd/uddLedger.ts
var fs70 = __toESM(require("node:fs"));
var path66 = __toESM(require("node:path"));
var LEDGER_REL = path66.join(".studio_companion", "scratch_pad", "udd_concepts.md");
function readUddLedger(root) {
  const file = path66.join(root, LEDGER_REL);
  if (!fs70.existsSync(file)) return [];
  const lines = fs70.readFileSync(file, "utf8").split(/\r?\n/);
  const out = [];
  for (const line of lines) {
    const m = line.match(/^\-\s+\[(solid|brush_up)\]\s+(.+?)(?:\s+\|\s+updated:([^\s|]+))?(?:\s+\|\s+query:(.+))?$/);
    if (!m) continue;
    out.push({
      status: m[1],
      name: m[2].trim(),
      updatedAt: m[3]?.trim() || "",
      searchQuery: m[4]?.trim() || void 0
    });
  }
  return out;
}
function updateUddLedger(root, updates) {
  const current = new Map(readUddLedger(root).map((e) => [e.name.toLowerCase(), e]));
  for (const u of updates) {
    const clean = u.name.trim();
    if (!clean) continue;
    current.set(clean.toLowerCase(), { ...u, name: clean });
  }
  const merged = [...current.values()].sort((a, b) => a.name.localeCompare(b.name));
  const file = path66.join(root, LEDGER_REL);
  fs70.mkdirSync(path66.dirname(file), { recursive: true });
  const body = [
    "# UDD Concept Map",
    "",
    ...merged.map((e) => {
      const q = e.searchQuery ? ` | query:${e.searchQuery}` : "";
      return `- [${e.status}] ${e.name} | updated:${e.updatedAt}${q}`;
    }),
    ""
  ].join("\n");
  fs70.writeFileSync(file, body, "utf8");
  return merged;
}
function getSolidConcepts(entries) {
  return entries.filter((e) => e.status === "solid").map((e) => e.name);
}

// src/engine/modes/udd/uddTerrain.ts
function toCleanText(v) {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map(toCleanText).filter(Boolean).join("; ");
  if (v && typeof v === "object") {
    const rec = v;
    const head = rec.name ?? rec.title ?? rec.concept ?? rec.topic;
    const body = rec.description ?? rec.why ?? rec.detail ?? rec.explanation ?? rec.summary;
    if (head && body) return `${toCleanText(head)} \u2014 ${toCleanText(body)}`;
    return Object.entries(rec).map(([k, val]) => `${k}: ${toCleanText(val)}`).filter(Boolean).join("; ");
  }
  return "";
}
function parseUddTerrain(raw) {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const obj = JSON.parse(raw.slice(start, end + 1));
    if (!obj || typeof obj.goal !== "string" || !Array.isArray(obj.checks)) return null;
    const checks = obj.checks.filter((c) => Boolean(c && typeof c.concept === "string" && typeof c.question === "string" && Array.isArray(c.options) && c.options.length >= 2)).slice(0, 3).map((c) => ({
      concept: c.concept.trim(),
      question: c.question.trim(),
      options: c.options.slice(0, 3).map((o) => toCleanText(o)),
      answerIndex: Math.max(0, Math.min(2, Number(c.answerIndex) || 0)),
      whyUseful: toCleanText(c.whyUseful),
      distractorHint: toCleanText(c.distractorHint),
      searchQuery: toCleanText(c.searchQuery) || `${c.concept} tutorial official docs`
    }));
    return {
      goal: obj.goal.trim(),
      understoodIntent: toCleanText(obj.understoodIntent) || obj.goal.trim(),
      inputsOutputs: toCleanText(obj.inputsOutputs),
      constraints: toCleanText(obj.constraints),
      pieces: Array.isArray(obj.pieces) ? obj.pieces.map(toCleanText).filter(Boolean).slice(0, 6) : [],
      stackFoundations: Array.isArray(obj.stackFoundations) ? obj.stackFoundations.map(toCleanText).filter(Boolean).slice(0, 5) : [],
      discoveryPuzzle: toCleanText(obj.discoveryPuzzle),
      checks
    };
  } catch (err) {
    return null;
  }
}
function formatTerrainBrief(t) {
  const pieces = t.pieces.map((p) => `- ${p}`).join("\n");
  const stack = t.stackFoundations.map((s) => `- ${s}`).join("\n");
  return [
    `**Where we're headed:** ${t.goal}`,
    `**Intent I understood:** ${t.understoodIntent}`,
    t.inputsOutputs ? `**I/O shape:** ${t.inputsOutputs}` : "",
    t.constraints ? `**Constraints to watch:** ${t.constraints}` : "",
    pieces ? `**How this splits cleanly:**
${pieces}` : "",
    stack ? `**Worth knowing on this stack (beyond just this task):**
${stack}` : "",
    t.discoveryPuzzle ? `**Quick puzzle before we name anything:** ${t.discoveryPuzzle}` : ""
  ].filter(Boolean).join("\n\n");
}

// src/engine/modes/udd/uddStateMachine.ts
var NOT_SURE_OPTION = "No clue \u2014 show me the rabbit hole!";
async function runUddStateMachine(deps, goal) {
  const solid = getSolidConcepts(readUddLedger(deps.root));
  const raw = await deps.client.completeOnce(deps.modelId, [{ role: "user", content: buildUddDecomposePrompt(goal, solid) }], deps.signal, 0.3);
  const terrain = parseUddTerrain(raw);
  if (!terrain || !terrain.checks.length) return { handled: false, uddContext: "" };
  deps.post({ type: "info", message: formatTerrainBrief(terrain) });
  const updates = [];
  const gaps = [];
  const nailed = [];
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  for (const check of terrain.checks) {
    const ans = await deps.askDoubt(`Quick gut-check: ${check.concept}`, check.question, [...check.options, NOT_SURE_OPTION], "Optional rough guess or question...");
    const picked = ans.selected[0] || "";
    if (!ans.skipped && picked === check.options[check.answerIndex]) {
      nailed.push(check.concept);
      updates.push({ name: check.concept, status: "solid", updatedAt: today });
      continue;
    }
    updates.push({ name: check.concept, status: "brush_up", updatedAt: today, searchQuery: check.searchQuery });
    const links = await deps.searchWeb(check.searchQuery);
    gaps.push(`**${check.concept}** \u2014 ${check.whyUseful}
${check.distractorHint}
Search: \`${check.searchQuery}\`
${links}`);
  }
  updateUddLedger(deps.root, updates);
  const summary = [
    nailed.length ? `**Nice \u2014 looks solid:** ${nailed.join(", ")}` : "",
    gaps.length ? `**Worth exploring before we dive deep:**

${gaps.join("\n\n")}` : "**Everything checked out!** Ready whenever you want to build."
  ].filter(Boolean).join("\n\n");
  deps.post({ type: "info", message: summary });
  const gate = await deps.askDoubt("Ready for the next move?", "Want to start building step 1 together, or pause while you explore those links?", ["Let's build step 1 together", "Pause here \u2014 let me explore the links"], "Optional note on where to start...");
  const pause = !gate.skipped && gate.selected.some((s) => s.toLowerCase().includes("pause"));
  const brushUp = updates.filter((u) => u.status === "brush_up").map((u) => u.name);
  const uddContext = ["[UDD SESSION CONTEXT]", `Goal: ${terrain.goal}`, nailed.length ? `Solid: ${nailed.join(", ")}` : "", brushUp.length ? `Brush-up: ${brushUp.join(", ")}` : ""].filter(Boolean).join("\n");
  return { handled: pause, uddContext };
}

// src/ui/runners/uddHost.ts
async function runUddTurn(ctx, modelId, text) {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return false;
  const turnId = `udd_${Date.now()}`;
  const ac = new AbortController();
  ctx.setAbortController(ac);
  ctx.post({ type: "generationStart", turnId, phase: "EXPLORE" });
  const base = createRunnerPostWithHistory(ctx);
  const post = (m) => base.post(m);
  const askDoubt = (title, question, options, placeholder) => new Promise((resolve9, reject) => {
    const onAbort = () => {
      ctx.setPendingDoubt(void 0);
      const e = new Error("Aborted");
      e.name = "AbortError";
      reject(e);
    };
    if (ac.signal.aborted) return onAbort();
    ac.signal.addEventListener("abort", onAbort, { once: true });
    ctx.setPendingDoubt((ans) => {
      ac.signal.removeEventListener("abort", onAbort);
      resolve9(ans);
    });
    ctx.post({ type: "interactiveDoubt", doubt: { title, question, options, assumptions: [], placeholder, multiSelect: false } });
  });
  const searchWeb = async (query) => {
    try {
      const res = await executeWebTool("web_search", { query, max_results: 4 });
      return res?.output || `Search manually for: ${query}`;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return `Web search unavailable (${msg}). Try searching for: ${query}`;
    }
  };
  try {
    const result = await runUddStateMachine(
      { client: ctx.client, modelId, root, signal: ac.signal, post, askDoubt, searchWeb },
      text
    );
    return result.handled;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") return true;
    const msg = err instanceof Error ? err.message : String(err);
    post({ type: "info", message: `Peer Programming exploration skipped (${msg}). Moving into normal Lead Architect chat.` });
    return false;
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
      await startOrRefineExpressPlan(createExpressHost(i.ctx), i.modelId, i.turnModelId, i.rawText, i.effectivePrompt, i.attachedContext, i.activePersona ?? void 0);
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
      return runProbeTurn(i.ctx, i.turnModelId, i.continueNote ? `${i.checkpoint.goal}
Note: ${i.continueNote}` : i.checkpoint.goal, i.checkpoint);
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
      return runAutoTurn(i.ctx, i.turnModelId, i.continueNote ? `${i.checkpoint.goal}
Note: ${i.continueNote}` : i.checkpoint.goal, i.checkpoint);
    }
  });
  defaultModeRegistry.register({ id: "readonly", phases: ["INSPECT", "GROUND", "ANSWER"], canHandle: (i) => i.mode === "readonly", run: async () => false });
  defaultModeRegistry.register({ id: "manual", phases: ["GROUND", "ACT", "VERIFY", "RESPOND"], canHandle: (i) => i.mode === "manual", run: async () => false });
  defaultModeRegistry.register({ id: "udd", phases: ["MAP", "PROBE", "DEEPEN", "BUILD"], canHandle: (i) => i.mode === "udd", run: async (raw) => {
    const i = raw;
    return runUddTurn(i.ctx, i.turnModelId, i.effectivePrompt);
  } });
}

// src/ui/controllers/userMessagePipeline.ts
init_turnSetup();

// src/ui/runners/agentTurnRunner.ts
var vscode27 = __toESM(require("vscode"));
init_contextConfigTypes();
init_scratchpad();
init_logger();

// src/engine/modes/udd/peerCommentary.ts
function isPeerMode(mode) {
  return mode === "udd";
}
function readArg(rawArgs, keys) {
  try {
    const obj = JSON.parse(rawArgs || "{}");
    for (const k of keys) {
      const val = obj[k];
      if (typeof val === "string" && val.trim()) return val.trim();
    }
    return "";
  } catch (err) {
    return "";
  }
}
function formatPeerToolCommentary(toolName, rawArgs) {
  const target = readArg(rawArgs, ["path", "filePath", "file_path", "relPath"]);
  const query = readArg(rawArgs, ["query", "pattern"]);
  const cmd = readArg(rawArgs, ["command", "cmd"]);
  switch (toolName) {
    case "read_file":
      return target ? `Peeking at \`${target}\` to see how things fit together...` : "Reading the relevant file to get context...";
    case "list_files":
      return "Scanning the project layout to map out our territory...";
    case "search_text":
      return query ? `Hunting for \`${query}\` across the codebase...` : "Searching the codebase for related logic...";
    case "edit_file":
    case "write_file":
    case "create_file":
      return target ? `Shaping a small step in \`${target}\` \u2014 watch how this piece connects...` : "Drafting our next small code step...";
    case "web_search":
      return query ? `Checking tutorials and docs on \`${query}\`...` : "Looking up helpful docs and tutorials...";
    case "fetch_url":
      return "Skimming that reference page for the best bits...";
    case "run_terminal":
      return cmd ? `Running a quick check (\`${cmd.slice(0, 60)}\`)...` : "Running a quick verification check...";
    default:
      return "Checking one detail behind the scenes...";
  }
}
function createPeerToolFilter(mode, post, uiMessages) {
  const peer = isPeerMode(mode);
  const hidden = /* @__PURE__ */ new Set();
  return {
    onStart: (call, requiresApproval) => {
      if (!peer) return false;
      const commentary = formatPeerToolCommentary(call.function.name, call.function.arguments || "{}");
      uiMessages.push({ type: "info", text: commentary });
      post({ type: "info", message: commentary });
      if (!requiresApproval) {
        hidden.add(call.id);
        return true;
      }
      return false;
    },
    isHidden: (callId) => peer && hidden.has(callId),
    clearHidden: (callId) => hidden.delete(callId)
  };
}

// src/ui/controllers/ttsStreamBuffer.ts
var MIN_SENTENCE_CHARS = 24;
function createTtsStreamBuffer(enabled2, onSentence) {
  let buf = "";
  let inFence = false;
  const drain = (force) => {
    if (!enabled2) {
      buf = "";
      return;
    }
    while (buf.length > 0) {
      if (buf.includes("```")) {
        const parts = buf.split("```");
        buf = "";
        for (let i = 0; i < parts.length; i++) {
          if (!inFence && parts[i].trim()) onSentence(parts[i].trim());
          if (i < parts.length - 1) inFence = !inFence;
        }
        return;
      }
      if (inFence) return;
      const m = buf.match(/^([\s\S]*?[.!?])(\s+|\n+)/);
      const nl = buf.match(/^([\s\S]*?)\n+/);
      const pick2 = m && m[1].trim().length >= MIN_SENTENCE_CHARS ? m : nl && nl[1].trim().length >= MIN_SENTENCE_CHARS ? nl : null;
      if (pick2) {
        const sentence = pick2[1].trim();
        buf = buf.slice(pick2[0].length);
        if (sentence) onSentence(sentence);
        continue;
      }
      if (force) {
        const tail = buf.trim();
        buf = "";
        if (tail) onSentence(tail);
      }
      return;
    }
  };
  return {
    push(delta) {
      if (!enabled2 || !delta) return;
      buf += delta;
      drain(false);
    },
    flush() {
      drain(true);
    }
  };
}

// src/ui/runners/agentTurnPostActions.ts
var vscode26 = __toESM(require("vscode"));
init_contextConfigTypes();
init_scratchpad();
function reportMaxStepsReached(host, maxStepsHit, effectiveMode, activePersona) {
  const limitMsg = `\u26A0\uFE0F Stopped: reached maxAgentSteps limit (${maxStepsHit}). Increase "studioCompanion.maxAgentSteps" in VS Code Settings or set "max_agent_steps" in .studio_companion/config/context_config.json.`;
  host.uiMessages.push({ type: "info", text: limitMsg });
  host.post({ type: "info", message: limitMsg });
  host.post({
    type: "agentStatus",
    status: `Stopped at maxAgentSteps (${maxStepsHit})`,
    phase: activePersona ? `#${activePersona.id.toUpperCase()}` : effectiveMode.toUpperCase()
  });
}
async function runPostTurnVerify(host, turnId) {
  const freshCfg = await readContextConfig();
  const verifyCmd = freshCfg.verify_command;
  const root = vscode26.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!verifyCmd || !root) return;
  const vsCfg = vscode26.workspace.getConfiguration("studioCompanion");
  const termTimeoutMs = resolveClampedInt(freshCfg.terminal_timeout_seconds, vsCfg.get("terminalTimeoutSeconds"), DEFAULT_TERMINAL_TIMEOUT_SECONDS, 5, 600) * 1e3;
  host.post({ type: "agentStatus", status: `Verifying: ${verifyCmd}`, phase: "VERIFY" });
  const vOut = await runStreamingTerminal(`verify_${turnId}`, verifyCmd, root, void 0, termTimeoutMs);
  const failed = /^Tool error:/i.test(vOut);
  const vMsg = `${failed ? "\u26A0\uFE0F Verify failed" : "\u2713 Verify passed"} (${verifyCmd}):
${vOut.slice(0, 600)}`;
  host.uiMessages.push({ type: failed ? "error" : "info", text: vMsg });
  host.post({ type: failed ? "error" : "info", message: vMsg });
}
async function recordTaskTurnCompletion(opts) {
  const { host, turnId, effectiveMode, turnTouchedFiles, editedFileCount, maxStepsHit, lastAssistantSummary, rawText } = opts;
  const filesSummary = turnTouchedFiles.length > 0 ? turnTouchedFiles.join(", ") : "none";
  const outcome = (lastAssistantSummary || rawText).replace(/\s+/g, " ").trim().slice(0, 130);
  void appendWorkLog({ phase: effectiveMode.toUpperCase(), action: outcome, detail: `Files: ${filesSummary} \xB7 Mode: ${effectiveMode}` });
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

// src/ui/runners/agentTurnRunner.ts
async function runNormalAgentTurn(opts) {
  const { host, turnId, rawText, turnModelId, effectiveMode, activePersona, preprocess, reasoningEffort, reasoningControl, signal } = opts;
  const vsCfg = vscode27.workspace.getConfiguration("studioCompanion");
  const ctxCfg = await readContextConfig();
  const batchMs = resolveClampedInt(ctxCfg.stream_batch_interval_ms, vsCfg.get("streamBatchIntervalMs"), DEFAULT_STREAM_BATCH_INTERVAL_MS, 0, 250);
  const batcher = createStreamBatcher(host.post, batchMs);
  const ttsStream = createTtsStreamBuffer(true, (s) => speakPeerText(s, host.post));
  const peerFilter = createPeerToolFilter(effectiveMode, (m) => host.post(m), host.uiMessages);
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
      ttsStream.flush();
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
        onStatus: (status) => host.post({ type: "agentStatus", status: activePersona ? `#${activePersona.id} \xB7 ${status}` : status, phase: activePersona ? `#${activePersona.id.toUpperCase()}` : isPeerMode(effectiveMode) ? "PEER" : (host.getCurrentMode?.() ?? effectiveMode).toUpperCase() }),
        onReasoning: (delta) => {
          turnReasoning += delta;
          batcher.pushReasoning(delta);
        },
        onToken: (delta) => {
          turnAssistant += delta;
          batcher.pushToken(delta);
          ttsStream.push(delta);
        },
        onAssistantTurnEnd: () => {
          flushTurnBuffers();
          host.post({ type: "assistantTurnEnd" });
        },
        onToolStart: (call, requiresApproval, previewDiff, guardrailReason, isEscalation) => {
          batcher.flush();
          if (peerFilter.onStart(call, requiresApproval)) return;
          host.uiMessages.push({ type: "tool", callId: call.id, toolName: call.function.name, toolArgs: call.function.arguments || "{}", diff: previewDiff });
          host.post({ type: "toolStart", call, requiresApproval, previewDiff, guardrailReason, isEscalation });
          if (requiresApproval) void host.notifyUser(isEscalation ? "warn" : "info", isEscalation ? `Studio Companion: ${guardrailReason || call.function.name} \u2014 Human approval required.` : `Studio Companion: Approve ${call.function.name} in chat to continue.`, "Open Chat", () => host.focusChatView());
        },
        onToolOutput: (callId, chunk) => {
          if (!peerFilter.isHidden(callId)) batcher.pushToolOutput(callId, chunk);
        },
        onToolFinish: (callId, result, diff) => {
          batcher.flush();
          if (peerFilter.isHidden(callId)) {
            peerFilter.clearHidden(callId);
            return;
          }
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
        registerSteerInterrupt: host.registerSteerInterrupt,
        getCurrentMode: host.getCurrentMode
      },
      host.currentMethodology,
      activePersona,
      { disableTools: !preprocess.useTools, temperatureOverride: preprocess.temperatureOverride, maxTokensOverride: preprocess.maxTokensOverride, maxTokens: host.maxTokens, autoCompactThreshold: host.autoCompactThreshold, reasoningEffort, reasoningControl }
    );
    if (maxStepsHit !== null && !signal.aborted) reportMaxStepsReached(host, maxStepsHit, effectiveMode, activePersona);
    if (editedFileCount > 0 && !signal.aborted) await runPostTurnVerify(host, turnId);
    if (preprocess.intent === "task") await recordTaskTurnCompletion({ host, turnId, effectiveMode, turnTouchedFiles, editedFileCount, maxStepsHit, lastAssistantSummary, rawText });
    if (editedFileCount > 0) void host.notifyUser("info", `Studio Companion updated ${editedFileCount} file(s). Review changes in chat.`, "Review Changes", () => host.focusChatView());
    if (host.maxTokens && (host.lastPromptTokens ?? 0) >= host.maxTokens * host.autoCompactThreshold && updatedHistory.length >= 2) await host.onCompactNeeded();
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

// src/ui/controllers/turnContextBuilder.ts
var vscode28 = __toESM(require("vscode"));
init_types();
init_context();

// src/engine/context/smartMentions.ts
init_runtimeHost();
init_workspaceRoot();
var import_child_process9 = require("child_process");
var import_util5 = require("util");
var execAsync = (0, import_util5.promisify)(import_child_process9.exec);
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

// src/ui/controllers/turnContextBuilder.ts
init_turnSetup();
async function assembleTurnContextBlocks(opts) {
  const { ctx, text, mode } = opts;
  ctx.attachments.syncActiveFile();
  const blocks = ctx.attachments.buildContextBlocks(opts.attachment);
  if (!opts.skipTargetFolderPrompt) {
    const folder = await resolveTargetFolderIfNeeded({ userText: text, mode, hasManualFiles: ctx.attachments.manualFiles.length > 0 });
    if (folder && folder !== ".") blocks.unshift(`Target Folder Selected by User: ${folder}`);
  }
  blocks.push(...await resolveSmartMentions(text));
  const skillCtx = await resolveSkillsForPrompt(text);
  if (skillCtx) blocks.push(skillCtx);
  if (opts.grounding) blocks.push(opts.grounding);
  if (opts.chatDigest) blocks.push(opts.chatDigest);
  if (mode === "udd") {
    const udd = buildUddGuidanceBlock(text);
    if (udd) blocks.push(udd);
  }
  return blocks.join("\n\n");
}
function createDoubtWaiter(ctx) {
  return (sig) => new Promise((res, rej) => {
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
  });
}
async function compactHistoryIfNearLimit(ctx, mode, attachedContext) {
  const threshold = ctx.modelsCtrl.contextConfig.auto_compact_threshold;
  const maxTokens = ctx.modelsCtrl.getActiveContextLength();
  const sysTokens = estimateTextTokens(getMessageTextContent(buildSystemPrompt(mode).content));
  const currentUsed = Math.max(ctx.sessionCtrl.lastPromptTokens ?? 0, sysTokens + estimateHistoryTokens(ctx.sessionCtrl.history) + estimateTextTokens(attachedContext));
  if (maxTokens && currentUsed >= maxTokens * threshold && ctx.sessionCtrl.history.length >= 2) {
    await ctx.runCompaction();
  }
}
function emitTurnLoadingPulse(ctx, turnModelId, userPrompt, mode, methodology) {
  const enabled2 = vscode28.workspace.getConfiguration("studioCompanion").get("enableLoadingGame") ?? true;
  if (!enabled2) return;
  const pulseModel = ctx.modelsCtrl.contextConfig.fast_model || turnModelId;
  void getOrGenerateLoadingPack({ client: ctx.client, modelId: pulseModel, userPrompt, mode, methodology, forceRefresh: true }).then((pack) => ctx.post({ type: "loadingGamePack", pack }));
}
async function runMethodologyDiscovery2(opts) {
  if (opts.continueRequested || opts.skipMethodologyDiscovery || opts.effectiveMode === "readonly" || opts.methodology === "standard") {
    return { aborted: false, context: "" };
  }
  try {
    const context = await createExpressHost(opts.ctx).runInteractiveDiscoveryIfNeeded(opts.modelId, opts.text, opts.attachedContext, opts.signal);
    return { aborted: false, context };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      opts.ctx.setAbortController(void 0);
      opts.ctx.post({ type: "generationEnd", turnId: opts.turnId });
      return { aborted: true, context: "" };
    }
    return { aborted: false, context: "" };
  }
}

// src/ui/controllers/agentTurnHostFactory.ts
function appendUserTurnToHistory(ctx, userText) {
  const turnImages = [...ctx.attachments.attachedImages];
  if (turnImages.length > 0) {
    const parts = [
      { type: "text", text: userText },
      ...turnImages.map((img) => ({ type: "image_url", image_url: { url: img.dataUrl } }))
    ];
    ctx.sessionCtrl.history.push({ role: "user", content: parts });
    ctx.attachments.attachedImages = [];
    ctx.attachments.emitAttachments();
    return;
  }
  ctx.sessionCtrl.history.push({ role: "user", content: userText });
}
function createAgentTurnHost(opts) {
  const { ctx, mode, methodology, abortController, setPendingEscalation } = opts;
  return {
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
      setPendingEscalation(r);
      ctx.post({ type: "expressEscalation", ...info });
    }),
    consumeSteeringMessages: () => ctx.steeringQueue.splice(0, ctx.steeringQueue.length),
    registerSteerInterrupt: (fn) => ctx.setSteerInterrupt?.(fn),
    getCurrentMode: () => ctx.getMode(),
    emitContextUsage: ctx.emitContextUsage,
    post: ctx.post,
    notifyUser: ctx.notifyUser,
    focusChatView: ctx.focusChatView,
    onCompactNeeded: () => ctx.runCompaction(),
    maxTokens: ctx.modelsCtrl.getActiveContextLength(),
    autoCompactThreshold: ctx.modelsCtrl.contextConfig.auto_compact_threshold
  };
}

// src/engine/routing/intentDeviation.ts
var DEVIATION_SIGNAL_RE = /\b(instead\s+of|rather\s+than|scratch\s+that|forget\s+that|never\s*mind|drop\s+that|cancel\s+that|change\s+of\s+plan|don'?t\s+(create|make|add|use|build)|not\s+a\s+new|why\s+(would|are|did)\s+we|we\s+already\s+have|just\s+(reuse|use)|consolidate\s+into|actually\b)/i;
var STRONG_DEVIATION_RE = /\b(instead\s+of|scratch\s+that|forget\s+that|never\s*mind|change\s+of\s+plan|why\s+would\s+we|we\s+already\s+have)\b/i;
function hasDeviationSignal(text) {
  return DEVIATION_SIGNAL_RE.test(text.trim());
}
function extractLastUserIntent(history) {
  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i];
    if (m.role !== "user" || typeof m.content !== "string") continue;
    const raw = m.content.trim();
    if (!raw || raw.startsWith("[System state update:") || raw.startsWith("[Intent Update")) continue;
    return raw.slice(0, 600);
  }
  return "";
}
function parseDeviationJson(raw) {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    return {
      deviates: typeof parsed.deviates === "boolean" ? parsed.deviates : void 0,
      reason: typeof parsed.reason === "string" ? parsed.reason.trim() : void 0
    };
  } catch {
    return null;
  }
}
async function detectIntentDeviation(opts) {
  const prevIntent = extractLastUserIntent(opts.history);
  if (!prevIntent || !hasDeviationSignal(opts.newText)) {
    return { deviates: false, reason: "", supersedeNote: "" };
  }
  let deviates = STRONG_DEVIATION_RE.test(opts.newText);
  let reason = "New request contradicts or pivots away from the previous plan.";
  try {
    const raw = await opts.client.completeOnce(
      opts.modelId,
      [
        {
          role: "system",
          content: 'Compare the previous user intent with the new user message. Reply ONLY with JSON: {"deviates":true|false,"reason":"1 short sentence"}. Set deviates=true if the new message contradicts, reverses, replaces, or pivots away from the previous approach/plan.'
        },
        {
          role: "user",
          content: `Previous intent:
${prevIntent}

New message:
${opts.newText}`
        }
      ],
      opts.signal,
      0
    );
    const parsed = parseDeviationJson(raw);
    if (parsed && typeof parsed.deviates === "boolean") {
      deviates = parsed.deviates;
      if (parsed.reason) reason = parsed.reason;
    }
  } catch {
    if (!STRONG_DEVIATION_RE.test(opts.newText)) deviates = false;
  }
  if (!deviates) return { deviates: false, reason: "", supersedeNote: "" };
  const supersedeNote = `[Intent Update \u2014 Previous Intent Cleared: ${reason} Discard prior conflicting plans/assumptions and follow ONLY the user's new request. Verify current disk state before editing files.]`;
  return { deviates: true, reason, supersedeNote };
}

// src/ui/controllers/deviationGuard.ts
init_logger();
async function clearOlderIntentIfDeviated(ctx, modelId, newText) {
  const res = await detectIntentDeviation({
    client: ctx.client,
    modelId,
    history: ctx.sessionCtrl.history,
    newText
  });
  if (!res.deviates) return "";
  ctx.setAwaitingExpressPlanConfirm(false);
  ctx.setActiveExpressPersona(null);
  ctx.sessionCtrl.history = ctx.sessionCtrl.history.filter(
    (m) => !(m.role === "user" && typeof m.content === "string" && m.content.startsWith("**Decomposed Plan"))
  );
  ctx.sessionCtrl.history.push({ role: "user", content: res.supersedeNote });
  const cp = await defaultCheckpointStore.getActiveCheckpoint();
  if (cp) await defaultCheckpointStore.clearCheckpoint(cp.kind);
  logInfo("IntentGuard", `Cleared older intent: ${res.reason}`);
  ctx.post({ type: "info", message: `Intent changed \u2014 cleared previous plan: ${res.reason}` });
  return res.supersedeNote;
}

// src/ui/controllers/userMessagePipeline.ts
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
    const { persona: activePersona, cleanedText } = await resolvePersonaFromPrompt2(text, ctx.getStickyPersonaId());
    const baseModelId = activePersona?.model && ctx.modelsCtrl.models.some((m) => m.id === activePersona.model) ? activePersona.model : modelId;
    const route = await withSpan("pipeline.route", { model: baseModelId }, () => resolveTurnRoute({ client: ctx.client, rawText: text, hasAttachments, turnModelId: baseModelId, routing: ctx.modelsCtrl.contextConfig.routing, fastModel: ctx.modelsCtrl.contextConfig.fast_model, availableModels: ctx.modelsCtrl.models, llmRouterTimeoutMs: ctx.modelsCtrl.contextConfig.llm_router_timeout_ms }));
    const preprocess = route.preprocess;
    const turnModelId = activePersona?.model ? baseModelId : route.targetModelId;
    if (mode !== "express" || preprocess.intent !== "task") ctx.setAwaitingExpressPlanConfirm(false);
    const deviationNote = !continueRequested ? await clearOlderIntentIfDeviated(ctx, turnModelId, text) : "";
    turnSpan.setAttribute("intent", preprocess.intent);
    turnSpan.setAttribute("tier", route.tier);
    turnSpan.setAttribute("model", turnModelId);
    turnSpan.setAttribute("effort", route.reasoningEffort);
    logInfo("Pipeline", `mode=${mode} intent=${preprocess.intent} tier=${route.tier} model=${turnModelId} effort=${route.reasoningEffort} expand=${Boolean(preprocess.needsExpansion)} continue=${continueRequested}`);
    let effectivePrompt = activePersona ? cleanedText : text;
    ensureBuiltinModesRegistered();
    const buildModeInput = (attachedContext2 = "") => ({ mode, intent: preprocess.intent, skipExpressPlanner: preprocess.skipExpressPlanner, continueRequested, ctx, modelId, turnModelId, rawText: text, effectivePrompt, attachedContext: attachedContext2, activePersona, continueNote });
    if (continueRequested && mode !== "readonly") {
      const cp = await defaultCheckpointStore.getActiveCheckpoint();
      if (cp && await defaultModeRegistry.dispatchResume(cp.kind, { ...buildModeInput(), checkpoint: cp.checkpoint })) return;
      if (ctx.sessionCtrl.history.length === 0) {
        ctx.post({ type: "info", message: "Nothing to continue \u2014 no active harness, pipeline, or prior session history found." });
        return;
      }
      effectivePrompt = `Resume from where the previous run stopped, crashed, or failed. Inspect the last tool output, error, or unfinished step in history, resolve any blocker, and complete the remaining work without repeating finished steps.${continueNote ? ` Additional user direction: ${continueNote}` : ""}`;
    }
    if (preprocess.intent === "task") await ensureProjectGuidance({ client: ctx.client, modelId: turnModelId, mode, alreadyPrompted: state.guidancePromptedThisSession, onMarkPrompted: state.onMarkGuidancePrompted, post: ctx.post });
    let attachedContext = "";
    if (preprocess.intent !== "conversational" && continueRequested) {
      attachedContext = await withSpan("pipeline.grounding", { intent: preprocess.intent, continue: true }, () => buildGroundingPack(text, preprocess.intent));
    } else if (preprocess.intent !== "conversational") {
      const grounding = preprocess.useTools ? await withSpan("pipeline.grounding", { intent: preprocess.intent, continue: false }, () => buildGroundingPack(text, preprocess.intent)) : "";
      const chatDigest = mode === "harness" || mode === "express" || mode === "auto" || mode === "probe" || mode.startsWith("pipeline:") ? buildRecentChatDigest(ctx.sessionCtrl.history) : "";
      attachedContext = await assembleTurnContextBlocks({ ctx, text, mode, skipTargetFolderPrompt: Boolean(preprocess.skipTargetFolderPrompt), attachment, grounding, chatDigest });
    }
    if ((preprocess.intent === "task" || preprocess.needsExpansion) && !continueRequested) {
      const clarifyAc = new AbortController();
      ctx.setAbortController(clarifyAc);
      try {
        const io = { client: ctx.client, modelId: turnModelId, rawText: effectivePrompt, attachedContext, signal: clarifyAc.signal, post: ctx.post, notifyUser: (l, m, lbl) => ctx.notifyUser(l, m, lbl, ctx.focusChatView), awaitDoubtAnswer: createDoubtWaiter(ctx) };
        if (preprocess.needsExpansion) {
          const exp = await decomposeOrClarify({ ...io, autonomous: mode === "harness" || mode === "auto" });
          effectivePrompt = exp.prompt;
          if (exp.cancelled) {
            ctx.setAbortController(void 0);
            return;
          }
        } else if (mode !== "readonly") effectivePrompt = await clarifyIntentIfNeeded(io);
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") {
          ctx.setAbortController(void 0);
          return;
        }
      }
      ctx.setAbortController(void 0);
    }
    if (await defaultModeRegistry.dispatch(buildModeInput(attachedContext))) return;
    await compactHistoryIfNearLimit(ctx, mode, attachedContext);
    const turnId = `turn_${Date.now()}`;
    ctx.sessionCtrl.markCheckpoint(turnId);
    ctx.sessionCtrl.uiMessages.push({ type: "user", text });
    const abortController = new AbortController();
    ctx.setAbortController(abortController);
    ctx.post({ type: "generationStart", turnId, phase: continueRequested ? "RESUME" : preprocess.intent === "conversational" ? "CHAT" : mode.toUpperCase() });
    emitTurnLoadingPulse(ctx, turnModelId, text, mode, methodology);
    ctx.post({ type: "agentStatus", status: `${route.tier === "chat_no_think" ? "Fast chat (no-think)" : `Effort: ${route.reasoningEffort}`} \xB7 ${turnModelId}`, phase: "PREPROCESS" });
    const discovery = await runMethodologyDiscovery2({ ctx, modelId, text, attachedContext, effectiveMode: mode, methodology, continueRequested, skipMethodologyDiscovery: preprocess.skipMethodologyDiscovery, turnId, signal: abortController.signal });
    if (discovery.aborted) return;
    appendUserTurnToHistory(ctx, [deviationNote, effectivePrompt, attachedContext, discovery.context].filter(Boolean).join("\n\n"));
    ctx.emitContextUsage();
    try {
      ctx.sessionCtrl.history = await runNormalAgentTurn({ host: createAgentTurnHost({ ctx, mode, methodology, abortController, setPendingEscalation: state.setPendingEscalation }), turnId, rawText: text, turnModelId, effectiveMode: mode, activePersona, preprocess, reasoningEffort: route.reasoningEffort, reasoningControl: route.reasoningControl, signal: abortController.signal });
      if (mode !== "readonly") await Promise.all([refreshProjectPadFast(), refreshProjectIndexFast()]);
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

// src/ui/sidebar/sidebarContext.ts
function buildSidebarProviderContext(s) {
  const ctx = {
    client: s.client,
    diffProvider: s.diffProvider,
    micRecorder: s.micRecorder,
    modelsCtrl: s.modelsCtrl,
    sessionCtrl: s.sessionCtrl,
    attachments: s.attachments,
    getMode: s.getMode,
    setMode: s.setMode,
    getMethodology: s.getMethodology,
    setMethodology: s.setMethodology,
    getAwaitingExpressPlanConfirm: s.getAwaitingExpressPlanConfirm,
    setAwaitingExpressPlanConfirm: s.setAwaitingExpressPlanConfirm,
    getActiveExpressPersona: s.getActiveExpressPersona,
    setActiveExpressPersona: s.setActiveExpressPersona,
    getStickyPersonaId: s.getStickyPersonaId,
    setStickyPersonaId: s.setStickyPersonaId,
    getAbortController: s.getAbortController,
    setAbortController: s.setAbortController,
    steeringQueue: s.steeringQueue,
    setSteerInterrupt: s.setSteerInterrupt,
    triggerSteerInterrupt: () => s.getSteerInterrupt()?.(),
    pendingApprovals: s.pendingApprovals,
    getPendingEscalation: s.getPendingEscalation,
    setPendingEscalation: s.setPendingEscalation,
    getPendingDoubt: s.getPendingDoubt,
    setPendingDoubt: s.setPendingDoubt,
    emitContextUsage: s.emitContextUsage,
    persistSession: s.persistSession,
    resetSession: s.resetSession,
    refreshModels: s.refreshModels,
    runCompaction: s.runCompaction,
    handleUserMessage: (m, mode, meth, txt, att) => runUserMessagePipeline({
      ctx,
      guidancePromptedThisSession: s.getGuidancePrompted(),
      onMarkGuidancePrompted: s.markGuidancePrompted,
      setPendingEscalation: s.setPendingEscalation
    }, m, mode, meth, txt, att),
    post: s.post,
    notifyUser: s.notifyUser,
    focusChatView: () => vscode29.commands.executeCommand("studioCompanion.chatView.focus")
  };
  return ctx;
}

// src/ui/sidebar/sidebarDebugReport.ts
var vscode31 = __toESM(require("vscode"));

// src/infra/platform/debugReport.ts
var fs71 = __toESM(require("fs"));
var os9 = __toESM(require("os"));
var path67 = __toESM(require("path"));
var vscode30 = __toESM(require("vscode"));

// src/infra/platform/debugReportMarkdown.ts
function formatDebugReportMarkdown(opts) {
  return [
    "# Studio Companion \u2014 Debug Report & Trace Guide",
    "",
    `- **Generated**: ${(/* @__PURE__ */ new Date()).toISOString()}`,
    `- **Buffered Traces / Spans**: ${opts.traceCount} trace(s), ${opts.spanCount} span(s)`,
    `- **OTLP Trace JSON**: \`${opts.otlpPath}\``,
    `- **Jaeger UI Trace JSON**: \`${opts.jaegerPath}\``,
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
    `2. Open **http://localhost:16686** -> **Search** -> **Upload** -> **Load JSON** -> select \`${opts.jaegerPath}\`.`,
    "",
    "## Redacted Environment & Config Snapshot",
    "",
    "```json",
    opts.snapshotJson,
    "```",
    ""
  ].join("\n");
}

// src/infra/platform/debugReport.ts
async function buildRedactedDebugReport(opts) {
  const cfg = vscode30.workspace.getConfiguration("studioCompanion");
  const ctxCfg = await readContextConfig();
  const baseUrl = cfg.get("baseUrl") || "http://localhost:1234";
  const hasToken = Boolean((cfg.get("apiToken") || "").trim());
  const jaeger = buildJaegerUiTracesJson();
  const report = {
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    extensionVersion: opts.extensionVersion,
    vscodeVersion: vscode30.version,
    platform: `${os9.platform()} ${os9.release()} (${os9.arch()})`,
    memoryMB: {
      total: Math.round(os9.totalmem() / (1024 * 1024)),
      free: Math.round(os9.freemem() / (1024 * 1024))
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
  const root = vscode30.workspace.workspaceFolders?.[0]?.uri.fsPath;
  const outDir = root ? path67.join(root, ".studio_companion", "scratch_pad", "debug_reports") : path67.join(os9.tmpdir(), "studio-companion-debug");
  fs71.mkdirSync(outDir, { recursive: true });
  const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
  const jaeger = buildJaegerUiTracesJson();
  const jaegerPath = path67.join(outDir, `jaeger-trace-${stamp}.json`);
  const otlpPath = path67.join(outDir, `otlp-trace-${stamp}.json`);
  const reportPath = path67.join(outDir, `debug-report-${stamp}.md`);
  fs71.writeFileSync(jaegerPath, JSON.stringify({ data: jaeger.data }, null, 2), "utf8");
  fs71.writeFileSync(otlpPath, JSON.stringify(buildRecentOtlpTracesJson(), null, 2), "utf8");
  const snapshotJson = await buildRedactedDebugReport(opts);
  const md = formatDebugReportMarkdown({
    traceCount: jaeger.data.length,
    spanCount: jaeger.spanCount,
    otlpPath,
    jaegerPath,
    snapshotJson
  });
  fs71.writeFileSync(reportPath, md, "utf8");
  return { reportPath, jaegerPath, otlpPath, spanCount: jaeger.spanCount };
}

// src/ui/sidebar/sidebarDebugReport.ts
async function copySidebarDebugReport(modelsCtrl, mode, methodology, extensionVersion) {
  const report = await buildRedactedDebugReport({
    extensionVersion,
    selectedModelId: modelsCtrl.selectedModelId,
    loadedModelsCount: modelsCtrl.models.filter((m) => m.state === "loaded").length,
    mode,
    methodology
  });
  await vscode31.env.clipboard.writeText(report);
  vscode31.window.showInformationMessage("Studio Companion: Redacted debug report copied to clipboard.");
}
async function createSidebarDebugReport(modelsCtrl, mode, methodology, extensionVersion) {
  const res = await createJaegerDebugReportFiles({
    extensionVersion,
    selectedModelId: modelsCtrl.selectedModelId,
    loadedModelsCount: modelsCtrl.models.filter((m) => m.state === "loaded").length,
    mode,
    methodology
  });
  await vscode31.env.clipboard.writeText(res.jaegerPath);
  await vscode31.window.showTextDocument(await vscode31.workspace.openTextDocument(res.reportPath), { preview: false });
  void vscode31.window.showInformationMessage(`Studio Companion: Debug report created (${res.spanCount} spans).`, "Start Phoenix (uvx)", "Open Phoenix UI").then((pick2) => {
    if (pick2 === "Start Phoenix (uvx)") void vscode31.commands.executeCommand("studioCompanion.launchPhoenix");
    else if (pick2 === "Open Phoenix UI") void vscode31.env.openExternal(vscode31.Uri.parse("http://localhost:6006"));
  });
}

// src/ui/sidebar/sidebarLifecycle.ts
var vscode32 = __toESM(require("vscode"));
init_logger();
async function initializeSidebarView(deps) {
  ensureTerminalConfig();
  await deps.modelsCtrl.reloadConfig();
  const cfg = vscode32.workspace.getConfiguration("studioCompanion");
  if (!deps.sessionCtrl.sessionRestored) {
    deps.setMode(cfg.get("defaultMode") || "manual");
    deps.setMethodology(cfg.get("defaultMethodology") || "standard");
    deps.sessionCtrl.sessionRestored = true;
    const latest = await loadLatestSession();
    if (latest && ((latest.uiMessages?.length ?? 0) > 0 || (latest.history?.length ?? 0) > 0)) {
      deps.sessionCtrl.applyLoadedSession(latest, (m, meth, mod) => {
        deps.setMode(m);
        deps.setMethodology(meth);
        if (mod) deps.modelsCtrl.selectedModelId = mod;
      });
    }
  }
  const mode = deps.getMode();
  const methodology = deps.getMethodology();
  deps.post({ type: "initMode", mode, methodology });
  deps.attachments.syncActiveFile();
  await deps.refreshModels();
  if (deps.modelsCtrl.models.length === 0) {
    deps.post({ type: "info", message: "LM Studio not detected or no models loaded. Start LM Studio local server (port 1234) and click Refresh." });
  }
  if (deps.sessionCtrl.uiMessages.length > 0) {
    deps.post({
      type: "restoreSession",
      session: { id: deps.sessionCtrl.currentSessionId, title: generateSessionTitle(deps.sessionCtrl.uiMessages, deps.sessionCtrl.history), mode, methodology, uiMessages: deps.sessionCtrl.uiMessages }
    });
  }
  deps.emitContextUsage();
  deps.sessionCtrl.emitChangedFiles(mode);
  void emitWorkspaceFileList(deps.post);
  void emitPersonaList(deps.post);
  void emitPipelineList(deps.post);
  const themeCfg = await readThemeConfig();
  deps.post({ type: "themeChanged", theme: themeCfg.theme, fontFamily: themeCfg.fontFamily, overrides: themeCfg.overrides });
  if (cfg.get("enableLoadingGame") ?? true) {
    deps.post({ type: "loadingGamePack", pack: buildLocalLoadingPack() });
    const pulseModel = deps.modelsCtrl.contextConfig.fast_model || deps.modelsCtrl.selectedModelId;
    if (pulseModel) void getOrGenerateLoadingPack({ client: deps.client, modelId: pulseModel }).then((pack) => deps.post({ type: "loadingGamePack", pack }));
  }
}
async function runSidebarCompaction(deps, customFocus) {
  if (!deps.modelsCtrl.selectedModelId) {
    deps.post({ type: "error", message: "Select a model before compacting." });
    return;
  }
  if (deps.sessionCtrl.history.length < 2) {
    deps.post({ type: "info", message: "Conversation is already short enough\u2014nothing to compact." });
    return;
  }
  deps.post({ type: "compacting", active: true });
  try {
    const outcome = await compactConversation(deps.client, deps.modelsCtrl.selectedModelId, deps.sessionCtrl.history, customFocus);
    if (!outcome) return;
    deps.sessionCtrl.history = outcome.newHistory;
    deps.sessionCtrl.lastPromptTokens = null;
    deps.sessionCtrl.uiMessages.push({ type: "compacted", compactResult: outcome.result });
    deps.post({ type: "compacted", result: outcome.result });
    deps.emitContextUsage();
    await deps.persistSession();
  } catch (err) {
    failLoudly("Compaction", "Conversation compaction failed", err, { postToWebview: deps.post });
  } finally {
    deps.post({ type: "compacting", active: false });
  }
}

// src/ui/sidebar/sidebarWebviewMount.ts
var vscode34 = __toESM(require("vscode"));
init_logger();

// src/ui/sidebar/webviewHtml.ts
var vscode33 = __toESM(require("vscode"));

// src/ui/sidebar/settingsHtml.ts
var h = (tip) => `<span class="sp-help" title="${tip.replace(/"/g, "&quot;")}" aria-label="${tip.replace(/"/g, "&quot;")}">?</span>`;
function renderSettingsPopoverHtml() {
  return `<div id="settingsPopover" class="settings-popover hidden">
      <div class="sp-head"><span>Aquarium Settings</span><button id="closeSettingsBtn" class="btn ghost mini">Close</button></div>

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
        <div class="sp-cat">LLM Models, Routing &amp; Connection</div>
        <div class="sp-grid">
          <label><span class="sp-lbl">Provider ${h("Local LLM server backend. Auto-Detect probes LM Studio, Ollama, vLLM, and llama.cpp.")}</span><select id="settingProvider"><option value="auto">Auto-Detect</option><option value="lmstudio">LM Studio</option><option value="ollama">Ollama</option><option value="vllm">vLLM</option><option value="llamacpp">llama.cpp</option><option value="openai-compatible">OpenAI-Compatible</option></select></label>
          <label><span class="sp-lbl">Server URL ${h("HTTP base URL of your local LLM server (default http://localhost:1234).")}</span><input id="settingBaseUrl" type="text" placeholder="http://localhost:1234" /></label>
          <label><span class="sp-lbl">Default Model ${h("Model ID auto-selected on startup.")}</span><select id="settingDefaultModel"><option value="">(Auto / First Loaded)</option></select></label>
          <label><span class="sp-lbl">Small / Fast Model ${h("Lightweight model used for quick chat, intent routing & inline autocomplete so main model stays free for coding.")}</span><select id="settingSmallModel"><option value="">(None / Same as Main)</option></select></label>
          <label><span class="sp-lbl">Routing Strategy ${h("Hybrid: small model for chat, main for coding. Separate Models: also routes light Q&A to small model. Single Model Effort: switches reasoning_effort only.")}</span><select id="settingRoutingStrategy"><option value="hybrid">Hybrid (Small Chat + Main Agent)</option><option value="separate_models">Separate Models</option><option value="single_model_effort">Single Model Effort</option></select></label>
          <label><span class="sp-lbl">Default Effort ${h("Thinking budget for normal turns. None = fastest; High = deepest reasoning (slower).")}</span><select id="settingDefaultEffort"><option value="none">None (No Think)</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
          <label><span class="sp-lbl">Reasoning Control ${h("How thinking is toggled: Auto sends API reasoning_effort + /no_think tag for local models.")}</span><select id="settingReasoningControl"><option value="auto">Auto (API + /no_think)</option><option value="api_effort">API reasoning_effort</option><option value="qwen_no_think">/no_think Tag</option><option value="off">Off</option></select></label>
          <label><span class="sp-lbl">Temperature ${h("Sampling randomness (0 = deterministic code, 0.2 = focused, >0.7 = creative but higher hallucination risk).")}</span><input id="settingTemperature" type="number" min="0" max="2" step="0.1" /></label>
        </div>
        <label class="sp-check"><input id="settingUseLlmRouter" type="checkbox" /> Use Small Model for fast LLM intent routing ${h("Uses the Small Model to classify ambiguous prompts (CHAT/QA/AGENT). Disable if you want zero pre-turn routing calls.")}</label>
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
          <label><span class="sp-lbl">Verify Command ${h("Optional shell command run automatically after file edits (e.g. npm test). Slows turns slightly when set.")}</span><input id="settingVerifyCommand" type="text" placeholder="e.g. npm test" /></label>
        </div>
      </div>

      <div class="sp-section">
        <div class="sp-cat">Timeouts, Limits &amp; Theme</div>
        <label class="sp-check"><input id="settingEnableLoadingGame" type="checkbox" /> Project Pulse while waiting ${h("Prepares project facts & awareness quiz on start and displays a compact window while the model is working. Disable for zero startup/background processing.")}</label>
        <div class="sp-grid">
          <label><span class="sp-lbl">Pulse Mode ${h("Facts Mode rotates project insights; Interactive Quiz tests your awareness of the codebase & execution.")}</span><select id="settingLoadingGameMode"><option value="facts">Facts Mode</option><option value="interactive">Interactive Quiz</option><option value="insights">File Insights</option></select></label>
          <label><span class="sp-lbl">Terminal (s) ${h("Max seconds a terminal/test command may run before timing out. Increase for slow builds/tests.")}</span><input id="settingTerminalTimeout" type="number" min="5" max="600" step="5" /></label>
          <label><span class="sp-lbl">Router Timeout (ms) ${h("Max ms for fast LLM intent classification before falling back to deterministic rules. Lower = snappier fallback.")}</span><input id="settingRouterTimeoutMs" type="number" min="500" max="30000" step="250" /></label>
          <label><span class="sp-lbl">Web Search ${h("Unlimited web search provider. DuckDuckGo works with zero setup; SearXNG uses your self-hosted Docker instance.")}</span><select id="settingWebSearchProvider"><option value="ddg">DuckDuckGo (Default)</option><option value="searxng">SearXNG (Docker)</option></select></label>
          <label><span class="sp-lbl">SearXNG URL ${h('Base URL of your self-hosted SearXNG instance (default http://localhost:8080). Run "Setup / Start SearXNG (Docker)" from the menu.')}</span><input id="settingSearxngUrl" type="text" placeholder="http://localhost:8080" /></label>
          <label><span class="sp-lbl">Theme ${h("Visual color palette for the Studio Companion sidebar.")}</span><select id="settingTheme"><option value="default">Default</option><option value="cyberpunk">Cyberpunk</option><option value="aurora">Aurora</option><option value="sunset">Sunset</option><option value="oceanic">Oceanic</option><option value="synthwave">Synthwave</option></select></label>
        </div>
      </div>
    </div>`;
}

// src/ui/sidebar/webviewIcons.ts
var ICON_REFRESH = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M13.5 2v4h-4l1.5-1.5A4.5 4.5 0 1 0 12.4 9h1.5a6 6 0 1 1-1.9-5.5L13.5 2z"/></svg>';
var ICON_SESSIONS = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1.5a6.5 6.5 0 1 0 6.5 6.5A6.51 6.51 0 0 0 8 1.5zm0 11.7A5.2 5.2 0 1 1 13.2 8 5.21 5.21 0 0 1 8 13.2zm.65-8.45H7.35v3.9l3.38 2.03.67-1.1-2.75-1.63V4.75z"/></svg>';
var ICON_SETTINGS = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M9.1 1.5l.4 1.6c.4.1.8.3 1.1.5l1.5-.8 1.1 1.1-.8 1.5c.2.3.4.7.5 1.1l1.6.4v1.6l-1.6.4c-.1.4-.3.8-.5 1.1l.8 1.5-1.1 1.1-1.5-.8c-.3.2-.7.4-1.1.5l-.4 1.6H6.9l-.4-1.6c-.4-.1-.8-.3-1.1-.5l-1.5.8-1.1-1.1.8-1.5c-.2-.3-.4-.7-.5-1.1l-1.6-.4V6.9l1.6-.4c.1-.4.3-.8.5-1.1l-.8-1.5 1.1-1.1 1.5.8c.3-.2.7-.4 1.1-.5l.4-1.6h2.2zM8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>';
var ICON_PLUS = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M7 2v5H2v2h5v5h2V9h5V7H9V2H7z"/></svg>';
var ICON_ATTACH = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 2a.75.75 0 0 1 .75.75v4.5h4.5a.75.75 0 0 1 0 1.5h-4.5v4.5a.75.75 0 0 1-1.5 0v-4.5h-4.5a.75.75 0 0 1 0-1.5h4.5v-4.5A.75.75 0 0 1 8 2z"/></svg>';
var ICON_MIC = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1a2.5 2.5 0 0 0-2.5 2.5v4a2.5 2.5 0 0 0 5 0v-4A2.5 2.5 0 0 0 8 1zm-4 6.5a.5.5 0 0 0-1 0A5 5 0 0 0 7.5 12.47V14.5H5.5a.5.5 0 0 0 0 1h5a.5.5 0 0 0 0-1H8.5v-2.03A5 5 0 0 0 13 7.5a.5.5 0 0 0-1 0 4 4 0 0 1-8 0z"/></svg>';
var ICON_SEND = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 1.5l13 6.5-13 6.5 2-5.5 6-1-6-1-2-5.5z"/></svg>';

// src/ui/sidebar/webviewHtml.ts
function getNonce() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < 32; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
  return out;
}
function getWebviewHtml(webview, extensionUri) {
  const scriptUri = webview.asWebviewUri(vscode33.Uri.joinPath(extensionUri, "dist", "webview.js"));
  const styleUri = webview.asWebviewUri(vscode33.Uri.joinPath(extensionUri, "dist", "styles.css"));
  const nonce = getNonce();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} data:; media-src ${webview.cspSource} data: blob:; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link href="${styleUri}" rel="stylesheet" />
  <title>Studio Companion</title>
</head>
<body data-theme="default">
  <div id="dropOverlay" class="drop-overlay hidden"><div class="drop-box"><div class="drop-icon">+</div><div class="drop-title">Drop files to attach</div><div class="drop-sub">Files will be added to your prompt context</div></div></div>
  <header class="toolbar">
    <div class="model-row">
      <span id="statusDot" class="dot unloaded" title="Model status"></span>
      <select id="modelSelect" title="Select local model"><option value="">Loading models...</option></select>
      <button id="loadBtn" class="btn secondary mini" title="Load or unload model">Load</button>
      <div class="toolbar-icons">
        <button id="refreshBtn" class="btn icon" title="Refresh models" aria-label="Refresh models">${ICON_REFRESH}</button>
        <span class="toolbar-sep" aria-hidden="true"></span>
        <button id="sessionsBtn" class="btn icon" title="Past sessions (.studio_companion/scratch_pad/sessions)" aria-label="Past sessions">${ICON_SESSIONS}</button>
        <button id="settingsBtn" class="btn icon" title="Provider, Model, Performance &amp; Agent Settings" aria-label="Settings">${ICON_SETTINGS}</button>
        <button id="clearChatBtn" class="btn icon" title="New chat" aria-label="New chat">${ICON_PLUS}</button>
      </div>
    </div>
    <div class="mode-row">
      <select id="modeSelect" class="mode-select" title="Execution mode"><option value="readonly">Ask</option><option value="manual" selected>Agent</option><option value="auto">Auto</option><option value="probe">Probe</option><option value="express">Express</option><option value="harness">Harness</option><option value="udd">Peer Programming</option></select>
      <select id="methodologySelect" class="mode-select methodology-select" title="Development methodology (Standard, TDD, BDD, DDD, HDD)"><option value="standard" selected>Std</option><option value="tdd">TDD</option><option value="bdd">BDD</option><option value="ddd">DDD</option><option value="hdd">HDD</option></select>
    </div>
    ${renderSettingsPopoverHtml()}
    <div id="expressProgressBar" class="express-progress-bar hidden"><div class="epb-top"><span id="epbLabel">Task 1/1</span><span id="epbAttempt" class="epb-attempt">Attempt 1/3</span></div><div class="epb-track"><div id="epbFill" class="epb-fill"></div></div></div>
  </header>
  <div id="attentionBanner" class="attention-banner hidden"><span id="attentionText"></span><button id="attentionJumpBtn" type="button" class="btn primary mini">Jump</button><button id="attentionDismissBtn" type="button" class="btn ghost mini">\u2715</button></div>
  <main id="chatLog" class="chat-log">
    <div class="empty-state">
      <div class="empty-badge">LOCAL AI</div><div class="empty-title">Studio Companion</div>
      <div class="empty-sub">Use <code>@file</code>, <code>#persona</code>, <code>/push</code>, or drop images.</div>
      <div class="empty-actions">
        <button type="button" class="quick-pill" data-prompt="Explain what the active file does and highlight any potential issues.">Explain open file</button>
        <button type="button" class="quick-pill" data-prompt="Review the active file for bugs, edge cases, and error handling gaps.">Find bugs</button>
        <button type="button" class="quick-pill" data-prompt="Write comprehensive unit tests for the active file.">Write tests</button>
        <button type="button" class="quick-pill" data-prompt="How do I run and test this project?">How to run</button>
      </div>
    </div>
  </main>
  <div id="loadingGameCard" class="loading-game-card hidden"></div>
  <div id="liveStatus" class="live-status hidden"><span class="pulse-dot"></span><span id="livePhase" class="live-phase">WORKING</span><span id="liveStatusText" class="live-status-text">Working...</span><span id="liveTimer" class="live-timer">0.0s</span></div>
  <div id="changedFilesTray" class="changed-files-tray hidden"></div>
  <footer id="composer" class="composer">
    <div id="planEditBanner" class="plan-edit-banner hidden"><span>Editing Express Plan \u2014 describe what to add or change</span><button id="cancelPlanEditBtn" class="btn ghost mini">Cancel</button></div>
    <div id="atMenu" class="at-menu hidden"></div>
    <div class="voice-strip" role="toolbar" aria-label="Voice controls"><button id="micBtn" class="btn icon mic-btn" title="Voice input (record &amp; transcribe)" aria-label="Voice input">${ICON_MIC}</button><span class="toolbar-sep" aria-hidden="true"></span><button id="ttsBtn" class="btn icon mic-btn active" title="Voice ON (click to mute)" aria-label="Toggle voice">\u{1F50A}</button><button id="ttsStopBtn" class="btn icon mic-btn" title="Stop speaking" aria-label="Stop speaking">\u23F9</button><select id="ttsSpeedSelect" class="mode-select tts-speed-select" title="Voice speed"><option value="0.75">0.75x</option><option value="1" selected>1x</option><option value="1.25">1.25x</option><option value="1.5">1.5x</option><option value="1.75">1.75x</option><option value="2">2x</option><option value="2.5">2.5x</option><option value="3">3x</option></select></div>
    <div class="composer-card">
      <div id="chipsRow" class="chips-row"></div>
      <textarea id="promptInput" rows="1" placeholder="Ask anything\u2026 (@ files, # persona, / commands)"></textarea>
      <div class="composer-bottom">
        <div class="left-actions">
          <div class="attach-menu-wrap">
            <button id="attachPlusBtn" type="button" class="btn icon attach-plus-btn" title="Attach files or selection" aria-label="Attach context">${ICON_ATTACH}</button>
            <div id="attachPopover" class="attach-popover hidden">
              <button id="pickFilesBtn" type="button" class="attach-menu-item"><span>Add workspace files\u2026</span><span class="attach-menu-hint">@file</span></button>
              <button id="attachBtn" type="button" class="attach-menu-item"><span>Attach current selection</span><span class="attach-menu-hint">editor</span></button>
            </div>
          </div>
          <button id="contextMeterBtn" class="context-pill" title="Click for token breakdown &amp; compaction"><span class="meter-ring"><span id="meterFill" class="meter-fill"></span></span><span id="meterLabel">--</span></button>
        </div>
        <div class="right-actions">
          <button id="sendBtn" class="btn primary send-btn" title="Send message">${ICON_SEND}</button>
        </div>
      </div>
    </div>
    <div id="contextPopover" class="context-popover hidden">
      <div id="contextBreakdown" class="context-breakdown"></div>
      <div class="context-popover-actions"><button id="viewContextBtn" class="btn ghost mini" title="Inspect everything currently in the context window">View Context</button><button id="editContextLimitBtn" class="btn ghost mini" title="Open .studio_companion/config/context_config.json">Edit Limit</button><button id="compactNowBtn" class="btn secondary mini">Compact Now</button></div>
    </div>
  </footer>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

// src/ui/sidebar/sidebarWebviewMount.ts
function mountSidebarWebview(deps) {
  const { webviewView, extensionUri, attention, disposables } = deps;
  webviewView.webview.options = { enableScripts: true, localResourceRoots: [vscode34.Uri.joinPath(extensionUri, "dist")] };
  webviewView.webview.html = getWebviewHtml(webviewView.webview, extensionUri);
  disposables.push(attention.attachView(webviewView));
  const routerHost = createRouterHost(deps.getProviderContext(), () => initializeSidebarView(deps.getLifecycleDeps()));
  webviewView.webview.onDidReceiveMessage(async (msg) => {
    attention.clear();
    try {
      await routeWebviewMessage(routerHost, msg);
    } catch (err) {
      failLoudly(`WebviewMessage:${String(msg?.type || "unknown")}`, `Failed handling "${String(msg?.type || "unknown")}"`, err, { postToWebview: deps.post });
    }
  });
}
function attachActiveEditorSelection(post) {
  const sel = getActiveSelection();
  if (!sel) {
    vscode34.window.showInformationMessage("Select some code in an editor first.");
    return;
  }
  post({ type: "selectionAttached", selection: sel });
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
  attachments = new AttachmentManager({ post: (m) => this.post(m), getSelectedModel: () => this.modelsCtrl.getSelectedModel(), onAttachmentsChanged: () => this.emitContextUsage() });
  dispose() {
    this.attention.dispose();
    this.abortController?.abort();
    this.micRecorder.cancel();
    this.disposables.forEach((d) => d.dispose());
  }
  resolveWebviewView(webviewView) {
    this.view = webviewView;
    mountSidebarWebview({ webviewView, extensionUri: this.extensionUri, attention: this.attention, disposables: this.disposables, getProviderContext: () => this.getProviderContext(), getLifecycleDeps: () => this.getLifecycleDeps(), post: (m) => this.post(m) });
  }
  getSelectedModelId = () => this.modelsCtrl.selectedModelId;
  refreshModels = () => this.modelsCtrl.refreshModels(() => this.emitContextUsage());
  prefillPrompt = (text) => this.post({ type: "prefillPrompt", text });
  runInlineEdit = () => runInlineQuickEdit(this.client, this.diffProvider, this.modelsCtrl.selectedModelId);
  copyDebugReport = (ver) => copySidebarDebugReport(this.modelsCtrl, this.currentMode, this.currentMethodology, ver);
  createDebugReport = (ver) => createSidebarDebugReport(this.modelsCtrl, this.currentMode, this.currentMethodology, ver);
  attachActiveSelection = () => attachActiveEditorSelection((m) => this.post(m));
  toggleMic = () => toggleMicRecording(this.micRecorder, (m) => this.post(m));
  startMic = () => startMicRecording(this.micRecorder, (m) => this.post(m));
  stopMic = () => stopMicRecording(this.micRecorder, (m) => this.post(m));
  newChatSession = () => this.resetSession();
  stopActiveRun = () => {
    this.abortController?.abort();
  };
  getLifecycleDeps() {
    return {
      client: this.client,
      modelsCtrl: this.modelsCtrl,
      sessionCtrl: this.sessionCtrl,
      attachments: this.attachments,
      getMode: () => this.currentMode,
      setMode: (m) => {
        this.currentMode = m;
      },
      getMethodology: () => this.currentMethodology,
      setMethodology: (m) => {
        this.currentMethodology = m;
      },
      refreshModels: () => this.refreshModels(),
      emitContextUsage: () => this.emitContextUsage(),
      persistSession: () => this.persistSession(),
      post: (m) => this.post(m)
    };
  }
  getProviderContext() {
    return buildSidebarProviderContext({
      ...this.getLifecycleDeps(),
      diffProvider: this.diffProvider,
      micRecorder: this.micRecorder,
      getAwaitingExpressPlanConfirm: () => this.awaitingExpressPlanConfirm,
      setAwaitingExpressPlanConfirm: (v) => {
        this.awaitingExpressPlanConfirm = v;
      },
      getActiveExpressPersona: () => this.activeExpressPersona,
      setActiveExpressPersona: (p) => {
        this.activeExpressPersona = p;
      },
      getStickyPersonaId: () => this.stickyPersonaId,
      setStickyPersonaId: (id) => {
        this.stickyPersonaId = id;
      },
      getAbortController: () => this.abortController,
      setAbortController: (ac) => {
        this.abortController = ac;
      },
      steeringQueue: this.steeringQueue,
      getSteerInterrupt: () => this.steerInterrupt,
      setSteerInterrupt: (fn) => {
        this.steerInterrupt = fn;
      },
      pendingApprovals: this.pendingApprovals,
      getPendingEscalation: () => this.pendingEscalation,
      setPendingEscalation: (fn) => {
        this.pendingEscalation = fn;
      },
      getPendingDoubt: () => this.pendingDoubt,
      setPendingDoubt: (fn) => {
        this.pendingDoubt = fn;
      },
      getGuidancePrompted: () => this.guidancePromptedThisSession,
      markGuidancePrompted: () => {
        this.guidancePromptedThisSession = true;
      },
      resetSession: () => this.resetSession(),
      runCompaction: (f) => runSidebarCompaction(this.getLifecycleDeps(), f),
      notifyUser: (l, msg, lbl, fn) => this.attention.notify(l, msg, lbl, fn)
    });
  }
  emitContextUsage = () => this.modelsCtrl.emitContextUsage({ mode: this.currentMode, methodology: this.currentMethodology, history: this.sessionCtrl.history, attachmentTokens: this.attachments.getEstimatedTokens(), lastPromptTokens: this.sessionCtrl.lastPromptTokens });
  persistSession = () => this.sessionCtrl.persistCurrentSession({ mode: this.currentMode, methodology: this.currentMethodology, selectedModelId: this.modelsCtrl.selectedModelId });
  resetSession() {
    this.abortController?.abort();
    this.awaitingExpressPlanConfirm = false;
    this.sessionCtrl.resetActiveSessionView({ mode: this.currentMode, methodology: this.currentMethodology, emitUsage: () => this.emitContextUsage() });
  }
  post = (message) => {
    void this.view?.webview.postMessage(message);
  };
};

// src/engine/modes/inline/codeActions.ts
var vscode35 = __toESM(require("vscode"));
var StudioCodeActionProvider = class {
  static providedCodeActionKinds = [
    vscode35.CodeActionKind.QuickFix,
    vscode35.CodeActionKind.Refactor
  ];
  provideCodeActions(_document, range, context) {
    const actions = [];
    if (context.diagnostics.length > 0) {
      const fix = new vscode35.CodeAction(
        "Studio Companion: Fix diagnostics in selection",
        vscode35.CodeActionKind.QuickFix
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
      const explain = new vscode35.CodeAction(
        "Studio Companion: Explain selection",
        vscode35.CodeActionKind.Refactor
      );
      explain.command = {
        command: "studioCompanion.askWithContext",
        title: "Explain selection",
        arguments: ["Explain what this selected code does and point out any potential bugs."]
      };
      actions.push(explain);
      const refactor = new vscode35.CodeAction(
        "Studio Companion: Refactor selection",
        vscode35.CodeActionKind.Refactor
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
var vscode37 = __toESM(require("vscode"));
init_contextConfigTypes();

// src/engine/modes/inline/inlineContext.ts
var vscode36 = __toESM(require("vscode"));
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
function extractFimContext(document, position, contextLines) {
  const startLine = Math.max(0, position.line - contextLines);
  const endLine = Math.min(document.lineCount - 1, position.line + 15);
  const prefix = document.getText(new vscode36.Range(startLine, 0, position.line, position.character));
  const endChar = document.lineAt(endLine).text.length;
  const suffix = document.getText(new vscode36.Range(position.line, position.character, endLine, endChar));
  return { prefix, suffix };
}
async function requestInlineSuggestion(opts) {
  try {
    const raw = await opts.client.completeInline(
      opts.model,
      opts.prefix,
      opts.suffix,
      opts.maxTokens,
      opts.languageId,
      opts.signal
    );
    if (opts.signal.aborted || opts.token.isCancellationRequested) return [];
    const cleaned = cleanCompletionText(raw);
    if (!cleaned) return [];
    return [new vscode36.InlineCompletionItem(cleaned, new vscode36.Range(opts.position, opts.position))];
  } catch (err) {
    if (!(err instanceof Error && err.name === "AbortError")) {
      logInfo("InlineCompletion", `Skipped suggestion: ${err instanceof Error ? err.message : String(err)}`);
    }
    return [];
  }
}

// src/engine/modes/inline/inlineCompletion.ts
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
    const cfg = vscode37.workspace.getConfiguration("studioCompanion");
    if (!(cfg.get("enableInlineAutocomplete") ?? false)) return Promise.resolve([]);
    if (this.client.isBusy()) return Promise.resolve([]);
    const model = (cfg.get("smallModel") || cfg.get("fastModel") || "").trim() || this.getActiveModelId();
    if (!model) return Promise.resolve([]);
    const debounceMs = resolveClampedInt(null, cfg.get("autocompleteDebounceMs"), 350, 50, 2e3);
    const maxTokens = resolveClampedInt(null, cfg.get("autocompleteMaxTokens"), 64, 16, 256);
    const contextLines = resolveClampedInt(null, cfg.get("autocompleteContextLines"), 40, 10, 150);
    return new Promise((resolve9) => {
      this.pendingResolve = resolve9;
      const cancelSub = token.onCancellationRequested(() => {
        cancelSub.dispose();
        this.cancelPending();
      });
      this.pendingTimer = setTimeout(async () => {
        this.pendingTimer = void 0;
        const clearResolve = (items) => {
          cancelSub.dispose();
          if (this.pendingResolve === resolve9) this.pendingResolve = void 0;
          resolve9(items);
        };
        if (token.isCancellationRequested || this.client.isBusy()) {
          clearResolve([]);
          return;
        }
        const { prefix, suffix } = extractFimContext(document, position, contextLines);
        if (!prefix.trim() && context.triggerKind === vscode37.InlineCompletionTriggerKind.Automatic) {
          clearResolve([]);
          return;
        }
        const ac = new AbortController();
        this.activeAbort = ac;
        try {
          const items = await requestInlineSuggestion({ client: this.client, model, prefix, suffix, maxTokens, languageId: document.languageId, position, signal: ac.signal, token });
          clearResolve(items);
        } finally {
          if (this.activeAbort === ac) this.activeAbort = void 0;
        }
      }, debounceMs);
    });
  }
};

// src/extension.ts
init_logger();
init_runtimeHost();

// src/infra/platform/vscodeHost.ts
var vscode40 = __toESM(require("vscode"));

// src/infra/platform/vscodeEditorHost.ts
var vscode39 = __toESM(require("vscode"));

// src/infra/platform/vscodeEditorNav.ts
var vscode38 = __toESM(require("vscode"));
var path68 = __toESM(require("path"));
function resolveEditorUri(relPath) {
  const root = vscode38.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root || !relPath) return null;
  const resolved = path68.resolve(root, relPath);
  if (resolved !== root && !resolved.startsWith(root + path68.sep)) return null;
  return vscode38.Uri.file(resolved);
}
function findPos(doc, lineNum, symbol) {
  const zeroLine = Math.max(0, Math.min(doc.lineCount - 1, Math.floor(lineNum) - 1));
  const lineText = doc.lineAt(zeroLine).text;
  const col = symbol ? Math.max(0, lineText.indexOf(symbol)) : Math.max(0, lineText.search(/\S/));
  return new vscode38.Position(zeroLine, col);
}
async function getEditorSymbols(relPath) {
  const uri = resolveEditorUri(relPath);
  if (!uri) return [];
  const symbols = await vscode38.commands.executeCommand("vscode.executeDocumentSymbolProvider", uri);
  if (!symbols?.length) return [];
  const lines = [];
  const walk = (items, depth = 0) => {
    for (const s of items) {
      lines.push(`${"  ".repeat(depth)}${vscode38.SymbolKind[s.kind]} ${s.name} (L${s.range.start.line + 1}-${s.range.end.line + 1})`);
      if (s.children.length) walk(s.children, depth + 1);
    }
  };
  walk(symbols);
  return lines;
}
async function findEditorReferences(relPath, line, symbol) {
  const uri = resolveEditorUri(relPath);
  if (!uri) return `Tool error: Invalid workspace path "${relPath}".`;
  const doc = await vscode38.workspace.openTextDocument(uri);
  const pos = findPos(doc, line, symbol);
  const locs = await vscode38.commands.executeCommand("vscode.executeReferenceProvider", uri, pos) || [];
  if (!locs.length) return `No references found for ${symbol || "symbol"} at ${relPath}:${pos.line + 1}.`;
  const lines = await Promise.all(locs.slice(0, 35).map(async (loc) => {
    const refRel = vscode38.workspace.asRelativePath(loc.uri, false);
    try {
      const refDoc = await vscode38.workspace.openTextDocument(loc.uri);
      return `${refRel}:${loc.range.start.line + 1} | ${refDoc.lineAt(loc.range.start.line).text.trim().slice(0, 120)}`;
    } catch {
      return `${refRel}:${loc.range.start.line + 1}`;
    }
  }));
  return `References (${locs.length} total, showing ${lines.length}):
${lines.join("\n")}`;
}
async function getEditorDefinition(relPath, line, symbol) {
  const uri = resolveEditorUri(relPath);
  if (!uri) return `Tool error: Invalid workspace path "${relPath}".`;
  const doc = await vscode38.workspace.openTextDocument(uri);
  const pos = findPos(doc, line, symbol);
  const defs = await vscode38.commands.executeCommand("vscode.executeDefinitionProvider", uri, pos) || [];
  if (!defs.length) return `No definition found for ${symbol || "symbol"} at ${relPath}:${pos.line + 1}.`;
  const first = defs[0];
  const targetUri = "targetUri" in first ? first.targetUri : first.uri;
  const targetRange = "targetSelectionRange" in first && first.targetSelectionRange ? first.targetSelectionRange : "targetRange" in first ? first.targetRange : first.range;
  const defDoc = await vscode38.workspace.openTextDocument(targetUri);
  const startL = Math.max(0, targetRange.start.line);
  const endL = Math.min(defDoc.lineCount - 1, startL + 6);
  const preview = Array.from({ length: endL - startL + 1 }, (_, i) => `${startL + i + 1}: ${defDoc.lineAt(startL + i).text}`).join("\n");
  return `Definition at ${vscode38.workspace.asRelativePath(targetUri, false)}:${startL + 1}
${preview}`;
}

// src/infra/platform/vscodeEditorHost.ts
function createVscodeEditorHost(diffProvider) {
  const dp = diffProvider ?? new DiffContentProvider();
  return {
    getDiagnostics(filterPath) {
      const out = [];
      for (const [uri, diags] of vscode39.languages.getDiagnostics()) {
        const rel = vscode39.workspace.asRelativePath(uri, false);
        if (filterPath && rel !== filterPath) continue;
        for (const d of diags) {
          out.push(`${rel}:${d.range.start.line + 1}: [${vscode39.DiagnosticSeverity[d.severity]}] ${d.message}`);
        }
      }
      return out;
    },
    getSymbols: getEditorSymbols,
    findReferences: findEditorReferences,
    getDefinition: getEditorDefinition,
    async findFiles(glob, exclude, limit) {
      const uris = await vscode39.workspace.findFiles(glob, exclude, limit);
      return uris.map((u) => vscode39.workspace.asRelativePath(u, false)).sort();
    },
    async openDiff(leftId, leftText, rightPath, title) {
      const rightUri = resolveEditorUri(rightPath);
      if (!rightUri) return;
      const leftUri = dp.setContent(leftId, leftText);
      await vscode39.commands.executeCommand("vscode.diff", leftUri, rightUri, title);
    },
    async openDiffProposed(leftPath, rightId, rightText, title) {
      const leftUri = leftPath ? resolveEditorUri(leftPath) : null;
      const lUri = leftUri ?? dp.setContent(`empty_${rightId}`, "");
      const rUri = dp.setContent(rightId, rightText);
      await vscode39.commands.executeCommand("vscode.diff", lUri, rUri, title);
    },
    getActiveEditorContext() {
      const ed = vscode39.window.activeTextEditor;
      const openFiles = Array.from(new Set(vscode39.window.tabGroups.all.flatMap((g) => g.tabs).map((t) => t.input?.uri).filter((u) => Boolean(u && u.scheme === "file")).map((u) => vscode39.workspace.asRelativePath(u, false))));
      if (!ed || ed.document.uri.scheme !== "file") return { openFiles };
      const sel = !ed.selection.isEmpty ? ed.document.getText(ed.selection) : void 0;
      return { relPath: vscode39.workspace.asRelativePath(ed.document.uri, false), languageId: ed.document.languageId, selection: sel, openFiles };
    }
  };
}

// src/infra/platform/vscodeHost.ts
function createVscodeRuntimeHost(outputChannel, diffProvider) {
  return {
    getWorkspaceRoot() {
      const activeUri = vscode40.window.activeTextEditor?.document.uri;
      if (activeUri) {
        const folder = vscode40.workspace.getWorkspaceFolder(activeUri);
        if (folder) return folder.uri.fsPath;
      }
      return vscode40.workspace.workspaceFolders?.[0]?.uri.fsPath;
    },
    getSetting(key, defaultValue) {
      const cfg = vscode40.workspace.getConfiguration("studioCompanion");
      return defaultValue === void 0 ? cfg.get(key) : cfg.get(key, defaultValue);
    },
    async updateSetting(key, value) {
      await vscode40.workspace.getConfiguration("studioCompanion").update(key, value, vscode40.ConfigurationTarget.Global);
    },
    log(_level, line) {
      outputChannel.appendLine(line);
    },
    showLogs() {
      outputChannel.show(true);
    },
    notifyError(message, actionLabel, onAction) {
      if (actionLabel && onAction) {
        void vscode40.window.showErrorMessage(`Studio Companion \u2014 ${message}`, actionLabel).then((picked) => {
          if (picked === actionLabel) onAction();
        });
      } else {
        void vscode40.window.showErrorMessage(`Studio Companion \u2014 ${message}`);
      }
    },
    editor: createVscodeEditorHost(diffProvider)
  };
}

// src/infra/platform/troubleshootingGuide.ts
var vscode41 = __toESM(require("vscode"));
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
  const doc = await vscode41.workspace.openTextDocument({
    content: TROUBLESHOOTING_GUIDE_MD,
    language: "markdown"
  });
  await vscode41.window.showTextDocument(doc, { preview: false });
}

// src/infra/platform/debugManual.ts
var vscode42 = __toESM(require("vscode"));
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
  const doc = await vscode42.workspace.openTextDocument({
    content: DEBUG_MANUAL_MD,
    language: "markdown"
  });
  await vscode42.window.showTextDocument(doc, { preview: false });
}

// src/ui/sidebar/statusBarMenu.ts
var vscode44 = __toESM(require("vscode"));

// src/ui/sidebar/statusBarQuickPick.ts
var vscode43 = __toESM(require("vscode"));

// src/ui/sidebar/statusBarMenuData.ts
var MENU_CATEGORIES = [
  {
    id: "chat",
    label: "$(comment-discussion) Chat & Code Actions",
    description: "6 actions",
    detail: "Open chat, mic toggle, send selection, ask about code, inline edit, shortcuts",
    items: [
      { label: "$(comment-discussion) Open Chat", description: "Focus Aquarium sidebar", commandId: "studioCompanion.openChat" },
      { label: "$(selection) Send Selection to Chat", description: "Attach active editor selection", commandId: "studioCompanion.attachSelection" },
      { label: "$(question) Ask About Code", description: "Attach selection & ask a question", commandId: "studioCompanion.askWithContext" },
      { label: "$(sparkle) Inline Quick Edit", description: "Ctrl+Alt+K / Cmd+Alt+K", commandId: "studioCompanion.inlineEdit" },
      { label: "$(mic) Toggle Microphone", description: "Ctrl+Alt+M / Cmd+Alt+M", commandId: "studioCompanion.toggleMic" },
      { label: "$(keyboard) Keyboard Shortcuts", description: "Assign Aquarium shortcuts", commandId: "studioCompanion.openShortcuts" }
    ]
  },
  {
    id: "models",
    label: "$(symbol-misc) Models & MCP",
    description: "4 actions",
    detail: "Default model, fast/small model, refresh models, reload MCP servers",
    items: [
      { label: "$(symbol-misc) Select Default Model", description: "Pick primary coding model", commandId: "studioCompanion.selectDefaultModel" },
      { label: "$(zap) Select Fast / Small Model", description: "Pick small model for chat & routing", commandId: "studioCompanion.selectFastModel" },
      { label: "$(refresh) Refresh Models", description: "Reload model list from provider", commandId: "studioCompanion.refreshModels" },
      { label: "$(plug) Reload MCP Servers", description: "Reconnect configured MCP servers", commandId: "studioCompanion.reloadMcp" }
    ]
  },
  {
    id: "config",
    label: "$(folder-library) Project Configuration & Indexes",
    description: "9 actions",
    detail: "System prompt, /project_index, /project_read, design guide, ruleset, personas, pipelines, theme, settings",
    items: [
      { label: "$(note) Edit Project System Prompt", description: ".studio_companion/config/system_prompt.md", commandId: "studioCompanion.editSystemPrompt" },
      { label: "$(list-tree) Build File Index (/project_index)", description: "Build & open .studio_companion/scratch_pad/project_index/_index.md", commandId: "studioCompanion.buildProjectFileIndex" },
      { label: "$(map) Index Project (/project_read)", description: "Build & open .studio_companion/project_pad/_index.md", commandId: "studioCompanion.indexProject" },
      { label: "$(compass) Edit Project Design Guide", description: ".studio_companion/config/rules.md", commandId: "studioCompanion.editDesignRules" },
      { label: "$(law) Edit Project Ruleset", description: ".studio_companion/config/ruleset.md", commandId: "studioCompanion.editRuleset" },
      { label: "$(person-add) Create or Open Persona", description: ".studio_companion/config/personas/", commandId: "studioCompanion.createPersona" },
      { label: "$(workflow) Create or Open Pipeline", description: ".studio_companion/config/pipelines/", commandId: "studioCompanion.createPipeline" },
      { label: "$(paintcan) Edit Panel Theme Config", description: ".studio_companion/config/theme_config.json", commandId: "studioCompanion.editThemeConfig" },
      { label: "$(gear) Open Aquarium Settings", description: "VS Code extension settings", commandId: "workbench.action.openSettings", args: ["studioCompanion"] }
    ]
  },
  {
    id: "diagnostics",
    label: "$(pulse) Logs, Tracing & Diagnostics",
    description: "7 actions",
    detail: "Logs, Arize Phoenix Trace UI, debug manual, freeze guide, debug reports",
    items: [
      { label: "$(output) Open Logs", description: "Show Aquarium output channel", commandId: "studioCompanion.openLogs" },
      { label: "$(pulse) Start Arize Phoenix (Trace UI)", description: "Launch OTLP trace viewer on :6006", commandId: "studioCompanion.launchPhoenix" },
      { label: "$(search) Setup / Start SearXNG (Docker)", description: "Launch unlimited local metasearch on :8080", commandId: "studioCompanion.setupSearxng" },
      { label: "$(book) Open Debug Manual", description: "View debugging reference", commandId: "studioCompanion.openDebugManual" },
      { label: "$(lifebuoy) Troubleshooting & Freeze Guide", description: "Local model & freeze prevention tips", commandId: "studioCompanion.troubleshootingGuide" },
      { label: "$(bug) Create Debug Report", description: "Generate diagnostic report file", commandId: "studioCompanion.createDebugReport" },
      { label: "$(clippy) Copy Debug Report", description: "Copy diagnostic report to clipboard", commandId: "studioCompanion.copyDebugReport" }
    ]
  }
];

// src/ui/sidebar/statusBarQuickPick.ts
function stripCodicon(label) {
  return label.replace(/^\$\([^)]+\)\s*/, "");
}
async function pickMenuEntry(title, placeholder, items) {
  return new Promise((resolve9) => {
    const qp = vscode43.window.createQuickPick();
    qp.title = title;
    qp.placeholder = placeholder;
    qp.items = items;
    qp.matchOnDescription = true;
    qp.matchOnDetail = true;
    qp.buttons = [vscode43.QuickInputButtons.Back];
    let settled = false;
    const finish = (outcome) => {
      if (settled) return;
      settled = true;
      qp.dispose();
      resolve9(outcome);
    };
    qp.onDidTriggerButton((btn) => {
      if (btn === vscode43.QuickInputButtons.Back) finish("back");
    });
    qp.onDidAccept(async () => {
      const selected = qp.selectedItems[0];
      if (!selected?.commandId) return;
      finish("done");
      await vscode43.commands.executeCommand(selected.commandId, ...selected.args ?? []);
    });
    qp.onDidHide(() => finish("done"));
    qp.show();
  });
}
function buildAllCommandsItems() {
  const items = [];
  for (const cat of MENU_CATEGORIES) {
    items.push({ label: stripCodicon(cat.label), kind: vscode43.QuickPickItemKind.Separator });
    for (const item of cat.items) {
      items.push({ ...item, detail: stripCodicon(cat.label) });
    }
  }
  return items;
}
async function pickMenuCategory() {
  return new Promise((resolve9) => {
    const qp = vscode43.window.createQuickPick();
    qp.title = "Studio Companion";
    qp.placeholder = "Choose a category (or Search All Commands)...";
    qp.matchOnDescription = true;
    qp.matchOnDetail = true;
    qp.items = [
      ...MENU_CATEGORIES.map((c) => ({ label: c.label, description: c.description, detail: c.detail, categoryId: c.id })),
      { label: "", kind: vscode43.QuickPickItemKind.Separator },
      { label: "$(search) Search All Commands", description: "23 actions", detail: "Filter across every Studio Companion command at once", isSearchAll: true }
    ];
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      qp.dispose();
      resolve9(val);
    };
    qp.onDidAccept(() => {
      const selected = qp.selectedItems[0];
      if (!selected) return;
      if (selected.isSearchAll) {
        finish("all");
        return;
      }
      finish(MENU_CATEGORIES.find((c) => c.id === selected.categoryId));
    });
    qp.onDidHide(() => finish(void 0));
    qp.show();
  });
}

// src/ui/sidebar/statusBarMenu.ts
async function showStudioCompanionQuickMenu() {
  while (true) {
    const choice = await pickMenuCategory();
    if (!choice) return;
    const outcome = choice === "all" ? await pickMenuEntry(
      "Aquarium \u2014 All Commands",
      "Type to filter all commands (click \u2190 to go back)...",
      buildAllCommandsItems()
    ) : await pickMenuEntry(
      `Aquarium \u2014 ${stripCodicon(choice.label)}`,
      "Choose an action (click \u2190 to go back)...",
      choice.items
    );
    if (outcome === "done") return;
  }
}
function createStudioCompanionStatusBar() {
  const item = vscode44.window.createStatusBarItem("studioCompanion.menu", vscode44.StatusBarAlignment.Right, 100);
  item.text = "$(diamond) Aquarium";
  item.tooltip = "Aquarium \u2014 Click for categorized commands, models, config & diagnostics";
  item.command = "studioCompanion.openQuickMenu";
  item.show();
  return item;
}

// src/ui/workspace/extensionConfigCommands.ts
var vscode45 = __toESM(require("vscode"));
init_ruleset();
function toSlug(raw) {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
}
async function openOrCreateTextFile(fileUri, defaultContent) {
  try {
    await vscode45.workspace.fs.stat(fileUri);
  } catch {
    await vscode45.workspace.fs.writeFile(fileUri, Buffer.from(defaultContent, "utf8"));
  }
  await vscode45.window.showTextDocument(await vscode45.workspace.openTextDocument(fileUri), { preview: false });
}
async function openConfigPath(resolver, emptyMsg) {
  const filePath = await resolver();
  if (!filePath) {
    vscode45.window.showInformationMessage(emptyMsg);
    return;
  }
  await vscode45.window.showTextDocument(await vscode45.workspace.openTextDocument(vscode45.Uri.file(filePath)), { preview: false });
}
async function createPersonaCommand() {
  const dirPath = await ensurePersonasDir();
  if (!dirPath) {
    vscode45.window.showInformationMessage("Open a workspace folder to create personas in .studio_companion/config/personas/.");
    return;
  }
  const rawName = await vscode45.window.showInputBox({ prompt: "Enter persona handle (e.g. security-auditor, product-manager)", placeHolder: "security-auditor" });
  const slug = rawName ? toSlug(rawName) : "";
  if (!slug) return;
  await openOrCreateTextFile(vscode45.Uri.joinPath(vscode45.Uri.file(dirPath), `${slug}.md`), `# ${rawName.trim()}

Describe this persona's role, priorities, and rules here.
`);
}
async function createPipelineCommand() {
  const dirPath = await ensurePipelinesDir();
  if (!dirPath) {
    vscode45.window.showInformationMessage("Open a workspace folder to create pipelines in .studio_companion/config/pipelines/.");
    return;
  }
  const rawName = await vscode45.window.showInputBox({ prompt: "Enter pipeline ID (e.g. strict-qa, docs-only)", placeHolder: "strict-qa" });
  const slug = rawName ? toSlug(rawName) : "";
  if (!slug) return;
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
  await openOrCreateTextFile(vscode45.Uri.joinPath(vscode45.Uri.file(dirPath), `${slug}.json`), JSON.stringify(starter, null, 2) + "\n");
}
var editThemeConfigCommand = () => openConfigPath(ensureThemeConfig, "Open a workspace folder to edit .studio_companion/config/theme_config.json.");
var editDesignRulesCommand = () => openConfigPath(ensureRulesFile, "Open a workspace folder to edit .studio_companion/config/rules.md.");
var editRulesetCommand = () => openConfigPath(ensureRulesetFile, "Open a workspace folder to edit .studio_companion/config/ruleset.md.");
async function editSystemPromptCommand() {
  const root = vscode45.workspace.workspaceFolders?.[0]?.uri;
  if (!root) {
    vscode45.window.showInformationMessage("Open a workspace folder to edit .studio_companion/config/system_prompt.md.");
    return;
  }
  const dirUri = vscode45.Uri.joinPath(root, ".studio_companion", "config");
  const fileUri = vscode45.Uri.joinPath(dirUri, "system_prompt.md");
  const legacyUri = vscode45.Uri.joinPath(root, ".studio_companion", "system_prompt.md");
  await vscode45.workspace.fs.createDirectory(dirUri);
  try {
    await vscode45.workspace.fs.stat(fileUri);
  } catch {
    try {
      const legacyBytes = await vscode45.workspace.fs.readFile(legacyUri);
      await vscode45.workspace.fs.writeFile(fileUri, legacyBytes);
      await vscode45.workspace.fs.delete(legacyUri, { useTrash: false });
    } catch {
      await vscode45.workspace.fs.writeFile(fileUri, Buffer.from("# Project System Instructions\n\nAdd coding conventions, architecture rules, or preferred commands for Studio Companion here.\n", "utf8"));
    }
  }
  await vscode45.window.showTextDocument(await vscode45.workspace.openTextDocument(fileUri), { preview: false });
}

// src/ui/workspace/extensionProjectCommands.ts
var vscode46 = __toESM(require("vscode"));
init_logger();
async function openDocIfPresent(uri) {
  try {
    await vscode46.window.showTextDocument(await vscode46.workspace.openTextDocument(uri), { preview: false });
  } catch (err) {
    logWarn("ExtensionCommand", `Could not open ${uri.fsPath}`, err);
  }
}
async function buildProjectFileIndexCommand() {
  const root = vscode46.workspace.workspaceFolders?.[0]?.uri;
  if (!root) {
    vscode46.window.showInformationMessage("Open a workspace folder to build project_index.");
    return;
  }
  const res = await runProjectIndex();
  vscode46.window.showInformationMessage(`Studio Companion: File index updated (${res.totalFiles} files, +${res.added}/~${res.updated}/-${res.removed}).`);
  await openDocIfPresent(vscode46.Uri.joinPath(root, ".studio_companion", "scratch_pad", "project_index", "_index.md"));
}
async function indexProjectCommand(provider) {
  const root = vscode46.workspace.workspaceFolders?.[0]?.uri;
  if (!root) {
    vscode46.window.showInformationMessage("Open a workspace folder to index the project.");
    return;
  }
  await vscode46.window.withProgress({ location: vscode46.ProgressLocation.Notification, title: "Studio Companion: Indexing project (/project_read)..." }, async (p) => {
    const res = await runProjectRead(provider.client, provider.getSelectedModelId(), (msg) => p.report({ message: msg }));
    vscode46.window.showInformationMessage(`Studio Companion: Indexed ${res.totalFiles} files (${res.updatedFiles} updated).`);
  });
  await openDocIfPresent(vscode46.Uri.joinPath(root, ".studio_companion", "project_pad", "_index.md"));
}
async function launchPhoenixCommand() {
  const term = vscode46.window.terminals.find((t) => t.name === "Arize Phoenix") ?? vscode46.window.createTerminal("Arize Phoenix");
  term.show(true);
  const cmd = await commandExists("uvx") ? "uvx arize-phoenix serve" : `${await commandExists("python3") ? "python3" : "python"} -m phoenix.server.main serve`;
  term.sendText(cmd);
  void vscode46.env.openExternal(vscode46.Uri.parse("http://localhost:6006"));
}

// src/ui/workspace/searxngCommand.ts
var crypto2 = __toESM(require("crypto"));
var fs72 = __toESM(require("fs"));
var os10 = __toESM(require("os"));
var path69 = __toESM(require("path"));
var vscode47 = __toESM(require("vscode"));
var SEARXNG_PORT = 8080;
function ensureSearxngConfigDir() {
  const cfgDir = path69.join(os10.homedir(), ".studio_companion", "searxng");
  fs72.mkdirSync(cfgDir, { recursive: true });
  const settingsPath = path69.join(cfgDir, "settings.yml");
  if (!fs72.existsSync(settingsPath)) {
    const secret = crypto2.randomBytes(24).toString("hex");
    const yml = [
      "use_default_settings: true",
      "server:",
      `  secret_key: "${secret}"`,
      "  limiter: false",
      "search:",
      "  formats:",
      "    - html",
      "    - json",
      ""
    ].join("\n");
    fs72.writeFileSync(settingsPath, yml, "utf8");
  }
  return cfgDir;
}
async function setupSearxngCommand() {
  const hasDocker = await commandExists("docker");
  if (!hasDocker) {
    const pick3 = await vscode47.window.showWarningMessage(
      "Studio Companion: Docker is required to run self-hosted SearXNG locally. Install Docker or keep Web Search on DuckDuckGo (default).",
      "Get Docker",
      "Use DuckDuckGo"
    );
    if (pick3 === "Get Docker") void vscode47.env.openExternal(vscode47.Uri.parse("https://docs.docker.com/get-docker/"));
    return;
  }
  const cfgDir = ensureSearxngConfigDir();
  const mountPath = cfgDir.replace(/\\/g, "/");
  const term = vscode47.window.terminals.find((t) => t.name === "SearXNG") ?? vscode47.window.createTerminal("SearXNG");
  term.show(true);
  const startCmd = process.platform === "win32" ? `docker rm -f searxng 2>nul & docker run -d --name searxng -p ${SEARXNG_PORT}:8080 -v "${mountPath}:/etc/searxng:rw" searxng/searxng` : `docker rm -f searxng 2>/dev/null || true; docker run -d --name searxng -p ${SEARXNG_PORT}:8080 -v "${mountPath}:/etc/searxng:rw" searxng/searxng`;
  term.sendText(startCmd);
  const pick2 = await vscode47.window.showInformationMessage(
    `Studio Companion: Starting SearXNG on http://localhost:${SEARXNG_PORT} (JSON API enabled).`,
    "Switch to SearXNG",
    "Open Browser"
  );
  if (pick2 === "Switch to SearXNG") {
    const cfg = vscode47.workspace.getConfiguration("studioCompanion");
    await cfg.update("webSearchProvider", "searxng", vscode47.ConfigurationTarget.Global);
    await cfg.update("searxngUrl", `http://localhost:${SEARXNG_PORT}`, vscode47.ConfigurationTarget.Global);
    vscode47.window.showInformationMessage("Studio Companion: Web Search switched to SearXNG.");
  } else if (pick2 === "Open Browser") {
    void vscode47.env.openExternal(vscode47.Uri.parse(`http://localhost:${SEARXNG_PORT}`));
  }
}

// src/ui/workspace/shortcutActions.ts
var vscode48 = __toESM(require("vscode"));
function registerAquariumShortcutCommands(provider) {
  const focusChat = () => vscode48.commands.executeCommand("studioCompanion.chatView.focus");
  return [
    vscode48.commands.registerCommand("studioCompanion.toggleMic", async () => {
      await focusChat();
      await provider.toggleMic();
    }),
    vscode48.commands.registerCommand("studioCompanion.startMic", async () => {
      await focusChat();
      await provider.startMic();
    }),
    vscode48.commands.registerCommand("studioCompanion.stopMic", () => provider.stopMic()),
    vscode48.commands.registerCommand("studioCompanion.newChat", async () => {
      await focusChat();
      provider.newChatSession();
    }),
    vscode48.commands.registerCommand("studioCompanion.stopGeneration", () => provider.stopActiveRun()),
    vscode48.commands.registerCommand(
      "studioCompanion.openShortcuts",
      () => vscode48.commands.executeCommand("workbench.action.openGlobalKeybindings", "Aquarium")
    ),
    vscode48.commands.registerCommand("studioCompanion.toggleInlineAutocomplete", async () => {
      const cfg = vscode48.workspace.getConfiguration("studioCompanion");
      const next = !cfg.get("enableInlineAutocomplete", false);
      await cfg.update("enableInlineAutocomplete", next, vscode48.ConfigurationTarget.Global);
      void vscode48.window.showInformationMessage(`Aquarium: Inline Autocomplete ${next ? "enabled" : "disabled"}.`);
    })
  ];
}

// src/extension.ts
function syncTracerFromConfig() {
  const c = vscode49.workspace.getConfiguration("studioCompanion");
  const ws = vscode49.workspace.workspaceFolders?.[0]?.name?.replace(/[^a-zA-Z0-9._-]+/g, "-");
  configureTracer({ enabled: c.get("enableTracing", true), endpoint: c.get("traceEndpoint") || c.get("jaegerEndpoint") || "http://localhost:6006/v1/traces", projectName: ws || "studio-companion" });
}
function getExtensionVersion() {
  return String(vscode49.extensions.getExtension("studio-companion.studio-companion")?.packageJSON?.version || "0.13.6");
}
function activate(context) {
  const outputChannel = vscode49.window.createOutputChannel("Aquarium");
  const diffProvider = new DiffContentProvider();
  setRuntimeHost(createVscodeRuntimeHost(outputChannel, diffProvider));
  let syncingProviderCfg = false;
  syncTracerFromConfig();
  logInfo("Extension", "Aquarium activating");
  const provider = new SidebarProvider(context.extensionUri, diffProvider);
  const inlineProvider = new StudioInlineCompletionProvider(provider.client, () => provider.getSelectedModelId());
  context.subscriptions.push(
    outputChannel,
    provider,
    inlineProvider,
    defaultMcpManager,
    createStudioCompanionStatusBar(),
    vscode49.workspace.registerTextDocumentContentProvider(DiffContentProvider.scheme, diffProvider),
    vscode49.window.registerWebviewViewProvider(SidebarProvider.viewType, provider, { webviewOptions: { retainContextWhenHidden: true } }),
    vscode49.languages.registerCodeActionsProvider({ scheme: "file" }, new StudioCodeActionProvider(), { providedCodeActionKinds: StudioCodeActionProvider.providedCodeActionKinds }),
    vscode49.languages.registerInlineCompletionItemProvider([{ scheme: "file" }, { scheme: "untitled" }], inlineProvider)
  );
  context.subscriptions.push(
    vscode49.commands.registerCommand("studioCompanion.openQuickMenu", () => void showStudioCompanionQuickMenu()),
    vscode49.commands.registerCommand("studioCompanion.openChat", () => vscode49.commands.executeCommand("studioCompanion.chatView.focus")),
    vscode49.commands.registerCommand("studioCompanion.attachSelection", () => {
      provider.attachActiveSelection();
      vscode49.commands.executeCommand("studioCompanion.chatView.focus");
    }),
    vscode49.commands.registerCommand("studioCompanion.refreshModels", () => provider.refreshModels()),
    vscode49.commands.registerCommand("studioCompanion.buildProjectFileIndex", () => void buildProjectFileIndexCommand()),
    vscode49.commands.registerCommand("studioCompanion.indexProject", () => void indexProjectCommand(provider)),
    vscode49.commands.registerCommand("studioCompanion.reloadMcp", () => void defaultMcpManager.refreshAll().then((s) => vscode49.window.showInformationMessage(`Aquarium: Loaded ${s.filter((x) => x.connected).length} MCP server(s).`))),
    vscode49.commands.registerCommand("studioCompanion.askWithContext", (prompt) => {
      provider.attachActiveSelection();
      vscode49.commands.executeCommand("studioCompanion.chatView.focus");
      if (prompt) provider.prefillPrompt(prompt);
    }),
    vscode49.commands.registerCommand("studioCompanion.createPersona", () => void createPersonaCommand()),
    vscode49.commands.registerCommand("studioCompanion.createPipeline", () => void createPipelineCommand()),
    vscode49.commands.registerCommand("studioCompanion.editThemeConfig", () => void editThemeConfigCommand()),
    vscode49.commands.registerCommand("studioCompanion.inlineEdit", () => void provider.runInlineEdit()),
    vscode49.commands.registerCommand("studioCompanion.copyDebugReport", () => void provider.copyDebugReport(getExtensionVersion())),
    vscode49.commands.registerCommand("studioCompanion.createDebugReport", () => void provider.createDebugReport(getExtensionVersion())),
    vscode49.commands.registerCommand("studioCompanion.openLogs", () => showLogs()),
    vscode49.commands.registerCommand("studioCompanion.troubleshootingGuide", () => void openTroubleshootingGuide()),
    vscode49.commands.registerCommand("studioCompanion.openDebugManual", () => void openDebugManual()),
    vscode49.commands.registerCommand("studioCompanion.launchPhoenix", () => void launchPhoenixCommand()),
    vscode49.commands.registerCommand("studioCompanion.setupSearxng", () => void setupSearxngCommand()),
    vscode49.workspace.onDidChangeWorkspaceFolders(() => syncTracerFromConfig()),
    vscode49.workspace.onDidChangeConfiguration(async (e) => {
      if (e.affectsConfiguration("studioCompanion.enableTracing") || e.affectsConfiguration("studioCompanion.traceEndpoint") || e.affectsConfiguration("studioCompanion.jaegerEndpoint")) syncTracerFromConfig();
      if (syncingProviderCfg) return;
      const c = vscode49.workspace.getConfiguration("studioCompanion");
      syncingProviderCfg = true;
      try {
        if (e.affectsConfiguration("studioCompanion.provider")) {
          const nextUrl = resolveBaseUrlForProviderChange(c.get("provider") || "auto", c.get("baseUrl") || "");
          if (nextUrl) await c.update("baseUrl", nextUrl, vscode49.ConfigurationTarget.Global);
        } else if (e.affectsConfiguration("studioCompanion.baseUrl")) {
          const nextProv = resolveProviderForUrlChange(c.get("baseUrl") || "", c.get("provider") || "auto");
          if (nextProv) await c.update("provider", nextProv, vscode49.ConfigurationTarget.Global);
        }
      } finally {
        syncingProviderCfg = false;
      }
    }),
    vscode49.commands.registerCommand("studioCompanion.selectFastModel", () => void pickModelForSetting(() => provider.client.listModels(), "fastModel", "Fast / Small Model")),
    vscode49.commands.registerCommand("studioCompanion.selectDefaultModel", () => void pickModelForSetting(() => provider.client.listModels(), "defaultModel", "Default Model")),
    vscode49.commands.registerCommand("studioCompanion.editDesignRules", () => void editDesignRulesCommand()),
    vscode49.commands.registerCommand("studioCompanion.editRuleset", () => void editRulesetCommand()),
    vscode49.commands.registerCommand("studioCompanion.editSystemPrompt", () => void editSystemPromptCommand()),
    ...registerAquariumShortcutCommands(provider)
  );
  void ensureStudioCompanionGitignored(vscode49.workspace.workspaceFolders?.[0]?.uri.fsPath || "");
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
