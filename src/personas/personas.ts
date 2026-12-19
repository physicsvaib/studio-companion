import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../core/host/runtimeHost';
import { logWarn } from '../core/logging/logger';
import { ActivePersona, PersonaInfo, parsePersonaMetadata } from './personaParser';
import { ensurePersonasDir, refreshStarterPersonas } from './personaDir';
import { resolvePersonaFromPrompt as resolveFromList } from './personaResolver';

export { ActivePersona, PersonaInfo, ensurePersonasDir, refreshStarterPersonas };

const PERSONAS_REL = ['.studio_companion', 'config', 'personas'];

export function getPersonasDirPath(): string | null {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path.join(root, ...PERSONAS_REL) : null;
}

export function isPersonaFilePath(filePath: string): boolean {
  const dir = getPersonasDirPath();
  if (!dir) return false;
  const rel = path.relative(dir, filePath);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel) && rel.toLowerCase().endsWith('.md');
}

async function readPersonaEntry(dirPath: string, name: string): Promise<PersonaInfo | null> {
  if (!name.toLowerCase().endsWith('.md')) return null;
  const id = name.slice(0, -3).trim();
  if (!id) return null;
  const fullPath = path.join(dirPath, name);
  try {
    return parsePersonaMetadata(id, await fs.promises.readFile(fullPath, 'utf8'), fullPath);
  } catch {
    return { id, name: id, description: '', filePath: fullPath };
  }
}

export async function listPersonas(): Promise<PersonaInfo[]> {
  const dirPath = await ensurePersonasDir();
  if (!dirPath) return [];
  try {
    const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
    const personas: PersonaInfo[] = [];
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const parsed = await readPersonaEntry(dirPath, entry.name);
      if (parsed) personas.push(parsed);
    }
    return personas.sort((a, b) => a.id.localeCompare(b.id));
  } catch (err) {
    logWarn('Personas', 'Failed listing personas', err);
    return [];
  }
}

export async function getPersonaById(personaId: string): Promise<ActivePersona | null> {
  const personas = await listPersonas();
  const found = personas.find((p) => p.id.toLowerCase() === personaId.toLowerCase());
  if (!found) return null;
  try {
    const prompt = (await fs.promises.readFile(found.filePath, 'utf8')).trim();
    return { id: found.id, name: found.name, prompt, model: found.model, policy: found.policy };
  } catch {
    return null;
  }
}

export async function resolvePersonaFromPrompt(
  text: string,
  stickyPersonaId?: string | null
): Promise<{ persona: ActivePersona | null; cleanedText: string }> {
  const personas = await listPersonas();
  return resolveFromList(text, personas, stickyPersonaId);
}
