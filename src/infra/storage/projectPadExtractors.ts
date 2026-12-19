import * as fs from 'fs';
import * as path from 'path';

export interface ScannedFileInfo {
  relPath: string;
  relDir: string;
  fileName: string;
  lineCount: number;
  mtimeMs: number;
  size: number;
  imports: string[];
  exports: string[];
  preview: string;
}

export function extractImports(raw: string): string[] {
  const found = new Set<string>();
  const patterns = [
    /from\s+['"](\.[^'"]+)['"]/g,
    /require\(\s*['"](\.[^'"]+)['"]\s*\)/g,
    /^(?:from|import)\s+([a-zA-Z0-9_.]+)/gm,
    /^(?:use|mod)\s+([a-zA-Z0-9_:]+)/gm,
  ];
  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(raw)) !== null && found.size < 8) {
      const val = m[1].trim();
      if (val) found.add(val);
    }
  }
  return Array.from(found);
}

export function extractExports(raw: string): string[] {
  const found = new Set<string>();
  const patterns = [
    /export\s+(?:async\s+)?(?:function|class|const|let|type|interface|enum)\s+([A-Za-z0-9_]+)/g,
    /^(?:def|class)\s+([A-Za-z0-9_]+)/gm,
    /^pub\s+(?:async\s+)?(?:fn|struct|enum|trait|type)\s+([A-Za-z0-9_]+)/gm,
  ];
  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(raw)) !== null && found.size < 10) {
      if (m[1]) found.add(m[1]);
    }
  }
  return Array.from(found);
}

export async function readScannedFileInfo(rootDir: string, fullPath: string, fileName: string): Promise<ScannedFileInfo | null> {
  try {
    const stat = await fs.promises.stat(fullPath);
    if (stat.size > 256 * 1024) return null;
    const raw = await fs.promises.readFile(fullPath, 'utf8');
    const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
    const relDir = path.dirname(relPath).replace(/\\/g, '/');
    return {
      relPath,
      relDir: relDir === '.' ? '(root)' : relDir,
      fileName,
      lineCount: raw ? raw.split('\n').length : 0,
      mtimeMs: Math.round(stat.mtimeMs),
      size: stat.size,
      imports: extractImports(raw),
      exports: extractExports(raw),
      preview: raw.split('\n').filter((l) => l.trim()).slice(0, 18).join('\n').slice(0, 900),
    };
  } catch {
    return null;
  }
}
