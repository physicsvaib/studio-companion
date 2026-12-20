import * as fs from 'fs';
import * as path from 'path';
import { getTerminalTimeoutMs, runStreamingTerminal } from '../../../tools/terminalExec';
import { captureSnapshot, executeTool, FileSnapshot } from '../../../tools/tools';

export interface RawProbePlan {
  done?: boolean;
  summary?: string;
  problem?: string;
  prediction?: string;
  indicator?: string;
  indicatorCommand?: string | null;
  action?: 'edit' | 'create' | 'command';
  targetPath?: string;
  oldText?: string;
  newText?: string;
  content?: string;
  command?: string;
}

export interface RawAdaptDecision {
  decision?: 'keep' | 'adjust' | 'revert';
  reason?: string;
  done?: boolean;
}

export function isProbeActionError(summary: string): boolean {
  return /^(Tool error:|Error:|Blocked:|Command failed|No valid single-step action)/i.test(summary.trim());
}

export function formatProbeOutcomeDetail(plan: RawProbePlan, verifyCmd: string | null, actionSummary: string, evidence: string): string {
  const target = plan.action === 'command' ? `cmd: \`${plan.command || ''}\`` : `${plan.action || 'action'}: \`${plan.targetPath || 'unknown'}\``;
  const parts = [`- **Action:** ${target} → ${actionSummary.trim().slice(0, 400)}`];
  const ev = (evidence || '').trim();
  if (ev && ev !== actionSummary.trim()) {
    const label = verifyCmd ? `Verify (\`${verifyCmd}\`)` : 'Evidence';
    parts.push(`- **${label}:**\n\`\`\`\n${ev.slice(-600)}\n\`\`\``);
  }
  return parts.join('\n');
}

export function parseJsonBlock<T>(raw: string): T | null {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const match = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] || cleaned.match(/\{[\s\S]*\}/)?.[0] || cleaned;
  try {
    return JSON.parse(match) as T;
  } catch {
    return null;
  }
}

export function readCandidateSnippets(root: string, files?: string[]): string {
  if (!files?.length) return '';
  return files
    .slice(0, 5)
    .map((rel) => {
      try {
        const full = path.join(root, rel);
        if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) return '';
        return `--- ${rel} ---\n${fs.readFileSync(full, 'utf8').slice(0, 2200)}`;
      } catch {
        return '';
      }
    })
    .filter(Boolean)
    .join('\n\n');
}

export async function executeProbeAction(
  plan: RawProbePlan,
  iteration: number,
  root: string,
  touched: Set<string>,
  recordSnapshots: (snapshots: FileSnapshot[]) => Promise<void>
): Promise<{ snap: FileSnapshot | null; actionSummary: string }> {
  if (plan.action === 'create' && plan.targetPath && plan.content !== undefined) {
    const snap = await captureSnapshot('create_file', { path: plan.targetPath });
    const res = await executeTool('create_file', { path: plan.targetPath, content: plan.content });
    if (snap && !isProbeActionError(res.output)) {
      touched.add(plan.targetPath);
      await recordSnapshots([snap]);
    }
    return { snap, actionSummary: res.output };
  }
  if (plan.action === 'edit' && plan.targetPath && plan.oldText && plan.newText !== undefined) {
    const snap = await captureSnapshot('edit_file', { path: plan.targetPath });
    const res = await executeTool('edit_file', { path: plan.targetPath, oldText: plan.oldText, newText: plan.newText });
    if (snap && !isProbeActionError(res.output)) {
      touched.add(plan.targetPath);
      await recordSnapshots([snap]);
    }
    return { snap, actionSummary: res.output };
  }
  if (plan.action === 'command' && plan.command) {
    const actionSummary = await runStreamingTerminal(`probe_cmd_${iteration}`, plan.command, root, undefined, await getTerminalTimeoutMs());
    return { snap: null, actionSummary };
  }
  return { snap: null, actionSummary: 'No valid single-step action produced.' };
}
