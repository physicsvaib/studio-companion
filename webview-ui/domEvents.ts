import { setTtsLogger, setTtsPlaybackRate, syncTtsControlsVisibility, unlockTtsAudio } from './ttsPlayer';
import type { AutocompleteController } from './autocomplete';
import type { PromptHistoryController } from './promptHistory';
import type { ModelItem, VsCodeApi } from './types';
import type { WebviewUiRefs } from './webviewHandlers';

export function bindWebviewDomEvents(opts: {
  refs: WebviewUiRefs;
  statusDot: HTMLSpanElement;
  contextPopover: HTMLDivElement;
  vscode: VsCodeApi;
  ac: AutocompleteController;
  promptHistory: PromptHistoryController;
  isGenerating: () => boolean;
  getModels: () => ModelItem[];
  onSendPrompt: (fromEnter: boolean) => void;
  onClearChat: () => void;
  onSetPlanEditMode: (enabled: boolean) => void;
  onAutoResize: () => void;
  onPrefillAndFocus: (text: string) => void;
}) {
  const { refs, statusDot, contextPopover, vscode, ac, promptHistory } = opts;
  const btn = (id: string) => document.getElementById(id) as HTMLButtonElement;

  btn('cancelPlanEditBtn').onclick = () => opts.onSetPlanEditMode(false);
  btn('refreshBtn').onclick = () => vscode.postMessage({ type: 'refreshModels' });
  btn('sessionsBtn').onclick = () => vscode.postMessage({ type: 'showSessions' });
  const attachPopover = document.getElementById('attachPopover');
  const attachPlusBtn = document.getElementById('attachPlusBtn');
  if (attachPlusBtn && attachPopover) {
    attachPlusBtn.onclick = (e) => { e.stopPropagation(); attachPopover.classList.toggle('hidden'); };
    document.addEventListener('click', (e) => {
      if (!attachPopover.classList.contains('hidden') && !attachPopover.contains(e.target as Node) && e.target !== attachPlusBtn) attachPopover.classList.add('hidden');
    });
  }
  btn('pickFilesBtn').onclick = () => { attachPopover?.classList.add('hidden'); vscode.postMessage({ type: 'pickFiles' }); };
  btn('attachBtn').onclick = () => { attachPopover?.classList.add('hidden'); vscode.postMessage({ type: 'attachSelection' }); };
  refs.contextMeterBtn.onclick = () => contextPopover.classList.toggle('hidden');
  btn('viewContextBtn').onclick = () => { contextPopover.classList.add('hidden'); vscode.postMessage({ type: 'viewContext' }); }; btn('editContextLimitBtn').onclick = () => { contextPopover.classList.add('hidden'); vscode.postMessage({ type: 'openContextConfig' }); };
  refs.compactNowBtn.onclick = () => { contextPopover.classList.add('hidden'); vscode.postMessage({ type: 'compactNow' }); };
  refs.micBtn.onclick = () => vscode.postMessage({ type: 'toggleMic' });
  document.addEventListener('click', (e) => { const a = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null; if (!a) return; const href = a.getAttribute('href') || ''; if (/^https?:\/\//i.test(href)) { e.preventDefault(); vscode.postMessage({ type: 'openExternal', url: href }); } });
  setTtsLogger((event, detail) => vscode.postMessage({ type: 'ttsLog', event, detail })); document.addEventListener('pointerdown', unlockTtsAudio); document.addEventListener('keydown', unlockTtsAudio);
  refs.ttsBtn.onclick = () => vscode.postMessage({ type: 'ttsToggle', enabled: !refs.ttsBtn.classList.contains('active') }); refs.ttsStopBtn.onclick = () => { stopTtsPlayback(); vscode.postMessage({ type: 'ttsStop' }); };
  refs.ttsSpeedSelect.onchange = () => { const r = Number(refs.ttsSpeedSelect.value) || 1; setTtsPlaybackRate(r); vscode.postMessage({ type: 'ttsSpeed', speed: r }); };
  refs.sendBtn.onclick = () => opts.onSendPrompt(false);
  refs.modeSelect.onchange = () => { syncTtsControlsVisibility(refs); vscode.postMessage({ type: 'setMode', mode: refs.modeSelect.value }); };
  refs.methodologySelect.onchange = () => vscode.postMessage({ type: 'setMethodology', methodology: refs.methodologySelect.value });
  refs.modelSelect.onchange = () => {
    const sel = opts.getModels().find((m) => m.id === refs.modelSelect.value);
    const loaded = sel?.state === 'loaded';
    statusDot.className = `dot ${loaded ? 'loaded' : 'unloaded'}`;
    refs.loadBtn.textContent = loaded ? 'Unload' : 'Load';
    refs.loadBtn.disabled = !sel;
    vscode.postMessage({ type: 'selectModel', modelId: refs.modelSelect.value });
  };
  refs.loadBtn.onclick = () => {
    const sel = opts.getModels().find((m) => m.id === refs.modelSelect.value);
    if (sel) vscode.postMessage({ type: sel.state === 'loaded' ? 'unloadModel' : 'loadModel', instanceId: sel.instance_id || sel.id, modelId: sel.id });
  };
  btn('clearChatBtn').onclick = () => opts.onClearChat();
  refs.promptInput.addEventListener('input', () => { opts.onAutoResize(); ac.update(); });
  refs.promptInput.addEventListener('keydown', (e) => {
    if (ac.handleKeyDown(e)) return;
    if (promptHistory.handleKeyDown(e, refs.promptInput, opts.onPrefillAndFocus)) return;
    if (e.key === 'Escape') {
      if (opts.isGenerating()) { e.preventDefault(); vscode.postMessage({ type: 'stopGeneration' }); return; }
      contextPopover.classList.add('hidden');
      attachPopover?.classList.add('hidden');
      document.getElementById('settingsPopover')?.classList.add('hidden');
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      opts.onClearChat();
      return;
    }
    if (e.key === 'Enter' && (!e.shiftKey || e.ctrlKey || e.metaKey)) { e.preventDefault(); opts.onSendPrompt(true); }
  });
  refs.promptInput.addEventListener('paste', (e) => {
    for (const item of Array.from(e.clipboardData?.items || [])) {
      if (!item.type.startsWith('image/')) continue;
      const file = item.getAsFile();
      if (!file) continue;
      e.preventDefault();
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string' && reader.result) {
          vscode.postMessage({ type: 'attachImage', name: file.name || `pasted-${Date.now()}.png`, mimeType: item.type, dataUrl: reader.result });
        }
      };
      reader.readAsDataURL(file);
    }
  });
  refs.chatLog.addEventListener('click', (e) => {
    const p = (e.target as HTMLElement | null)?.closest('.quick-pill')?.getAttribute('data-prompt');
    if (p) opts.onPrefillAndFocus(p);
  });
}
