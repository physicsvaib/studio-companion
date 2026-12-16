import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../host/runtimeHost';
import { logWarn } from '../logging/logger';

const RULES_REL = ['.studio_companion', 'config', 'rules.md'];

export const DEFAULT_RULES_TEMPLATE = `# Project Design Guide (rules.md)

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

export function getRulesPath(): string | null {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path.join(root, ...RULES_REL) : null;
}

export async function ensureRulesFile(initialContent = DEFAULT_RULES_TEMPLATE): Promise<string | null> {
  const filePath = getRulesPath();
  if (!filePath) return null;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, initialContent, 'utf8');
    return filePath;
  } catch (err) {
    logWarn('DesignRules', 'Failed ensuring rules.md', err);
    return null;
  }
}

let rulesCache: { path: string; at: number; text: string } | null = null;
export function readRulesTextSync(): string {
  const filePath = getRulesPath();
  if (!filePath) return '';
  const now = Date.now();
  if (rulesCache && rulesCache.path === filePath && now - rulesCache.at < 2000) return rulesCache.text;
  try {
    const text = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8').trim() : '';
    rulesCache = { path: filePath, at: now, text };
    return text;
  } catch { return ''; }
}
