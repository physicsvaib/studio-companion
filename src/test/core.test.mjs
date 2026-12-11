import test from 'node:test';
import assert from 'node:assert/strict';

function normalizeThemeName(raw) {
  const allowed = ['default', 'cyberpunk', 'aurora', 'sunset', 'oceanic', 'synthwave'];
  const val = String(raw || '').trim().toLowerCase();
  return allowed.includes(val) ? val : 'default';
}

function extractMaxFileLinesFromText(combined) {
  const metaMatch = combined.match(/max_file_lines\s*:\s*(\d+)/i);
  if (metaMatch) {
    const n = Number(metaMatch[1]);
    if (Number.isFinite(n) && n >= 20) return n;
  }
  const nlpMatch = combined.match(
    /(?:no\s+files?\s+(?:should\s+be\s+)?(?:beyond|over|exceed(?:ing)?)|max(?:imum)?\s+file\s+(?:length|lines?)\s*(?:of|:)?)\s*(\d+)\s*lines?/i
  );
  if (nlpMatch) {
    const n = Number(nlpMatch[1]);
    if (Number.isFinite(n) && n >= 20) return n;
  }
  return null;
}

function detectShellFileWrite(command) {
  const cleaned = command
    .replace(/2>&1|1>&2|>&2/g, '')
    .replace(/>>?\s*\/dev\/null/gi, '');
  if (/(?:^|\s)(?:>>?|tee\s+)/.test(cleaned)) return true;
  if (/\bcat\s+<</.test(cleaned)) return true;
  return false;
}

function estimateCreateFileLines(content) {
  return String(content ?? '').split('\n').length;
}

function resolvePersonaToken(text, personaIds) {
  const hashRe = /(?:^|\s)#([^\s#]+)/g;
  let match;
  while ((match = hashRe.exec(text)) !== null) {
    const token = match[1].toLowerCase();
    const found = personaIds.find((id) => id.toLowerCase() === token);
    if (found) {
      const cleaned = text.replace(new RegExp(`(^|\\s)#${match[1]}(?=\\s|$)`, 'i'), '$1').replace(/ {2,}/g, ' ').trim();
      return { id: found, cleanedText: cleaned || text };
    }
  }
  return { id: null, cleanedText: text };
}

function parsePersonaMetadata(id, raw) {
  const lines = raw.split(/\r?\n/).map((l) => l.trim());
  let name = id;
  let description = '';
  for (const line of lines) {
    if (!line) continue;
    if (line.startsWith('#')) {
      const heading = line.replace(/^#+\s*/, '').trim();
      if (heading && name === id) {
        name = heading;
        continue;
      }
    }
    const descMatch = line.match(/^description\s*:\s*(.+)$/i);
    if (descMatch) {
      description = descMatch[1].trim();
      break;
    }
    if (!line.startsWith('---') && !line.startsWith('<!--')) {
      description = line.replace(/^[-*]\s+/, '');
      break;
    }
  }
  return { id, name, description };
}

test('normalizeThemeName accepts 5 vibrant themes + default and falls back cleanly', () => {
  for (const name of ['default', 'cyberpunk', 'aurora', 'sunset', 'oceanic', 'synthwave']) {
    assert.equal(normalizeThemeName(name), name);
  }
  assert.equal(normalizeThemeName('  CYBERPUNK '), 'cyberpunk');
  assert.equal(normalizeThemeName('unknown-theme'), 'default');
  assert.equal(normalizeThemeName(''), 'default');
});

test('extractMaxFileLinesFromText parses both metadata and NLP rules', () => {
  assert.equal(extractMaxFileLinesFromText('<!-- max_file_lines: 100 -->'), 100);
  assert.equal(extractMaxFileLinesFromText('No files should be beyond 120 lines.'), 120);
  assert.equal(extractMaxFileLinesFromText('maximum file length: 80 lines'), 80);
  assert.equal(extractMaxFileLinesFromText('Always write clean code'), null);
});

test('detectShellFileWrite catches redirects/tee/heredoc while allowing /dev/null and 2>&1', () => {
  assert.equal(detectShellFileWrite('cat <<EOF > big.ts\nconsole.log(1)\nEOF'), true);
  assert.equal(detectShellFileWrite('echo "x" >> file.ts'), true);
  assert.equal(detectShellFileWrite('npm test | tee out.log'), true);
  assert.equal(detectShellFileWrite('npm test 2>&1'), false);
  assert.equal(detectShellFileWrite('ls -la > /dev/null'), false);
});

test('estimateCreateFileLines counts resulting lines accurately', () => {
  assert.equal(estimateCreateFileLines('a\nb\nc'), 3);
  assert.equal(estimateCreateFileLines(new Array(105).fill('line').join('\n')), 105);
});

test('resolvePersonaToken matches #persona and strips invocation prefix cleanly', () => {
  const personas = ['manager', 'architect', 'reviewer'];
  assert.deepEqual(
    resolvePersonaToken('#manager what should we ship first?', personas),
    { id: 'manager', cleanedText: 'what should we ship first?' }
  );
  assert.deepEqual(
    resolvePersonaToken('Please ask #Architect to review boundaries', personas),
    { id: 'architect', cleanedText: 'Please ask to review boundaries' }
  );
  assert.deepEqual(
    resolvePersonaToken('No persona here #unknown', personas),
    { id: null, cleanedText: 'No persona here #unknown' }
  );
});

test('parsePersonaMetadata extracts heading and description', () => {
  const meta = parsePersonaMetadata('manager', '# Engineering Manager\n\n- Focus on scope and milestones.');
  assert.equal(meta.name, 'Engineering Manager');
  assert.equal(meta.description, 'Focus on scope and milestones.');
});
