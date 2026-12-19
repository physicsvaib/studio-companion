import { commandExists, execFileAsync } from '../../core/config/sttConfig';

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

export async function resolveRecorderCommand(outWav: string): Promise<{ cmd: string; args: string[] }> {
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
