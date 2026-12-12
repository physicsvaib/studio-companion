import { formatK } from './types';
import type { WebviewUiRefs } from './webviewHandlers';

export function applyThemeMessage(msg: any) {
  const themeName = String(msg.theme || 'default');
  document.body.setAttribute('data-theme', themeName);
  if (typeof msg.fontFamily === 'string' && msg.fontFamily.trim()) {
    document.documentElement.style.setProperty('--sc-font', msg.fontFamily.trim());
  }
  if (msg.overrides && typeof msg.overrides === 'object') {
    for (const [k, v] of Object.entries(msg.overrides)) {
      if (k.startsWith('--sc-') && typeof v === 'string') {
        document.documentElement.style.setProperty(k, v);
      }
    }
  }
}

export function applyMicState(msg: any, micBtn: HTMLButtonElement) {
  const state = msg.state as 'idle' | 'recording' | 'transcribing';
  micBtn.classList.toggle('recording', state === 'recording');
  micBtn.classList.toggle('transcribing', state === 'transcribing');
  micBtn.disabled = state === 'transcribing';
  micBtn.title =
    state === 'recording'
      ? 'Recording... click to stop & transcribe'
      : state === 'transcribing'
        ? 'Transcribing audio...'
        : 'Voice input (record & transcribe)';
}

export function applyContextUsage(msg: any, refs: WebviewUiRefs) {
  const total = Number(msg.totalTokens || 0);
  const max = msg.maxTokens ? Number(msg.maxTokens) : null;
  const pct = max ? Math.min(100, Math.round((total / max) * 100)) : 0;
  refs.meterFill.style.width = max ? `${pct}%` : '0%';
  refs.meterFill.className = max ? `meter-fill ${pct >= 85 ? 'danger' : pct >= 65 ? 'warn' : ''}` : 'meter-fill';
  refs.meterLabel.textContent = max ? `${pct}%` : `${formatK(total)}t`;
  const limitTag = max && msg.manualLimit ? ` (manual cap ${formatK(Number(msg.manualLimit))})` : '';
  const speedTag = msg.tokensPerSec ? ` · ${msg.tokensPerSec} tok/s` : '';
  refs.contextMeterBtn.title = max
    ? `${formatK(total)} / ${formatK(max)}${limitTag} (${pct}%)${speedTag} — Click for details`
    : `Estimated ${formatK(total)} tokens`;
  refs.contextBreakdown.textContent = `${max ? `${formatK(total)} / ${formatK(max)}${limitTag}` : `${formatK(total)} tokens`} · Sys ${formatK(msg.systemTokens)} · Files ${formatK(msg.attachmentTokens)} · Chat ${formatK(msg.historyTokens)}${speedTag}`;
}
