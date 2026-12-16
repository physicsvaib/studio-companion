export interface PersonaToolPolicy {
  tools?: string[];
  writablePaths?: string[];
  readablePaths?: string[];
  terminalAllowlist?: string[];
}

export function matchesGlobPattern(relPath: string, pattern: string): boolean {
  const normPath = relPath.replace(/\\/g, '/').replace(/^\.\//, '');
  const normPat = pattern.trim().replace(/\\/g, '/').replace(/^\.\//, '');
  if (!normPat) return false;
  if (normPat === '*' || normPat === '**' || normPat === '**/*') return true;
  const escaped = normPat
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\//g, '(?:.+/)?')
    .replace(/\*\*/g, '.*')
    .replace(/\*/g, '[^/]*');
  return new RegExp(`^${escaped}$`, 'i').test(normPath);
}

export function isPathAllowedByGlobs(relPath: string, patterns?: string[]): boolean {
  if (!patterns || patterns.length === 0) return true;
  return patterns.some((pat) => matchesGlobPattern(relPath, pat));
}

export function checkPersonaToolPolicy(
  personaId: string,
  policy: PersonaToolPolicy | undefined,
  toolName: string,
  args: Record<string, unknown>
): string | null {
  if (!policy) return null;

  if (policy.tools && policy.tools.length > 0 && toolName !== 'load_tools') {
    if (!policy.tools.includes(toolName)) {
      return `Blocked by #${personaId} policy: tool "${toolName}" is not in allowed tools (${policy.tools.join(', ')}).`;
    }
  }

  if (toolName === 'create_file' || toolName === 'edit_file' || toolName === 'replace_lines') {
    const relPath = String(args.path || '');
    if (policy.writablePaths && !isPathAllowedByGlobs(relPath, policy.writablePaths)) {
      return `Blocked by #${personaId} policy: cannot write "${relPath}". Allowed writable paths: ${policy.writablePaths.join(', ')}.`;
    }
  }

  if (toolName === 'read_file' || toolName === 'get_symbols') {
    const relPath = String(args.path || '');
    if (policy.readablePaths && !isPathAllowedByGlobs(relPath, policy.readablePaths)) {
      return `Blocked by #${personaId} policy: cannot read "${relPath}". Allowed readable paths: ${policy.readablePaths.join(', ')}.`;
    }
  }

  if (toolName === 'search_text' && policy.readablePaths && policy.readablePaths.length > 0) {
    const glob = String(args.glob || '**/*');
    if (glob === '**/*' || !policy.readablePaths.some((p) => p === glob || glob.startsWith(p.replace(/\*.*$/, '')))) {
      return `Blocked by #${personaId} policy: search_text glob must stay within readable paths (${policy.readablePaths.join(', ')}).`;
    }
  }

  if (toolName === 'run_terminal' && policy.terminalAllowlist && policy.terminalAllowlist.length > 0) {
    const cmd = String(args.command || '').trim();
    const cdMatch = cmd.match(/^cd\s+([^&;|\n]+?)\s*&&\s*(.+)$/i);
    const effectiveCmd = cdMatch && !cdMatch[1].includes('..') && !cdMatch[1].startsWith('/') && !/^[a-zA-Z]:[\\/]/.test(cdMatch[1]) ? cdMatch[2].trim() : cmd;
    const allowed = policy.terminalAllowlist.some((prefix) => effectiveCmd.startsWith(prefix));
    if (!allowed) {
      return `Blocked by #${personaId} policy: command "${cmd.slice(0, 60)}" must start with one of: ${policy.terminalAllowlist.join(', ')}.`;
    }
  }

  return null;
}
