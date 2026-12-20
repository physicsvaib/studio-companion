import * as fs from 'node:fs';
import * as path from 'node:path';

export interface UddConceptEntry {
  name: string;
  status: 'solid' | 'brush_up';
  updatedAt: string;
  searchQuery?: string;
}

const LEDGER_REL = path.join('.studio_companion', 'scratch_pad', 'udd_concepts.md');

export function readUddLedger(root: string): UddConceptEntry[] {
  const file = path.join(root, LEDGER_REL);
  if (!fs.existsSync(file)) return [];
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const out: UddConceptEntry[] = [];
  for (const line of lines) {
    const m = line.match(/^\-\s+\[(solid|brush_up)\]\s+(.+?)(?:\s+\|\s+updated:([^\s|]+))?(?:\s+\|\s+query:(.+))?$/);
    if (!m) continue;
    out.push({
      status: m[1] as 'solid' | 'brush_up',
      name: m[2].trim(),
      updatedAt: m[3]?.trim() || '',
      searchQuery: m[4]?.trim() || undefined,
    });
  }
  return out;
}

export function updateUddLedger(root: string, updates: UddConceptEntry[]): UddConceptEntry[] {
  const current = new Map(readUddLedger(root).map((e) => [e.name.toLowerCase(), e]));
  for (const u of updates) {
    const clean = u.name.trim();
    if (!clean) continue;
    current.set(clean.toLowerCase(), { ...u, name: clean });
  }
  const merged = [...current.values()].sort((a, b) => a.name.localeCompare(b.name));
  const file = path.join(root, LEDGER_REL);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const body = [
    '# UDD Concept Map',
    '',
    ...merged.map((e) => {
      const q = e.searchQuery ? ` | query:${e.searchQuery}` : '';
      return `- [${e.status}] ${e.name} | updated:${e.updatedAt}${q}`;
    }),
    '',
  ].join('\n');
  fs.writeFileSync(file, body, 'utf8');
  return merged;
}

export function getSolidConcepts(entries: UddConceptEntry[]): string[] {
  return entries.filter((e) => e.status === 'solid').map((e) => e.name);
}

export function formatUddLedgerDigest(entries: UddConceptEntry[]): string {
  if (!entries.length) return '';
  const solid = entries.filter((e) => e.status === 'solid').map((e) => e.name);
  const brushUp = entries.filter((e) => e.status === 'brush_up').map((e) => e.name);
  return [
    '[UDD CONCEPT LEDGER]',
    solid.length ? `Proven solid (skip basics, build on them): ${solid.join(', ')}` : '',
    brushUp.length ? `Brush-up spots (connect edits back gently & link resources): ${brushUp.join(', ')}` : '',
  ].filter(Boolean).join('\n');
}
