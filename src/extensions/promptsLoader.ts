import * as fs from 'fs';
import * as path from 'path';
import { getActiveWorkspaceRootPath } from '../infra/storage/workspaceRoot';
import { getPromptsDirPath } from '../infra/storage/companionPaths';

export interface PromptTemplate {
  id: string;
  name: string;
  description: string;
  body: string;
  filePath: string;
}

const STARTER_PROMPT = `---
name: review
description: Review target file or diff for correctness, naming, and edge cases
---
Review {{input}} for correctness, edge cases, clear naming, and separation of concerns.
`;

function parseTemplate(id: string, raw: string, filePath: string): PromptTemplate {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { id, name: id, description: raw.split('\n')[0]?.slice(0, 90) || id, body: raw.trim(), filePath };
  const meta: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.+)$/);
    if (kv) meta[kv[1].toLowerCase()] = kv[2].trim();
  }
  const body = m[2].trim();
  return {
    id: id.toLowerCase(),
    name: meta.name || id,
    description: meta.description || body.split('\n')[0]?.slice(0, 90) || id,
    body,
    filePath,
  };
}

export async function ensureStarterPrompt(): Promise<string | null> {
  const root = getActiveWorkspaceRootPath();
  if (!root) return null;
  const dir = getPromptsDirPath(root);
  const file = path.join(dir, 'review.md');
  await fs.promises.mkdir(dir, { recursive: true });
  if (!fs.existsSync(file)) await fs.promises.writeFile(file, STARTER_PROMPT, 'utf8');
  return file;
}

export async function listPromptTemplates(): Promise<PromptTemplate[]> {
  const root = getActiveWorkspaceRootPath();
  if (!root) return [];
  const dir = getPromptsDirPath(root);
  if (!fs.existsSync(dir)) return [];
  const entries = await fs.promises.readdir(dir, { withFileTypes: true });
  const out: PromptTemplate[] = [];
  for (const ent of entries) {
    if (!ent.isFile() || !ent.name.toLowerCase().endsWith('.md')) continue;
    const id = ent.name.slice(0, -3);
    const full = path.join(dir, ent.name);
    try {
      const raw = await fs.promises.readFile(full, 'utf8');
      out.push(parseTemplate(id, raw, full));
    } catch { /* skip unreadable prompt */ }
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

export async function tryExpandPromptTemplate(text: string): Promise<{ expanded: string; templateName?: string }> {
  const trimmed = text.trim();
  const match = trimmed.match(/^(?:\/|@prompt:)([a-zA-Z0-9_-]+)(?:\s+([\s\S]*))?$/);
  if (!match) return { expanded: text };
  const target = match[1].toLowerCase();
  const arg = (match[2] || '').trim();
  const templates = await listPromptTemplates();
  const found = templates.find((t) => t.id === target || t.name.toLowerCase() === target);
  if (!found) return { expanded: text };
  const expanded = found.body.includes('{{input}}') || found.body.includes('{{arg}}')
    ? found.body.replace(/\{\{(?:input|arg)\}\}/g, arg || 'the current task')
    : (arg ? `${found.body}\n\n${arg}` : found.body);
  return { expanded, templateName: found.name };
}
