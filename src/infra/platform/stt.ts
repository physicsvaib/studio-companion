import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { ChildProcess, spawn } from 'child_process';
import { logError, logInfo, logWarn } from '../../core/logging/logger';
import { transcribeWavFile } from './whisperClient';
import { resolveRecorderCommand } from './sttRecorderCmd';
import { snapshotWavWithHeader } from './sttLiveSnapshot';
export { DEFAULT_STT_CONFIG, SttConfig, ensureSttConfig, readSttConfig } from '../../core/config/sttConfig';
export { transcribeWavFile } from './whisperClient';
const LIVE_POLL_MS = 2500;
export class NativeMicRecorder {
  private proc: ChildProcess | null = null;
  private wavPath: string | null = null;
  private cmdName = '';
  private stderrChunks: string[] = [];
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private liveInFlight = false;
  private lastPartial = '';
  private recordingGen = 0;
  public isRecording(): boolean { return this.proc !== null; }
  public async start(onPartial?: (text: string) => void): Promise<void> {
    if (this.proc) return;
    const outWav = path.join(os.tmpdir(), `studio-companion-stt-${Date.now()}.wav`);
    const { cmd, args } = await resolveRecorderCommand(outWav);
    logInfo('STT', `Starting mic capture: ${cmd} ${args.join(' ')}`);
    const gen = ++this.recordingGen;
    this.wavPath = outWav; this.cmdName = cmd; this.stderrChunks = []; this.lastPartial = ''; this.liveInFlight = false;
    this.proc = spawn(cmd, args, { stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true });
    this.proc.stderr?.on('data', (chunk: Buffer) => this.stderrChunks.push(chunk.toString('utf8')));
    this.proc.on('error', (err) => logError('STT', `Recorder process error (${cmd})`, err));
    if (onPartial) this.startLivePolling(gen, outWav, onPartial);
  }
  private startLivePolling(gen: number, wavPath: string, onPartial: (text: string) => void): void {
    this.pollTimer = setInterval(() => {
      if (this.liveInFlight || !this.proc || this.recordingGen !== gen) return;
      this.liveInFlight = true;
      const tmpWav = path.join(os.tmpdir(), `studio-companion-stt-live-${gen}-${Date.now()}.wav`);
      void (async () => {
        try {
          if (!(await snapshotWavWithHeader(wavPath, tmpWav))) return;
          const text = (await transcribeWavFile(tmpWav)).trim();
          if (this.recordingGen === gen && this.proc && text && text !== this.lastPartial) {
            this.lastPartial = text;
            onPartial(text);
          }
        } catch (err) {
          logWarn('STT', 'Live partial transcription skipped', err);
        } finally {
          this.liveInFlight = false;
          try { if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav); } catch (err) { logWarn('STT', 'Temp live wav cleanup skipped', err); }
        }
      })();
    }, LIVE_POLL_MS);
  }
  private stopLivePolling(): void {
    this.recordingGen++;
    if (this.pollTimer) { clearInterval(this.pollTimer); this.pollTimer = null; }
  }
  public async stopAndTranscribe(): Promise<string> {
    this.stopLivePolling();
    const proc = this.proc, wavPath = this.wavPath, cmdName = this.cmdName;
    this.proc = null; this.wavPath = null; this.cmdName = '';
    if (!proc || !wavPath) return '';
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => { if (!settled) { settled = true; resolve(); } };
      proc.once('close', done);
      if (cmdName === 'ffmpeg' && proc.stdin?.writable) {
        try { proc.stdin.write('q\n'); proc.stdin.end(); } catch { proc.kill('SIGINT'); }
      } else proc.kill('SIGINT');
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
    this.stopLivePolling();
    const proc = this.proc, wavPath = this.wavPath;
    this.proc = null; this.wavPath = null;
    if (proc) try { proc.kill('SIGKILL'); } catch (err) { logWarn('STT', 'Recorder cancel kill skipped', err); }
    if (wavPath && fs.existsSync(wavPath)) try { fs.unlinkSync(wavPath); } catch (err) { logWarn('STT', 'Temp wav cleanup skipped', err); }
  }
}
