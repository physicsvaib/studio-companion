import * as fs from 'fs';
import * as path from 'path';
import { getActiveWorkspaceRootPath } from '../infra/storage/workspaceRoot';
import { getSkillsDirPath } from '../infra/storage/companionPaths';
import { readSkillFromEntry, SkillDefinition } from './skillParser';

export type { SkillDefinition };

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
    const parsed = await readSkillFromEntry(skillsDir, ent);
    if (parsed) out.push(parsed);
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
