import * as fs from 'fs';
import { logWarn } from '../core/logging/logger';
import { ActivePersona, PersonaInfo } from './personaParser';

interface MatchedPersona {
  info: PersonaInfo;
  token: string;
}

interface LoadedPersona {
  info: PersonaInfo;
  prompt: string;
}

function matchPersonaTokens(
  text: string,
  personas: PersonaInfo[],
  stickyPersonaId?: string | null
): MatchedPersona[] {
  const hashRe = /(?:^|\s)#([^\s#]+)/g;
  const matched: MatchedPersona[] = [];
  const seen = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = hashRe.exec(text)) !== null) {
    const found = personas.find((p) => p.id.toLowerCase() === match![1].toLowerCase());
    if (!found || seen.has(found.id)) continue;
    seen.add(found.id);
    matched.push({ info: found, token: match[1] });
  }
  if (matched.length > 0 || !stickyPersonaId) return matched;
  const sticky = personas.find((p) => p.id.toLowerCase() === stickyPersonaId.toLowerCase());
  if (sticky) matched.push({ info: sticky, token: '' });
  return matched;
}

function stripPersonaToken(text: string, token: string): string {
  if (!token) return text;
  const esc = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`(^|\\s)#${esc}(?=\\s|$)`, 'i'), '$1').replace(/ {2,}/g, ' ').trim();
}

function buildCompositePersona(loaded: LoadedPersona[]): ActivePersona {
  if (loaded.length === 1) {
    const single = loaded[0];
    return {
      id: single.info.id,
      name: single.info.name,
      prompt: single.prompt,
      model: single.info.model,
      policy: single.info.policy,
    };
  }
  return {
    id: loaded.map((x) => x.info.id).join('+'),
    name: loaded.map((x) => x.info.name).join(' + '),
    prompt: loaded.map((x) => `## Persona: #${x.info.id} (${x.info.name})\n${x.prompt}`).join('\n\n'),
    model: loaded.find((x) => x.info.model)?.info.model,
    policy: loaded[0].info.policy,
  };
}

export async function resolvePersonaFromPrompt(
  text: string,
  personas: PersonaInfo[],
  stickyPersonaId?: string | null
): Promise<{ persona: ActivePersona | null; cleanedText: string }> {
  if (personas.length === 0) return { persona: null, cleanedText: text };
  const matched = matchPersonaTokens(text, personas, stickyPersonaId);
  if (matched.length === 0) return { persona: null, cleanedText: text };

  try {
    const loaded: LoadedPersona[] = [];
    let cleaned = text;
    for (const m of matched) {
      const prompt = (await fs.promises.readFile(m.info.filePath, 'utf8')).trim();
      if (!prompt) continue;
      loaded.push({ info: m.info, prompt });
      cleaned = stripPersonaToken(cleaned, m.token);
    }
    if (loaded.length === 0) return { persona: null, cleanedText: text };
    return { persona: buildCompositePersona(loaded), cleanedText: cleaned || text };
  } catch (err) {
    logWarn('Personas', 'Failed reading persona(s)', err);
    return { persona: null, cleanedText: text };
  }
}
