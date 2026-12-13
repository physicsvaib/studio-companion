import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { logWarn } from '../core/logging/logger';
import { ActivePersona, PersonaInfo, STARTER_PERSONAS, parsePersonaMetadata } from './personaParser';

export { ActivePersona, PersonaInfo };

const PERSONAS_REL = ['.studio_companion', 'config', 'personas'];

export function getPersonasDirUri(): vscode.Uri | null {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  return root ? vscode.Uri.joinPath(root, ...PERSONAS_REL) : null;
}

export function isPersonaFileUri(uri: vscode.Uri): boolean {
  const dir = getPersonasDirUri();
  if (!dir) return false;
  const rel = path.relative(dir.fsPath, uri.fsPath);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel) && rel.toLowerCase().endsWith('.md');
}

export async function ensurePersonasDir(): Promise<vscode.Uri | null> {
  const dirUri = getPersonasDirUri();
  if (!dirUri) return null;
  try {
    let exists = false;
    try { await vscode.workspace.fs.stat(dirUri); exists = true; } catch { exists = false; }
    if (!exists) {
      await vscode.workspace.fs.createDirectory(dirUri);
    }
    for (const [filename, content] of Object.entries(STARTER_PERSONAS)) {
      const fileUri = vscode.Uri.joinPath(dirUri, filename);
      try {
        await vscode.workspace.fs.stat(fileUri);
      } catch {
        await vscode.workspace.fs.writeFile(fileUri, Buffer.from(content, 'utf8'));
      }
    }
    return dirUri;
  } catch (err) {
    logWarn('Personas', 'Failed ensuring .studio_companion/config/personas directory', err);
    return null;
  }
}

export async function listPersonas(): Promise<PersonaInfo[]> {
  const dirUri = await ensurePersonasDir();
  if (!dirUri) return [];
  const dirPath = dirUri.fsPath;
  try {
    const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
    const personas: PersonaInfo[] = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.md')) continue;
      const id = entry.name.slice(0, -3).trim();
      if (!id) continue;
      const fullPath = path.join(dirPath, entry.name);
      try {
        personas.push(parsePersonaMetadata(id, await fs.promises.readFile(fullPath, 'utf8'), fullPath));
      } catch {
        personas.push({ id, name: id, description: '', filePath: fullPath });
      }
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
  if (personas.length === 0) return { persona: null, cleanedText: text };

  const hashRe = /(?:^|\s)#([^\s#]+)/g;
  const matched: Array<{ info: PersonaInfo; token: string }> = [];
  const seen = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = hashRe.exec(text)) !== null) {
    const found = personas.find((p) => p.id.toLowerCase() === match![1].toLowerCase());
    if (found && !seen.has(found.id)) {
      seen.add(found.id);
      matched.push({ info: found, token: match[1] });
    }
  }
  if (matched.length === 0 && stickyPersonaId) {
    const sticky = personas.find((p) => p.id.toLowerCase() === stickyPersonaId.toLowerCase());
    if (sticky) matched.push({ info: sticky, token: '' });
  }
  if (matched.length === 0) return { persona: null, cleanedText: text };

  try {
    const loaded: Array<{ info: PersonaInfo; prompt: string }> = [];
    let cleaned = text;
    for (const m of matched) {
      const prompt = (await fs.promises.readFile(m.info.filePath, 'utf8')).trim();
      if (!prompt) continue;
      loaded.push({ info: m.info, prompt });
      if (m.token) {
        const esc = m.token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        cleaned = cleaned.replace(new RegExp(`(^|\\s)#${esc}(?=\\s|$)`, 'i'), '$1').replace(/ {2,}/g, ' ').trim();
      }
    }
    if (loaded.length === 0) return { persona: null, cleanedText: text };
    if (loaded.length === 1) {
      const s = loaded[0];
      return {
        persona: { id: s.info.id, name: s.info.name, prompt: s.prompt, model: s.info.model, policy: s.info.policy },
        cleanedText: cleaned || text,
      };
    }
    return {
      persona: {
        id: loaded.map((x) => x.info.id).join('+'),
        name: loaded.map((x) => x.info.name).join(' + '),
        prompt: loaded.map((x) => `## Persona: #${x.info.id} (${x.info.name})\n${x.prompt}`).join('\n\n'),
        model: loaded.find((x) => x.info.model)?.info.model,
        policy: loaded[0].info.policy,
      },
      cleanedText: cleaned || text,
    };
  } catch (err) {
    logWarn('Personas', 'Failed reading persona(s)', err);
    return { persona: null, cleanedText: text };
  }
}
