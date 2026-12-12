import * as vscode from 'vscode';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { logWarn } from '../logger';

export const execFileAsync = promisify(execFile);

export interface SttConfig {
  provider: 'auto' | 'whisper-cli' | 'http' | 'vscode-speech';
  whisperBinary: string;
  whisperModelPath: string;
  httpEndpoint: string;
  httpApiKey: string;
  httpModel: string;
  language: string;
  notes: string;
}

export const DEFAULT_STT_CONFIG: SttConfig = {
  provider: 'auto',
  whisperBinary: '',
  whisperModelPath: '',
  httpEndpoint: '',
  httpApiKey: '',
  httpModel: 'whisper-1',
  language: 'en',
  notes:
    '100% free & offline STT: uses local whisper-cli (whisper.cpp), faster-whisper, or openai-whisper Python CLI, or a free local Whisper server (e.g. http://localhost:8000/v1/audio/transcriptions).',
};

const STT_CONFIG_REL = ['.studio_companion', 'config', 'stt_config.json'];

export async function resolveBinaryPath(cmd: string): Promise<string | null> {
  if (!cmd) return null;
  if (path.isAbsolute(cmd) && fs.existsSync(cmd)) return cmd;
  const checker = process.platform === 'win32' ? 'where' : 'which';
  try {
    const { stdout } = await execFileAsync(checker, [cmd]);
    const first = stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (first) return first;
  } catch {
    // Probe common user-local bin dirs
  }
  const home = os.homedir();
  for (const dir of [path.join(home, '.local', 'bin'), path.join(home, '.cargo', 'bin'), path.join(home, 'bin'), '/usr/local/bin']) {
    const full = path.join(dir, cmd);
    if (fs.existsSync(full)) return full;
  }
  return null;
}

export async function commandExists(cmd: string): Promise<boolean> {
  return (await resolveBinaryPath(cmd)) !== null;
}

export async function readSttConfig(): Promise<SttConfig> {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return { ...DEFAULT_STT_CONFIG };
  try {
    const bytes = await vscode.workspace.fs.readFile(vscode.Uri.joinPath(root, ...STT_CONFIG_REL));
    const parsed = JSON.parse(Buffer.from(bytes).toString('utf8')) as Partial<SttConfig>;
    return {
      provider: parsed.provider || 'auto',
      whisperBinary: parsed.whisperBinary || '',
      whisperModelPath: parsed.whisperModelPath || '',
      httpEndpoint: parsed.httpEndpoint || '',
      httpApiKey: parsed.httpApiKey || '',
      httpModel: parsed.httpModel || 'whisper-1',
      language: parsed.language || 'en',
      notes: parsed.notes || DEFAULT_STT_CONFIG.notes,
    };
  } catch {
    return { ...DEFAULT_STT_CONFIG };
  }
}

export async function ensureSttConfig(): Promise<vscode.Uri | null> {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return null;
  const dirUri = vscode.Uri.joinPath(root, '.studio_companion', 'config');
  const fileUri = vscode.Uri.joinPath(root, ...STT_CONFIG_REL);
  try {
    await vscode.workspace.fs.createDirectory(dirUri);
    try { await vscode.workspace.fs.stat(fileUri); }
    catch { await vscode.workspace.fs.writeFile(fileUri, Buffer.from(JSON.stringify(DEFAULT_STT_CONFIG, null, 2) + '\n', 'utf8')); }
    return fileUri;
  } catch (err) {
    logWarn('STT', 'Could not create stt_config.json', err);
    return null;
  }
}
