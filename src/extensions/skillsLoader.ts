import * as fs from 'fs';
import * as path from 'path';
import { getActiveWorkspaceRootPath } from '../infra/storage/workspaceRoot';
import { getSkillsDirPath } from '../infra/storage/companionPaths';

export interface SkillDefinition {
  id: string;
  name: string;
  description: string;
  triggers: string[];
  body: string;
  filePath: string;
}

const STARTER_SKILLS: Array<{ id: string; content: string }> = [
  {
    id: 'clean-code',
    content: `---
name: clean-code
description: Enforce clear naming, modular separation, and zero comments or docstrings
triggers: clean, refactor, naming, review
---
Prefer descriptive variable, function, and class names with small single-responsibility modules. Never write comments or docstrings.
`,
  },
  {
    id: 'test-first',
    content: `---
name: test-first
description: Reproduce bugs or new behavior with a focused test before editing implementation
triggers: test, tests, bug, fix, regression
---
1. Locate or add a minimal unit test that reproduces the bug or specifies the new behavior.
2. Run the test command to confirm the failure or baseline before changing production code.
3. Apply the smallest clean fix, then re-run tests to verify everything passes.
`,
  },
];

function parseFrontmatter(raw: string): { meta: Record<string, string>; body: string } {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: raw.trim() };
  const meta: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.+)$/);
    if (kv) meta[kv[1].toLowerCase()] = kv[2].trim();
  }
  return { meta, body: m[2].trim() };
}

export async function ensureStarterSkill(): Promise<string | null> {
  const root = getActiveWorkspaceRootPath();
  if (!root) return null;
  let firstFile: string | null = null;
  for (const starter of STARTER_SKILLS) {
    const dir = path.join(getSkillsDirPath(root), starter.id);
    const file = path.join(dir, 'SKILL.md');
    await fs.promises.mkdir(dir, { recursive: true });
    if (!fs.existsSync(file)) await fs.promises.writeFile(file, starter.content, 'utf8');
    if (!firstFile) firstFile = file;
  }
  return firstFile;
}

export async function listSkills(): Promise<SkillDefinition[]> {
  const root = getActiveWorkspaceRootPath();
  if (!root) return [];
  const skillsDir = getSkillsDirPath(root);
  if (!fs.existsSync(skillsDir)) return [];

  const entries = await fs.promises.readdir(skillsDir, { withFileTypes: true });
  const out: SkillDefinition[] = [];
  for (const ent of entries) {
    let id = ent.name;
    let filePath = '';
    if (ent.isDirectory()) {
      const candidate = path.join(skillsDir, ent.name, 'SKILL.md');
      if (fs.existsSync(candidate)) filePath = candidate;
    } else if (ent.isFile() && ent.name.toLowerCase().endsWith('.md')) {
      id = ent.name.slice(0, -3);
      filePath = path.join(skillsDir, ent.name);
    }
    if (!filePath) continue;
    try {
      const raw = await fs.promises.readFile(filePath, 'utf8');
      const { meta, body } = parseFrontmatter(raw);
      const triggers = (meta.triggers || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      out.push({
        id: (meta.name || id).toLowerCase(),
        name: meta.name || id,
        description: meta.description || body.split('\n')[0]?.slice(0, 90) || id,
        triggers,
        body,
        filePath,
      });
    } catch { /* skip unreadable skill */ }
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

export async function resolveSkillsForPrompt(text: string): Promise<string> {
  const skills = await listSkills();
  if (!skills.length) return '';
  const lower = text.toLowerCase();
  const explicitMatches = new Set<string>();
  for (const m of text.matchAll(/(?:^|\s)(?:\$|#skill:|\/skill\s+)([a-zA-Z0-9_-]+)/gi)) {
    explicitMatches.add(m[1].toLowerCase());
  }

  const matched = skills.filter((s) => {
    if (explicitMatches.has(s.id) || explicitMatches.has(s.name.toLowerCase())) return true;
    return s.triggers.some((t) => t.length >= 3 && new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower));
  }).slice(0, 3);

  if (!matched.length) return '';
  return matched
    .map((s) => `=== ACTIVE SKILL (${s.name}) ===\n${s.body.slice(0, 2400)}`)
    .join('\n\n');
}
