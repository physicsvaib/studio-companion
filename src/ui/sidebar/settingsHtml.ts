const h = (tip: string) =>
  `<span class="sp-help" title="${tip.replace(/"/g, '&quot;')}" aria-label="${tip.replace(/"/g, '&quot;')}">?</span>`;

export function renderSettingsPopoverHtml(): string {
  return `<div id="settingsPopover" class="settings-popover hidden">
      <div class="sp-head"><span>Studio Companion Settings</span><button id="closeSettingsBtn" class="btn ghost mini">Close</button></div>

      <div class="sp-section">
        <div class="sp-cat">LLM Models, Routing &amp; Connection</div>
        <div class="sp-grid">
          <label><span class="sp-lbl">Provider ${h('Local LLM server backend. Auto-Detect probes LM Studio, Ollama, vLLM, and llama.cpp.')}</span><select id="settingProvider"><option value="auto">Auto-Detect</option><option value="lmstudio">LM Studio</option><option value="ollama">Ollama</option><option value="vllm">vLLM</option><option value="llamacpp">llama.cpp</option><option value="openai-compatible">OpenAI-Compatible</option></select></label>
          <label><span class="sp-lbl">Server URL ${h('HTTP base URL of your local LLM server (default http://localhost:1234).')}</span><input id="settingBaseUrl" type="text" placeholder="http://localhost:1234" /></label>
          <label><span class="sp-lbl">Default Model ${h('Model ID auto-selected on startup.')}</span><select id="settingDefaultModel"><option value="">(Auto / First Loaded)</option></select></label>
          <label><span class="sp-lbl">Small / Fast Model ${h('Lightweight model used for quick chat, intent routing & inline autocomplete so main model stays free for coding.')}</span><select id="settingSmallModel"><option value="">(None / Same as Main)</option></select></label>
          <label><span class="sp-lbl">Routing Strategy ${h('Hybrid: small model for chat, main for coding. Separate Models: also routes light Q&A to small model. Single Model Effort: switches reasoning_effort only.')}</span><select id="settingRoutingStrategy"><option value="hybrid">Hybrid (Small Chat + Main Agent)</option><option value="separate_models">Separate Models</option><option value="single_model_effort">Single Model Effort</option></select></label>
          <label><span class="sp-lbl">Default Effort ${h('Thinking budget for normal turns. None = fastest; High = deepest reasoning (slower).')}</span><select id="settingDefaultEffort"><option value="none">None (No Think)</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
          <label><span class="sp-lbl">Reasoning Control ${h('How thinking is toggled: Auto sends API reasoning_effort + /no_think tag for local models.')}</span><select id="settingReasoningControl"><option value="auto">Auto (API + /no_think)</option><option value="api_effort">API reasoning_effort</option><option value="qwen_no_think">/no_think Tag</option><option value="off">Off</option></select></label>
          <label><span class="sp-lbl">Temperature ${h('Sampling randomness (0 = deterministic code, 0.2 = focused, >0.7 = creative but higher hallucination risk).')}</span><input id="settingTemperature" type="number" min="0" max="2" step="0.1" /></label>
        </div>
        <label class="sp-check"><input id="settingUseLlmRouter" type="checkbox" /> Use Small Model for fast LLM intent routing ${h('Uses the Small Model to classify ambiguous prompts (CHAT/QA/AGENT). Disable if you want zero pre-turn routing calls.')}</label>
      </div>

      <div class="sp-section">
        <div class="sp-cat">Performance &amp; Model Resources</div>
        <label class="sp-wide">
          <span class="sp-lbl">Performance Profile ${h('Master preset. Low = conserves VRAM/RAM (4k ctx, 128 batch, unified KV). Medium = balanced (8k ctx, 256 batch). High = best quality (16k ctx, 512 batch, 2 concurrent). Editing fields below switches to Custom.')}</span>
          <select id="settingPerformanceProfile">
            <option value="low">Low (Conserve Resources)</option>
            <option value="medium">Medium (Balanced)</option>
            <option value="high">High (Best Quality)</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <div class="sp-grid">
          <label><span class="sp-lbl">Context Limit ${h('Fallback context window (tokens). Higher = remembers more code but uses more VRAM & slows prefill; too high can OOM.')}</span><input id="settingDefaultContextLimit" type="number" min="512" step="512" /></label>
          <label><span class="sp-lbl">Eval Batch Size ${h('Prompt-eval batch size in LM Studio. Higher = faster prefill on strong GPUs; lower = saves VRAM.')}</span><input id="settingEvalBatchSize" type="number" min="1" step="32" /></label>
          <label><span class="sp-lbl">Max Concurrent ${h('Concurrent LM Studio predictions. Higher = parallel requests; 1 saves VRAM and prevents thrashing.')}</span><input id="settingMaxConcurrent" type="number" min="1" max="16" /></label>
          <label><span class="sp-lbl">GPU Offload ${h('Fraction of layers offloaded to GPU (0-1, blank = auto). Set to 1 for full GPU speed; lower only if VRAM OOMs.')}</span><input id="settingGpuOffload" type="number" min="0" max="1" step="0.1" placeholder="auto" /></label>
          <label><span class="sp-lbl">CPU Threads ${h('CPU cores/threads used by LM Studio (blank/0 = auto). Match physical cores if layers run on CPU.')}</span><input id="settingCpuThreads" type="number" min="0" max="128" step="1" placeholder="auto" /></label>
          <label><span class="sp-lbl">Compact At ${h('Context fraction (0.3-0.95) triggering auto-summary. Lower compacts sooner to keep prompts fast; higher keeps raw history longer.')}</span><input id="settingAutoCompact" type="number" min="0.3" max="0.95" step="0.05" /></label>
          <label><span class="sp-lbl">Batch Interval (ms) ${h('UI token flush interval. 0-8ms = instant paint (higher CPU); 16-32ms = smooth & lightweight.')}</span><input id="settingStreamBatchMs" type="number" min="0" max="250" step="4" /></label>
          <label><span class="sp-lbl">Tool Output Cap ${h('Max characters kept from the latest tool output. Higher = more detail in context; lower = saves tokens for small models.')}</span><input id="settingToolOutputMaxChars" type="number" min="500" max="20000" step="250" /></label>
          <label><span class="sp-lbl">Stream Idle (s) ${h('Seconds to wait without receiving chunks before aborting a stalled stream (default 180s, max 1800s). Increase for slow local prompt eval; decrease to fail fast.')}</span><input id="settingStreamIdleTimeout" type="number" min="15" max="1800" step="15" /></label>
        </div>
        <label class="sp-check"><input id="settingUnifiedKvCache" type="checkbox" /> Unified KV Cache ${h('Shares KV cache across slots in LM Studio. Saves VRAM on low-memory systems; may slightly reduce multi-slot throughput.')}</label>
      </div>

      <div class="sp-section">
        <div class="sp-cat">Development &amp; Granularity</div>
        <label class="sp-wide" title="Controls how much code the model writes per turn. Lower = smaller, faster, less hallucination.">
          <span class="sp-lbl">Step Granularity ${h('1 = Small & Fast Feedback (1 file/edit per step; fewer hallucinations & timeouts). 2 = Balanced (1-2 related edits). 3 = Batch (multi-file; needs larger context).')}</span>
          <div class="sp-slider-row">
            <input id="settingDevelopmentGranularity" type="range" min="1" max="3" step="1" value="1" />
            <span id="settingGranularityLabel" class="sp-slider-val">Small &amp; Fast</span>
          </div>
        </label>
        <div class="sp-grid">
          <label><span class="sp-lbl">Max File Lines ${h('Maximum line count for created/edited code files (20-2000, default 100). Split larger files into smaller cohesive modules.')}</span><input id="settingMaxFileLines" type="number" min="20" max="2000" step="10" /></label>
          <label><span class="sp-lbl">Max Loop Steps ${h('Max model tool-call turns per request. Higher = deeper autonomous work; lower = stops earlier to avoid runaway loops.')}</span><input id="settingMaxAgentSteps" type="number" min="1" max="100" /></label>
          <label><span class="sp-lbl">Max Tool Retries ${h('Consecutive identical tool failures before pausing for human help. Higher = more retries; lower = faster escalation.')}</span><input id="settingMaxToolRetries" type="number" min="1" max="10" /></label>
          <label><span class="sp-lbl">Verify Command ${h('Optional shell command run automatically after file edits (e.g. npm test). Slows turns slightly when set.')}</span><input id="settingVerifyCommand" type="text" placeholder="e.g. npm test" /></label>
        </div>
      </div>

      <div class="sp-section">
        <div class="sp-cat">Inline Autocomplete (Fast Model)</div>
        <label class="sp-check"><input id="settingEnableInlineAutocomplete" type="checkbox" /> Enable Inline Autocomplete (Ghost Text) ${h('Shows ghost-text line completions while typing using your Fast/Small model (pauses automatically when chat/agent is busy).')}</label>
        <div class="sp-grid">
          <label><span class="sp-lbl">Debounce (ms) ${h('Wait time after typing stops before requesting completion (50-2000ms). Higher = fewer GPU calls; lower = snappier.')}</span><input id="settingAutocompleteDebounceMs" type="number" min="50" max="2000" step="50" /></label>
          <label><span class="sp-lbl">Max Tokens ${h('Maximum tokens generated per suggestion (16-256). Keep at 48-64 for fast single-line completions.')}</span><input id="settingAutocompleteMaxTokens" type="number" min="16" max="256" step="8" /></label>
          <label><span class="sp-lbl">Context Lines ${h('Code lines before cursor sent to the model (10-150). Lower = faster prefill on small VRAM.')}</span><input id="settingAutocompleteContextLines" type="number" min="10" max="150" step="5" /></label>
        </div>
      </div>

      <div class="sp-section">
        <div class="sp-cat">Timeouts, Limits &amp; Theme</div>
        <label class="sp-check"><input id="settingEnableLoadingGame" type="checkbox" /> Project Pulse while waiting ${h('Prepares project facts & awareness quiz on start and displays a compact window while the model is working. Disable for zero startup/background processing.')}</label>
        <div class="sp-grid">
          <label><span class="sp-lbl">Pulse Mode ${h('Facts Mode rotates project insights; Interactive Quiz tests your awareness of the codebase & execution.')}</span><select id="settingLoadingGameMode"><option value="facts">Facts Mode</option><option value="interactive">Interactive Quiz</option><option value="insights">File Insights</option></select></label>
          <label><span class="sp-lbl">Terminal (s) ${h('Max seconds a terminal/test command may run before timing out. Increase for slow builds/tests.')}</span><input id="settingTerminalTimeout" type="number" min="5" max="600" step="5" /></label>
          <label><span class="sp-lbl">Router Timeout (ms) ${h('Max ms for fast LLM intent classification before falling back to deterministic rules. Lower = snappier fallback.')}</span><input id="settingRouterTimeoutMs" type="number" min="500" max="30000" step="250" /></label>
          <label><span class="sp-lbl">Web Search ${h('Unlimited web search provider. DuckDuckGo works with zero setup; SearXNG uses your self-hosted Docker instance.')}</span><select id="settingWebSearchProvider"><option value="ddg">DuckDuckGo (Default)</option><option value="searxng">SearXNG (Docker)</option></select></label>
          <label><span class="sp-lbl">SearXNG URL ${h('Base URL of your self-hosted SearXNG instance (default http://localhost:8080). Run "Setup / Start SearXNG (Docker)" from the menu.')}</span><input id="settingSearxngUrl" type="text" placeholder="http://localhost:8080" /></label>
          <label><span class="sp-lbl">Theme ${h('Visual color palette for the Studio Companion sidebar.')}</span><select id="settingTheme"><option value="default">Default</option><option value="cyberpunk">Cyberpunk</option><option value="aurora">Aurora</option><option value="sunset">Sunset</option><option value="oceanic">Oceanic</option><option value="synthwave">Synthwave</option></select></label>
        </div>
      </div>
    </div>`;
}
