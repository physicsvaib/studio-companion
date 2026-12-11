import * as vscode from 'vscode';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { ChildProcess, execFile, spawn } from 'child_process';
import { promisify } from 'util';
import { logError, logInfo, logWarn } from '../logger';

const execFileAsync = promisify(execFile);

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

async function commandExists(cmd: string): Promise<boolean> {
  const checker = process.platform === 'win32' ? 'where' : 'which';
  try {
    await execFileAsync(checker, [cmd]);
    return true;
  } catch {
    return false;
  }
}

export async function readSttConfig(): Promise<SttConfig> {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return { ...DEFAULT_STT_CONFIG };

  const cfgUri = vscode.Uri.joinPath(root, ...STT_CONFIG_REL);
  try {
    const bytes = await vscode.workspace.fs.readFile(cfgUri);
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
    try {
      await vscode.workspace.fs.stat(fileUri);
    } catch {
      await vscode.workspace.fs.writeFile(
        fileUri,
        Buffer.from(JSON.stringify(DEFAULT_STT_CONFIG, null, 2) + '\n', 'utf8')
      );
    }
    return fileUri;
  } catch (err) {
    logWarn('STT', 'Could not create stt_config.json', err);
    return null;
  }
}

async function resolveRecorderCommand(outWav: string): Promise<{ cmd: string; args: string[] }> {
  if (process.platform === 'linux') {
    if (await commandExists('parecord')) {
      return {
        cmd: 'parecord',
        args: ['--format=s16le', '--rate=16000', '--channels=1', '--file-format=wav', outWav],
      };
    }
    if (await commandExists('pw-record')) {
      return {
        cmd: 'pw-record',
        args: ['--format=s16', '--rate=16000', '--channels=1', outWav],
      };
    }
    if (await commandExists('arecord')) {
      return {
        cmd: 'arecord',
        args: ['-f', 'S16_LE', '-r', '16000', '-c', '1', '-t', 'wav', outWav],
      };
    }
    if (await commandExists('ffmpeg')) {
      return {
        cmd: 'ffmpeg',
        args: ['-y', '-f', 'pulse', '-i', 'default', '-ar', '16000', '-ac', '1', outWav],
      };
    }
    throw new Error(
      'No Linux audio recorder found. Install PulseAudio/PipeWire utils (parecord / pw-record), alsa-utils (arecord), or ffmpeg.'
    );
  }

  if (process.platform === 'darwin') {
    if (await commandExists('rec')) {
      return { cmd: 'rec', args: ['-r', '16000', '-c', '1', '-b', '16', outWav] };
    }
    if (await commandExists('ffmpeg')) {
      return {
        cmd: 'ffmpeg',
        args: ['-y', '-f', 'avfoundation', '-i', ':0', '-ar', '16000', '-ac', '1', outWav],
      };
    }
    throw new Error('No macOS audio recorder found. Install sox (`brew install sox`) or ffmpeg.');
  }

  if (await commandExists('ffmpeg')) {
    return {
      cmd: 'ffmpeg',
      args: ['-y', '-f', 'dshow', '-i', 'audio=Microphone', '-ar', '16000', '-ac', '1', outWav],
    };
  }
  throw new Error('No audio recorder found. Install ffmpeg or configure VS Code Speech.');
}

export class NativeMicRecorder {
  private proc: ChildProcess | null = null;
  private wavPath: string | null = null;
  private stderrChunks: string[] = [];

  public isRecording(): boolean {
    return this.proc !== null;
  }

  public async start(): Promise<void> {
    if (this.proc) return;
    const outWav = path.join(os.tmpdir(), `studio-companion-stt-${Date.now()}.wav`);
    const { cmd, args } = await resolveRecorderCommand(outWav);
    logInfo('STT', `Starting mic capture: ${cmd} ${args.join(' ')}`);

    this.wavPath = outWav;
    this.stderrChunks = [];
    this.proc = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    this.proc.stderr?.on('data', (chunk: Buffer) => {
      this.stderrChunks.push(chunk.toString('utf8'));
    });
    this.proc.on('error', (err) => {
      logError('STT', `Recorder process error (${cmd})`, err);
    });
  }

  public async stopAndTranscribe(): Promise<string> {
    const proc = this.proc;
    const wavPath = this.wavPath;
    this.proc = null;
    this.wavPath = null;

    if (!proc || !wavPath) {
      return '';
    }

    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      proc.once('close', done);
      proc.kill('SIGINT');
      setTimeout(() => {
        try {
          proc.kill('SIGKILL');
        } catch {
          // Already exited
        }
        done();
      }, 1500);
    });

    try {
      if (!fs.existsSync(wavPath) || fs.statSync(wavPath).size < 128) {
        const stderr = this.stderrChunks.join('').trim();
        throw new Error(
          `No audio captured from microphone.${stderr ? ` Recorder output: ${stderr.slice(0, 200)}` : ''}`
        );
      }
      return await transcribeWavFile(wavPath);
    } finally {
      try {
        if (fs.existsSync(wavPath)) fs.unlinkSync(wavPath);
      } catch {
        // Ignore cleanup failure
      }
    }
  }

  public cancel(): void {
    const proc = this.proc;
    const wavPath = this.wavPath;
    this.proc = null;
    this.wavPath = null;
    if (proc) {
      try {
        proc.kill('SIGKILL');
      } catch {
        // Ignore
      }
    }
    if (wavPath && fs.existsSync(wavPath)) {
      try {
        fs.unlinkSync(wavPath);
      } catch {
        // Ignore
      }
    }
  }
}

async function transcribeViaHttp(wavPath: string, cfg: SttConfig): Promise<string> {
  const bytes = fs.readFileSync(wavPath);
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: 'audio/wav' }), path.basename(wavPath));
  form.append('model', cfg.httpModel || 'whisper-1');
  if (cfg.language) form.append('language', cfg.language);

  const headers: Record<string, string> = {};
  if (cfg.httpApiKey) {
    headers['Authorization'] = `Bearer ${cfg.httpApiKey}`;
  }

  const res = await fetch(cfg.httpEndpoint, {
    method: 'POST',
    headers,
    body: form,
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`STT HTTP ${res.status} from ${cfg.httpEndpoint}: ${body.slice(0, 200)}`);
  }

  const json = (await res.json()) as { text?: string };
  return (json.text || '').trim();
}

async function transcribeViaWhisperCli(wavPath: string, cfg: SttConfig): Promise<string> {
  const candidates = [
    cfg.whisperBinary,
    'whisper-cli',
    'whisper-cpp',
    'faster-whisper',
    'whisper-ctranslate2',
    'whisper',
  ].filter(Boolean);

  let binary = '';
  for (const c of candidates) {
    if (fs.existsSync(c) || (await commandExists(c))) {
      binary = c;
      break;
    }
  }
  if (!binary) {
    throw new Error('No local whisper CLI found');
  }

  const baseBin = path.basename(binary);
  const isPythonWhisper = baseBin === 'whisper' || baseBin === 'faster-whisper' || baseBin === 'whisper-ctranslate2';
  if (isPythonWhisper) {
    const outDir = path.dirname(wavPath);
    await execFileAsync(
      binary,
      [
        wavPath,
        '--model',
        cfg.whisperModelPath || 'base',
        '--language',
        cfg.language || 'en',
        '--output_format',
        'txt',
        '--output_dir',
        outDir,
      ],
      { timeout: 60000 }
    );
    const txtPath = wavPath.replace(/\.wav$/i, '.txt');
    try {
      return fs.existsSync(txtPath) ? fs.readFileSync(txtPath, 'utf8').trim() : '';
    } finally {
      if (fs.existsSync(txtPath)) fs.unlinkSync(txtPath);
    }
  }

  // whisper.cpp / whisper-cli (auto-find common free local ggml model if not explicitly set)
  let modelPath = cfg.whisperModelPath;
  if (!modelPath) {
    const home = os.homedir();
    const probeDirs = [
      path.join(home, '.local', 'share', 'whisper.cpp'),
      path.join(home, '.cache', 'whisper'),
      path.join(home, 'models'),
    ];
    for (const d of probeDirs) {
      if (!fs.existsSync(d)) continue;
      const found = fs.readdirSync(d).find((f) => /^ggml-.*\.bin$/i.test(f));
      if (found) {
        modelPath = path.join(d, found);
        break;
      }
    }
  }
  const args = ['-f', wavPath, '-nt', '-l', cfg.language || 'en'];
  if (modelPath) {
    args.push('-m', modelPath);
  }
  const { stdout } = await execFileAsync(binary, args, { timeout: 60000 });
  return stdout.trim();
}

export async function transcribeWavFile(wavPath: string): Promise<string> {
  const cfg = await readSttConfig();

  if (cfg.provider === 'http' || (cfg.provider === 'auto' && cfg.httpEndpoint)) {
    if (!cfg.httpEndpoint) {
      throw new Error('STT provider is set to "http" but httpEndpoint is empty in .studio_companion/config/stt_config.json.');
    }
    return await transcribeViaHttp(wavPath, cfg);
  }

  try {
    return await transcribeViaWhisperCli(wavPath, cfg);
  } catch (cliErr) {
    logWarn('STT', 'Local whisper CLI unavailable or failed', cliErr);
    await ensureSttConfig();
    throw new Error(
      'No free local Whisper STT found. Install `whisper-cli` (whisper.cpp) or `pip install faster-whisper` / `openai-whisper`, OR point `httpEndpoint` to a local Whisper server in .studio_companion/config/stt_config.json.'
    );
  }
}
