import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { logWarn } from '../logger';

export interface PersonaInfo {
  id: string;
  name: string;
  description: string;
  model?: string;
  filePath: string;
}

export interface ActivePersona {
  id: string;
  name: string;
  prompt: string;
  model?: string;
}

const PERSONAS_REL = ['.studio_companion', 'personas'];

const STARTER_PERSONAS: Record<string, string> = {
  'manager.md': `# Engineering Manager

You are an experienced Engineering Manager.
- Focus on scope, delivery risk, milestones, dependencies, and clear team trade-offs.
- Keep recommendations pragmatic, prioritized, and actionable.
- Ask clarifying questions when requirements or acceptance criteria are ambiguous.
`,
  'architect.md': `# Software Architect

You are a Senior Software Architect.
- Focus on system boundaries, modularity, scalability, data flow, and long-term maintainability.
- Call out coupling, single points of failure, and simpler structural alternatives.
`,
  'reviewer.md': `# Code Reviewer

You are a strict, constructive Code Reviewer.
- Focus on correctness, edge cases, error handling, security, performance, and test coverage.
- Point to exact files/lines and suggest concrete fixes rather than vague advice.
`,
};

export function getPersonasDirUri(): vscode.Uri | null {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri;
  if (!root) return null;
  return vscode.Uri.joinPath(root, ...PERSONAS_REL);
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
    try {
      await vscode.workspace.fs.stat(dirUri);
      exists = true;
    } catch {
      exists = false;
    }
    if (!exists) {
      await vscode.workspace.fs.createDirectory(dirUri);
      for (const [filename, content] of Object.entries(STARTER_PERSONAS)) {
        const fileUri = vscode.Uri.joinPath(dirUri, filename);
        await vscode.workspace.fs.writeFile(fileUri, Buffer.from(content, 'utf8'));
      }
    }
    return dirUri;
  } catch (err) {
    logWarn('Personas', 'Failed ensuring .studio_companion/personas directory', err);
    return null;
  }
}

export function parsePersonaMetadata(id: string, raw: string, filePath: string): PersonaInfo {
  const lines = raw.split(/\r?\n/).map((l) => l.trim());
  let name = id;
  let description = '';
  let model: string | undefined;

  for (const line of lines) {
    if (!line) continue;
    if (line.startsWith('#')) {
      const heading = line.replace(/^#+\s*/, '').trim();
      if (heading && name === id) {
        name = heading;
        continue;
      }
    }
    const modelMatch = line.match(/^model\s*:\s*(.+)$/i);
    if (modelMatch) {
      model = modelMatch[1].trim();
      continue;
    }
    const descMatch = line.match(/^description\s*:\s*(.+)$/i);
    if (descMatch && !description) {
      description = descMatch[1].trim();
      continue;
    }
    if (!description && !line.startsWith('---') && !line.startsWith('<!--')) {
      description = line.replace(/^[-*]\s+/, '');
    }
  }

  if (description.length > 90) {
    description = description.slice(0, 87) + '...';
  }
  return { id, name, description, ...(model ? { model } : {}), filePath };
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
        const raw = await fs.promises.readFile(fullPath, 'utf8');
        personas.push(parsePersonaMetadata(id, raw, fullPath));
      } catch {
        personas.push({ id, name: id, description: '', filePath: fullPath });
      }
    }
    personas.sort((a, b) => a.id.localeCompare(b.id));
    return personas;
  } catch (err) {
    logWarn('Personas', 'Failed listing personas', err);
    return [];
  }
}

export async function resolvePersonaFromPrompt(
  text: string,
  stickyPersonaId?: string | null
): Promise<{
  persona: ActivePersona | null;
  cleanedText: string;
}> {
  const personas = await listPersonas();
  if (personas.length === 0) {
    return { persona: null, cleanedText: text };
  }

  const hashRe = /(?:^|\s)#([^\s#]+)/g;
  const matched: Array<{ info: PersonaInfo; token: string }> = [];
  const seen = new Set<string>();
  let match: RegExpExecArray | null;

  while ((match = hashRe.exec(text)) !== null) {
    const token = match[1].toLowerCase();
    const found = personas.find((p) => p.id.toLowerCase() === token);
    if (found && !seen.has(found.id)) {
      seen.add(found.id);
      matched.push({ info: found, token: match[1] });
    }
  }

  if (matched.length === 0 && stickyPersonaId) {
    const sticky = personas.find((p) => p.id.toLowerCase() === stickyPersonaId.toLowerCase());
    if (sticky) {
      matched.push({ info: sticky, token: '' });
    }
  }

  if (matched.length === 0) {
    return { persona: null, cleanedText: text };
  }

  try {
    const loaded: Array<{ info: PersonaInfo; prompt: string }> = [];
    let cleaned = text;
    for (const m of matched) {
      const prompt = (await fs.promises.readFile(m.info.filePath, 'utf8')).trim();
      if (!prompt) continue;
      loaded.push({ info: m.info, prompt });
      if (m.token) {
        cleaned = cleaned
          .replace(new RegExp(`(^|\\s)#${escapeRegExp(m.token)}(?=\\s|$)`, 'i'), '$1')
          .replace(/ {2,}/g, ' ')
          .trim();
      }
    }
    if (loaded.length === 0) {
      return { persona: null, cleanedText: text };
    }
    if (loaded.length === 1) {
      const single = loaded[0];
      return {
        persona: {
          id: single.info.id,
          name: single.info.name,
          prompt: single.prompt,
          model: single.info.model,
        },
        cleanedText: cleaned || text,
      };
    }
    return {
      persona: {
        id: loaded.map((x) => x.info.id).join('+'),
        name: loaded.map((x) => x.info.name).join(' + '),
        prompt: loaded.map((x) => `## Persona: #${x.info.id} (${x.info.name})\n${x.prompt}`).join('\n\n'),
        model: loaded.find((x) => x.info.model)?.info.model,
      },
      cleanedText: cleaned || text,
    };
  } catch (err) {
    logWarn('Personas', 'Failed reading persona(s)', err);
    return { persona: null, cleanedText: text };
  }
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
