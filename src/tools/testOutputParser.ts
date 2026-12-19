export function parseTestOutput(
  stack: string,
  raw: string,
): { passed: number; failed: number; skipped: number; failures: string[]; summary: string } {
  const clean = raw.replace(/^Tool error:[^\n]*\n?/i, '').trim();
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  const failures: string[] = [];

  for (const line of clean.split('\n')) {
    const rustSummary = line.match(/test result:\s+\w+\.\s+(\d+)\s+passed;\s+(\d+)\s+failed;\s+(\d+)\s+ignored/i);
    if (rustSummary) {
      passed += Number(rustSummary[1]);
      failed += Number(rustSummary[2]);
      skipped += Number(rustSummary[3]);
    }
    const tapPass = line.match(/^#\s*pass\s+(\d+)/i);
    const tapFail = line.match(/^#\s*fail\s+(\d+)/i);
    const tapSkip = line.match(/^#\s*skipped\s+(\d+)/i);
    if (tapPass) passed = Number(tapPass[1]);
    if (tapFail) failed = Number(tapFail[1]);
    if (tapSkip) skipped = Number(tapSkip[1]);
    if (/\b(FAIL|FAILED|panicked at|AssertionError|error\[E\d+\])\b/i.test(line) && failures.length < 15) {
      failures.push(line.trim().slice(0, 200));
    }
  }

  const pySummary = clean.match(/(\d+)\s+passed(?:,\s*(\d+)\s+failed)?/i);
  if (stack === 'python' && pySummary) {
    passed = Number(pySummary[1]);
    failed = Number(pySummary[2] || 0);
  }
  const ok = !/^Tool error:/i.test(raw) && failed === 0;
  const tail = clean.split('\n').slice(-12).join('\n');
  return {
    passed,
    failed,
    skipped,
    failures,
    summary: ok ? `PASS (${passed} passed, ${skipped} skipped)` : `FAIL (${failed} failed, ${passed} passed)\n${tail}`,
  };
}
