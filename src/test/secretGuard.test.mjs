import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SECRET_BASENAME_RE =
  /^(?:\.env(?:\.(?!example$|sample$|template$).*)?|id_rsa(?:\..*)?|id_ed25519(?:\..*)?|id_ecdsa(?:\..*)?|\.npmrc|\.netrc|\.pypirc|credentials\.json|secrets?\.json|service[-_]?account.*\.json)$/i;

const SECRET_EXT_RE = /\.(?:pem|key|p12|pfx|keystore|jks)$/i;

function readExtraIgnorePatterns(root) {
  if (!root) return [];
  const p = path.join(root, '.studio_companion', 'config', 'ignore_paths');
  if (!fs.existsSync(p)) return [];
  return fs
    .readFileSync(p, 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
}

function isSensitiveFilePath(relPath, workspaceRoot) {
  const norm = String(relPath || '').replace(/\\/g, '/').replace(/^\.\//, '');
  if (!norm) return false;
  const base = path.posix.basename(norm);
  if (norm === '.git/config' || norm.startsWith('.git/')) return true;
  if (SECRET_BASENAME_RE.test(base) || SECRET_EXT_RE.test(base)) return true;

  for (const pat of readExtraIgnorePatterns(workspaceRoot)) {
    const clean = pat.replace(/\\/g, '/').replace(/^\.\//, '');
    if (norm === clean || norm.startsWith(clean.endsWith('/') ? clean : `${clean}/`) || base === clean) {
      return true;
    }
  }
  return false;
}

test('secretGuard blocks .env and variants while allowing .env.example/.sample/.template', () => {
  assert.equal(isSensitiveFilePath('.env'), true);
  assert.equal(isSensitiveFilePath('apps/api/.env.local'), true);
  assert.equal(isSensitiveFilePath('.env.production'), true);
  assert.equal(isSensitiveFilePath('.env.example'), false);
  assert.equal(isSensitiveFilePath('.env.sample'), false);
  assert.equal(isSensitiveFilePath('.env.template'), false);
});

test('secretGuard blocks private keys, credentials, and .git internals', () => {
  assert.equal(isSensitiveFilePath('certs/server.pem'), true);
  assert.equal(isSensitiveFilePath('deploy/signing.key'), true);
  assert.equal(isSensitiveFilePath('ssh/id_rsa'), true);
  assert.equal(isSensitiveFilePath('ssh/id_ed25519.pub'), true);
  assert.equal(isSensitiveFilePath('config/credentials.json'), true);
  assert.equal(isSensitiveFilePath('gcp/service-account-prod.json'), true);
  assert.equal(isSensitiveFilePath('.git/config'), true);
  assert.equal(isSensitiveFilePath('.git/HEAD'), true);
});

test('secretGuard allows normal source files and respects custom ignore_paths', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-guard-'));
  fs.mkdirSync(path.join(root, '.studio_companion', 'config'), { recursive: true });
  fs.writeFileSync(
    path.join(root, '.studio_companion', 'config', 'ignore_paths'),
    '# custom secrets\nprivate/vault/\ntoken.txt\n',
    'utf8'
  );
  assert.equal(isSensitiveFilePath('src/index.ts', root), false);
  assert.equal(isSensitiveFilePath('private/vault/keys.json', root), true);
  assert.equal(isSensitiveFilePath('nested/token.txt', root), true);
  fs.rmSync(root, { recursive: true, force: true });
});
