import * as vscode from 'vscode';
import { LMStudioClient } from '../lmstudio/client';
import { getContextConfigUri } from '../agent/contextConfig';
import { isPersonaFileUri, listPersonas } from '../agent/personas';
import { generateGuidanceFromRuleset, getRulesetUri } from '../agent/ruleset';
import { getScratchFileUri } from '../agent/scratchpad';
import { NativeMicRecorder } from '../agent/stt';
import { getThemeConfigUri, readThemeConfig } from '../agent/themeConfig';
import { ensureTerminalConfig, resolveWorkspaceUri } from '../agent/tools';
import { failLoudly, logWarn } from '../logger';

export function registerWorkspaceWatchers(opts: {
  client: LMStudioClient;
  getSelectedModelId: () => string;
  onSyncActiveFile: () => void;
  onReloadContextConfig: () => Promise<void>;
  onEmitContextUsage: () => void;
  post: (msg: unknown) => void;
}): vscode.Disposable[] {
  const emitPersonas = async () => {
    try {
      const personas = await listPersonas();
      opts.post({
        type: 'personas',
        personas: personas.map((p) => ({ id: p.id, name: p.name, description: p.description })),
      });
    } catch (err) {
      logWarn('Personas', 'Failed emitting personas', err);
    }
  };

  const emitTheme = async () => {
    const cfg = await readThemeConfig();
    opts.post({
      type: 'themeChanged',
      theme: cfg.theme,
      fontFamily: cfg.fontFamily,
      overrides: cfg.overrides,
    });
  };

  let personaTimer: ReturnType<typeof setTimeout> | null = null;
  const scheduleEmitPersonas = () => {
    if (personaTimer) clearTimeout(personaTimer);
    personaTimer = setTimeout(() => { personaTimer = null; void emitPersonas(); }, 350);
  };
  const personaWatcher = vscode.workspace.createFileSystemWatcher('**/.studio_companion/personas/*.md');
  personaWatcher.onDidCreate(scheduleEmitPersonas);
  personaWatcher.onDidDelete(scheduleEmitPersonas);
  personaWatcher.onDidChange(scheduleEmitPersonas);

  const configWatcher = vscode.workspace.createFileSystemWatcher('**/.studio_companion/config/*.json');
  configWatcher.onDidChange(() => void emitTheme());

  return [
    (() => {
      let editorTimer: ReturnType<typeof setTimeout> | null = null;
      return vscode.window.onDidChangeActiveTextEditor(() => {
        if (editorTimer) clearTimeout(editorTimer);
        editorTimer = setTimeout(() => { editorTimer = null; opts.onSyncActiveFile(); }, 150);
      });
    })(),
    vscode.workspace.onDidSaveTextDocument(async (doc) => {
      const cfgUri = getContextConfigUri();
      if (cfgUri && doc.uri.toString() === cfgUri.toString()) {
        await opts.onReloadContextConfig();
        ensureTerminalConfig();
        opts.onEmitContextUsage();
      }
      const rulesetUri = getRulesetUri();
      const modelId = opts.getSelectedModelId();
      if (rulesetUri && doc.uri.toString() === rulesetUri.toString() && modelId) {
        opts.post({ type: 'agentStatus', status: 'Distilling ruleset.md into guidance.md...', phase: 'GUIDANCE' });
        await generateGuidanceFromRuleset(opts.client, modelId);
        opts.post({ type: 'agentStatus', status: '', phase: '' });
        vscode.window.showInformationMessage('Studio Companion: Updated .studio_companion/scratch_pad/guidance.md from ruleset.md.');
      }
      if (isPersonaFileUri(doc.uri)) {
        void emitPersonas();
        void emitTheme();
      }
      const themeUri = getThemeConfigUri();
      if (themeUri && doc.uri.toString() === themeUri.toString()) {
        void emitTheme();
      }
    }),
    personaWatcher,
    configWatcher,
  ];
}

let cachedFiles: string[] = [];
let cachedFilesAt = 0;

export async function emitWorkspaceFileList(post: (msg: unknown) => void): Promise<void> {
  try {
    const now = Date.now();
    if (cachedFiles.length > 0 && now - cachedFilesAt < 10000) {
      post({ type: 'workspaceFiles', files: cachedFiles });
      return;
    }
    const uris = await vscode.workspace.findFiles('**/*', '**/{node_modules,.git,dist,__pycache__,.venv}/**', 500);
    const files = uris.map((u) => vscode.workspace.asRelativePath(u, false)).sort((a, b) => a.localeCompare(b));
    cachedFiles = files;
    cachedFilesAt = now;
    post({ type: 'workspaceFiles', files });
  } catch (err) {
    logWarn('WorkspaceFiles', 'Failed listing workspace files', err);
  }
}

export async function emitPersonaList(post: (msg: unknown) => void): Promise<void> {
  try {
    const personas = await listPersonas();
    post({ type: 'personas', personas: personas.map((p) => ({ id: p.id, name: p.name, description: p.description })) });
  } catch (err) {
    logWarn('Personas', 'Failed emitting personas', err);
  }
}

export async function openWorkspaceFilePath(relPath: string): Promise<void> {
  if (!relPath) return;
  try {
    const doc = await vscode.workspace.openTextDocument(resolveWorkspaceUri(relPath));
    await vscode.window.showTextDocument(doc, { preview: false });
  } catch (err) {
    vscode.window.showErrorMessage(`Could not open ${relPath}: ${err}`);
  }
}

export async function openHandoffDoc(): Promise<void> {
  try {
    const doc = await vscode.workspace.openTextDocument(getScratchFileUri('handoff.md'));
    await vscode.window.showTextDocument(doc, { preview: false });
  } catch (err) {
    vscode.window.showErrorMessage(`Could not open handoff.md: ${err}`);
  }
}

export async function insertCodeInEditor(code: string): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showInformationMessage('Open an editor to insert code.');
    return;
  }
  await editor.edit((b) => b.replace(editor.selection, code));
}

export async function toggleMicRecording(
  micRecorder: NativeMicRecorder,
  post: (msg: unknown) => void
): Promise<void> {
  if (!micRecorder.isRecording()) {
    try {
      await micRecorder.start();
      post({ type: 'micState', state: 'recording' });
    } catch (err) {
      post({ type: 'micState', state: 'idle' });
      failLoudly('STT', 'Could not start microphone recording', err, { postToWebview: post });
    }
    return;
  }
  post({ type: 'micState', state: 'transcribing' });
  try {
    const text = await micRecorder.stopAndTranscribe();
    post(text ? { type: 'sttTranscript', text } : { type: 'info', message: 'No speech detected.' });
  } catch (err) {
    failLoudly('STT', 'Speech-to-text failed', err, { postToWebview: post });
  } finally {
    post({ type: 'micState', state: 'idle' });
  }
}
