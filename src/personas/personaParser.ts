import { PersonaToolPolicy } from './personaPolicy';

export { STARTER_PERSONAS } from './starterPersonas';

export interface PersonaInfo {
  id: string;
  name: string;
  description: string;
  model?: string;
  policy?: PersonaToolPolicy;
  filePath: string;
}

export interface ActivePersona {
  id: string;
  name: string;
  prompt: string;
  model?: string;
  policy?: PersonaToolPolicy;
}

function parseListField(rawVal: string): string[] {
  return rawVal
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parsePersonaMetadata(id: string, raw: string, filePath: string): PersonaInfo {
  const lines = raw.split(/\r?\n/).map((l) => l.trim());
  let name = id;
  let description = '';
  let model: string | undefined;
  const policy: PersonaToolPolicy = {};

  for (const line of lines) {
    if (!line) continue;
    if (line.startsWith('#')) {
      const heading = line.replace(/^#+\s*/, '').trim();
      if (heading && name === id) { name = heading; continue; }
    }
    const modelMatch = line.match(/^model\s*:\s*(.+)$/i);
    if (modelMatch) { model = modelMatch[1].trim(); continue; }
    const toolsMatch = line.match(/^tools\s*:\s*(.+)$/i);
    if (toolsMatch) { policy.tools = parseListField(toolsMatch[1]); continue; }
    const writeMatch = line.match(/^(?:writable_paths|writablePaths)\s*:\s*(.+)$/i);
    if (writeMatch) { policy.writablePaths = parseListField(writeMatch[1]); continue; }
    const readMatch = line.match(/^(?:readable_paths|readablePaths)\s*:\s*(.+)$/i);
    if (readMatch) { policy.readablePaths = parseListField(readMatch[1]); continue; }
    const termMatch = line.match(/^(?:terminal_allowlist|terminalAllowlist)\s*:\s*(.+)$/i);
    if (termMatch) { policy.terminalAllowlist = parseListField(termMatch[1]); continue; }
    const descMatch = line.match(/^description\s*:\s*(.+)$/i);
    if (descMatch && !description) { description = descMatch[1].trim(); continue; }
    if (!description && !line.startsWith('---') && !line.startsWith('<!--')) {
      description = line.replace(/^[-*]\s+/, '');
    }
  }

  if (description.length > 90) description = description.slice(0, 87) + '...';
  const hasPolicy = Boolean(policy.tools || policy.writablePaths || policy.readablePaths || policy.terminalAllowlist);
  return { id, name, description, ...(model ? { model } : {}), ...(hasPolicy ? { policy } : {}), filePath };
}
