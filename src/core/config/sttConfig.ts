import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../host/runtimeHost';
import { logWarn } from '../logging/logger';

export { commandExists, execFileAsync, resolveBinaryPath } from './binaryResolver';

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

function readHostSttDefaults(): SttConfig {
  const host = getRuntimeHost();
  const p = host.getSetting<string>('sttProvider');
  const provider: SttConfig['provider'] = p === 'whisper-cli' || p === 'http' || p === 'vscode-speech' ? p : 'auto';
  return {
    provider,
    whisperBinary: (host.getSetting<string>('sttWhisperBinary') || '').trim(),
    whisperModelPath: (host.getSetting<string>('sttWhisperModelPath') || '').trim(),
    httpEndpoint: (host.getSetting<string>('sttHttpEndpoint') || '').trim(),
    httpApiKey: (host.getSetting<string>('sttHttpApiKey') || '').trim(),
    httpModel: (host.getSetting<string>('sttHttpModel') || '').trim() || 'whisper-1',
    language: (host.getSetting<string>('sttLanguage') || '').trim() || 'en',
    notes: DEFAULT_STT_CONFIG.notes,
  };
}

export async function readSttConfig(): Promise<SttConfig> {
  const vsDef = readHostSttDefaults();
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return vsDef;
  try {
    const raw = await fs.promises.readFile(path.join(root, ...STT_CONFIG_REL), 'utf8');
    const parsed = JSON.parse(raw) as Partial<SttConfig>;
    return {
      provider: parsed.provider || vsDef.provider,
      whisperBinary: parsed.whisperBinary || vsDef.whisperBinary,
      whisperModelPath: parsed.whisperModelPath || vsDef.whisperModelPath,
      httpEndpoint: parsed.httpEndpoint || vsDef.httpEndpoint,
      httpApiKey: parsed.httpApiKey || vsDef.httpApiKey,
      httpModel: parsed.httpModel || vsDef.httpModel,
      language: parsed.language || vsDef.language,
      notes: parsed.notes || vsDef.notes,
    };
  } catch (err) {
    void err;
    return vsDef;
  }
}

export async function ensureSttConfig(): Promise<string | null> {
  const root = getRuntimeHost().getWorkspaceRoot();
  if (!root) return null;
  const filePath = path.join(root, ...STT_CONFIG_REL);
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify({ notes: DEFAULT_STT_CONFIG.notes }, null, 2) + '\n', 'utf8');
    }
    return filePath;
  } catch (err) {
    logWarn('STT', 'Could not create stt_config.json', err);
    return null;
  }
}
