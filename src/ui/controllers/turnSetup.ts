import * as vscode from 'vscode';
import { LMStudioClient } from '../../infra/llm/client';
import { AgentMode, ChatMessage, InteractiveDoubt, MethodologyMode, getMessageTextContent } from '../../infra/llm/types';
import { getMethodologyLabel, runMethodologyDiscovery, saveDiscoveryToScratchpad } from '../../engine/routing/methodology';
import { getSavedTargetFolder, setSavedTargetFolder } from '../../infra/storage/scratchpad';

export { ensureProjectGuidance, exportChatTranscript } from '../workspace/projectSetup';

export function buildRecentChatDigest(history: ChatMessage[], maxChars = 1200): string {
  const recent = history
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .slice(-4)
    .map((m) => {
      const txt = getMessageTextContent(m.content).replace(/\s+/g, ' ').trim();
      return txt ? `${m.role === 'user' ? 'User' : 'Assistant'}: ${txt.slice(0, 320)}` : '';
    })
    .filter(Boolean);
  if (recent.length === 0) return '';
  return `Recent Conversation Context:\n${recent.join('\n').slice(0, maxChars)}`;
}

export async function resolveTargetFolderIfNeeded(opts: {
  userText: string;
  mode: AgentMode;
  hasManualFiles: boolean;
}): Promise<string | null> {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    const pick = await vscode.window.showInformationMessage(
      'No project folder is open. Which folder would you like to work with?',
      'Choose Folder',
      'Cancel'
    );
    if (pick === 'Choose Folder') {
      const chosen = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, canSelectMany: false, openLabel: 'Open Folder' });
      if (chosen?.[0]) await vscode.commands.executeCommand('vscode.openFolder', chosen[0]);
    }
    return null;
  }

  if (opts.mode === 'readonly') return null;
  const wantsFolderChange =
    /\b(change|switch|different|another|other|new)\s+(folder|directory|dir|repo|workspace|project)\b/i.test(opts.userText) ||
    /\bwork\s+(in|on|with)\s+(?:a\s+)?(different|another|other|new)\s+(folder|directory|dir)\b/i.test(opts.userText);

  const savedFolder = await getSavedTargetFolder();
  if (savedFolder && !wantsFolderChange) return savedFolder;

  if (!wantsFolderChange) {
    if (opts.hasManualFiles) return null;
    const hasExplicit = /@\S+/.test(opts.userText) || /[\/\\]/.test(opts.userText) || /\b[a-zA-Z0-9_-]+\.(ts|js|tsx|jsx|py|rs|go|java|cpp|c|h|md|json|yaml|yml|toml|html|css)\b/i.test(opts.userText);
    if (hasExplicit) return null;
  }

  const candidates: Array<{ label: string; description?: string; targetPath: string }> = [];
  if (folders.length > 1) {
    for (const f of folders) candidates.push({ label: `$(folder) ${f.name}`, description: f.uri.fsPath, targetPath: f.name });
  } else {
    const root = folders[0];
    try {
      const entries = await vscode.workspace.fs.readDirectory(root.uri);
      const skip = new Set(['.git', 'node_modules', 'dist', '.studio_companion', 'target', '__pycache__', '.venv']);
      const subdirs = entries.filter(([name, kind]) => kind === vscode.FileType.Directory && !skip.has(name) && !name.startsWith('.')).map(([name]) => name).sort((a, b) => a.localeCompare(b));
      if (subdirs.length < 2) return null;
      candidates.push({ label: `$(root-folder) Entire workspace (${root.name})`, description: 'Work across the whole repository', targetPath: '.' });
      for (const dir of subdirs.slice(0, 20)) candidates.push({ label: `$(folder) ${dir}/`, description: `Scope work to ${dir}/`, targetPath: `${dir}/` });
    } catch { return null; }
  }

  if (candidates.length === 0) return null;
  const picked = await vscode.window.showQuickPick(candidates, {
    placeHolder: wantsFolderChange ? 'Select the new folder you would like to work with' : 'Which folder would you like to work with? (saved in scratch_pad/target_folder.md)',
  });
  if (picked) { await setSavedTargetFolder(picked.targetPath); return picked.targetPath; }
  return savedFolder;
}

export async function runMethodologyDiscoveryStep(opts: {
  client: LMStudioClient;
  modelId: string;
  methodology: MethodologyMode;
  userPrompt: string;
  attachedContext: string;
  signal: AbortSignal;
  post: (msg: unknown) => void;
  notifyUser: (level: 'info' | 'warn', message: string, actionLabel?: string, onAction?: () => void) => Promise<void>;
  focusChatView: () => void;
  awaitDoubtAnswer: (signal: AbortSignal) => Promise<{ skipped: boolean; selected: string[]; otherText: string }>;
}): Promise<string> {
  if (opts.methodology === 'standard') return '';
  const doubt: InteractiveDoubt | null = await runMethodologyDiscovery(
    opts.client, opts.modelId, opts.methodology, opts.userPrompt, opts.attachedContext,
    opts.signal, (s, phase) => opts.post({ type: 'agentStatus', status: s, phase })
  );
  if (!doubt) return '';

  const label = getMethodologyLabel(opts.methodology);
  opts.post({ type: 'methodologyDoubt', methodology: opts.methodology, label, doubt });
  void opts.notifyUser('info', `Studio Companion (${label}): Please confirm test/design cases in chat before continuing.`, 'Open Chat', opts.focusChatView);

  const answer = await opts.awaitDoubtAnswer(opts.signal);
  return saveDiscoveryToScratchpad(opts.methodology, doubt, answer);
}
