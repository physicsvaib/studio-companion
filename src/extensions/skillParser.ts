import * as fs from 'fs';
import * as path from 'path';

export interface SkillDefinition {
  id: string;
  name: string;
  description: string;
  triggers: string[];
  body: string;
  filePath: string;
}

export function parseFrontmatter(raw: string): { meta: Record<string, string>; body: string } {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: raw.trim() };
  const meta: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.+)$/);
    if (kv) meta[kv[1].toLowerCase()] = kv[2].trim();
  }
  return { meta, body: m[2].trim() };
}

export async function readSkillFromEntry(skillsDir: string, ent: fs.Dirent): Promise<SkillDefinition | null> {
  let id = ent.name;
  let filePath = '';
  if (ent.isDirectory()) {
    const candidate = path.join(skillsDir, ent.name, 'SKILL.md');
    if (fs.existsSync(candidate)) filePath = candidate;
  } else if (ent.isFile() && ent.name.toLowerCase().endsWith('.md')) {
    id = ent.name.slice(0, -3);
    filePath = path.join(skillsDir, ent.name);
  }
  if (!filePath) return null;
  try {
    const raw = await fs.promises.readFile(filePath, 'utf8');
    const { meta, body } = parseFrontmatter(raw);
    const triggers = (meta.triggers || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    return {
      id: (meta.name || id).toLowerCase(),
      name: meta.name || id,
      description: meta.description || body.split('\n')[0]?.slice(0, 90) || id,
      triggers,
      body,
      filePath,
    };
  } catch (err) {
    void err;
    return null;
  }
}
