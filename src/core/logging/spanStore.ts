import * as fs from 'node:fs';
import * as path from 'node:path';
import { getRuntimeHost } from '../host/runtimeHost';
import { OtlpSpanInput } from './otlpProtobuf';

export interface StoredSpanEntry {
  projectName: string;
  span: OtlpSpanInput;
}

const MAX_PENDING_SPANS = 2000;
const MAX_HISTORY_SPANS = 2000;

function getLogsDir(): string | null {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return null;
  return path.join(root, '.studio_companion', 'scratch_pad', 'logs');
}

function getPendingPath(): string | null {
  const dir = getLogsDir();
  return dir ? path.join(dir, 'pending_spans.jsonl') : null;
}

function getHistoryPath(): string | null {
  const dir = getLogsDir();
  return dir ? path.join(dir, 'spans_history.jsonl') : null;
}

function appendJsonLine(filePath: string, entry: StoredSpanEntry, maxLines: number): void {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.appendFileSync(filePath, `${JSON.stringify(entry)}\n`, 'utf8');
    const stat = fs.statSync(filePath);
    if (stat.size < 2_500_000) return;
    const lines = fs.readFileSync(filePath, 'utf8').split('\n').filter(Boolean);
    if (lines.length > maxLines) {
      fs.writeFileSync(filePath, `${lines.slice(-maxLines).join('\n')}\n`, 'utf8');
    }
  } catch (err) {
    void err;
  }
}

export function persistSpanToDisk(projectName: string, span: OtlpSpanInput): void {
  const entry: StoredSpanEntry = { projectName, span };
  const pending = getPendingPath();
  if (pending) appendJsonLine(pending, entry, MAX_PENDING_SPANS);
  const history = getHistoryPath();
  if (history) appendJsonLine(history, entry, MAX_HISTORY_SPANS);
}

export function readPendingSpansFromDisk(): StoredSpanEntry[] {
  const filePath = getPendingPath();
  if (!filePath || !fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const out: StoredSpanEntry[] = [];
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed) as StoredSpanEntry;
        if (parsed?.projectName && parsed?.span?.traceId && parsed?.span?.spanId) out.push(parsed);
      } catch (err) {
        void err;
      }
    }
    return out;
  } catch (err) {
    void err;
    return [];
  }
}

export function writePendingSpansToDisk(entries: StoredSpanEntry[]): void {
  const filePath = getPendingPath();
  if (!filePath) return;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const trimmed = entries.slice(-MAX_PENDING_SPANS);
    const body = trimmed.length ? `${trimmed.map((e) => JSON.stringify(e)).join('\n')}\n` : '';
    fs.writeFileSync(filePath, body, 'utf8');
  } catch (err) {
    void err;
  }
}

export function groupSpansByProject(entries: StoredSpanEntry[]): Map<string, OtlpSpanInput[]> {
  const byProject = new Map<string, OtlpSpanInput[]>();
  for (const entry of entries) {
    const list = byProject.get(entry.projectName) ?? [];
    list.push(entry.span);
    byProject.set(entry.projectName, list);
  }
  return byProject;
}
