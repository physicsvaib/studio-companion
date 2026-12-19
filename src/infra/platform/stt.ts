import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { ChildProcess, spawn } from 'child_process';
import { logError, logInfo, logWarn } from '../../core/logging/logger';
import { transcribeWavFile } from './whisperClient';
import { resolveRecorderCommand } from './sttRecorderCmd';

export { DEFAULT_STT_CONFIG, SttConfig, ensureSttConfig, readSttConfig } from '../../core/config/sttConfig';
export { transcribeWavFile } from './whisperClient';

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
      setTimeout(() => { try { proc.kill('SIGKILL'); } catch (err) { logWarn('STT', 'Recorder kill skipped', err); } done(); }, 1500);
    });

    try {
      if (!fs.existsSync(wavPath) || fs.statSync(wavPath).size < 128) {
        const stderr = this.stderrChunks.join('').trim();
        throw new Error(`No audio captured from microphone.${stderr ? ` Recorder output: ${stderr.slice(0, 200)}` : ''}`);
      }
      return await transcribeWavFile(wavPath);
    } finally {
      try { if (fs.existsSync(wavPath)) fs.unlinkSync(wavPath); } catch (err) { logWarn('STT', 'Temp wav cleanup skipped', err); }
    }
  }

  public cancel(): void {
    const proc = this.proc;
    const wavPath = this.wavPath;
    this.proc = null;
    this.wavPath = null;
    if (proc) try { proc.kill('SIGKILL'); } catch (err) { logWarn('STT', 'Recorder cancel kill skipped', err); }
    if (wavPath && fs.existsSync(wavPath)) try { fs.unlinkSync(wavPath); } catch (err) { logWarn('STT', 'Temp wav cleanup skipped', err); }
  }
}
