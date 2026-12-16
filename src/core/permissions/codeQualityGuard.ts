const CODE_EXT_RE = /\.(ts|tsx|js|jsx|mjs|cjs|py|rs|go|java|cpp|c|h|cs|rb|php|swift|kt)$/i;
const TEST_FILE_RE = /(?:^|\/)(?:tests?|__tests__)\/|(?:\.test\.|\.spec\.|_test\.(?:py|go|rs)$|test_[^/]+\.py$)/i;

export function checkFakeTestFile(relPath: string, content: string): string | null {
  const norm = relPath.replace(/\\/g, '/').replace(/^\.\//, '');
  if (!TEST_FILE_RE.test(norm) || !CODE_EXT_RE.test(norm)) return null;
  const hasTestDef = /\b(?:def\s+test_|test\s*\(|it\s*\(|describe\s*\(|#\[test\])/.test(content);
  if (!hasTestDef) return null;
  const hasImportOrCall = /\b(?:import\s+|from\s+['".\w]|require\s*\(|use\s+crate|fetch\(|requests\.|client\.)/.test(content);
  if (!hasImportOrCall) {
    return `Blocked: "${relPath}" defines tests with zero project imports or real client/I/O calls (theater test). Import and exercise real modules or endpoints instead of asserting hardcoded literals.`;
  }
  return null;
}

export function commentPolicyNote(relPath: string, content: string): string {
  const norm = relPath.replace(/\\/g, '/').replace(/^\.\//, '');
  if (norm.startsWith('.studio_companion/') || !CODE_EXT_RE.test(norm)) return '';
  const notes: string[] = [];
  if (/(?:^|\n)\s*(?:\/\/|\/\*|#(?!include\b|!\[|!\/)|"""|''')/.test(content)) {
    notes.push('Zero-Comment Rule: remove comments/docstrings and rely on clear symbol names.');
  }
  if (/(?:eslint-disable|@ts-ignore|@ts-nocheck|#\s*noqa\b|except\s*:\s*pass\b|catch\s*(?:\([^)]*\))?\s*\{\s*\})/.test(content)) {
    notes.push('No-Shortcuts Rule: fix the underlying lint/type/error issue instead of suppressing rules or swallowing exceptions.');
  }
  return notes.length ? `\n[Habit Hook] ${notes.join(' ')}` : '';
}
