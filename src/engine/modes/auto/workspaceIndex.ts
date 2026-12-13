import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { detectRunnerInDir } from '../../../tools/testTools';
import { isSensitiveFilePath } from '../../../core/permissions/secretGuard';

export interface WorkspaceIndex {
  root: string;
  workspaceFiles: string[];
  stack: string;
  testCommand: string | null;
  manifestSummary: string;
  preloadedFiles: Record<string, string>;
}

export async function buildWorkspaceIndex(root: string, goal: string): Promise<WorkspaceIndex> {
  let workspaceFiles: string[] = [];
  try {
    const uris = await vscode.workspace.findFiles('**/*', '**/{node_modules,.git,dist,__pycache__,.venv,venv,.studio_companion}/**', 300);
    workspaceFiles = uris.map((u) => vscode.workspace.asRelativePath(u, false)).filter((p) => !isSensitiveFilePath(p)).sort();
  } catch {
    workspaceFiles = [];
  }

  const runner = detectRunnerInDir(root);
  const manifestParts: string[] = [];
  const hasUv = fs.existsSync(path.join(root, 'uv.lock'));
  const hasVenv = fs.existsSync(path.join(root, '.venv')) || fs.existsSync(path.join(root, 'venv'));
  if (hasUv || hasVenv) {
    manifestParts.push(`Python Env: ${hasUv ? 'uv (uv.lock) + ' : ''}${hasVenv ? '.venv' : 'managed'} (run_terminal auto-activates .venv)`);
  }
  for (const mf of ['pyproject.toml', 'package.json', 'Cargo.toml', 'go.mod']) {
    const full = path.join(root, mf);
    if (fs.existsSync(full)) {
      try {
        manifestParts.push(`--- ${mf} ---\n${fs.readFileSync(full, 'utf8').slice(0, 1500)}`);
      } catch { /* ignore */ }
    }
  }

  const tokens = (goal.toLowerCase().match(/[a-z0-9_./-]{3,}/g) || []).filter((t) => t.length >= 3);
  const scored = workspaceFiles.map((f) => {
    const low = f.toLowerCase();
    let score = 0;
    for (const t of tokens) if (low.includes(t)) score += t.includes('.') || t.includes('/') ? 4 : 2;
    if (/(conftest|models|schema|base\.py|main\.py|app\.py)/i.test(low)) score += 1;
    return { f, score };
  }).sort((a, b) => b.score - a.score || a.f.localeCompare(b.f));

  const preloadedFiles: Record<string, string> = {};
  let budget = 5000;
  for (const { f, score } of scored) {
    if (score < 2 || Object.keys(preloadedFiles).length >= 4 || budget <= 0) break;
    try {
      const full = path.join(root, f);
      const stat = fs.statSync(full);
      if (stat.isDirectory() || stat.size > 40 * 1024) continue;
      const content = fs.readFileSync(full, 'utf8').slice(0, 2200);
      preloadedFiles[f] = content;
      budget -= content.length;
    } catch { /* ignore */ }
  }

  return {
    root,
    workspaceFiles,
    stack: runner.stack,
    testCommand: runner.testCommand,
    manifestSummary: manifestParts.join('\n\n') || `Detected stack: ${runner.stack}, runner: ${runner.runner}`,
    preloadedFiles,
  };
}
