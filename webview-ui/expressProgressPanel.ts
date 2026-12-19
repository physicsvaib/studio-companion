import { applyCollapsedState, createCollapseState } from './collapsibleCard';
import { escapeHtml } from './markdown';

interface StageEntry { key: string; idx: number; title: string; attempt: number; startedAt: number; endedAt?: number; }

const collapse = createCollapseState(true);
let stages: StageEntry[] = [];
let totalTasks = 1, segCurrent = 0, segTotal = 0, lastIdx = -1;
let boundBar: HTMLElement | null = null;

const fmtDuration = (ms: number): string => {
  const sec = Math.max(1, Math.round(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s >= 10 ? `${m}m ${s}s` : `${m}m`;
};

function ensurePanel(bar: HTMLElement): HTMLDivElement {
  applyCollapsedState(bar, collapse.isCollapsed());
  if (boundBar !== bar) {
    boundBar = bar;
    const top = bar.querySelector<HTMLElement>('.epb-top');
    if (top) {
      top.title = 'Click to show stage history & estimate';
      if (!top.querySelector('.epb-chevron')) {
        const chev = document.createElement('span');
        chev.className = 'epb-chevron';
        top.prepend(chev);
      }
      top.onclick = () => { collapse.toggle(); renderPanel(bar); };
    }
  }
  let panel = bar.querySelector<HTMLDivElement>('.epb-details');
  if (!panel) {
    panel = document.createElement('div');
    panel.className = 'epb-details';
    bar.appendChild(panel);
  }
  return panel;
}

function estimatePendingText(): string {
  const done = stages.filter((s) => s.endedAt && s.endedAt > s.startedAt);
  const avgMs = done.length ? done.reduce((acc, s) => acc + ((s.endedAt || 0) - s.startedAt), 0) / done.length : 0;
  const active = stages[stages.length - 1];
  const remainingTasks = Math.max(0, totalTasks - (active?.idx || 1));
  const remainingSegs = segTotal > segCurrent ? segTotal - segCurrent : 0;
  const pendingSteps = remainingSegs > 0 ? remainingSegs * 3 : remainingTasks;
  if (pendingSteps <= 0 && !remainingSegs) return 'Final active step — almost done (est.)';
  const label = remainingSegs > 0 ? `${remainingSegs} segment(s) left` : `${remainingTasks} step(s) left`;
  if (!avgMs) return `${label} · estimating time...`;
  const estMs = Math.max(15000, Math.round(avgMs * Math.max(1, pendingSteps)));
  return `Est. remaining: ~${fmtDuration(estMs)} · ${label}`;
}

function renderPanel(bar: HTMLElement): void {
  const isCollapsed = collapse.isCollapsed();
  applyCollapsedState(bar, isCollapsed);
  const chev = bar.querySelector<HTMLElement>('.epb-chevron');
  if (chev) chev.textContent = isCollapsed ? '▸' : '▾';
  const panel = ensurePanel(bar);
  if (isCollapsed || !stages.length) return;
  const rows = stages.slice(-8).map((s, i, arr) => {
    const isLast = i === arr.length - 1;
    const elapsed = s.endedAt ? fmtDuration(s.endedAt - s.startedAt) : 'running…';
    const cls = isLast ? 'active' : 'done';
    const icon = isLast ? '●' : '✓';
    const att = s.attempt > 1 ? ` · try ${s.attempt}` : '';
    return `<div class="epb-row ${cls}"><span class="epb-ico">${icon}</span><span class="epb-name">${escapeHtml(s.title)}${escapeHtml(att)}</span><span class="epb-time">${elapsed}</span></div>`;
  }).join('');
  panel.innerHTML = `${rows}<div class="epb-eta">${escapeHtml(estimatePendingText())}</div>`;
}

export function resetExpressProgress(): void { stages = []; totalTasks = 1; segCurrent = 0; segTotal = 0; lastIdx = -1; }

export function updateExpressProgress(bar: HTMLElement, msg: { taskIndex?: number; totalTasks?: number; title?: string; attempt?: number }): void {
  const idx = Number(msg.taskIndex || 0) + 1;
  const title = String(msg.title || `Task ${idx}`);
  const attempt = Math.max(1, Number(msg.attempt || 1));
  const now = Date.now();
  if (idx === 1 && lastIdx > 1) resetExpressProgress();
  lastIdx = idx;
  totalTasks = Math.max(1, Number(msg.totalTasks || 1));
  const segMatch = title.match(/Segment\s+(\d+)\s*\/\s*(\d+)/i);
  if (segMatch) { segCurrent = Number(segMatch[1]); segTotal = Number(segMatch[2]); }
  const key = `${idx}:${title}:${attempt}`;
  const prev = stages[stages.length - 1];
  if (prev && prev.key !== key) prev.endedAt = now;
  if (!prev || prev.key !== key) stages.push({ key, idx, title, attempt, startedAt: now });
  ensurePanel(bar);
  renderPanel(bar);
}
