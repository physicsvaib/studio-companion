import * as fs from 'fs';
import * as path from 'path';
import { getActiveWorkspaceRootPath } from '../../infra/storage/workspaceRoot';

const SECRET_BASENAME_RE =
  /^(?:\.env(?:\.(?!example$|sample$|template$).*)?|id_rsa(?:\..*)?|id_ed25519(?:\..*)?|id_ecdsa(?:\..*)?|\.npmrc|\.netrc|\.pypirc|credentials\.json|secrets?\.json|service[-_]?account.*\.json)$/i;

const SECRET_EXT_RE = /\.(?:pem|key|p12|pfx|keystore|jks)$/i;

function readExtraIgnorePatterns(): string[] {
  const root = getActiveWorkspaceRootPath();
  if (!root) return [];
  const p = path.join(root, '.studio_companion', 'config', 'ignore_paths');
  if (!fs.existsSync(p)) return [];
  try {
    return fs
      .readFileSync(p, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
  } catch {
    return [];
  }
}

export function isSensitiveFilePath(relPath: string): boolean {
  const norm = String(relPath || '').replace(/\\/g, '/').replace(/^\.\//, '');
  if (!norm) return false;
  const base = path.posix.basename(norm);
  if (norm === '.git/config' || norm.startsWith('.git/')) return true;
  if (SECRET_BASENAME_RE.test(base) || SECRET_EXT_RE.test(base)) return true;

  for (const pat of readExtraIgnorePatterns()) {
    const clean = pat.replace(/\\/g, '/').replace(/^\.\//, '');
    if (norm === clean || norm.startsWith(clean.endsWith('/') ? clean : `${clean}/`) || base === clean) {
      return true;
    }
  }
  return false;
}
