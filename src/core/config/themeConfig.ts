import * as fs from 'fs';
import * as path from 'path';
import { getRuntimeHost } from '../host/runtimeHost';
import { logWarn } from '../logging/logger';

export const AVAILABLE_THEMES = ['default', 'cyberpunk', 'aurora', 'sunset', 'oceanic', 'synthwave'] as const;
export type ThemeName = (typeof AVAILABLE_THEMES)[number];

export interface ThemeConfig {
  theme: ThemeName;
  fontFamily: string;
  available_themes: ThemeName[];
  overrides?: Record<string, string>;
}

export const DEFAULT_FONT_FAMILY = "'JetBrains Mono', 'Fira Code', var(--vscode-editor-font-family), monospace";

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  theme: 'default',
  fontFamily: DEFAULT_FONT_FAMILY,
  available_themes: [...AVAILABLE_THEMES],
  overrides: {},
};

export function getThemeConfigPath(): string | null {
  const root = getRuntimeHost().getWorkspaceRoot();
  return root ? path.join(root, '.studio_companion', 'config', 'theme_config.json') : null;
}

export function normalizeThemeName(raw: unknown): ThemeName {
  const val = String(raw || '').trim().toLowerCase();
  return (AVAILABLE_THEMES as readonly string[]).includes(val) ? (val as ThemeName) : 'default';
}

export async function ensureThemeConfig(): Promise<string | null> {
  const filePath = getThemeConfigPath();
  if (!filePath) return null;
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify({ available_themes: [...AVAILABLE_THEMES], overrides: {} }, null, 2) + '\n', 'utf8');
    }
    return filePath;
  } catch (err) {
    logWarn('ThemeConfig', 'Failed ensuring theme_config.json', err);
    return null;
  }
}

function readHostThemeDefaults(): { theme: ThemeName; fontFamily: string } {
  const host = getRuntimeHost();
  const font = host.getSetting<string>('fontFamily')?.trim();
  return { theme: normalizeThemeName(host.getSetting<string>('theme')), fontFamily: font || DEFAULT_FONT_FAMILY };
}

export async function readThemeConfig(): Promise<ThemeConfig> {
  const vsDef = readHostThemeDefaults();
  const filePath = getThemeConfigPath();
  if (!filePath) return { ...DEFAULT_THEME_CONFIG, ...vsDef };
  try {
    await ensureThemeConfig();
    const raw = await fs.promises.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ThemeConfig>;
    const overrides: Record<string, string> = {};
    if (parsed.overrides && typeof parsed.overrides === 'object') {
      for (const [k, v] of Object.entries(parsed.overrides)) {
        if (k.startsWith('--sc-') && typeof v === 'string' && v.trim()) overrides[k] = v.trim();
      }
    }
    return {
      theme: parsed.theme ? normalizeThemeName(parsed.theme) : vsDef.theme,
      fontFamily: typeof parsed.fontFamily === 'string' && parsed.fontFamily.trim() ? parsed.fontFamily.trim() : vsDef.fontFamily,
      available_themes: [...AVAILABLE_THEMES],
      overrides,
    };
  } catch (err) {
    logWarn('ThemeConfig', 'Failed reading theme_config.json; using defaults', err);
    return { ...DEFAULT_THEME_CONFIG, ...vsDef };
  }
}

export async function writeThemeSelection(theme: ThemeName): Promise<ThemeConfig> {
  const current = await readThemeConfig();
  const next: ThemeConfig = { ...current, theme: normalizeThemeName(theme), available_themes: [...AVAILABLE_THEMES] };
  const filePath = await ensureThemeConfig();
  if (filePath) fs.writeFileSync(filePath, JSON.stringify(next, null, 2) + '\n', 'utf8');
  return next;
}
