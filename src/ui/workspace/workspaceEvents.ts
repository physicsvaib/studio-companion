import * as vscode from 'vscode';
import { LMStudioClient } from '../../infra/llm/client';
import { getContextConfigPath } from '../../core/config/contextConfig';
import { isPersonaFilePath } from '../../personas/personas';
import { isPipelineFilePath } from '../../pipelines/pipelines';
import { generateGuidanceFromRuleset, getRulesetPath } from '../../core/config/ruleset';
import { getThemeConfigPath, readThemeConfig } from '../../core/config/themeConfig';
import { ensureTerminalConfig } from '../../tools/tools';
import { emitPersonaList, emitPipelineList } from './workspaceActions';

export {
  emitWorkspaceFileList,
  emitPersonaList,
  emitPipelineList,
  openWorkspaceFilePath,
  openHandoffDoc,
  insertCodeInEditor,
  toggleMicRecording,
} from './workspaceActions';

function createDebouncedWatcher(glob: string, onTrigger: () => void): vscode.FileSystemWatcher {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = null; onTrigger(); }, 350);
  };
  const watcher = vscode.workspace.createFileSystemWatcher(glob);
  watcher.onDidCreate(schedule);
  watcher.onDidDelete(schedule);
  watcher.onDidChange(schedule);
  return watcher;
}

export function registerWorkspaceWatchers(opts: {
  client: LMStudioClient;
  getSelectedModelId: () => string;
  onSyncActiveFile: () => void;
  onReloadContextConfig: () => Promise<void>;
  onEmitContextUsage: () => void;
  post: (msg: unknown) => void;
}): vscode.Disposable[] {
  const emitTheme = async () => {
    const cfg = await readThemeConfig();
    opts.post({ type: 'themeChanged', theme: cfg.theme, fontFamily: cfg.fontFamily, overrides: cfg.overrides });
  };

  const personaWatcher = createDebouncedWatcher('**/.studio_companion/config/personas/*.md', () => void emitPersonaList(opts.post));
  const pipelineWatcher = createDebouncedWatcher('**/.studio_companion/config/pipelines/*.json', () => void emitPipelineList(opts.post));
  const configWatcher = vscode.workspace.createFileSystemWatcher('**/.studio_companion/config/*.json');
  configWatcher.onDidChange(() => void emitTheme());

  let editorTimer: ReturnType<typeof setTimeout> | null = null;
  return [
    vscode.window.onDidChangeActiveTextEditor(() => {
      if (editorTimer) clearTimeout(editorTimer);
      editorTimer = setTimeout(() => { editorTimer = null; opts.onSyncActiveFile(); }, 150);
    }),
    vscode.workspace.onDidSaveTextDocument(async (doc) => {
      const cfgUri = getContextConfigPath();
      if (cfgUri && doc.uri.toString() === cfgUri.toString()) {
        await opts.onReloadContextConfig();
        ensureTerminalConfig();
        opts.onEmitContextUsage();
      }
      const rulesetUri = getRulesetPath();
      const modelId = opts.getSelectedModelId();
      if (rulesetUri && doc.uri.toString() === rulesetUri.toString() && modelId) {
        opts.post({ type: 'agentStatus', status: 'Distilling ruleset.md into guidance.md...', phase: 'GUIDANCE' });
        await generateGuidanceFromRuleset(opts.client, modelId);
        opts.post({ type: 'agentStatus', status: '', phase: '' });
        vscode.window.showInformationMessage('Studio Companion: Updated .studio_companion/scratch_pad/guidance.md from ruleset.md.');
      }
      if (isPersonaFilePath(doc.uri.fsPath)) { void emitPersonaList(opts.post); void emitTheme(); }
      if (isPipelineFilePath(doc.uri.fsPath)) { void emitPipelineList(opts.post); }
      const themeUri = getThemeConfigPath();
      if (themeUri && doc.uri.toString() === themeUri.toString()) void emitTheme();
    }),
    personaWatcher,
    pipelineWatcher,
    configWatcher,
  ];
}
