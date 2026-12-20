import * as vscode from 'vscode';
import { listPersonas } from '../../personas/personas';
import { listPipelines } from '../../pipelines/pipelines';
import { getScratchFilePath } from '../../infra/storage/scratchpad';
import { NativeMicRecorder } from '../../infra/platform/stt';
import { resolveWorkspacePath } from '../../tools/tools';
import { failLoudly, logWarn } from '../../core/logging/logger';

let cachedFiles: string[] = [];
let cachedFilesAt = 0;

export async function emitWorkspaceFileList(post: (msg: unknown) => void): Promise<void> {
  try {
    const now = Date.now();
    if (cachedFiles.length > 0 && now - cachedFilesAt < 10000) { post({ type: 'workspaceFiles', files: cachedFiles }); return; }
    const uris = await vscode.workspace.findFiles('**/*', '**/{node_modules,.git,dist,__pycache__,.venv}/**', 500);
    cachedFiles = uris.map((u) => vscode.workspace.asRelativePath(u, false)).sort((a, b) => a.localeCompare(b));
    cachedFilesAt = now;
    post({ type: 'workspaceFiles', files: cachedFiles });
  } catch (err) { logWarn('WorkspaceFiles', 'Failed listing workspace files', err); }
}

export async function emitPersonaList(post: (msg: unknown) => void): Promise<void> {
  try {
    const personas = await listPersonas();
    post({ type: 'personas', personas: personas.map((p) => ({ id: p.id, name: p.name, description: p.description })) });
  } catch (err) { logWarn('Personas', 'Failed emitting personas', err); }
}

export async function emitPipelineList(post: (msg: unknown) => void): Promise<void> {
  try {
    const pipelines = await listPipelines();
    post({ type: 'pipelines', pipelines: pipelines.map((p) => ({ id: p.id, name: p.name, description: p.description, stageCount: p.stageCount })) });
  } catch (err) { logWarn('Pipelines', 'Failed emitting pipelines', err); }
}

export async function openWorkspaceFilePath(relPath: string): Promise<void> {
  if (!relPath) return;
  try {
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(resolveWorkspacePath(relPath)));
    await vscode.window.showTextDocument(doc, { preview: false });
  } catch (err) { vscode.window.showErrorMessage(`Could not open ${relPath}: ${err}`); }
}

export async function openHandoffDoc(): Promise<void> {
  try {
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(getScratchFilePath('handoff.md')));
    await vscode.window.showTextDocument(doc, { preview: false });
  } catch (err) { vscode.window.showErrorMessage(`Could not open handoff.md: ${err}`); }
}

export async function insertCodeInEditor(code: string): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) { vscode.window.showInformationMessage('Open an editor to insert code.'); return; }
  await editor.edit((b) => b.replace(editor.selection, code));
}

export async function startMicRecording(micRecorder: NativeMicRecorder, post: (msg: unknown) => void): Promise<void> {
  if (micRecorder.isRecording()) return;
  try { await micRecorder.start((text) => post({ type: 'sttPartial', text })); post({ type: 'micState', state: 'recording' }); }
  catch (err) { post({ type: 'micState', state: 'idle' }); failLoudly('STT', 'Could not start microphone recording', err, { postToWebview: post }); }
}

export async function stopMicRecording(micRecorder: NativeMicRecorder, post: (msg: unknown) => void): Promise<void> {
  if (!micRecorder.isRecording()) return;
  post({ type: 'micState', state: 'transcribing' });
  try {
    const text = await micRecorder.stopAndTranscribe();
    post(text ? { type: 'sttTranscript', text } : { type: 'info', message: 'No speech detected.' });
  } catch (err) { failLoudly('STT', 'Speech-to-text failed', err, { postToWebview: post }); }
  finally { post({ type: 'micState', state: 'idle' }); }
}

export async function toggleMicRecording(micRecorder: NativeMicRecorder, post: (msg: unknown) => void): Promise<void> {
  if (!micRecorder.isRecording()) await startMicRecording(micRecorder, post);
  else await stopMicRecording(micRecorder, post);
}
