import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { ChildProcess, spawn } from 'child_process';
import { logError, logInfo } from '../../core/logging/logger';
import { commandExists, execFileAsync } from '../../core/config/sttConfig';
import { transcribeWavFile } from './whisperClient';

export { DEFAULT_STT_CONFIG, SttConfig, ensureSttConfig, readSttConfig } from '../../core/config/sttConfig';
export { transcribeWavFile } from './whisperClient';

async function resolveRecorderCommand(outWav: string): Promise<{ cmd: string; args: string[] }> {
  if (process.platform === 'linux') {
    if (await commandExists('parecord')) return { cmd: 'parecord', args: ['--format=s16le', '--rate=16000', '--channels=1', '--file-format=wav', outWav] };
    if (await commandExists('pw-record')) return { cmd: 'pw-record', args: ['--format=s16', '--rate=16000', '--channels=1', outWav] };
    if (await commandExists('arecord')) return { cmd: 'arecord', args: ['-f', 'S16_LE', '-r', '16000', '-c', '1', '-t', 'wav', outWav] };
    if (await commandExists('ffmpeg')) return { cmd: 'ffmpeg', args: ['-y', '-f', 'pulse', '-i', 'default', '-ar', '16000', '-ac', '1', outWav] };
    throw new Error('No Linux audio recorder found. Install parecord, pw-record, arecord, or ffmpeg.');
  }
  if (process.platform === 'darwin') {
    if (await commandExists('rec')) return { cmd: 'rec', args: ['-r', '16000', '-c', '1', '-b', '16', outWav] };
    if (await commandExists('ffmpeg')) return { cmd: 'ffmpeg', args: ['-y', '-f', 'avfoundation', '-i', ':0', '-ar', '16000', '-ac', '1', outWav] };
    throw new Error('No macOS audio recorder found. Install sox (`brew install sox`) or ffmpeg.');
  }
  if (await commandExists('ffmpeg')) {
    const dev = await resolveWinDshowAudioDevice();
    return { cmd: 'ffmpeg', args: ['-y', '-f', 'dshow', '-i', `audio=${dev}`, '-ar', '16000', '-ac', '1', outWav] };
  }
  throw new Error('No audio recorder found. Install ffmpeg or configure VS Code Speech.');
}

async function resolveWinDshowAudioDevice(): Promise<string> {
  try {
    await execFileAsync('ffmpeg', ['-hide_banner', '-list_devices', 'true', '-f', 'dshow', '-i', 'dummy'], { timeout: 3000 });
  } catch (err) {
    const stderr = String((err as { stderr?: string })?.stderr || '');
    const m = stderr.match(/"([^"]+)"\s*\(audio\)/i);
    if (m?.[1]) return m[1];
  }
  return 'Microphone';
}

export class NativeMicRecorder {
  private proc: ChildProcess | null = null;
  private wavPath: string | null = null;
  private cmdName = '';
  private stderrChunks: string[] = [];

  public isRecording(): boolean { return this.proc !== null; }

  public async start(): Promise<void> {
    if (this.proc) return;
    const outWav = path.join(os.tmpdir(), `studio-companion-stt-${Date.now()}.wav`);
    const { cmd, args } = await resolveRecorderCommand(outWav);
    logInfo('STT', `Starting mic capture: ${cmd} ${args.join(' ')}`);
    this.wavPath = outWav;
    this.cmdName = cmd;
    this.stderrChunks = [];
    this.proc = spawn(cmd, args, { stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true });
    this.proc.stderr?.on('data', (chunk: Buffer) => this.stderrChunks.push(chunk.toString('utf8')));
    this.proc.on('error', (err) => logError('STT', `Recorder process error (${cmd})`, err));
  }

  public async stopAndTranscribe(): Promise<string> {
    const proc = this.proc;
    const wavPath = this.wavPath;
    const cmdName = this.cmdName;
    this.proc = null;
    this.wavPath = null;
    this.cmdName = '';
    if (!proc || !wavPath) return '';

    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => { if (!settled) { settled = true; resolve(); } };
      proc.once('close', done);
      if (cmdName === 'ffmpeg' && proc.stdin?.writable) {
        try { proc.stdin.write('q\n'); proc.stdin.end(); } catch { proc.kill('SIGINT'); }
      } else {
        proc.kill('SIGINT');
      }
      setTimeout(() => { try { proc.kill('SIGKILL'); } catch { /* exited */ } done(); }, 1500);
    });

    try {
      if (!fs.existsSync(wavPath) || fs.statSync(wavPath).size < 128) {
        const stderr = this.stderrChunks.join('').trim();
        throw new Error(`No audio captured from microphone.${stderr ? ` Recorder output: ${stderr.slice(0, 200)}` : ''}`);
      }
      return await transcribeWavFile(wavPath);
    } finally {
      try { if (fs.existsSync(wavPath)) fs.unlinkSync(wavPath); } catch { /* ignore */ }
    }
  }

  public cancel(): void {
    const proc = this.proc;
    const wavPath = this.wavPath;
    this.proc = null;
    this.wavPath = null;
    if (proc) try { proc.kill('SIGKILL'); } catch { /* ignore */ }
    if (wavPath && fs.existsSync(wavPath)) try { fs.unlinkSync(wavPath); } catch { /* ignore */ }
  }
}
