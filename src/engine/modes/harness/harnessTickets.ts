export interface HarnessTicket {
  personaId: string;
  title: string;
  targetFiles: string[];
  command?: string;
}

export function normalizeDevTicket(raw: Partial<HarnessTicket>, idx: number): HarnessTicket {
  const targetFiles = Array.isArray(raw.targetFiles) ? raw.targetFiles.map(String).filter(Boolean) : [];
  const title = String(raw.title || `Dev Ticket ${idx + 1}`).trim();
  let personaId = String(raw.personaId || '').trim().replace(/^#/, '');
  if (!personaId) {
    const hint = `${title} ${targetFiles.join(' ')}`;
    personaId = /(?:\.py\b|backend|fastapi|flask|django|python)/i.test(hint) ? 'backend_python' : 'frontend_ts';
  }
  return { personaId, title, targetFiles, command: raw.command };
}

export function parseHarnessDevTickets(contractsOrArch: string): HarnessTicket[] {
  const jsonMatch = contractsOrArch.match(/```json\s*([\s\S]*?)```/i);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1]) as { dev_tickets?: Partial<HarnessTicket>[] };
      if (Array.isArray(parsed.dev_tickets) && parsed.dev_tickets.length > 0) {
        return parsed.dev_tickets.slice(0, 8).map((t, i) => normalizeDevTicket(t, i));
      }
    } catch (err) {
      void err;
    }
  }
  const tickets: HarnessTicket[] = [];
  const lineRe = /^[-*]\s+\[([^\]]+)\]\s+(.+)$/gm;
  let m: RegExpExecArray | null;
  while ((m = lineRe.exec(contractsOrArch)) !== null && tickets.length < 8) {
    tickets.push(normalizeDevTicket({ personaId: m[1], title: m[2], targetFiles: [] }, tickets.length));
  }
  return tickets.length > 0 ? tickets : [{ personaId: 'frontend_ts', title: 'Implement approved architecture and contracts', targetFiles: [] }];
}

export function didTesterReportFailure(testOut: string): boolean {
  const trimmed = testOut.trim();
  if (!trimmed) return false;
  if (/^RESULT:\s*PASS\b/im.test(trimmed)) return false;
  if (/^RESULT:\s*FAIL\b/im.test(trimmed)) return true;
  const cleaned = trimmed
    .replace(/\b(?:0|no|zero|without)\s+(?:tests?\s+)?(?:fail(?:ed|ures?)?|errors?)\b/gi, '')
    .replace(/\berror[-_\s]+handling\b/gi, '');
  return /\b(?:[1-9]\d*\s+failed|assertionerror|traceback|syntaxerror|importerror|modulenotfounderror|tests?\s+failed|command\s+failed|failed\s+to\b|did\s+not\s+pass)\b/i.test(cleaned)
    || /^\s*(?:FAIL|ERROR)\b/m.test(cleaned);
}

export function pickFixTicket(devTickets: HarnessTicket[], testOut: string): HarnessTicket {
  const lower = testOut.toLowerCase();
  const byFile = devTickets.find((t) => t.targetFiles.some((f) => lower.includes(f.toLowerCase())));
  if (byFile) return byFile;
  if (/\b(?:pytest|\.py\b|fastapi|backend|uvicorn)\b/i.test(lower)) {
    return devTickets.find((t) => t.personaId === 'backend_python') || devTickets[0];
  }
  if (/\b(?:vitest|jest|tsx?|jsx?|frontend|react|vite)\b/i.test(lower)) {
    return devTickets.find((t) => t.personaId === 'frontend_ts') || devTickets[0];
  }
  return devTickets[0];
}

export function parseHarnessTesterIds(qaPlan: string): string[] {
  const found: string[] = [];
  if (/playwright|e2e/i.test(qaPlan)) found.push('playwright_tester');
  if (/cucumber|gherkin|bdd/i.test(qaPlan)) found.push('cucumber_tester');
  if (found.length === 0 || /unit/i.test(qaPlan)) found.unshift('unit_tester');
  return Array.from(new Set(found));
}
