import { HarnessTicket } from './harnessPad';

export interface HarnessSegment {
  id: string;
  title: string;
  personaId: string;
  testerId: string;
  targetFiles: string[];
  acceptance: string;
  testFocus: string;
}

export interface HarnessSegmentPlan {
  segments: HarnessSegment[];
  confused: boolean;
  question: string;
  options: string[];
}

function normalizePersona(rawId: string | undefined, hint: string): string {
  const cleaned = String(rawId || '').trim().replace(/^#/, '');
  if (cleaned) return cleaned;
  return /(?:\.py\b|backend|fastapi|flask|django|python)/i.test(hint) ? 'backend_python' : 'frontend_ts';
}

function normalizeTester(rawId: string | undefined, fallbackTester: string): string {
  const cleaned = String(rawId || '').trim().replace(/^#/, '');
  if (/playwright|e2e/i.test(cleaned)) return 'playwright_tester';
  if (/cucumber|gherkin|bdd/i.test(cleaned)) return 'cucumber_tester';
  if (cleaned) return cleaned;
  return fallbackTester || 'unit_tester';
}

export function parseHarnessSegments(
  rawSegmentsDoc: string,
  fallbackTickets: HarnessTicket[],
  defaultTester = 'unit_tester'
): HarnessSegmentPlan {
  const jsonMatch = rawSegmentsDoc.match(/```json\s*([\s\S]*?)```/i) || rawSegmentsDoc.match(/\{[\s\S]*"segments"[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1] || jsonMatch[0]) as {
        segments?: Array<Partial<HarnessSegment>>;
        confused?: boolean;
        question?: string;
        options?: unknown;
      };
      const options = Array.isArray(parsed.options) ? parsed.options.map((x) => String(x).trim()).filter(Boolean).slice(0, 4) : [];
      const segments = Array.isArray(parsed.segments)
        ? parsed.segments.slice(0, 8).map((s, idx) => {
            const targetFiles = Array.isArray(s.targetFiles) ? s.targetFiles.map(String).filter(Boolean) : [];
            const title = String(s.title || `Segment ${idx + 1}`).trim();
            return {
              id: String(s.id || `seg_${idx + 1}`),
              title,
              personaId: normalizePersona(s.personaId, `${title} ${targetFiles.join(' ')}`),
              testerId: normalizeTester(s.testerId, defaultTester),
              targetFiles,
              acceptance: String(s.acceptance || title).trim(),
              testFocus: String(s.testFocus || `Verify ${title}`).trim(),
            };
          })
        : [];
      if (segments.length > 0 || parsed.confused) {
        return {
          segments,
          confused: Boolean(parsed.confused),
          question: String(parsed.question || '').trim(),
          options,
        };
      }
    } catch { /* fallback below */ }
  }

  return {
    segments: fallbackTickets.map((t, idx) => ({
      id: `seg_${idx + 1}`,
      title: t.title,
      personaId: t.personaId,
      testerId: defaultTester,
      targetFiles: t.targetFiles,
      acceptance: t.title,
      testFocus: `Incremental tests for ${t.title}`,
    })),
    confused: false,
    question: '',
    options: [],
  };
}
