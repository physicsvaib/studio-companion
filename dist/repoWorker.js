"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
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

// src/workers/repoWorker.ts
var import_worker_threads = require("worker_threads");
var fs3 = __toESM(require("fs"));
var path3 = __toESM(require("path"));

// src/infra/storage/projectPadScanner.ts
var fs2 = __toESM(require("fs"));
var path2 = __toESM(require("path"));

// src/infra/storage/projectPadExtractors.ts
var fs = __toESM(require("fs"));
var path = __toESM(require("path"));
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
    const stat = await fs.promises.stat(fullPath);
    if (stat.size > 256 * 1024) return null;
    const raw = await fs.promises.readFile(fullPath, "utf8");
    const relPath = path.relative(rootDir, fullPath).replace(/\\/g, "/");
    const relDir = path.dirname(relPath).replace(/\\/g, "/");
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
      entries = await fs2.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (results.length >= maxFiles || signal?.aborted) break;
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith(".")) await walk(path2.join(dir, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;
      if (!CODE_EXTS.has(path2.extname(entry.name).toLowerCase())) continue;
      const info = await readScannedFileInfo(rootDir, path2.join(dir, entry.name), entry.name);
      if (!info) continue;
      results.push(info);
      if (results.length % 12 === 0) await yieldEventLoop();
    }
  };
  await walk(rootDir);
  return results;
}

// src/workers/repoWorker.ts
var IGNORED_DIRS2 = /* @__PURE__ */ new Set([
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
async function searchTextInWorker(rootDir, query, extFilter) {
  const hits = [];
  const walk = async (dir) => {
    if (hits.length >= 50) return;
    let entries;
    try {
      entries = await fs3.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (hits.length >= 50) break;
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS2.has(entry.name) && !entry.name.startsWith(".")) await walk(path3.join(dir, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;
      if (extFilter && !entry.name.endsWith(extFilter)) continue;
      const fullPath = path3.join(dir, entry.name);
      try {
        const stat = await fs3.promises.stat(fullPath);
        if (stat.size > 512 * 1024) continue;
        const text = await fs3.promises.readFile(fullPath, "utf8");
        if (!text.includes(query)) continue;
        const rel = path3.relative(rootDir, fullPath).replace(/\\/g, "/");
        const lines = text.split("\n");
        for (let i = 0; i < lines.length && hits.length < 50; i++) {
          if (lines[i].includes(query)) hits.push(`${rel}:${i + 1}: ${lines[i].trim()}`);
        }
      } catch {
      }
    }
  };
  await walk(rootDir);
  return hits;
}
import_worker_threads.parentPort?.on("message", async (req) => {
  try {
    if (req.type === "scanProject") {
      const files = await scanProjectCodeFiles(
        String(req.payload.rootDir || ""),
        Number(req.payload.maxFiles || 400)
      );
      import_worker_threads.parentPort?.postMessage({ id: req.id, ok: true, result: files });
      return;
    }
    if (req.type === "searchText") {
      const hits = await searchTextInWorker(
        String(req.payload.rootDir || ""),
        String(req.payload.query || ""),
        req.payload.extFilter ? String(req.payload.extFilter) : void 0
      );
      import_worker_threads.parentPort?.postMessage({ id: req.id, ok: true, result: hits });
      return;
    }
    import_worker_threads.parentPort?.postMessage({ id: req.id, ok: false, error: `Unknown worker task: ${req.type}` });
  } catch (err) {
    import_worker_threads.parentPort?.postMessage({
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err)
    });
  }
});
//# sourceMappingURL=repoWorker.js.map
