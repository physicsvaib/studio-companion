import * as fs from 'fs';
import * as path from 'path';
import { logWarn } from '../core/logging/logger';
import { STARTER_PERSONAS } from './personaParser';
import { getPersonasDirPath } from './personas';

async function syncStarterPersonaFile(filePath: string, content: string): Promise<void> {
  if (!fs.existsSync(filePath)) {
    await fs.promises.writeFile(filePath, content, 'utf8');
    return;
  }
  const existing = await fs.promises.readFile(filePath, 'utf8');
  if (existing.includes('only use one as a last resort') || !existing.includes('NEVER write comments')) {
    await fs.promises.writeFile(filePath, content, 'utf8');
  }
}

export async function ensurePersonasDir(): Promise<string | null> {
  const dirPath = getPersonasDirPath();
  if (!dirPath) return null;
  try {
    await fs.promises.mkdir(dirPath, { recursive: true });
    for (const [filename, content] of Object.entries(STARTER_PERSONAS)) {
      await syncStarterPersonaFile(path.join(dirPath, filename), content);
    }
    return dirPath;
  } catch (err) {
    logWarn('Personas', 'Failed ensuring .studio_companion/config/personas directory', err);
    return null;
  }
}

export async function refreshStarterPersonas(): Promise<number> {
  const dirPath = getPersonasDirPath();
  if (!dirPath) return 0;
  await fs.promises.mkdir(dirPath, { recursive: true });
  let count = 0;
  for (const [filename, content] of Object.entries(STARTER_PERSONAS)) {
    await fs.promises.writeFile(path.join(dirPath, filename), content, 'utf8');
    count++;
  }
  return count;
}
