"use strict";
(() => {
  // webview-ui/scrollManager.ts
  function createScrollManager(container, onPinnedChange) {
    let pinned = true;
    let rafId = null;
    const setPinned = (next) => {
      if (pinned !== next) {
        pinned = next;
        onPinnedChange?.(pinned);
      }
    };
    const updatePinned = () => {
      const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
      setPinned(distanceFromBottom <= 36);
    };
    const scheduleScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (pinned) container.scrollTop = container.scrollHeight;
      });
    };
    container.addEventListener("scroll", updatePinned, { passive: true });
    container.addEventListener(
      "wheel",
      (e) => {
        if (e.deltaY < 0) setPinned(false);
      },
      { passive: true }
    );
    return {
      scrollToBottomIfPinned() {
        if (pinned) scheduleScroll();
      },
      forceScrollToBottom() {
        setPinned(true);
        scheduleScroll();
      },
      isPinned() {
        return pinned;
      }
    };
  }

  // webview-ui/emptyStatePresets.ts
  var LANGUAGE_PRESETS = [
    {
      id: "typescript",
      label: "TypeScript / JS",
      suggestions: [
        { label: "Explain open file", prompt: "Explain what the active file does and highlight any potential issues." },
        { label: "Find bugs", prompt: "Review the active file for bugs, edge cases, and async/null handling gaps." },
        { label: "Write unit tests", prompt: "Write unit tests for the active TypeScript/JavaScript file." },
        { label: "Refactor & types", prompt: "Refactor the active file for cleaner modularity and strict TypeScript types." }
      ]
    },
    {
      id: "python",
      label: "Python",
      suggestions: [
        { label: "Explain open file", prompt: "Explain what the active Python file does and its data flow." },
        { label: "Find bugs", prompt: "Review the active Python file for edge cases, exceptions, and performance issues." },
        { label: "Write pytest tests", prompt: "Write pytest unit tests for the active Python module." },
        { label: "Add type hints", prompt: "Refactor the active Python file with clean type hints and docstrings." }
      ]
    },
    {
      id: "rust",
      label: "Rust",
      suggestions: [
        { label: "Explain ownership/flow", prompt: "Explain the ownership, lifetimes, and logic in the active Rust file." },
        { label: "Review safety & errors", prompt: "Check the active Rust file for unwrap() risks, Result handling, and edge cases." },
        { label: "Write cargo tests", prompt: "Write #[cfg(test)] unit tests for the active Rust module." },
        { label: "Idiomatic refactor", prompt: "Refactor the active Rust code to be more idiomatic and modular." }
      ]
    },
    {
      id: "go",
      label: "Go",
      suggestions: [
        { label: "Explain package/file", prompt: "Explain what the active Go file does and how errors/goroutines are handled." },
        { label: "Find concurrency bugs", prompt: "Review the active Go file for race conditions, nil checks, and error wrapping." },
        { label: "Write table tests", prompt: "Write idiomatic Go table-driven unit tests for the active file." },
        { label: "Simplify interfaces", prompt: "Refactor the active Go file into smaller, cohesive functions." }
      ]
    },
    {
      id: "java",
      label: "Java",
      suggestions: [
        { label: "Explain class/service", prompt: "Explain the responsibilities and dependencies of the active Java class." },
        { label: "Find bugs & NPEs", prompt: "Review the active Java file for null safety, resource leaks, and edge cases." },
        { label: "Write JUnit tests", prompt: "Write JUnit 5 unit tests for the active Java class." },
        { label: "SOLID refactor", prompt: "Refactor the active Java class following SOLID principles." }
      ]
    },
    {
      id: "cpp",
      label: "C / C++",
      suggestions: [
        { label: "Explain & memory check", prompt: "Explain the active C/C++ file and check for memory leaks or UB." },
        { label: "Find bugs", prompt: "Review the active C/C++ file for pointer safety, bounds, and resource cleanup." },
        { label: "Write unit tests", prompt: "Write unit tests for the active C/C++ module." },
        { label: "Modernize RAII", prompt: "Refactor the active C/C++ code for cleaner RAII and modularity." }
      ]
    },
    {
      id: "general",
      label: "General",
      suggestions: [
        { label: "Explain open file", prompt: "Explain what the active file does and highlight any potential issues." },
        { label: "Find bugs", prompt: "Review the active file for bugs, edge cases, and error handling gaps." },
        { label: "Write tests", prompt: "Write comprehensive unit tests for the active file." },
        { label: "Refactor", prompt: "Refactor the active file to improve clarity and maintainability." }
      ]
    }
  ];

  // webview-ui/emptyState.ts
  var LANG_STORAGE_KEY = "studioCompanion.preferredLanguage";
  function getSavedLanguage() {
    try {
      return window.localStorage.getItem(LANG_STORAGE_KEY) || "typescript";
    } catch {
      return "typescript";
    }
  }
  function setSavedLanguage(langId) {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, langId);
    } catch (err) {
      console.warn("[emptyState] storage unavailable:", err);
    }
  }
  function createLanguagePicker(preset, onChange) {
    const langBar = document.createElement("div");
    langBar.className = "lang-picker-row";
    const langLabel = document.createElement("span");
    langLabel.className = "lang-picker-label";
    langLabel.textContent = "Stack";
    const langSelect = document.createElement("select");
    langSelect.className = "lang-picker-select";
    for (const p of LANGUAGE_PRESETS) {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.label;
      if (p.id === preset.id) opt.selected = true;
      langSelect.appendChild(opt);
    }
    langSelect.addEventListener("change", () => {
      const next = LANGUAGE_PRESETS.find((p) => p.id === langSelect.value) || LANGUAGE_PRESETS[0];
      setSavedLanguage(next.id);
      onChange(next);
    });
    langBar.append(langLabel, langSelect);
    return langBar;
  }
  function renderEmptyState(chatLog, onSelectPrompt) {
    const currentLang = getSavedLanguage();
    const preset = LANGUAGE_PRESETS.find((p) => p.id === currentLang) || LANGUAGE_PRESETS[0];
    const wrap = document.createElement("div");
    wrap.className = "empty-state";
    const badge = document.createElement("div");
    badge.className = "empty-badge";
    badge.textContent = "LOCAL AI";
    const title = document.createElement("div");
    title.className = "empty-title";
    title.textContent = "Aquarium";
    const sub = document.createElement("div");
    sub.className = "empty-sub";
    sub.innerHTML = "Use <code>@file</code>, <code>#persona</code>, <code>/push</code>, or drop images.";
    const actions = document.createElement("div");
    actions.className = "empty-actions";
    const renderPills = (p) => {
      actions.innerHTML = "";
      for (const s of p.suggestions) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "quick-pill";
        btn.textContent = s.label;
        btn.setAttribute("data-prompt", s.prompt);
        btn.onclick = () => onSelectPrompt(s.prompt);
        actions.appendChild(btn);
      }
    };
    const langBar = createLanguagePicker(preset, renderPills);
    renderPills(preset);
    wrap.append(badge, title, sub, langBar, actions);
    chatLog.innerHTML = "";
    chatLog.appendChild(wrap);
  }

  // webview-ui/dragDropPayload.ts
  function hasDroppablePayload(dt) {
    if (!dt) return false;
    const types = Array.from(dt.types || []);
    return types.includes("Files") || types.includes("text/uri-list") || types.includes("application/vnd.code.uri-list") || types.includes("ResourceURLs") || types.includes("codefiles");
  }
  function extractUrisFromTransfer(dt) {
    if (!dt) return [];
    const collected = [];
    for (const mime of ["application/vnd.code.uri-list", "text/uri-list"]) {
      const raw = dt.getData(mime);
      if (!raw) continue;
      for (const line of raw.split(/\r?\n/)) {
        const t = line.trim();
        if (t && !t.startsWith("#")) collected.push(t);
      }
    }
    for (const jsonMime of ["ResourceURLs", "codefiles"]) {
      const raw = dt.getData(jsonMime);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const u of parsed) {
            if (typeof u === "string" && u.trim()) collected.push(u.trim());
          }
        }
      } catch (err) {
        console.warn("[dragDrop] malformed JSON payload:", err);
      }
    }
    return Array.from(new Set(collected));
  }
  function readFileAsDataUrl(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  }
  async function dispatchDroppedFiles(files, postMessage) {
    for (const file of Array.from(files)) {
      const isImage = file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);
      if (isImage) {
        const dataUrl = await readFileAsDataUrl(file);
        if (dataUrl) {
          postMessage({
            type: "attachImage",
            name: file.name || "dropped-image.png",
            mimeType: file.type || "image/png",
            dataUrl
          });
        }
        continue;
      }
      try {
        const text = await file.text();
        postMessage({ type: "attachDroppedContent", name: file.name, content: text });
      } catch (err) {
        console.warn("[dragDrop] unreadable file:", err);
      }
    }
  }

  // webview-ui/dragDrop.ts
  function setupDragAndDrop(dropOverlay, postMessage) {
    let dragDepth = 0;
    const resetDragOverlay = () => {
      dragDepth = 0;
      dropOverlay.classList.add("hidden");
    };
    window.addEventListener(
      "dragenter",
      (e) => {
        if (!hasDroppablePayload(e.dataTransfer)) return;
        e.preventDefault();
        dragDepth++;
        dropOverlay.classList.remove("hidden");
      },
      { capture: true }
    );
    window.addEventListener(
      "dragover",
      (e) => {
        if (!hasDroppablePayload(e.dataTransfer)) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
        dropOverlay.classList.remove("hidden");
      },
      { capture: true }
    );
    window.addEventListener(
      "dragleave",
      () => {
        if (dragDepth <= 0) return;
        dragDepth = Math.max(0, dragDepth - 1);
        if (dragDepth === 0) dropOverlay.classList.add("hidden");
      },
      { capture: true }
    );
    window.addEventListener("dragend", resetDragOverlay, { capture: true });
    window.addEventListener(
      "drop",
      async (e) => {
        const dt = e.dataTransfer;
        if (!hasDroppablePayload(dt)) return;
        e.preventDefault();
        e.stopPropagation();
        resetDragOverlay();
        const uris = extractUrisFromTransfer(dt);
        if (uris.length > 0) {
          postMessage({ type: "attachUris", uris });
          return;
        }
        if (dt?.files && dt.files.length > 0) {
          await dispatchDroppedFiles(dt.files, postMessage);
        }
      },
      { capture: true }
    );
  }

  // webview-ui/autocompleteMatch.ts
  var SMART_MENTIONS = ["problems", "diff", "terminal"];
  function matchWorkspaceFiles(workspaceFiles2, query, limit = 12) {
    const q = query.toLowerCase();
    const scored = [];
    for (const m of SMART_MENTIONS) {
      if (!q || m.startsWith(q)) scored.push({ file: m, score: -1 });
    }
    for (const file of workspaceFiles2) {
      const lower = file.toLowerCase();
      const base = (file.split("/").pop() || file).toLowerCase();
      if (!q) scored.push({ file, score: 1 });
      else if (base.startsWith(q)) scored.push({ file, score: 0 });
      else if (lower.startsWith(q)) scored.push({ file, score: 1 });
      else if (base.includes(q)) scored.push({ file, score: 2 });
      else if (lower.includes(q)) scored.push({ file, score: 3 });
    }
    scored.sort((a, b) => a.score - b.score || a.file.length - b.file.length || a.file.localeCompare(b.file));
    return scored.slice(0, limit).map((s) => s.file);
  }
  function resolveAutocompleteMatch(before, caret, slashCommands, personas, workspaceFiles2) {
    if (before.startsWith("/") && !/\s/.test(before)) {
      const q = before.slice(1).toLowerCase();
      const slashMatches = slashCommands.filter((s) => s.cmd.trim().slice(1).toLowerCase().startsWith(q));
      return slashMatches.length ? { mode: "slash", range: { start: 0, end: caret }, slashMatches, hashMatches: [], atMatches: [] } : null;
    }
    const hashMatch = before.match(/(?:^|\s)#([^\s#]*)$/);
    if (hashMatch) {
      const q = hashMatch[1].toLowerCase();
      const hashMatches = personas.filter((p) => !q || p.id.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)).slice(0, 12);
      return hashMatches.length ? { mode: "hash", range: { start: before.lastIndexOf("#"), end: caret }, slashMatches: [], hashMatches, atMatches: [] } : null;
    }
    const atMatch = before.match(/(?:^|\s)@([^\s@]*)$/);
    if (!atMatch) return null;
    const atMatches = matchWorkspaceFiles(workspaceFiles2, atMatch[1], 12);
    return atMatches.length ? { mode: "at", range: { start: before.lastIndexOf("@"), end: caret }, slashMatches: [], hashMatches: [], atMatches } : null;
  }
  function resolveInsertedToken(mode, idx, slashMatches, hashMatches, atMatches, onAttachPath) {
    if (mode === "slash") return slashMatches[idx]?.cmd ?? null;
    if (mode === "hash") {
      const chosen2 = hashMatches[idx];
      return chosen2 ? `#${chosen2.id} ` : null;
    }
    const chosen = atMatches[idx];
    if (!chosen) return null;
    if (!SMART_MENTIONS.includes(chosen)) onAttachPath(chosen);
    return `@${chosen} `;
  }

  // webview-ui/autocompleteMenuDom.ts
  function appendMenuItem(atMenu2, idx, selectedIndex, leftText, rightText, onSelect) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = `at-item${idx === selectedIndex ? " active" : ""}`;
    const left = document.createElement("span");
    left.className = "at-item-name";
    left.textContent = leftText;
    item.appendChild(left);
    if (rightText) {
      const right = document.createElement("span");
      right.className = "at-item-dir";
      right.textContent = rightText;
      item.appendChild(right);
    }
    item.addEventListener("mousedown", (ev) => {
      ev.preventDefault();
      onSelect(idx);
    });
    atMenu2.appendChild(item);
  }
  function renderAutocompleteMenu(opts) {
    const { atMenu: atMenu2, mode, selectedIndex, slashMatches, hashMatches, atMatches, onSelect } = opts;
    atMenu2.innerHTML = "";
    const total = mode === "hash" ? hashMatches.length : mode === "slash" ? slashMatches.length : atMatches.length;
    if (total === 0) {
      atMenu2.classList.add("hidden");
      return;
    }
    if (mode === "slash") {
      slashMatches.forEach((sc, idx) => appendMenuItem(atMenu2, idx, selectedIndex, sc.cmd.trim(), sc.description, onSelect));
    } else if (mode === "hash") {
      hashMatches.forEach((p, idx) => appendMenuItem(atMenu2, idx, selectedIndex, `#${p.id}`, p.description || p.name, onSelect));
    } else {
      atMatches.forEach((fp, idx) => {
        const slash = fp.lastIndexOf("/");
        appendMenuItem(atMenu2, idx, selectedIndex, slash >= 0 ? fp.slice(slash + 1) : fp, slash >= 0 ? fp.slice(0, slash) : void 0, onSelect);
      });
    }
    atMenu2.classList.remove("hidden");
    atMenu2.querySelector(".at-item.active")?.scrollIntoView({ block: "nearest" });
  }

  // webview-ui/autocomplete.ts
  function createAutocompleteController(opts) {
    const { atMenu: atMenu2, promptInput, slashCommands, onResize, onAttachPath } = opts;
    let workspaceFiles2 = [];
    let personas = [];
    let atMenuMode = null;
    let atMatches = [];
    let hashMatches = [];
    let slashMatches = [];
    let atSelectedIndex = 0;
    let atTokenRange = null;
    const getActiveMenuLength = () => atMenuMode === "hash" ? hashMatches.length : atMenuMode === "slash" ? slashMatches.length : atMatches.length;
    const hide = () => {
      atMenu2.classList.add("hidden");
      atMenu2.innerHTML = "";
      atMenuMode = null;
      atMatches = [];
      hashMatches = [];
      slashMatches = [];
      atTokenRange = null;
      atSelectedIndex = 0;
    };
    const selectAtMatch = (idx) => {
      if (!atTokenRange) return;
      const inserted = resolveInsertedToken(atMenuMode, idx, slashMatches, hashMatches, atMatches, onAttachPath);
      if (!inserted) return;
      const val = promptInput.value;
      const before = val.slice(0, atTokenRange.start);
      const after = val.slice(atTokenRange.end);
      promptInput.value = `${before}${inserted}${after}`;
      const nextCaret = before.length + inserted.length;
      promptInput.setSelectionRange(nextCaret, nextCaret);
      promptInput.focus();
      onResize();
      hide();
    };
    const render = () => renderAutocompleteMenu({ atMenu: atMenu2, mode: atMenuMode, selectedIndex: atSelectedIndex, slashMatches, hashMatches, atMatches, onSelect: selectAtMatch });
    const update = () => {
      const caret = promptInput.selectionStart ?? promptInput.value.length;
      const match = resolveAutocompleteMatch(promptInput.value.slice(0, caret), caret, slashCommands, personas, workspaceFiles2);
      if (!match) return hide();
      atMenuMode = match.mode;
      atTokenRange = match.range;
      slashMatches = match.slashMatches;
      hashMatches = match.hashMatches;
      atMatches = match.atMatches;
      atSelectedIndex = 0;
      render();
    };
    return {
      isOpen: () => !atMenu2.classList.contains("hidden") && getActiveMenuLength() > 0,
      hide,
      update,
      setWorkspaceFiles: (files) => {
        workspaceFiles2 = files;
        if (!atMenu2.classList.contains("hidden")) update();
      },
      setPersonas: (list) => {
        personas = list;
        if (!atMenu2.classList.contains("hidden") && atMenuMode === "hash") update();
      },
      handleKeyDown: (e) => {
        const len = getActiveMenuLength();
        if (atMenu2.classList.contains("hidden") || len === 0) return false;
        if (e.key === "ArrowDown") {
          e.preventDefault();
          atSelectedIndex = (atSelectedIndex + 1) % len;
          render();
          return true;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          atSelectedIndex = (atSelectedIndex - 1 + len) % len;
          render();
          return true;
        }
        if (e.key === "Enter" && !e.shiftKey || e.key === "Tab") {
          e.preventDefault();
          selectAtMatch(atSelectedIndex);
          return true;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          hide();
          return true;
        }
        return false;
      }
    };
  }

  // webview-ui/types.ts
  var SLASH_COMMANDS = [
    { cmd: "/continue", description: "Resume after a crash, failure, or pause" },
    { cmd: "/clear", description: "Reset chat, attachments & scratchpad" },
    { cmd: "/compact", description: "Summarize & compact conversation" },
    { cmd: "/project_read", description: "Index codebase into .studio_companion/project_pad/" },
    { cmd: "/project_index", description: "Build file tree index into .studio_companion/scratch_pad/project_index/" },
    { cmd: "/insights ", description: "Generate file insights for a directory (or workspace root)" },
    { cmd: "/quiz ", description: "Generate a quiz for a directory (or workspace root)" },
    { cmd: "/facts ", description: "Generate codebase facts for a directory (or workspace root)" },
    { cmd: "/quality_check ", description: "Run isolated quality checks on current file or target path" },
    { cmd: "/refactor ", description: "Run quality check and refactor current file or target path" },
    { cmd: "/persona ", description: "Pin sticky #persona (or /persona off)" },
    { cmd: "/theme ", description: "Switch theme (cyberpunk, aurora, sunset, oceanic, synthwave, default)" },
    { cmd: "/mcp", description: "MCP servers (/mcp, /mcp reload, /mcp init)" },
    { cmd: "/ruleset", description: "Open .studio_companion/config/ruleset.md" },
    { cmd: "/export", description: "Export chat transcript to Markdown" },
    { cmd: "/push", description: "Commit self-made changes & push branch" }
  ];
  var DEFAULT_PLACEHOLDER = "Ask anything\u2026 (@ files, # persona, / commands)";
  var STEERING_PLACEHOLDER = "Type steering guidance & press Enter to redirect mid-run...";
  function formatK(n) {
    return n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n);
  }

  // webview-ui/chipsUi.ts
  function renderChips(chipsRow2, state, vscode2, onClearSelection) {
    chipsRow2.innerHTML = "";
    if (state.activeFileChip) {
      const chip = document.createElement("div");
      chip.className = `ctx-chip ${state.includeActiveFile ? "active-on" : "active-off"}`;
      chip.title = state.includeActiveFile ? "Active open file included automatically (click to toggle off)" : "Active open file excluded (click to include)";
      const label = document.createElement("span");
      label.textContent = `${state.includeActiveFile ? "\u25CF" : "\u25CB"} ${state.activeFileChip.filePath}`;
      chip.onclick = () => {
        vscode2.postMessage({ type: "toggleActiveFile", enabled: !state.includeActiveFile });
      };
      chip.appendChild(label);
      chipsRow2.appendChild(chip);
    }
    for (const f of state.manualFiles) {
      const chip = document.createElement("div");
      chip.className = "ctx-chip active-on";
      const label = document.createElement("span");
      label.textContent = `${f.filePath} (~${formatK(f.estimatedTokens)}t)`;
      const rm = document.createElement("button");
      rm.className = "ctx-chip-remove";
      rm.textContent = "\xD7";
      rm.onclick = (e) => {
        e.stopPropagation();
        vscode2.postMessage({ type: "removeFile", id: f.id });
      };
      chip.append(label, rm);
      chipsRow2.appendChild(chip);
    }
    if (state.pendingSelection) {
      const chip = document.createElement("div");
      chip.className = "ctx-chip active-on";
      const label = document.createElement("span");
      label.textContent = `${state.pendingSelection.filePath}:${state.pendingSelection.startLine}-${state.pendingSelection.endLine}`;
      const rm = document.createElement("button");
      rm.className = "ctx-chip-remove";
      rm.textContent = "\xD7";
      rm.onclick = (e) => {
        e.stopPropagation();
        onClearSelection();
      };
      chip.append(label, rm);
      chipsRow2.appendChild(chip);
    }
    for (const img of state.attachedImages) {
      const chip = document.createElement("div");
      chip.className = "ctx-chip active-on";
      const thumb = document.createElement("img");
      thumb.className = "ctx-chip-thumb";
      thumb.src = img.dataUrl;
      thumb.alt = img.name;
      const label = document.createElement("span");
      label.textContent = `${img.name} (~${formatK(img.estimatedTokens)}t)`;
      const rm = document.createElement("button");
      rm.className = "ctx-chip-remove";
      rm.textContent = "\xD7";
      rm.onclick = (e) => {
        e.stopPropagation();
        vscode2.postMessage({ type: "removeImage", id: img.id });
      };
      chip.append(thumb, label, rm);
      chipsRow2.appendChild(chip);
    }
  }

  // webview-ui/collapsibleCard.ts
  function createCollapseState(initial = false) {
    let collapsed = initial;
    return {
      isCollapsed: () => collapsed,
      toggle: () => {
        collapsed = !collapsed;
        return collapsed;
      },
      setCollapsed: (next) => {
        collapsed = next;
      }
    };
  }
  function applyCollapsedState(el2, collapsed) {
    el2.classList.toggle("collapsed", collapsed);
  }
  function collapseButtonMeta(collapsed) {
    return {
      label: collapsed ? "+" : "\u2014",
      title: collapsed ? "Expand" : "Minimize",
      expanded: String(!collapsed)
    };
  }
  function createCollapseButton(collapsed, onToggle, extraClass = "") {
    const meta = collapseButtonMeta(collapsed);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = extraClass ? `btn ghost mini ${extraClass}` : "btn ghost mini";
    btn.title = meta.title;
    btn.textContent = meta.label;
    btn.setAttribute("aria-expanded", meta.expanded);
    btn.onclick = onToggle;
    return btn;
  }
  function renderCollapseButtonHtml(collapsed, attr = "") {
    const meta = collapseButtonMeta(collapsed);
    const extraAttr = attr ? ` ${attr}` : "";
    return `<button type="button" class="btn ghost mini"${extraAttr} title="${meta.title}" aria-expanded="${meta.expanded}">${meta.label}</button>`;
  }

  // webview-ui/changedFilesTray.ts
  var cftCollapse = createCollapseState(false);
  function mkBtn(cls, text, onclick) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.textContent = text;
    b.onclick = onclick;
    return b;
  }
  function renderChangedFilesTray(tray, files, vscode2) {
    if (!files || files.length === 0) {
      tray.classList.add("hidden");
      applyCollapsedState(tray, false);
      tray.innerHTML = "";
      return;
    }
    const collapsed = cftCollapse.isCollapsed();
    tray.classList.remove("hidden");
    applyCollapsedState(tray, collapsed);
    tray.innerHTML = "";
    const totalAdded = files.reduce((s, f) => s + (f.added || 0), 0);
    const totalRemoved = files.reduce((s, f) => s + (f.removed || 0), 0);
    const toggleCollapse = () => {
      cftCollapse.toggle();
      renderChangedFilesTray(tray, files, vscode2);
    };
    const header = document.createElement("div");
    header.className = "cft-header";
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "cft-toggle";
    toggleBtn.setAttribute("aria-expanded", String(!collapsed));
    toggleBtn.title = collapsed ? "Expand changed files" : "Collapse changed files";
    toggleBtn.innerHTML = `<span class="cft-chevron">${collapsed ? "\u25B8" : "\u25BE"}</span><span>${files.length} file${files.length > 1 ? "s" : ""} changed</span><span class="diff-plus">+${totalAdded}</span><span class="diff-minus">-${totalRemoved}</span>`;
    toggleBtn.onclick = toggleCollapse;
    const bulkActions = document.createElement("div");
    bulkActions.className = "cft-actions";
    bulkActions.append(
      mkBtn("btn primary mini", "Accept All", () => vscode2.postMessage({ type: "keepAllChangedFiles" })),
      mkBtn("btn secondary mini", "Revert All", () => vscode2.postMessage({ type: "undoAllChangedFiles" })),
      createCollapseButton(collapsed, toggleCollapse, "cft-collapse-btn")
    );
    header.append(toggleBtn, bulkActions);
    tray.appendChild(header);
    if (collapsed) return;
    const list = document.createElement("div");
    list.className = "cft-list";
    for (const f of files) {
      const row = document.createElement("div");
      row.className = "cft-row";
      const badge = document.createElement("span");
      badge.className = `cft-badge ${f.existed ? "mod" : "new"}`;
      badge.textContent = f.existed ? "M" : "A";
      const stats = document.createElement("span");
      stats.className = "cft-stats";
      stats.innerHTML = `<span class="diff-plus">+${f.added}</span><span class="diff-minus">-${f.removed}</span>`;
      row.append(
        badge,
        mkBtn("cft-file-btn", f.filePath, () => vscode2.postMessage({ type: "diffChangedFile", filePath: f.filePath })),
        stats,
        mkBtn("btn icon-sm keep", "\u2713", () => vscode2.postMessage({ type: "keepChangedFile", filePath: f.filePath })),
        mkBtn("btn icon-sm undo", "\u21BA", () => vscode2.postMessage({ type: "undoChangedFile", filePath: f.filePath }))
      );
      list.appendChild(row);
    }
    tray.appendChild(list);
  }

  // webview-ui/ttsPlayer.ts
  var queue = [];
  var current = null;
  var audioEl = null;
  var unlocked = false;
  var currentRate = 1;
  var ttsEnabled = true;
  var onTtsError = null;
  var onTtsLog = null;
  var SILENT_WAV = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
  function getAudio() {
    if (!audioEl) audioEl = new Audio();
    return audioEl;
  }
  function setTtsLogger(fn) {
    onTtsLog = fn;
  }
  function emitLog(event, detail) {
    if (onTtsLog) onTtsLog(event, detail);
  }
  function reportError(msg) {
    emitLog("error", msg);
    if (onTtsError) onTtsError(msg);
  }
  function unlockTtsAudio() {
    if (unlocked) return;
    unlocked = true;
    const el2 = getAudio();
    el2.src = SILENT_WAV;
    el2.volume = 0;
    void el2.play().then(() => {
      el2.pause();
      el2.volume = 1;
      emitLog("unlocked", "ok");
    }).catch(() => {
      unlocked = false;
      el2.volume = 1;
    });
  }
  function playNext() {
    if (current || !queue.length || !ttsEnabled) return;
    const nextUrl = queue.shift();
    if (!nextUrl) return;
    const audio = getAudio();
    audio.pause();
    audio.volume = 1;
    audio.src = nextUrl;
    audio.playbackRate = currentRate;
    current = audio;
    emitLog("playStart", `rate=${currentRate} len=${nextUrl.length} unlocked=${unlocked}`);
    audio.onended = () => {
      emitLog("playEnded", `queue=${queue.length}`);
      current = null;
      playNext();
    };
    audio.onerror = () => {
      const code = audio.error?.code ?? "unknown";
      const detail = audio.error?.message || "unsupported audio or blocked by CSP";
      current = null;
      reportError(`TTS audio error (code ${code}): ${detail}`);
      playNext();
    };
    void audio.play().catch((err) => {
      current = null;
      reportError(`TTS playback blocked: ${err instanceof Error ? err.message : String(err)}`);
      playNext();
    });
  }
  function enqueueTtsAudio(dataUrl, speed, errorCb) {
    if (errorCb) onTtsError = errorCb;
    emitLog("enqueue", `enabled=${ttsEnabled} len=${dataUrl.length} speed=${speed ?? "same"} queue=${queue.length}`);
    if (!ttsEnabled || !dataUrl) return;
    if (typeof speed === "number" && Number.isFinite(speed)) currentRate = speed;
    queue.push(dataUrl);
    playNext();
  }
  function stopTtsPlayback2() {
    queue.length = 0;
    if (current) {
      current.pause();
      current = null;
    }
  }
  function setTtsPlaybackRate(rate) {
    if (!Number.isFinite(rate)) return;
    currentRate = Math.min(3, Math.max(0.5, rate));
    if (current) current.playbackRate = currentRate;
  }
  function applyTtsState(refs2, enabled, speed) {
    ttsEnabled = enabled;
    emitLog("state", `enabled=${enabled} speed=${speed ?? currentRate}`);
    refs2.ttsBtn.textContent = enabled ? "\u{1F50A}" : "\u{1F507}";
    refs2.ttsBtn.title = enabled ? "Voice ON (click to mute)" : "Voice OFF (click to speak)";
    refs2.ttsBtn.classList.toggle("active", enabled);
    if (typeof speed === "number" && Number.isFinite(speed)) {
      currentRate = speed;
      refs2.ttsSpeedSelect.value = String(speed);
    }
    if (!enabled) stopTtsPlayback2();
  }
  function syncTtsControlsVisibility(refs2) {
    refs2.ttsBtn.classList.remove("hidden");
    refs2.ttsStopBtn.classList.remove("hidden");
    refs2.ttsSpeedSelect.classList.remove("hidden");
  }

  // webview-ui/diffBox.ts
  function renderDiffBox(diff, onOpenFile) {
    const box = document.createElement("div");
    box.className = "diff-box";
    const header = document.createElement("div");
    header.className = "diff-header";
    const fileBtn = document.createElement("button");
    fileBtn.className = "btn ghost mini";
    fileBtn.textContent = diff.filePath;
    fileBtn.title = "Open file in editor";
    fileBtn.onclick = () => onOpenFile(diff.filePath);
    const counts = document.createElement("div");
    counts.className = "diff-counts";
    counts.innerHTML = `<span class="diff-plus">+${diff.added}</span><span class="diff-minus">-${diff.removed}</span>`;
    header.append(fileBtn, counts);
    box.appendChild(header);
    for (const line of diff.previewLines) {
      const row = document.createElement("div");
      row.className = `diff-line ${line.type}`;
      const prefix = line.type === "add" ? "+ " : line.type === "del" ? "- " : "  ";
      row.textContent = `${prefix}${line.text}`;
      box.appendChild(row);
    }
    return box;
  }

  // webview-ui/toolCards.ts
  function createTextBlock(text) {
    const div = document.createElement("div");
    div.className = "tool-args";
    div.textContent = text;
    return div;
  }
  function createCollapsibleToolCard(opts) {
    const card = document.createElement("details");
    card.className = "tool-card";
    if (opts.openByDefault) card.open = true;
    const summary = document.createElement("summary");
    summary.className = "tool-header-row";
    const title = document.createElement("span");
    title.className = "tool-header";
    title.textContent = opts.toolName;
    const badge = document.createElement("span");
    badge.className = `tool-badge ${opts.badgeClass}`;
    badge.textContent = opts.badgeText;
    summary.append(title, badge);
    card.appendChild(summary);
    const body = document.createElement("div");
    body.className = "tool-card-body";
    if (opts.guardrailReason) {
      const guardBanner = document.createElement("div");
      guardBanner.className = `guardrail-banner ${opts.isEscalation ? "escalation" : ""}`;
      guardBanner.textContent = `Guardrail: ${opts.guardrailReason}`;
      body.appendChild(guardBanner);
    }
    if (opts.diff) {
      body.appendChild(renderDiffBox(opts.diff, opts.onOpenFile));
    } else {
      if (opts.argsText) body.appendChild(createTextBlock(opts.argsText));
      if (opts.resultText) body.appendChild(createTextBlock(opts.resultText.slice(0, 260)));
    }
    card.appendChild(body);
    return card;
  }
  function collapseOlderToolCards(chatLog) {
    chatLog.querySelectorAll("details.tool-card[open]").forEach((el2) => {
      if (!el2.classList.contains("running")) el2.open = false;
    });
    chatLog.querySelectorAll("details.think-card[open]").forEach((el2) => {
      el2.open = false;
    });
    let run = [];
    const flushRun = () => {
      if (run.length >= 2) {
        const group = document.createElement("details");
        group.className = "older-tools-group";
        const summary = document.createElement("summary");
        summary.textContent = `Tool & command history (${run.length} calls)`;
        group.appendChild(summary);
        run[0].parentElement?.insertBefore(group, run[0]);
        for (const item of run) {
          item.open = false;
          group.appendChild(item);
        }
      }
      run = [];
    };
    for (const child of Array.from(chatLog.children)) {
      if (child instanceof HTMLDetailsElement && child.classList.contains("tool-card") && !child.classList.contains("running")) {
        run.push(child);
        continue;
      }
      flushRun();
    }
    flushRun();
  }

  // webview-ui/markdownCodeBlock.ts
  var CLI_LANGS = /* @__PURE__ */ new Set([
    "bash",
    "sh",
    "zsh",
    "shell",
    "fish",
    "powershell",
    "ps1",
    "cmd",
    "bat",
    "console",
    "terminal"
  ]);
  function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function createCodeBlockElement(lang, code, hooks) {
    const block = document.createElement("div");
    block.className = "code-block";
    const header = document.createElement("div");
    header.className = "code-header";
    header.innerHTML = `<span>${escapeHtml(lang)}</span>`;
    const actions = document.createElement("div");
    actions.className = "code-actions";
    const copyBtn = document.createElement("button");
    copyBtn.className = "btn ghost mini";
    copyBtn.textContent = "Copy";
    copyBtn.onclick = () => {
      navigator.clipboard?.writeText(code);
      copyBtn.textContent = "Copied";
      setTimeout(() => copyBtn.textContent = "Copy", 1200);
    };
    const runBtn = document.createElement("button");
    runBtn.className = "btn primary mini";
    runBtn.textContent = "\u25B6 Run";
    runBtn.title = "Run in secondary VS Code terminal";
    runBtn.onclick = () => hooks.onRunInTerminal(code);
    actions.append(copyBtn, runBtn);
    if (!CLI_LANGS.has(lang.trim().toLowerCase())) {
      const insertBtn = document.createElement("button");
      insertBtn.className = "btn secondary mini";
      insertBtn.textContent = "Insert";
      insertBtn.onclick = () => hooks.onInsertCode(code);
      actions.appendChild(insertBtn);
    }
    header.appendChild(actions);
    const pre = document.createElement("pre");
    pre.textContent = code;
    block.append(header, pre);
    return block;
  }

  // webview-ui/markdownIncremental.ts
  function renderMarkdownIncremental(el2, raw, hooks, state) {
    if (!state.committedHost || !state.tailHost) {
      el2.innerHTML = "";
      state.committedHost = document.createElement("div");
      state.tailHost = document.createElement("div");
      el2.append(state.committedHost, state.tailHost);
    }
    const rest = raw.slice(state.committedLen);
    const splitIdx = rest.lastIndexOf("\n\n");
    if (splitIdx > 0) {
      const candidate = raw.slice(0, state.committedLen + splitIdx + 2);
      const fenceCount = (candidate.match(/```/g) || []).length;
      if (fenceCount % 2 === 0) {
        const chunk = raw.slice(state.committedLen, state.committedLen + splitIdx + 2);
        const fragWrap = document.createElement("div");
        renderMarkdown(fragWrap, chunk, hooks);
        while (fragWrap.firstChild) state.committedHost.appendChild(fragWrap.firstChild);
        state.committedLen += splitIdx + 2;
      }
    }
    renderMarkdown(state.tailHost, raw.slice(state.committedLen), hooks);
  }

  // webview-ui/markdown.ts
  function formatInline(text) {
    return escapeHtml(text).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>').replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>').replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>");
  }
  function isTableStart(lines, idx) {
    return lines[idx].trim().startsWith("|") && idx + 1 < lines.length && /^\|?[\s:|-]+\|/.test(lines[idx + 1].trim());
  }
  function parseMarkdownBlock(md) {
    const frag = document.createDocumentFragment();
    const lines = md.split("\n");
    let i = 0;
    while (i < lines.length) {
      const trimmed = lines[i].trim();
      if (!trimmed) {
        i++;
        continue;
      }
      if (/^([-*_]){3,}$/.test(trimmed)) {
        frag.appendChild(document.createElement("hr"));
        i++;
        continue;
      }
      const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        const h = document.createElement(`h${Math.min(4, headingMatch[1].length)}`);
        h.innerHTML = formatInline(headingMatch[2]);
        frag.appendChild(h);
        i++;
        continue;
      }
      if (isTableStart(lines, i)) {
        const parseRow = (r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
        const headers = parseRow(trimmed);
        i += 2;
        const wrap = document.createElement("div");
        wrap.className = "md-table-wrap";
        const table = document.createElement("table");
        const trHead = document.createElement("tr");
        for (const h of headers) {
          const th = document.createElement("th");
          th.innerHTML = formatInline(h);
          trHead.appendChild(th);
        }
        const thead = document.createElement("thead");
        thead.appendChild(trHead);
        const tbody = document.createElement("tbody");
        while (i < lines.length && lines[i].trim().startsWith("|")) {
          const cells = parseRow(lines[i++]);
          const tr = document.createElement("tr");
          for (let c = 0; c < headers.length; c++) {
            const td = document.createElement("td");
            td.innerHTML = formatInline(cells[c] || "");
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        }
        table.append(thead, tbody);
        wrap.appendChild(table);
        frag.appendChild(wrap);
        continue;
      }
      if (trimmed.startsWith(">")) {
        const bq = document.createElement("blockquote");
        const quoteLines = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) quoteLines.push(lines[i++].trim().replace(/^>\s?/, ""));
        bq.innerHTML = quoteLines.map(formatInline).join("<br>");
        frag.appendChild(bq);
        continue;
      }
      if (/^[-*+]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
        const isOrdered = /^\d+\.\s+/.test(trimmed);
        const list = document.createElement(isOrdered ? "ol" : "ul");
        const re = isOrdered ? /^\d+\.\s+/ : /^[-*+]\s+/;
        while (i < lines.length && re.test(lines[i].trim())) {
          const li = document.createElement("li");
          li.innerHTML = formatInline(lines[i++].trim().replace(re, ""));
          list.appendChild(li);
        }
        frag.appendChild(list);
        continue;
      }
      const paraLines = [];
      while (i < lines.length && lines[i].trim() && !isTableStart(lines, i) && !/^(#{1,4}\s+|[-*+]\s+|\d+\.\s+|>|([-*_]){3,}$)/.test(lines[i].trim())) paraLines.push(lines[i++]);
      if (paraLines.length === 0) paraLines.push(lines[i++]);
      const p = document.createElement("p");
      p.innerHTML = paraLines.map(formatInline).join("<br>");
      frag.appendChild(p);
    }
    return frag;
  }
  function renderMarkdown(el2, raw, hooks) {
    const parts = raw.split(/```([\w.-]*)[ \t]*\r?\n([\s\S]*?)```/g);
    el2.innerHTML = "";
    for (let i = 0; i < parts.length; i += 3) {
      if (parts[i]?.trim()) el2.appendChild(parseMarkdownBlock(parts[i]));
      if (i + 2 < parts.length) el2.appendChild(createCodeBlockElement(parts[i + 1] || "code", parts[i + 2], hooks));
    }
  }

  // webview-ui/expressPushCard.ts
  function renderExpressPushCard(msg, ctx) {
    const card = document.createElement("div");
    card.className = "express-card";
    const header = document.createElement("div");
    header.className = "express-header";
    header.innerHTML = `<span class="express-title">Express Branch Ready to Push</span><span class="express-badge">${escapeHtml(String(msg.commitCount || 0))} commit(s)</span>`;
    const detail = document.createElement("div");
    detail.className = "express-outcome";
    detail.innerHTML = `Branch <code>${escapeHtml(msg.branchName || "")}</code> has committed handoff steps. Push to origin?`;
    const actions = document.createElement("div");
    actions.className = "tool-actions";
    const pushBtn = document.createElement("button");
    pushBtn.className = "btn primary mini";
    pushBtn.textContent = "\u2191 Push Branch";
    pushBtn.onclick = () => {
      actions.remove();
      ctx.vscode.postMessage({ type: "pushExpressBranch", branchName: msg.branchName });
    };
    const keepBtn = document.createElement("button");
    keepBtn.className = "btn ghost mini";
    keepBtn.textContent = "Keep Local";
    keepBtn.onclick = () => actions.remove();
    actions.append(pushBtn, keepBtn);
    ctx.registerAction(actions);
    card.append(header, detail, actions);
    ctx.chatLog.appendChild(card);
    ctx.scrollToBottomIfPinned();
  }

  // webview-ui/expressCards.ts
  function renderExpressEscalationCard(msg, ctx) {
    const card = document.createElement("div");
    card.className = "express-card escalation";
    const title = document.createElement("div");
    title.className = "express-title";
    title.textContent = msg.guidanceResult ? "Your suggested approach failed \u2014 need more input" : `Escalated after ${msg.attempts} failed attempt(s)`;
    const nodes = [title];
    if (msg.guidanceResult) {
      const gNote = document.createElement("div");
      gNote.className = "escalation-guidance-note";
      gNote.textContent = String(msg.guidanceResult);
      nodes.push(gNote);
    }
    const detail = document.createElement("div");
    detail.className = "express-outcome";
    detail.textContent = `Latest: ${msg.taskTitle} \u2014 Error: ${msg.error}`;
    nodes.push(detail);
    const attempts = Array.isArray(msg.failedAttempts) ? msg.failedAttempts : [];
    if (attempts.length > 0) {
      const list = document.createElement("div");
      list.className = "escalation-history";
      list.innerHTML = `<div class="escalation-history-hdr">Everything tried that failed (${attempts.length}):</div>` + attempts.map(
        (a, i) => `<div class="escalation-attempt"><strong>${i + 1}.</strong> <code>${escapeHtml(String(a.tool || ""))}(${escapeHtml(String(a.args || ""))})</code><div class="escalation-attempt-err">${escapeHtml(String(a.error || ""))}</div></div>`
      ).join("");
      nodes.push(list);
    }
    const input = document.createElement("input");
    input.className = "guidance-input";
    input.type = "text";
    input.placeholder = "Tell me what to try next or clarify...";
    const actions = document.createElement("div");
    actions.className = "tool-actions";
    const respond = (action) => {
      actions.remove();
      input.remove();
      ctx.vscode.postMessage({
        type: "escalationResponse",
        action,
        guidance: action === "retry" ? input.value.trim() : void 0
      });
    };
    const searchRetryBtn = document.createElement("button");
    searchRetryBtn.className = "btn primary mini";
    searchRetryBtn.textContent = "Search Online & Retry";
    searchRetryBtn.onclick = () => {
      const errText = String(msg.error || msg.taskTitle || "").replace(/\s+/g, " ").trim().slice(0, 200);
      const note = input.value.trim();
      input.value = `Search online first using web_search for "${errText}" and apply the fix.${note ? ` User note: ${note}` : ""}`;
      respond("retry");
    };
    const retryBtn = document.createElement("button");
    retryBtn.className = "btn secondary mini";
    retryBtn.textContent = "Try Input";
    retryBtn.onclick = () => respond("retry");
    const skipBtn = document.createElement("button");
    skipBtn.className = "btn secondary mini";
    skipBtn.textContent = "Skip Task";
    skipBtn.onclick = () => respond("skip");
    const openBtn = document.createElement("button");
    openBtn.className = "btn ghost mini";
    openBtn.textContent = "handoff.md";
    openBtn.onclick = () => ctx.vscode.postMessage({ type: "openHandoff" });
    const stopBtn = document.createElement("button");
    stopBtn.className = "btn ghost mini";
    stopBtn.textContent = "Stop";
    stopBtn.onclick = () => respond("stop");
    actions.append(searchRetryBtn, retryBtn, skipBtn, openBtn, stopBtn);
    ctx.registerAction(actions);
    card.append(...nodes, input, actions);
    ctx.chatLog.appendChild(card);
    ctx.scrollToBottomIfPinned();
  }

  // webview-ui/doubtCard.ts
  function renderDoubtCard(msg, ctx) {
    const d = msg.doubt;
    if (!d) return;
    ctx.chatLog.querySelector(".empty-state")?.remove();
    const card = document.createElement("div");
    card.className = "express-card doubt-card";
    const header = document.createElement("div");
    header.className = "express-header";
    header.innerHTML = `<span class="express-title">${escapeHtml(d.title || "Confirm Intent & Cases")}</span><span class="express-badge">${escapeHtml(msg.label || "DD")}</span>`;
    const q = document.createElement("div");
    q.className = "express-outcome";
    q.textContent = d.question || "";
    card.append(header, q);
    if (Array.isArray(d.assumptions) && d.assumptions.length > 0) {
      const assumpWrap = document.createElement("div");
      assumpWrap.className = "assumptions-box";
      assumpWrap.innerHTML = '<div class="assumptions-title">Assumptions taken in:</div>';
      const ul = document.createElement("ul");
      ul.className = "assumptions-list";
      for (const a of d.assumptions) {
        const li = document.createElement("li");
        li.textContent = a;
        ul.appendChild(li);
      }
      assumpWrap.appendChild(ul);
      card.appendChild(assumpWrap);
    }
    const multiSelect = d.multiSelect !== false;
    const selectedSet = /* @__PURE__ */ new Set();
    const pills = [];
    const optsWrap = document.createElement("div");
    optsWrap.className = "doubt-options";
    for (const opt of d.options || []) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "doubt-option-pill";
      pill.textContent = opt;
      pill.onclick = () => {
        if (selectedSet.has(opt)) {
          selectedSet.delete(opt);
          pill.classList.remove("selected");
          return;
        }
        if (!multiSelect) {
          selectedSet.clear();
          for (const p of pills) p.classList.remove("selected");
        }
        selectedSet.add(opt);
        pill.classList.add("selected");
      };
      pills.push(pill);
      optsWrap.appendChild(pill);
    }
    const otherInput = document.createElement("input");
    otherInput.type = "text";
    otherInput.className = "guidance-input";
    otherInput.placeholder = d.placeholder || "Other (enter custom cases, scenarios, or constraints)...";
    const actions = document.createElement("div");
    actions.className = "tool-actions";
    const finish = (skipped) => {
      const selected = Array.from(selectedSet);
      const otherText = otherInput.value.trim();
      optsWrap.remove();
      otherInput.remove();
      actions.remove();
      const summary = document.createElement("div");
      summary.className = "doubt-summary";
      const parts = [...selected, ...otherText ? [`Other: ${otherText}`] : []];
      summary.textContent = skipped ? "Skipped \u2014 proceeding with stated assumptions" : parts.length ? `Selected: ${parts.join(" \xB7 ")}` : "Proceeding with stated assumptions";
      card.appendChild(summary);
      ctx.vscode.postMessage({ type: "doubtResponse", skipped, selected: skipped ? [] : selected, otherText: skipped ? "" : otherText });
    };
    const submitBtn = document.createElement("button");
    submitBtn.className = "btn primary mini";
    submitBtn.textContent = "\u2713 Confirm & Continue";
    submitBtn.onclick = () => finish(false);
    const skipBtn = document.createElement("button");
    skipBtn.className = "btn ghost mini";
    skipBtn.textContent = "Skip";
    skipBtn.onclick = () => finish(true);
    actions.append(submitBtn, skipBtn);
    ctx.registerAction(actions);
    card.append(optsWrap, otherInput, actions);
    ctx.chatLog.appendChild(card);
    ctx.scrollToBottomIfPinned();
  }

  // webview-ui/summaryCards.ts
  function renderCompactedCard(r, chatLog) {
    const card = document.createElement("details");
    card.className = "compact-card";
    const summary = document.createElement("summary");
    summary.textContent = `Conversation Compacted (${r.compactedMessages} msgs \xB7 ${formatK(r.tokensBefore)} \u2192 ${formatK(r.tokensAfter)} tokens)`;
    card.appendChild(summary);
    const ul = document.createElement("ul");
    ul.className = "compact-lines";
    for (const line of r.summary_lines || []) {
      const li = document.createElement("li");
      li.textContent = line;
      ul.appendChild(li);
    }
    card.appendChild(ul);
    const tags = document.createElement("div");
    tags.className = "entity-tags";
    const allEntities = [
      ...r.entities?.files || [],
      ...r.entities?.symbols || [],
      ...r.entities?.decisions || []
    ].slice(0, 12);
    for (const ent of allEntities) {
      const span = document.createElement("span");
      span.className = "entity-tag";
      span.textContent = ent;
      tags.appendChild(span);
    }
    card.appendChild(tags);
    chatLog.appendChild(card);
  }
  function renderTurnCompleteCard(msg, ctx) {
    const wrap = document.createElement("div");
    wrap.className = "turn-complete-card";
    const title = document.createElement("div");
    title.className = "turn-complete-title";
    title.textContent = msg.summary || "Step completed.";
    const nextRow = document.createElement("div");
    nextRow.className = "empty-actions";
    const touched = Array.isArray(msg.touchedFiles) ? msg.touchedFiles : [];
    const nextSteps = [];
    if (msg.hitMaxSteps || /\/continue|resume\s+fixing|failed\s+after/i.test(String(msg.summary || ""))) {
      nextSteps.push({
        label: msg.hitMaxSteps ? `\u25B6 Continue (+${msg.maxStepsLimit || 12} steps)` : "\u25B6 Continue (/continue)",
        action: () => {
          ctx.prefillAndFocus(msg.hitMaxSteps ? "Continue from where you stopped and finish the remaining steps." : "/continue");
          document.getElementById("sendBtn")?.click();
        }
      });
    }
    const errSnippet = String(msg.summary || "").replace(/\s+/g, " ").trim().slice(0, 220);
    nextSteps.push(
      { label: "Search Online & Fix", action: () => {
        ctx.prefillAndFocus(errSnippet ? `Search online using web_search for this issue and fix it: ${errSnippet}` : "Search online using web_search for the latest error and fix it.");
        document.getElementById("sendBtn")?.click();
      } },
      { label: "Run tests", action: () => ctx.prefillAndFocus("Run the project tests and verify everything passes.") },
      { label: "Review & refine", action: () => ctx.prefillAndFocus("Review the recent changes for any edge cases or missing details.") }
    );
    if (touched.length > 0) {
      nextSteps.push({
        label: "View Diff",
        action: () => ctx.vscode.postMessage({ type: "diffChangedFile", filePath: touched[0] })
      });
    }
    if (msg.hasGitBranch && touched.length > 0) {
      nextSteps.push({ label: "\u2191 Commit & Push (/push)", action: ctx.triggerPush });
    }
    if (msg.turnId && touched.length > 0) {
      nextSteps.push({
        label: "\u21BA Rollback Turn",
        action: () => ctx.vscode.postMessage({ type: "revertTurn", turnId: msg.turnId })
      });
    }
    for (const s of nextSteps) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quick-pill";
      btn.textContent = s.label;
      btn.onclick = s.action;
      nextRow.appendChild(btn);
    }
    wrap.append(title, nextRow);
    ctx.chatLog.appendChild(wrap);
    ctx.scrollToBottomIfPinned();
  }

  // webview-ui/expressPlanCard.ts
  function renderExpressPlanCard(msg, ctx, onSetActiveActions) {
    ctx.chatLog.querySelector(".empty-state")?.remove();
    const card = document.createElement("div");
    card.className = "express-card";
    const header = document.createElement("div");
    header.className = "express-header";
    const methBadge = msg.methodology && msg.methodology !== "standard" ? `<span class="express-badge">${escapeHtml(msg.methodologyLabel || msg.methodology)}</span>` : "";
    header.innerHTML = `<span class="express-title">Express Plan Ready</span><div class="tool-actions">${methBadge}<span class="express-badge">Context Cleared</span></div>`;
    const outcome = document.createElement("div");
    outcome.className = "express-outcome";
    outcome.textContent = msg.userOutcome || "";
    const ol = document.createElement("ol");
    ol.className = "express-tasks";
    for (const t of msg.tasks || []) {
      const li = document.createElement("li");
      li.textContent = t.title;
      ol.appendChild(li);
    }
    const actions = document.createElement("div");
    actions.className = "tool-actions";
    onSetActiveActions(actions);
    const approveBtn = document.createElement("button");
    approveBtn.className = "btn primary mini";
    approveBtn.textContent = "\u2713 Approve & Run";
    approveBtn.onclick = () => {
      ctx.setPlanEditMode(false);
      actions.remove();
      onSetActiveActions(null);
      ctx.vscode.postMessage({ type: "approveExpressPlan" });
    };
    const editBtn = document.createElement("button");
    editBtn.className = "btn secondary mini";
    editBtn.textContent = "\u270E Edit Plan";
    editBtn.onclick = () => ctx.setPlanEditMode(true);
    const openBtn = document.createElement("button");
    openBtn.className = "btn ghost mini";
    openBtn.textContent = "handoff.md";
    openBtn.onclick = () => ctx.vscode.postMessage({ type: "openHandoff" });
    const cancelBtn = document.createElement("button");
    cancelBtn.className = "btn ghost mini";
    cancelBtn.textContent = "Cancel";
    cancelBtn.onclick = () => {
      ctx.setPlanEditMode(false);
      actions.remove();
      onSetActiveActions(null);
      ctx.vscode.postMessage({ type: "cancelExpressPlan" });
    };
    actions.append(approveBtn, editBtn, openBtn, cancelBtn);
    ctx.registerAction(actions);
    card.append(header, outcome);
    if (Array.isArray(msg.assumptions) && msg.assumptions.length > 0) {
      const assumpWrap = document.createElement("div");
      assumpWrap.className = "assumptions-box";
      assumpWrap.innerHTML = '<div class="assumptions-title">Assumptions &amp; Inputs Taken In:</div>';
      const aList = document.createElement("ul");
      aList.className = "assumptions-list";
      for (const a of msg.assumptions) {
        const li = document.createElement("li");
        li.textContent = a;
        aList.appendChild(li);
      }
      assumpWrap.appendChild(aList);
      card.appendChild(assumpWrap);
    }
    card.append(ol, actions);
    ctx.chatLog.appendChild(card);
    ctx.scrollToBottomIfPinned();
  }

  // webview-ui/chatMessageDom.ts
  function attachMsgHoverActions(div, role, rawText, hooks) {
    const bar = document.createElement("div");
    bar.className = "msg-hover-actions";
    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn ghost mini";
    copyBtn.textContent = "Copy";
    copyBtn.onclick = () => {
      const content = role === "assistant" ? div.innerText || rawText : rawText;
      void navigator.clipboard?.writeText(content.replace(/\s*Copy(\s*↻ Reuse)?\s*$/, "").trim());
      copyBtn.textContent = "Copied";
      setTimeout(() => copyBtn.textContent = "Copy", 1100);
    };
    bar.appendChild(copyBtn);
    if (role === "user" && hooks.onReusePrompt) {
      const reuseBtn = document.createElement("button");
      reuseBtn.type = "button";
      reuseBtn.className = "btn ghost mini";
      reuseBtn.textContent = "\u21BB Reuse";
      reuseBtn.title = "Load prompt into input box";
      reuseBtn.onclick = () => hooks.onReusePrompt?.(rawText);
      bar.appendChild(reuseBtn);
    }
    div.appendChild(bar);
  }
  function buildErrorActions(hooks, errorText) {
    const actions = document.createElement("div");
    actions.className = "error-actions";
    if (hooks.onRetryLast && (!hooks.canRetry || hooks.canRetry())) {
      const retryBtn = document.createElement("button");
      retryBtn.type = "button";
      retryBtn.className = "btn mini primary";
      retryBtn.textContent = "\u21BB Retry";
      retryBtn.addEventListener("click", () => hooks.onRetryLast?.());
      actions.appendChild(retryBtn);
    }
    if (/\/continue|resume\s+fixing|fix\s+attempt/i.test(errorText)) {
      const contBtn = document.createElement("button");
      contBtn.type = "button";
      contBtn.className = "btn mini primary";
      contBtn.textContent = "\u25B6 Continue (/continue)";
      contBtn.addEventListener("click", () => {
        const i = document.getElementById("promptInput");
        if (i) {
          i.value = "/continue";
          i.focus();
          document.getElementById("sendBtn")?.click();
        }
      });
      actions.appendChild(contBtn);
    }
    const searchBtn = document.createElement("button");
    searchBtn.type = "button";
    searchBtn.className = "btn mini secondary";
    searchBtn.textContent = "Search Online & Fix";
    searchBtn.addEventListener("click", () => {
      const inp = document.getElementById("promptInput");
      if (!inp) return;
      inp.value = `Search online using web_search for this error and fix it:
${errorText.replace(/\s+/g, " ").trim().slice(0, 260)}`;
      inp.focus();
      document.getElementById("sendBtn")?.click();
    });
    actions.appendChild(searchBtn);
    const logsBtn = document.createElement("button");
    logsBtn.type = "button";
    logsBtn.className = "btn mini secondary";
    logsBtn.textContent = "Open Logs";
    logsBtn.addEventListener("click", () => hooks.vscode.postMessage({ type: "openLogs" }));
    actions.appendChild(logsBtn);
    return actions;
  }
  function appendChatMessage(chatLog, role, text, hooks) {
    chatLog.querySelector(".empty-state")?.remove();
    const div = document.createElement("div");
    div.className = `msg ${role}`;
    if (role === "assistant") {
      renderMarkdown(div, text, hooks.mdHooks);
      if (text.trim()) attachMsgHoverActions(div, "assistant", text, hooks);
    } else if (role === "info" || role === "warn") {
      renderMarkdown(div, text, hooks.mdHooks);
    } else if (role === "error") {
      const msgSpan = document.createElement("div");
      renderMarkdown(msgSpan, text, hooks.mdHooks);
      div.append(msgSpan, buildErrorActions(hooks, text));
    } else {
      div.textContent = text;
      if (role === "user" && text.trim()) attachMsgHoverActions(div, "user", text, hooks);
    }
    chatLog.appendChild(div);
    return div;
  }

  // webview-ui/sessionRestore.ts
  function restoreSessionMessages(chatLog, items, hooks, showEmptyState, forceScrollToBottom) {
    chatLog.innerHTML = "";
    if (items.length === 0) {
      showEmptyState();
      return;
    }
    const recent = items.length > 60 ? items.slice(-60) : items;
    for (const item of recent) {
      if (item.type === "user" || item.type === "assistant" || item.type === "error" || item.type === "info") {
        appendChatMessage(chatLog, item.type, item.text || "", hooks);
        continue;
      }
      if (item.type === "think") {
        const card = document.createElement("details");
        card.className = "think-card";
        const summary = document.createElement("summary");
        summary.textContent = "Thought process";
        const body = document.createElement("div");
        body.className = "think-body";
        body.textContent = item.text || "";
        card.append(summary, body);
        chatLog.appendChild(card);
        continue;
      }
      if (item.type === "tool") {
        chatLog.appendChild(createCollapsibleToolCard({
          toolName: item.toolName || "tool",
          badgeText: "\u2713 Done",
          badgeClass: "done",
          argsText: item.toolArgs,
          resultText: item.toolResult ? String(item.toolResult) : void 0,
          diff: item.diff,
          openByDefault: false,
          onOpenFile: (path) => hooks.vscode.postMessage({ type: "openFile", path })
        }));
        continue;
      }
      if (item.type === "compacted" && item.compactResult) {
        renderCompactedCard(item.compactResult, chatLog);
      }
    }
    collapseOlderToolCards(chatLog);
    forceScrollToBottom();
  }

  // webview-ui/toolApprovalActions.ts
  function parseTerminalCommand(rawArgs) {
    try {
      const parsed = JSON.parse(rawArgs || "{}");
      return typeof parsed.command === "string" ? parsed.command : "";
    } catch {
      return "";
    }
  }
  function attachTerminalStreamControls(body, callId, cb, hidden = false) {
    const streamPre = document.createElement("pre");
    streamPre.className = "tool-stream-log hidden";
    body.appendChild(streamPre);
    const killBtn = document.createElement("button");
    killBtn.type = "button";
    killBtn.className = hidden ? "btn secondary mini term-kill-btn hidden" : "btn secondary mini term-kill-btn";
    killBtn.textContent = "\u25A0 Stop Process";
    killBtn.onclick = () => {
      killBtn.disabled = true;
      killBtn.textContent = "Stopping...";
      cb.appendHooks.vscode.postMessage({ type: "killTerminal", callId });
    };
    body.appendChild(killBtn);
  }
  function attachToolApprovalActions(msg, isTerminal, badge, container, cb) {
    const actions = document.createElement("div");
    actions.className = "tool-actions";
    const approve = document.createElement("button");
    approve.className = "btn primary mini";
    approve.textContent = "\u2713 Approve";
    const reject = document.createElement("button");
    reject.className = "btn secondary mini";
    reject.textContent = "\u2715 Reject";
    const revealKill = () => container.querySelector(".term-kill-btn")?.classList.remove("hidden");
    approve.onclick = () => {
      actions.remove();
      revealKill();
      if (badge) {
        badge.textContent = "Approved";
        badge.className = "tool-badge done";
      }
      cb.appendHooks.vscode.postMessage({ type: "approvalResponse", callId: msg.call.id, approved: true });
    };
    reject.onclick = () => {
      actions.remove();
      if (badge) {
        badge.textContent = "Rejected";
        badge.className = "tool-badge";
      }
      cb.appendHooks.vscode.postMessage({ type: "approvalResponse", callId: msg.call.id, approved: false });
    };
    actions.append(approve);
    if (isTerminal && !msg.isEscalation) {
      const cmd = parseTerminalCommand(msg.call.function.arguments || "{}");
      const alwaysBtn = document.createElement("button");
      alwaysBtn.className = "btn secondary mini";
      alwaysBtn.textContent = "\u2713 Always Allow";
      alwaysBtn.onclick = () => {
        actions.remove();
        revealKill();
        if (badge) {
          badge.textContent = "Always Allowed";
          badge.className = "tool-badge done";
        }
        cb.appendHooks.vscode.postMessage({ type: "approvalResponse", callId: msg.call.id, approved: true, alwaysAllow: true, command: cmd });
      };
      actions.append(alwaysBtn);
    }
    actions.append(reject);
    cb.cardCtx.registerAction(actions);
    container.appendChild(actions);
  }

  // webview-ui/toolMessageHandlers.ts
  function handleToolStart(msg, cb) {
    const toolName = String(msg.call?.function?.name || "");
    const isTerminal = toolName === "run_terminal";
    const card = createCollapsibleToolCard({
      toolName,
      badgeText: msg.isEscalation ? "Escalation Required" : msg.requiresApproval ? "Awaiting Approval" : "Running",
      badgeClass: msg.requiresApproval ? "warn" : "running",
      argsText: msg.previewDiff ? void 0 : msg.call.function.arguments || "{}",
      diff: msg.previewDiff,
      guardrailReason: msg.guardrailReason,
      isEscalation: msg.isEscalation,
      openByDefault: Boolean(msg.requiresApproval || isTerminal),
      onOpenFile: (path) => cb.appendHooks.vscode.postMessage({ type: "openFile", path })
    });
    card.classList.add("running");
    const badge = card.querySelector(".tool-badge");
    const body = card.querySelector(".tool-card-body");
    if (isTerminal && body) {
      attachTerminalStreamControls(body, msg.call.id, cb, Boolean(msg.requiresApproval));
    }
    if (msg.requiresApproval) {
      attachToolApprovalActions(msg, isTerminal, badge, body || card, cb);
    }
    cb.refs.chatLog.appendChild(card);
    cb.toolCardEls.set(msg.call.id, card);
    cb.cardCtx.scrollToBottomIfPinned();
  }
  function handleToolOutput(msg, cb) {
    const card = cb.toolCardEls.get(msg.callId);
    if (!card) return;
    const pre = card.querySelector(".tool-stream-log");
    if (!pre) return;
    pre.classList.remove("hidden");
    pre.textContent = `${pre.textContent || ""}${String(msg.chunk || "")}`.slice(-6e3);
    requestAnimationFrame(() => {
      pre.scrollTop = pre.scrollHeight;
    });
    cb.cardCtx.scrollToBottomIfPinned();
  }
  function handleToolFinish(msg, cb) {
    const card = cb.toolCardEls.get(msg.callId);
    if (!card) return;
    card.classList.remove("running");
    card.open = false;
    card.querySelector(".term-kill-btn")?.remove();
    const badge = card.querySelector(".tool-badge");
    if (badge) {
      badge.textContent = "\u2713 Done";
      badge.className = "tool-badge done";
    }
    const body = card.querySelector(".tool-card-body") || card;
    const streamPre = card.querySelector(".tool-stream-log");
    const hasStreamed = Boolean(streamPre && streamPre.textContent && streamPre.textContent.trim().length > 0);
    if (msg.diff && !card.querySelector(".diff-box")) {
      body.appendChild(renderDiffBox(msg.diff, (path) => cb.appendHooks.vscode.postMessage({ type: "openFile", path })));
      return;
    }
    if (!msg.diff && !hasStreamed) {
      const status = document.createElement("div");
      status.className = "tool-args";
      status.textContent = String(msg.result).slice(0, 260);
      body.appendChild(status);
    }
  }

  // webview-ui/uiStatusHandlers.ts
  function applyThemeMessage(msg) {
    const themeName = String(msg.theme || "default");
    document.body.setAttribute("data-theme", themeName);
    if (typeof msg.fontFamily === "string" && msg.fontFamily.trim()) {
      document.documentElement.style.setProperty("--sc-font", msg.fontFamily.trim());
    }
    if (msg.overrides && typeof msg.overrides === "object") {
      for (const [k, v] of Object.entries(msg.overrides)) {
        if (k.startsWith("--sc-") && typeof v === "string") {
          document.documentElement.style.setProperty(k, v);
        }
      }
    }
  }
  function applyMicState(msg, micBtn) {
    const state = msg.state;
    micBtn.classList.toggle("recording", state === "recording");
    micBtn.classList.toggle("transcribing", state === "transcribing");
    micBtn.disabled = state === "transcribing";
    micBtn.title = state === "recording" ? "Recording... click to stop & transcribe" : state === "transcribing" ? "Transcribing audio..." : "Voice input (record & transcribe)";
  }
  function applyContextUsage(msg, refs2) {
    const total = Number(msg.totalTokens || 0);
    const max = msg.maxTokens ? Number(msg.maxTokens) : null;
    const pct = max ? Math.min(100, Math.round(total / max * 100)) : 0;
    refs2.meterFill.style.width = max ? `${pct}%` : "0%";
    refs2.meterFill.className = max ? `meter-fill ${pct >= 85 ? "danger" : pct >= 65 ? "warn" : ""}` : "meter-fill";
    refs2.meterLabel.textContent = max ? `${pct}%` : `${formatK(total)}t`;
    const limitTag = max && msg.manualLimit ? ` (manual cap ${formatK(Number(msg.manualLimit))})` : "";
    const speedTag = msg.tokensPerSec ? ` \xB7 ${msg.tokensPerSec} tok/s` : "";
    refs2.contextMeterBtn.title = max ? `${formatK(total)} / ${formatK(max)}${limitTag} (${pct}%)${speedTag} \u2014 Click for details` : `Estimated ${formatK(total)} tokens`;
    refs2.contextBreakdown.textContent = `${max ? `${formatK(total)} / ${formatK(max)}${limitTag}` : `${formatK(total)} tokens`} \xB7 Sys ${formatK(msg.systemTokens)} \xB7 Files ${formatK(msg.attachmentTokens)} \xB7 Chat ${formatK(msg.historyTokens)}${speedTag}`;
  }

  // webview-ui/settingsBindings.ts
  var el = (id) => document.getElementById(id);
  var GRANULARITY_LABELS = { "1": "Small & Fast", "2": "Balanced", "3": "Batch" };
  var NUM_BINDINGS = [
    ["settingDefaultContextLimit", "defaultContextLimit", 512, 131072, true],
    ["settingEvalBatchSize", "lmstudioLoadEvalBatchSize", 1, 4096, true],
    ["settingMaxConcurrent", "lmstudioLoadMaxConcurrentPredictions", 1, 16, true],
    ["settingGpuOffload", "lmstudioLoadGpuOffload", 0, 1, false],
    ["settingCpuThreads", "lmstudioLoadCpuThreads", 0, 128, true],
    ["settingAutocompleteDebounceMs", "autocompleteDebounceMs", 50, 2e3, true],
    ["settingAutocompleteMaxTokens", "autocompleteMaxTokens", 16, 256, true],
    ["settingAutocompleteContextLines", "autocompleteContextLines", 10, 150, true],
    ["settingMaxFileLines", "maxFileLines", 20, 2e3, true],
    ["settingMaxAgentSteps", "maxAgentSteps", 1, 200, true],
    ["settingMaxToolRetries", "maxToolRetries", 1, 10, true],
    ["settingTemperature", "temperature", 0, 2, false],
    ["settingAutoCompact", "autoCompactThreshold", 0.3, 0.95, false],
    ["settingStreamBatchMs", "streamBatchIntervalMs", 0, 250, true],
    ["settingToolOutputMaxChars", "toolOutputMaxChars", 500, 2e4, true],
    ["settingStreamIdleTimeout", "streamIdleTimeoutSeconds", 15, 1800, true],
    ["settingTerminalTimeout", "terminalTimeoutSeconds", 5, 600, true],
    ["settingRouterTimeoutMs", "llmRouterTimeoutMs", 500, 3e4, true]
  ];
  function updateGranularityLabel(val) {
    const lbl = el("settingGranularityLabel");
    if (lbl) lbl.textContent = GRANULARITY_LABELS[String(val || "1")] || "Small & Fast";
  }
  function populateModelSelect(select, models2, emptyLabel, selectedVal) {
    if (!select) return;
    select.innerHTML = "";
    const defOpt = document.createElement("option");
    defOpt.value = "";
    defOpt.textContent = emptyLabel;
    select.appendChild(defOpt);
    for (const m of models2) {
      const opt = document.createElement("option");
      opt.value = m.id;
      opt.textContent = `${m.state === "loaded" ? "\u25CF " : "\u25CB "}${m.id}`;
      select.appendChild(opt);
    }
    if (selectedVal && !models2.some((m) => m.id === selectedVal)) {
      const custom = document.createElement("option");
      custom.value = selectedVal;
      custom.textContent = `${selectedVal} (saved)`;
      select.appendChild(custom);
    }
    select.value = selectedVal || "";
  }
  function bindSelect(vscode2, id, key) {
    const s = el(id);
    if (s) s.onchange = () => vscode2.postMessage({ type: "updateSetting", key, value: s.value });
  }
  function bindAllNumbers(vscode2) {
    for (const [id, key, min, max, isInt] of NUM_BINDINGS) {
      const inp = el(id);
      if (!inp) continue;
      inp.onchange = () => {
        const raw = Number(inp.value);
        if (!Number.isFinite(raw)) return;
        vscode2.postMessage({ type: "updateSetting", key, value: Math.min(max, Math.max(min, isInt ? Math.round(raw) : raw)) });
      };
    }
  }
  function bindChk(vscode2, id, key) {
    const chk = el(id);
    if (chk) chk.onchange = () => vscode2.postMessage({ type: "updateSetting", key, value: chk.checked });
  }

  // webview-ui/settingsPanel.ts
  var lastSettings = {};
  var VALUE_FIELDS = [
    ["settingProvider", "provider"],
    ["settingBaseUrl", "baseUrl"],
    ["settingDefaultModel", "defaultModel"],
    ["settingSmallModel", "smallModel"],
    ["settingRoutingStrategy", "routingStrategy"],
    ["settingDefaultEffort", "defaultReasoningEffort"],
    ["settingReasoningControl", "reasoningControl"],
    ["settingTheme", "theme"],
    ["settingLoadingGameMode", "loadingGameMode", "facts"],
    ["settingWebSearchProvider", "webSearchProvider", "ddg"],
    ["settingSearxngUrl", "searxngUrl", "http://localhost:8080"],
    ["settingDevelopmentGranularity", "developmentGranularity", 1],
    ["settingPerformanceProfile", "performanceProfile", "medium"],
    ["settingDefaultContextLimit", "defaultContextLimit"],
    ["settingEvalBatchSize", "lmstudioLoadEvalBatchSize"],
    ["settingMaxConcurrent", "lmstudioLoadMaxConcurrentPredictions"],
    ["settingGpuOffload", "lmstudioLoadGpuOffload", ""],
    ["settingCpuThreads", "lmstudioLoadCpuThreads", ""],
    ["settingAutocompleteDebounceMs", "autocompleteDebounceMs", 350],
    ["settingAutocompleteMaxTokens", "autocompleteMaxTokens", 64],
    ["settingAutocompleteContextLines", "autocompleteContextLines", 40],
    ["settingMaxFileLines", "maxFileLines", 100],
    ["settingMaxAgentSteps", "maxAgentSteps"],
    ["settingMaxToolRetries", "maxToolRetries"],
    ["settingTemperature", "temperature"],
    ["settingAutoCompact", "autoCompactThreshold"],
    ["settingStreamBatchMs", "streamBatchIntervalMs"],
    ["settingToolOutputMaxChars", "toolOutputMaxChars"],
    ["settingStreamIdleTimeout", "streamIdleTimeoutSeconds"],
    ["settingTerminalTimeout", "terminalTimeoutSeconds"],
    ["settingRouterTimeoutMs", "llmRouterTimeoutMs"],
    ["settingVerifyCommand", "verifyCommand"]
  ];
  var CHECK_FIELDS = [
    ["settingUnifiedKvCache", "lmstudioLoadUnifiedKvCache"],
    ["settingEnableInlineAutocomplete", "enableInlineAutocomplete"],
    ["settingUseLlmRouter", "useLlmRouter"],
    ["settingEnableLoadingGame", "enableLoadingGame"]
  ];
  function syncSettingsPanelModels(models2) {
    const fastVal = String(lastSettings.smallModel || "");
    populateModelSelect(el("settingDefaultModel"), models2, "(Auto / First Loaded)", String(lastSettings.defaultModel || ""));
    populateModelSelect(el("settingSmallModel"), models2, "(None / Same as Main)", fastVal);
  }
  function applyUiSettings(settings) {
    if (!settings) return;
    lastSettings = settings;
    for (const [id, key, fallback] of VALUE_FIELDS) {
      const val = fallback !== void 0 ? settings[key] ?? fallback : settings[key];
      const node = el(id);
      if (node && (typeof val === "string" || typeof val === "number")) node.value = String(val);
    }
    for (const [id, key] of CHECK_FIELDS) {
      const chk = el(id);
      if (chk) chk.checked = Boolean(settings[key]);
    }
    updateGranularityLabel(settings.developmentGranularity ?? 1);
  }
  function initSettingsPanel(vscode2) {
    const pop = el("settingsPopover");
    const btn = el("settingsBtn");
    const closeBtn = el("closeSettingsBtn");
    if (btn && pop) btn.onclick = () => pop.classList.toggle("hidden");
    if (closeBtn && pop) closeBtn.onclick = () => pop.classList.add("hidden");
    for (const id of ["settingProvider", "settingDefaultModel", "settingSmallModel", "settingRoutingStrategy", "settingDefaultEffort", "settingReasoningControl", "settingTheme", "settingLoadingGameMode", "settingWebSearchProvider", "settingPerformanceProfile"]) {
      const entry = VALUE_FIELDS.find(([fid]) => fid === id);
      if (entry) bindSelect(vscode2, id, entry[1]);
    }
    bindAllNumbers(vscode2);
    for (const [id, key] of CHECK_FIELDS) bindChk(vscode2, id, key);
    const gran = el("settingDevelopmentGranularity");
    if (gran) {
      gran.oninput = () => updateGranularityLabel(gran.value);
      gran.onchange = () => vscode2.postMessage({ type: "updateSetting", key: "developmentGranularity", value: Math.min(3, Math.max(1, Math.round(Number(gran.value) || 1))) });
    }
    const urlInput = el("settingBaseUrl");
    if (urlInput) urlInput.onchange = () => vscode2.postMessage({ type: "updateSetting", key: "baseUrl", value: urlInput.value.trim() || "http://localhost:1234" });
    const verifyInput = el("settingVerifyCommand");
    if (verifyInput) verifyInput.onchange = () => vscode2.postMessage({ type: "updateSetting", key: "verifyCommand", value: verifyInput.value.trim() });
    const sxUrl = el("settingSearxngUrl");
    if (sxUrl) sxUrl.onchange = () => vscode2.postMessage({ type: "updateSetting", key: "searxngUrl", value: sxUrl.value.trim() || "http://localhost:8080" });
  }

  // webview-ui/expressProgressPanel.ts
  var collapse = createCollapseState(true);
  var stages = [];
  var totalTasks = 1;
  var segCurrent = 0;
  var segTotal = 0;
  var lastIdx = -1;
  var boundBar = null;
  var fmtDuration = (ms) => {
    const sec = Math.max(1, Math.round(ms / 1e3));
    if (sec < 60) return `${sec}s`;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return s >= 10 ? `${m}m ${s}s` : `${m}m`;
  };
  function ensurePanel(bar) {
    applyCollapsedState(bar, collapse.isCollapsed());
    if (boundBar !== bar) {
      boundBar = bar;
      const top = bar.querySelector(".epb-top");
      if (top) {
        top.title = "Click to show stage history & estimate";
        if (!top.querySelector(".epb-chevron")) {
          const chev = document.createElement("span");
          chev.className = "epb-chevron";
          top.prepend(chev);
        }
        top.onclick = () => {
          collapse.toggle();
          renderPanel(bar);
        };
      }
    }
    let panel = bar.querySelector(".epb-details");
    if (!panel) {
      panel = document.createElement("div");
      panel.className = "epb-details";
      bar.appendChild(panel);
    }
    return panel;
  }
  function estimatePendingText() {
    const done = stages.filter((s) => s.endedAt && s.endedAt > s.startedAt);
    const avgMs = done.length ? done.reduce((acc, s) => acc + ((s.endedAt || 0) - s.startedAt), 0) / done.length : 0;
    const active = stages[stages.length - 1];
    const remainingTasks = Math.max(0, totalTasks - (active?.idx || 1));
    const remainingSegs = segTotal > segCurrent ? segTotal - segCurrent : 0;
    const pendingSteps = remainingSegs > 0 ? remainingSegs * 3 : remainingTasks;
    if (pendingSteps <= 0 && !remainingSegs) return "Final active step \u2014 almost done (est.)";
    const label = remainingSegs > 0 ? `${remainingSegs} segment(s) left` : `${remainingTasks} step(s) left`;
    if (!avgMs) return `${label} \xB7 estimating time...`;
    const estMs = Math.max(15e3, Math.round(avgMs * Math.max(1, pendingSteps)));
    return `Est. remaining: ~${fmtDuration(estMs)} \xB7 ${label}`;
  }
  function renderPanel(bar) {
    const isCollapsed = collapse.isCollapsed();
    applyCollapsedState(bar, isCollapsed);
    const chev = bar.querySelector(".epb-chevron");
    if (chev) chev.textContent = isCollapsed ? "\u25B8" : "\u25BE";
    const panel = ensurePanel(bar);
    if (isCollapsed || !stages.length) return;
    const rows = stages.slice(-8).map((s, i, arr) => {
      const isLast = i === arr.length - 1;
      const elapsed = s.endedAt ? fmtDuration(s.endedAt - s.startedAt) : "running\u2026";
      const cls = isLast ? "active" : "done";
      const icon = isLast ? "\u25CF" : "\u2713";
      const att = s.attempt > 1 ? ` \xB7 try ${s.attempt}` : "";
      return `<div class="epb-row ${cls}"><span class="epb-ico">${icon}</span><span class="epb-name">${escapeHtml(s.title)}${escapeHtml(att)}</span><span class="epb-time">${elapsed}</span></div>`;
    }).join("");
    panel.innerHTML = `${rows}<div class="epb-eta">${escapeHtml(estimatePendingText())}</div>`;
  }
  function resetExpressProgress() {
    stages = [];
    totalTasks = 1;
    segCurrent = 0;
    segTotal = 0;
    lastIdx = -1;
  }
  function updateExpressProgress(bar, msg) {
    const idx = Number(msg.taskIndex || 0) + 1;
    const title = String(msg.title || `Task ${idx}`);
    const attempt = Math.max(1, Number(msg.attempt || 1));
    const now = Date.now();
    if (idx === 1 && lastIdx > 1) resetExpressProgress();
    lastIdx = idx;
    totalTasks = Math.max(1, Number(msg.totalTasks || 1));
    const segMatch = title.match(/Segment\s+(\d+)\s*\/\s*(\d+)/i);
    if (segMatch) {
      segCurrent = Number(segMatch[1]);
      segTotal = Number(segMatch[2]);
    }
    const key = `${idx}:${title}:${attempt}`;
    const prev = stages[stages.length - 1];
    if (prev && prev.key !== key) prev.endedAt = now;
    if (!prev || prev.key !== key) stages.push({ key, idx, title, attempt, startedAt: now });
    ensurePanel(bar);
    renderPanel(bar);
  }

  // webview-ui/webviewSessionHandlers.ts
  function updateCustomPipelineOptions(modeSelect, pipelines) {
    const prev = modeSelect.value;
    modeSelect.querySelector("optgroup[data-custom-pipelines]")?.remove();
    if (pipelines.length === 0) return;
    const grp = document.createElement("optgroup");
    grp.label = "Custom Pipelines";
    grp.setAttribute("data-custom-pipelines", "1");
    for (const p of pipelines) {
      const opt = document.createElement("option");
      opt.value = `pipeline:${p.id}`;
      opt.textContent = p.name;
      if (p.description) opt.title = p.description;
      grp.appendChild(opt);
    }
    modeSelect.appendChild(grp);
    if ([...modeSelect.options].some((o) => o.value === prev)) modeSelect.value = prev;
  }
  function handleRestoreSession(sess, cb) {
    if (!sess) return;
    const { refs: refs2 } = cb;
    if (sess.mode && [...refs2.modeSelect.options].some((o) => o.value === sess.mode)) refs2.modeSelect.value = sess.mode;
    if (sess.methodology) refs2.methodologySelect.value = sess.methodology;
    cb.onResetStreamState();
    cb.toolCardEls.clear();
    const msgs = Array.isArray(sess.uiMessages) ? sess.uiMessages : [];
    cb.onSeedPromptHistory?.(msgs);
    restoreSessionMessages(refs2.chatLog, msgs, cb.appendHooks, cb.onShowEmptyState, cb.onForceScroll);
  }
  function handleExpressProgress(msg, cb) {
    const { refs: refs2 } = cb;
    refs2.expressProgressBar.classList.remove("hidden");
    const idx = Number(msg.taskIndex || 0) + 1;
    const total = Math.max(1, Number(msg.totalTasks || 1));
    refs2.epbLabel.textContent = `Task ${idx}/${total}: ${msg.title}`;
    refs2.epbAttempt.textContent = `Attempt ${msg.attempt}/3`;
    refs2.epbFill.style.width = `${Math.round(idx / total * 100)}%`;
    updateExpressProgress(refs2.expressProgressBar, msg);
    const banner = document.createElement("div");
    banner.className = "express-progress";
    banner.textContent = `Task ${idx}/${total} (Attempt ${msg.attempt}/3) \xB7 ${msg.title}`;
    refs2.chatLog.appendChild(banner);
    cb.cardCtx.scrollToBottomIfPinned();
  }
  function handleAttentionAlert(msg, onForceScroll) {
    const b = document.getElementById("attentionBanner");
    const t = document.getElementById("attentionText");
    if (!b || !t) return;
    t.textContent = String(msg.message || "Action needed");
    b.classList.toggle("warn", msg.level === "warn" || Boolean(msg.needsAction));
    b.classList.remove("hidden");
    const j = document.getElementById("attentionJumpBtn");
    const d = document.getElementById("attentionDismissBtn");
    if (j) j.onclick = () => {
      onForceScroll();
      b.classList.add("hidden");
    };
    if (d) d.onclick = () => b.classList.add("hidden");
  }

  // webview-ui/webviewHandlers.ts
  var micBaseText = null;
  function applyTranscriptText(refs2, text, cb, finalize) {
    const t = text.trim();
    if (!t) return;
    const base = micBaseText ?? refs2.promptInput.value.trimEnd();
    refs2.promptInput.value = base ? `${base} ${t}` : t;
    cb.onAutoResize();
    const end = refs2.promptInput.value.length;
    refs2.promptInput.setSelectionRange(end, end);
    refs2.promptInput.scrollTop = refs2.promptInput.scrollHeight;
    if (finalize) {
      micBaseText = null;
      refs2.promptInput.focus();
    }
  }
  function handleExtensionMessage(msg, cb) {
    const { refs: refs2 } = cb;
    switch (msg.type) {
      case "initMode":
        refs2.modeSelect.value = [...refs2.modeSelect.options].some((o) => o.value === msg.mode) ? msg.mode : "manual";
        if (msg.methodology) refs2.methodologySelect.value = msg.methodology;
        syncTtsControlsVisibility(refs2);
        break;
      case "pipelines":
        updateCustomPipelineOptions(refs2.modeSelect, Array.isArray(msg.pipelines) ? msg.pipelines : []);
        break;
      case "restoreSession":
        handleRestoreSession(msg.session, cb);
        break;
      case "models":
        cb.onModels(msg.models || [], msg.selectedModelId);
        break;
      case "modelBusy":
        refs2.loadBtn.disabled = msg.busy;
        break;
      case "workspaceFiles":
        cb.onWorkspaceFiles(Array.isArray(msg.files) ? msg.files : []);
        break;
      case "personas":
        cb.onPersonas(Array.isArray(msg.personas) ? msg.personas : []);
        break;
      case "themeChanged":
        applyThemeMessage(msg);
        break;
      case "uiSettings":
        applyUiSettings(msg.settings);
        cb.onUiSettings?.(msg.settings);
        break;
      case "loadingGamePack":
        cb.onLoadingGamePack?.(msg.pack, typeof msg.requestId === "number" ? msg.requestId : void 0);
        break;
      case "micState":
        if (msg.state === "recording" && micBaseText === null) micBaseText = refs2.promptInput.value.trimEnd();
        else if (msg.state === "idle") micBaseText = null;
        applyMicState(msg, refs2.micBtn);
        break;
      case "sttPartial":
        applyTranscriptText(refs2, String(msg.text || ""), cb, false);
        break;
      case "sttTranscript":
        applyTranscriptText(refs2, String(msg.text || ""), cb, true);
        break;
      case "ttsState":
        applyTtsState(refs2, Boolean(msg.enabled), typeof msg.speed === "number" ? msg.speed : void 0);
        break;
      case "ttsAudio":
        enqueueTtsAudio(String(msg.dataUrl || ""), typeof msg.speed === "number" ? msg.speed : void 0, (e) => {
          appendChatMessage(refs2.chatLog, "error", e, cb.appendHooks);
          cb.cardCtx.scrollToBottomIfPinned();
        });
        break;
      case "ttsStop":
        stopTtsPlayback2();
        break;
      case "attachmentsUpdated":
        cb.onAttachments(msg);
        break;
      case "changedFilesUpdated":
        cb.onChangedFiles(msg.files || [], Boolean(msg.isExpress));
        break;
      case "selectionAttached":
        cb.onSelection(msg.selection);
        break;
      case "contextUsage":
        applyContextUsage(msg, refs2);
        break;
      case "interactiveDoubt":
      case "methodologyDoubt":
        renderDoubtCard(msg, cb.cardCtx);
        break;
      case "expressPushReady":
        renderExpressPushCard(msg, cb.cardCtx);
        break;
      case "expressPlanReady":
        renderExpressPlanCard(msg, cb.cardCtx, cb.onSetActivePlanActions);
        break;
      case "expressProgress":
        handleExpressProgress(msg, cb);
        break;
      case "expressEscalation":
        renderExpressEscalationCard(msg, cb.cardCtx);
        break;
      case "compacting":
        refs2.compactNowBtn.disabled = Boolean(msg.active);
        if (msg.active) {
          refs2.liveStatusText.textContent = "Compacting conversation with LLM...";
          cb.onStartTimer("COMPACT");
        } else if (!cb.isGenerating()) cb.onStopTimer();
        break;
      case "compacted":
        renderCompactedCard(msg.result, refs2.chatLog);
        cb.cardCtx.scrollToBottomIfPinned();
        break;
      case "prefillPrompt":
        cb.cardCtx.prefillAndFocus(msg.text || "");
        break;
      case "generationStart":
        cb.onGenerationStart(msg.phase);
        break;
      case "agentStatus":
        if (msg.phase) refs2.livePhase.textContent = msg.phase;
        refs2.liveStatusText.textContent = msg.status || "Working...";
        break;
      case "reasoningToken":
        cb.onReasoningToken(msg.delta);
        break;
      case "streamToken":
        cb.onStreamToken(msg.delta);
        break;
      case "assistantTurnEnd":
        cb.onAssistantTurnEnd();
        break;
      case "toolStart":
        handleToolStart(msg, cb);
        break;
      case "toolOutput":
        handleToolOutput(msg, cb);
        break;
      case "toolFinish":
        handleToolFinish(msg, cb);
        break;
      case "turnComplete":
        renderTurnCompleteCard(msg, cb.cardCtx);
        break;
      case "generationEnd":
        cb.onGenerationEnd();
        collapseOlderToolCards(refs2.chatLog);
        break;
      case "attentionAlert":
        handleAttentionAlert(msg, cb.onForceScroll);
        break;
      case "clearAttention":
        document.getElementById("attentionBanner")?.classList.add("hidden");
        break;
      case "info":
        appendChatMessage(refs2.chatLog, msg.level === "warn" ? "warn" : msg.level === "error" ? "error" : "info", msg.message, cb.appendHooks);
        cb.cardCtx.scrollToBottomIfPinned();
        break;
      case "warn":
        appendChatMessage(refs2.chatLog, "warn", msg.message, cb.appendHooks);
        cb.cardCtx.scrollToBottomIfPinned();
        break;
      case "error":
        appendChatMessage(refs2.chatLog, "error", msg.message, cb.appendHooks);
        cb.cardCtx.scrollToBottomIfPinned();
        break;
    }
  }

  // webview-ui/streamUiDom.ts
  var SEND_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 1.5l13 6.5-13 6.5 2-5.5 6-1-6-1-2-5.5z"/></svg>';
  var STOP_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5"/></svg>';
  function setGeneratingUiState(refs2, generating) {
    refs2.sendBtn.innerHTML = generating ? STOP_ICON : SEND_ICON;
    refs2.sendBtn.title = generating ? "Stop generation" : "Send message";
    refs2.promptInput.placeholder = generating ? STEERING_PLACEHOLDER : DEFAULT_PLACEHOLDER;
    if (generating) {
      refs2.liveStatusText.textContent = "Connecting to LM Studio...";
      return;
    }
    refs2.expressProgressBar.classList.add("hidden");
  }
  function createThinkCardController(chatLog) {
    let card = null;
    let body = null;
    let pending = "";
    const flush = () => {
      if (!pending || !body) return;
      body.appendChild(document.createTextNode(pending));
      pending = "";
    };
    return {
      append: (delta) => {
        if (!card) {
          card = document.createElement("details");
          card.className = "think-card";
          card.innerHTML = '<summary>Thought process (click to expand)</summary><div class="think-body"></div>';
          body = card.querySelector(".think-body");
          chatLog.appendChild(card);
        }
        pending += delta;
      },
      flush,
      close: (clearRef) => {
        flush();
        if (card) card.open = false;
        if (clearRef) {
          card = null;
          body = null;
        }
      },
      reset: () => {
        card = null;
        body = null;
        pending = "";
      }
    };
  }
  function createStreamMetrics() {
    let firstTokenAt = 0;
    let lastTokenAt = 0;
    let streamChunks = 0;
    let streamChars = 0;
    return {
      recordToken: (delta) => {
        const now = Date.now();
        if (!firstTokenAt) firstTokenAt = now;
        lastTokenAt = now;
        streamChunks++;
        streamChars += delta.length;
      },
      reset: () => {
        firstTokenAt = 0;
        lastTokenAt = 0;
        streamChunks = 0;
        streamChars = 0;
      },
      snapshot: () => ({ firstTokenAt, lastTokenAt, streamChunks, streamChars })
    };
  }

  // webview-ui/streamState.ts
  function createStreamController(opts) {
    const { refs: refs2, liveStatus: liveStatus2, liveTimer, mdHooks: mdHooks2, appendHooks: appendHooks2, scrollToBottomIfPinned } = opts;
    const metrics = createStreamMetrics();
    const think = createThinkCardController(refs2.chatLog);
    let generating = false;
    let timerInterval = null;
    let generationStartedAt = 0;
    let currentAssistantEl = null;
    let currentAssistantRaw = "";
    let renderTimerId = null;
    let mdState = { committedLen: 0, committedHost: null, tailHost: null };
    const flushRender = () => {
      renderTimerId = null;
      think.flush();
      if (currentAssistantEl && currentAssistantRaw) renderMarkdownIncremental(currentAssistantEl, currentAssistantRaw, mdHooks2, mdState);
      scrollToBottomIfPinned();
    };
    const scheduleFlush = () => {
      if (renderTimerId !== null) return;
      const tailLen = currentAssistantRaw.length - mdState.committedLen;
      const delay = tailLen > 4e3 ? 80 : 16;
      renderTimerId = window.setTimeout(flushRender, delay);
    };
    const startTimer = (phase = "WORKING") => {
      generationStartedAt = Date.now();
      refs2.livePhase.textContent = phase;
      liveStatus2.classList.remove("hidden");
      if (timerInterval !== null) clearInterval(timerInterval);
      timerInterval = window.setInterval(() => {
        const elapsed = (Date.now() - generationStartedAt) / 1e3;
        const { firstTokenAt, lastTokenAt, streamChunks, streamChars } = metrics.snapshot();
        if (!firstTokenAt) {
          liveTimer.textContent = `${elapsed.toFixed(1)}s \xB7 waiting 1st tok`;
          return;
        }
        const estTok = Math.max(streamChunks, Math.round(streamChars / 4));
        const genSec = Math.max(0.25, (Date.now() - firstTokenAt) / 1e3);
        const tps = (estTok / genSec).toFixed(1);
        const idleSec = (Date.now() - lastTokenAt) / 1e3;
        liveTimer.textContent = idleSec >= 5 ? `${elapsed.toFixed(1)}s \xB7 ${estTok} tok (${tps} tok/s) \xB7 idle ${Math.round(idleSec)}s` : `${elapsed.toFixed(1)}s \xB7 ${estTok} tok \xB7 ${tps} tok/s`;
      }, 250);
    };
    const stopTimer = () => {
      if (timerInterval !== null) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
      liveStatus2.classList.add("hidden");
    };
    const resetStream = () => {
      if (renderTimerId !== null) {
        window.clearTimeout(renderTimerId);
        renderTimerId = null;
      }
      think.reset();
      currentAssistantEl = null;
      currentAssistantRaw = "";
      metrics.reset();
      mdState = { committedLen: 0, committedHost: null, tailHost: null };
    };
    return {
      isGenerating: () => generating,
      startTimer,
      stopTimer,
      resetStream,
      onReasoningToken: (delta) => {
        metrics.recordToken(delta);
        refs2.livePhase.textContent = "THINKING";
        think.append(delta);
        scheduleFlush();
      },
      onStreamToken: (delta) => {
        metrics.recordToken(delta);
        think.close(true);
        if (!currentAssistantEl) currentAssistantEl = appendChatMessage(refs2.chatLog, "assistant", "", appendHooks2);
        currentAssistantRaw += delta;
        scheduleFlush();
      },
      onAssistantTurnEnd: () => {
        if (renderTimerId !== null) {
          window.clearTimeout(renderTimerId);
          renderTimerId = null;
        }
        flushRender();
        if (currentAssistantEl && currentAssistantRaw.trim()) attachMsgHoverActions(currentAssistantEl, "assistant", currentAssistantRaw, appendHooks2);
        think.close(false);
        resetStream();
      },
      onGenerationStart: (phase) => {
        generating = true;
        setGeneratingUiState(refs2, true);
        resetStream();
        startTimer(phase || "WORKING");
      },
      onGenerationEnd: () => {
        if (renderTimerId !== null) {
          window.clearTimeout(renderTimerId);
          renderTimerId = null;
        }
        flushRender();
        generating = false;
        setGeneratingUiState(refs2, false);
        stopTimer();
        resetStream();
      }
    };
  }

  // webview-ui/domEvents.ts
  function bindWebviewDomEvents(opts) {
    const { refs: refs2, statusDot: statusDot2, contextPopover, vscode: vscode2, ac: ac2, promptHistory: promptHistory2 } = opts;
    const btn = (id) => document.getElementById(id);
    btn("cancelPlanEditBtn").onclick = () => opts.onSetPlanEditMode(false);
    btn("refreshBtn").onclick = () => vscode2.postMessage({ type: "refreshModels" });
    btn("sessionsBtn").onclick = () => vscode2.postMessage({ type: "showSessions" });
    const attachPopover = document.getElementById("attachPopover");
    const attachPlusBtn = document.getElementById("attachPlusBtn");
    if (attachPlusBtn && attachPopover) {
      attachPlusBtn.onclick = (e) => {
        e.stopPropagation();
        attachPopover.classList.toggle("hidden");
      };
      document.addEventListener("click", (e) => {
        if (!attachPopover.classList.contains("hidden") && !attachPopover.contains(e.target) && e.target !== attachPlusBtn) attachPopover.classList.add("hidden");
      });
    }
    btn("pickFilesBtn").onclick = () => {
      attachPopover?.classList.add("hidden");
      vscode2.postMessage({ type: "pickFiles" });
    };
    btn("attachBtn").onclick = () => {
      attachPopover?.classList.add("hidden");
      vscode2.postMessage({ type: "attachSelection" });
    };
    refs2.contextMeterBtn.onclick = () => contextPopover.classList.toggle("hidden");
    btn("viewContextBtn").onclick = () => {
      contextPopover.classList.add("hidden");
      vscode2.postMessage({ type: "viewContext" });
    };
    btn("editContextLimitBtn").onclick = () => {
      contextPopover.classList.add("hidden");
      vscode2.postMessage({ type: "openContextConfig" });
    };
    refs2.compactNowBtn.onclick = () => {
      contextPopover.classList.add("hidden");
      vscode2.postMessage({ type: "compactNow" });
    };
    refs2.micBtn.onclick = () => vscode2.postMessage({ type: "toggleMic" });
    document.addEventListener("click", (e) => {
      const a = e.target?.closest?.("a[href]");
      if (!a) return;
      const href = a.getAttribute("href") || "";
      if (/^https?:\/\//i.test(href)) {
        e.preventDefault();
        vscode2.postMessage({ type: "openExternal", url: href });
      }
    });
    setTtsLogger((event, detail) => vscode2.postMessage({ type: "ttsLog", event, detail }));
    document.addEventListener("pointerdown", unlockTtsAudio);
    document.addEventListener("keydown", unlockTtsAudio);
    refs2.ttsBtn.onclick = () => vscode2.postMessage({ type: "ttsToggle", enabled: !refs2.ttsBtn.classList.contains("active") });
    refs2.ttsStopBtn.onclick = () => {
      stopTtsPlayback();
      vscode2.postMessage({ type: "ttsStop" });
    };
    refs2.ttsSpeedSelect.onchange = () => {
      const r = Number(refs2.ttsSpeedSelect.value) || 1;
      setTtsPlaybackRate(r);
      vscode2.postMessage({ type: "ttsSpeed", speed: r });
    };
    refs2.sendBtn.onclick = () => opts.onSendPrompt(false);
    refs2.modeSelect.onchange = () => {
      syncTtsControlsVisibility(refs2);
      vscode2.postMessage({ type: "setMode", mode: refs2.modeSelect.value });
    };
    refs2.methodologySelect.onchange = () => vscode2.postMessage({ type: "setMethodology", methodology: refs2.methodologySelect.value });
    refs2.modelSelect.onchange = () => {
      const sel = opts.getModels().find((m) => m.id === refs2.modelSelect.value);
      const loaded = sel?.state === "loaded";
      statusDot2.className = `dot ${loaded ? "loaded" : "unloaded"}`;
      refs2.loadBtn.textContent = loaded ? "Unload" : "Load";
      refs2.loadBtn.disabled = !sel;
      vscode2.postMessage({ type: "selectModel", modelId: refs2.modelSelect.value });
    };
    refs2.loadBtn.onclick = () => {
      const sel = opts.getModels().find((m) => m.id === refs2.modelSelect.value);
      if (sel) vscode2.postMessage({ type: sel.state === "loaded" ? "unloadModel" : "loadModel", instanceId: sel.instance_id || sel.id, modelId: sel.id });
    };
    btn("clearChatBtn").onclick = () => opts.onClearChat();
    refs2.promptInput.addEventListener("input", () => {
      opts.onAutoResize();
      ac2.update();
    });
    refs2.promptInput.addEventListener("keydown", (e) => {
      if (ac2.handleKeyDown(e)) return;
      if (promptHistory2.handleKeyDown(e, refs2.promptInput, opts.onPrefillAndFocus)) return;
      if (e.key === "Escape") {
        if (opts.isGenerating()) {
          e.preventDefault();
          vscode2.postMessage({ type: "stopGeneration" });
          return;
        }
        contextPopover.classList.add("hidden");
        attachPopover?.classList.add("hidden");
        document.getElementById("settingsPopover")?.classList.add("hidden");
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") {
        e.preventDefault();
        opts.onClearChat();
        return;
      }
      if (e.key === "Enter" && (!e.shiftKey || e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        opts.onSendPrompt(true);
      }
    });
    refs2.promptInput.addEventListener("paste", (e) => {
      for (const item of Array.from(e.clipboardData?.items || [])) {
        if (!item.type.startsWith("image/")) continue;
        const file = item.getAsFile();
        if (!file) continue;
        e.preventDefault();
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string" && reader.result) {
            vscode2.postMessage({ type: "attachImage", name: file.name || `pasted-${Date.now()}.png`, mimeType: item.type, dataUrl: reader.result });
          }
        };
        reader.readAsDataURL(file);
      }
    });
    refs2.chatLog.addEventListener("click", (e) => {
      const p = e.target?.closest(".quick-pill")?.getAttribute("data-prompt");
      if (p) opts.onPrefillAndFocus(p);
    });
  }

  // webview-ui/promptHistory.ts
  function createPromptHistory(maxItems = 80) {
    const history = [];
    let cursor = -1;
    let draft = "";
    const push = (raw) => {
      const text = raw.trim();
      if (!text) return;
      if (history[history.length - 1] !== text) history.push(text);
      if (history.length > maxItems) history.shift();
      cursor = -1;
      draft = "";
    };
    const seedFromMessages = (items) => {
      history.length = 0;
      for (const m of items) {
        if (m?.type === "user" && typeof m.text === "string") {
          const t = m.text.trim();
          if (t && history[history.length - 1] !== t) history.push(t);
        }
      }
      if (history.length > maxItems) history.splice(0, history.length - maxItems);
      cursor = -1;
      draft = "";
    };
    const isAtFirstLine = (input) => {
      const pos = input.selectionStart ?? 0;
      return !input.value.slice(0, pos).includes("\n");
    };
    const isAtLastLine = (input) => {
      const pos = input.selectionEnd ?? input.value.length;
      return !input.value.slice(pos).includes("\n");
    };
    const handleKeyDown = (e, input, applyText) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return false;
      if (e.key === "ArrowUp" && history.length > 0 && isAtFirstLine(input)) {
        e.preventDefault();
        if (cursor === -1) {
          draft = input.value;
          cursor = history.length - 1;
        } else if (cursor > 0) {
          cursor--;
        }
        applyText(history[cursor]);
        return true;
      }
      if (e.key === "ArrowDown" && cursor !== -1 && isAtLastLine(input)) {
        e.preventDefault();
        if (cursor < history.length - 1) {
          cursor++;
          applyText(history[cursor]);
        } else {
          cursor = -1;
          applyText(draft);
        }
        return true;
      }
      return false;
    };
    return { push, seedFromMessages, handleKeyDown };
  }

  // webview-ui/transport.ts
  function createVsCodeTransport(vscode2) {
    return {
      postMessage: (msg) => vscode2.postMessage(msg),
      onMessage: (handler) => {
        const listener = (event) => handler(event.data);
        window.addEventListener("message", listener);
        return () => window.removeEventListener("message", listener);
      }
    };
  }
  function createWebSocketTransport(wsUrl) {
    let ws = null;
    const queue2 = [];
    const listeners = /* @__PURE__ */ new Set();
    const connect = () => {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        while (queue2.length > 0) ws?.send(queue2.shift());
      };
      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(String(ev.data));
          listeners.forEach((fn) => fn(data));
        } catch {
        }
      };
      ws.onclose = () => {
        setTimeout(connect, 1500);
      };
    };
    connect();
    return {
      postMessage: (msg) => {
        const payload = JSON.stringify(msg);
        if (ws && ws.readyState === WebSocket.OPEN) ws.send(payload);
        else queue2.push(payload);
      },
      onMessage: (handler) => {
        listeners.add(handler);
        return () => {
          listeners.delete(handler);
        };
      }
    };
  }
  function resolveClientTransport() {
    const acquire = globalThis.acquireVsCodeApi;
    if (typeof acquire === "function") {
      const api2 = acquire();
      return { api: api2, transport: createVsCodeTransport(api2) };
    }
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const transport2 = createWebSocketTransport(`${proto}//${location.host}/ws`);
    const api = { postMessage: (msg) => transport2.postMessage(msg) };
    return { api, transport: transport2 };
  }

  // webview-ui/webviewDomRefs.ts
  var $ = (id) => document.getElementById(id);
  function attachGlobalErrorHandlers(vscode2) {
    window.addEventListener("error", (ev) => {
      vscode2.postMessage({ type: "webviewError", message: ev.message || "Uncaught webview error", stack: ev.error?.stack });
    });
    window.addEventListener("unhandledrejection", (ev) => {
      const r = ev.reason;
      vscode2.postMessage({
        type: "webviewError",
        message: r instanceof Error ? r.message : String(r || "Unhandled rejection"),
        stack: r instanceof Error ? r.stack : void 0
      });
    });
  }
  function getWebviewUiRefs() {
    return {
      modelSelect: $("modelSelect"),
      loadBtn: $("loadBtn"),
      modeSelect: $("modeSelect"),
      methodologySelect: $("methodologySelect"),
      chatLog: $("chatLog"),
      livePhase: $("livePhase"),
      liveStatusText: $("liveStatusText"),
      expressProgressBar: $("expressProgressBar"),
      epbLabel: $("epbLabel"),
      epbAttempt: $("epbAttempt"),
      epbFill: $("epbFill"),
      micBtn: $("micBtn"),
      ttsBtn: $("ttsBtn"),
      ttsStopBtn: $("ttsStopBtn"),
      ttsSpeedSelect: $("ttsSpeedSelect"),
      sendBtn: $("sendBtn"),
      promptInput: $("promptInput"),
      contextMeterBtn: $("contextMeterBtn"),
      meterFill: $("meterFill"),
      meterLabel: $("meterLabel"),
      contextBreakdown: $("contextBreakdown"),
      compactNowBtn: $("compactNowBtn")
    };
  }
  function getAuxiliaryNodes() {
    return {
      liveStatus: $("liveStatus"),
      loadingGameCard: $("loadingGameCard"),
      statusDot: $("statusDot"),
      changedFilesTray: $("changedFilesTray"),
      planEditBanner: $("planEditBanner"),
      chipsRow: $("chipsRow"),
      atMenu: $("atMenu")
    };
  }
  function createJumpLatestButton(chatLog, liveStatus2, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "jump-latest-btn hidden";
    btn.textContent = "\u2193 Jump to latest";
    chatLog.parentElement?.insertBefore(btn, liveStatus2);
    btn.addEventListener("click", onClick);
    return btn;
  }

  // webview-ui/modelSelectorUi.ts
  function renderModelSelector(refs2, statusDot2, list, selectedId) {
    const options = list.length ? list.map((m) => {
      const o = document.createElement("option");
      o.value = m.id;
      o.textContent = m.id;
      return o;
    }) : [Object.assign(document.createElement("option"), { value: "", textContent: "No models found" })];
    refs2.modelSelect.replaceChildren(...options);
    if (selectedId && list.some((m) => m.id === selectedId)) refs2.modelSelect.value = selectedId;
    const sel = list.find((m) => m.id === refs2.modelSelect.value);
    statusDot2.className = `dot ${sel?.state === "loaded" ? "loaded" : "unloaded"}`;
    refs2.loadBtn.textContent = sel?.state === "loaded" ? "Unload" : "Load";
    refs2.loadBtn.disabled = !sel;
  }

  // webview-ui/promptSubmitter.ts
  function createPromptSubmitter(opts) {
    const submitText = (text) => {
      opts.supersedeActiveActions();
      collapseOlderToolCards(opts.refs.chatLog);
      opts.ac.hide();
      opts.setLastSentPrompt(text);
      opts.promptHistory.push(text);
      opts.setPlanEditMode(false);
      appendChatMessage(opts.refs.chatLog, "user", text, opts.appendHooks);
      opts.forceScrollToBottom();
      opts.vscode.postMessage({
        type: "sendMessage",
        modelId: opts.refs.modelSelect.value,
        mode: opts.refs.modeSelect.value,
        methodology: opts.refs.methodologySelect.value,
        text,
        attachment: opts.getPendingSelection()
      });
      opts.clearPendingSelection();
      opts.updateChips();
    };
    const sendPrompt = (fromEnter = false) => {
      const raw = opts.refs.promptInput.value.trim();
      if (opts.isGenerating()) {
        if (fromEnter && raw) {
          appendChatMessage(opts.refs.chatLog, "user", `[Steering] ${raw}`, opts.appendHooks);
          opts.refs.promptInput.value = "";
          opts.autoResize();
          opts.forceScrollToBottom();
          opts.vscode.postMessage({ type: "steerMessage", text: raw });
          return;
        }
        opts.vscode.postMessage({ type: "stopGeneration" });
        return;
      }
      if (!raw && opts.getAttachedImages().length === 0) return;
      const text = raw || "Describe or analyze the attached image(s).";
      const files = opts.getWorkspaceFiles();
      const atPaths = Array.from(
        new Set([...text.matchAll(/(?:^|\s)@([^\s@]+)/g)].map((m) => files.find((f) => f.toLowerCase() === m[1].toLowerCase())).filter((x) => Boolean(x)))
      );
      if (atPaths.length) opts.vscode.postMessage({ type: "attachRelativePaths", paths: atPaths });
      opts.refs.promptInput.value = "";
      opts.autoResize();
      submitText(text);
    };
    return { submitText, sendPrompt };
  }

  // webview-ui/loadingGameRender.ts
  function renderFactsBody(pack, factIdx) {
    if (!pack.facts.length) return '<div class="lg-empty">Gathering project facts...</div>';
    const item = pack.facts[factIdx % pack.facts.length];
    return `<div class="lg-fact-row"><span class="lg-cat">${escapeHtml(item.category)}</span><span class="lg-counter">${factIdx % pack.facts.length + 1}/${pack.facts.length}</span></div>
    <div class="lg-fact-text">${escapeHtml(item.text)}</div>
    <div class="lg-nav"><button type="button" class="btn ghost mini" data-lg="prevFact">\u2039 Prev</button><button type="button" class="btn ghost mini" data-lg="nextFact">Next \u203A</button></div>`;
  }
  function renderQuizBody(pack, quizIdx, selectedOpt) {
    if (!pack.quiz.length) return '<div class="lg-empty">Preparing project awareness quiz...</div>';
    const q = pack.quiz[quizIdx % pack.quiz.length];
    const opts = q.options.map((opt, idx) => {
      let cls = "lg-opt";
      if (selectedOpt !== null) cls += idx === q.correctIndex ? " correct" : idx === selectedOpt ? " wrong" : "";
      return `<button type="button" class="${cls}" data-opt="${idx}" ${selectedOpt !== null ? "disabled" : ""}>${escapeHtml(opt)}</button>`;
    }).join("");
    const fb = selectedOpt !== null ? `<div class="lg-feedback">${selectedOpt === q.correctIndex ? "\u2713 " : "\u2715 "}${escapeHtml(q.explanation)}</div>
       <div class="lg-nav"><button type="button" class="btn primary mini" data-lg="nextQuiz">Next Question \u2192</button></div>` : "";
    return `<div class="lg-q-text">${escapeHtml(q.question)}</div><div class="lg-opts">${opts}</div>${fb}`;
  }
  function renderInsightsBody(pack, insightIdx) {
    const list = pack.insights || [];
    if (!list.length) return '<div class="lg-empty">Sampling workspace files for insights...</div>';
    const item = list[insightIdx % list.length];
    return `<div class="lg-fact-row"><span class="lg-insight-file">${escapeHtml(item.filePath)}</span><span class="lg-counter">${insightIdx % list.length + 1}/${list.length}</span></div>
    <div class="lg-insight-block"><span class="lg-insight-label">Doing:</span> ${escapeHtml(item.whatItDoes)}</div>
    <div class="lg-insight-block"><span class="lg-insight-label">Algorithm:</span> ${escapeHtml(item.algorithm)}</div>
    <div class="lg-insight-block"><span class="lg-insight-label">Alternatives:</span> ${escapeHtml(item.alternatives)}</div>
    <div class="lg-insight-block"><span class="lg-insight-label">Why picked:</span> ${escapeHtml(item.whyPicked)}</div>
    <div class="lg-nav"><button type="button" class="btn ghost mini" data-lg="prevInsight">\u2039 Prev</button><button type="button" class="btn ghost mini" data-lg="nextInsight">Next \u203A</button></div>`;
  }
  function renderLoadingGameShell(opts) {
    const scoreBadge = opts.mode === "interactive" && opts.answered > 0 ? `<span class="lg-score">${opts.score}/${opts.answered}</span>` : "";
    const body = opts.collapsed ? "" : `<div class="lg-body">${opts.bodyHtml}</div>`;
    return `<div class="lg-head">
    <div class="lg-title-wrap"><span class="lg-title">Project Pulse</span>${scoreBadge}</div>
    <div class="lg-controls">
      <button type="button" class="lg-tab ${opts.mode === "facts" ? "active" : ""}" data-lg="modeFacts">Facts</button>
      <button type="button" class="lg-tab ${opts.mode === "interactive" ? "active" : ""}" data-lg="modeQuiz">Quiz</button>
      <button type="button" class="lg-tab ${opts.mode === "insights" ? "active" : ""}" data-lg="modeInsights">Insights</button>
      <button type="button" class="btn ghost mini" data-lg="refresh" ${opts.refreshing ? "disabled" : ""} title="New project facts, quiz &amp; insights">${opts.refreshing ? "\u2026" : "\u21BB"}</button>
      ${renderCollapseButtonHtml(opts.collapsed, 'data-lg="toggleCollapse"')}
    </div>
  </div>${body}`;
  }

  // webview-ui/loadingGame.ts
  function createLoadingGameController(host, vscode2) {
    let enabled = true;
    let mode = "facts";
    let active = false;
    const collapse2 = createCollapseState(false);
    let pack = { facts: [], quiz: [], insights: [] };
    let factIdx = 0;
    let quizIdx = 0;
    let insightIdx = 0;
    let selectedOpt = null;
    let score = 0;
    let answered = 0;
    let rotateTimer = null;
    let refreshing = false;
    let refreshReqId = 0;
    let pendingReqId = null;
    const stopRotate = () => {
      if (rotateTimer !== null) {
        window.clearInterval(rotateTimer);
        rotateTimer = null;
      }
    };
    const startRotate = () => {
      stopRotate();
      if (!active || !enabled || collapse2.isCollapsed() || mode !== "facts" || pack.facts.length < 2) return;
      rotateTimer = window.setInterval(() => {
        factIdx = (factIdx + 1) % pack.facts.length;
        render();
      }, 7e3);
    };
    const setMode = (next) => {
      if (mode === next) return;
      mode = next;
      vscode2.postMessage({ type: "updateSetting", key: "loadingGameMode", value: next });
      if (next === "facts") startRotate();
      else stopRotate();
      render();
    };
    const bindEvents = () => {
      host.querySelectorAll("[data-lg]").forEach((b) => {
        b.onclick = () => {
          const act = b.dataset.lg;
          const insLen = pack.insights?.length || 0;
          if (act === "modeFacts") setMode("facts");
          else if (act === "modeQuiz") setMode("interactive");
          else if (act === "modeInsights") setMode("insights");
          else if (act === "prevFact" && pack.facts.length) {
            factIdx = (factIdx - 1 + pack.facts.length) % pack.facts.length;
            render();
          } else if (act === "nextFact" && pack.facts.length) {
            factIdx = (factIdx + 1) % pack.facts.length;
            render();
          } else if (act === "prevInsight" && insLen) {
            insightIdx = (insightIdx - 1 + insLen) % insLen;
            render();
          } else if (act === "nextInsight" && insLen) {
            insightIdx = (insightIdx + 1) % insLen;
            render();
          } else if (act === "nextQuiz" && pack.quiz.length) {
            quizIdx = (quizIdx + 1) % pack.quiz.length;
            selectedOpt = null;
            render();
          } else if (act === "refresh" && !refreshing) {
            refreshing = true;
            pendingReqId = ++refreshReqId;
            render();
            vscode2.postMessage({ type: "refreshLoadingGame", mode, requestId: pendingReqId });
          } else if (act === "toggleCollapse") {
            if (collapse2.toggle()) stopRotate();
            else startRotate();
            render();
          }
        };
      });
      host.querySelectorAll("[data-opt]").forEach((b) => {
        b.onclick = () => {
          if (selectedOpt !== null || !pack.quiz.length) return;
          selectedOpt = Number(b.dataset.opt);
          answered++;
          if (selectedOpt === pack.quiz[quizIdx % pack.quiz.length].correctIndex) score++;
          render();
        };
      });
    };
    const render = () => {
      const collapsed = collapse2.isCollapsed();
      applyCollapsedState(host, collapsed);
      if (!enabled || !active || !refreshing && !pack.facts.length && !pack.quiz.length && !pack.insights?.length) {
        host.classList.add("hidden");
        stopRotate();
        return;
      }
      host.classList.remove("hidden");
      const bodyHtml = mode === "facts" ? renderFactsBody(pack, factIdx) : mode === "interactive" ? renderQuizBody(pack, quizIdx, selectedOpt) : renderInsightsBody(pack, insightIdx);
      host.innerHTML = renderLoadingGameShell({ mode, collapsed, score, answered, bodyHtml, refreshing });
      bindEvents();
    };
    return {
      applySettings: (s) => {
        if (!s) return;
        if (typeof s.enableLoadingGame === "boolean") enabled = s.enableLoadingGame;
        if (s.loadingGameMode === "facts" || s.loadingGameMode === "interactive" || s.loadingGameMode === "insights") mode = s.loadingGameMode;
        render();
        startRotate();
      },
      setPack: (next, requestId) => {
        if (!next || pendingReqId !== null && requestId !== pendingReqId) return;
        pack = next;
        refreshing = false;
        pendingReqId = null;
        factIdx = 0;
        quizIdx = 0;
        insightIdx = 0;
        selectedOpt = null;
        render();
        startRotate();
      },
      setGenerating: (isGen) => {
        active = isGen;
        if (!isGen) stopRotate();
        else startRotate();
        render();
      }
    };
  }

  // webview-ui/main.ts
  var { api: vscode, transport } = resolveClientTransport();
  attachGlobalErrorHandlers(vscode);
  var refs = getWebviewUiRefs();
  var { liveStatus, loadingGameCard, statusDot, changedFilesTray, planEditBanner, chipsRow, atMenu } = getAuxiliaryNodes();
  var loadingGame = createLoadingGameController(loadingGameCard, vscode);
  var models = [];
  var pendingSelection = null;
  var activeFileChip = null;
  var includeActiveFile = true;
  var manualFiles = [];
  var attachedImages = [];
  var workspaceFiles = [];
  var lastSentPrompt = "";
  var activePlanCardActions = null;
  var activeActionContainers = [];
  var toolCardEls = /* @__PURE__ */ new Map();
  var scrollMgr = createScrollManager(refs.chatLog, (pinned) => jumpLatestBtn?.classList.toggle("hidden", pinned));
  var jumpLatestBtn = createJumpLatestButton(refs.chatLog, liveStatus, () => scrollMgr.forceScrollToBottom());
  var mdHooks = { onInsertCode: (code) => vscode.postMessage({ type: "insertCode", code }), onRunInTerminal: (command) => vscode.postMessage({ type: "runInTerminal", command }) };
  var streamCtrl;
  var submitter;
  var promptHistory = createPromptHistory();
  var appendHooks = {
    mdHooks,
    vscode,
    canRetry: () => Boolean(lastSentPrompt) && !streamCtrl.isGenerating(),
    onRetryLast: () => {
      if (lastSentPrompt && !streamCtrl.isGenerating()) submitter.submitText(lastSentPrompt);
    },
    onReusePrompt: (t) => prefillAndFocus(t)
  };
  streamCtrl = createStreamController({ refs, liveStatus, liveTimer: $("liveTimer"), mdHooks, appendHooks, scrollToBottomIfPinned: () => scrollMgr.scrollToBottomIfPinned() });
  var supersedeActiveActions = () => {
    while (activeActionContainers.length) activeActionContainers.pop()?.remove();
    activePlanCardActions = null;
  };
  var autoResize = () => {
    refs.promptInput.style.height = "auto";
    refs.promptInput.style.height = `${Math.min(160, Math.max(38, refs.promptInput.scrollHeight))}px`;
  };
  var prefillAndFocus = (text) => {
    refs.promptInput.value = text;
    autoResize();
    refs.promptInput.focus();
  };
  var setPlanEditMode = (enabled) => {
    if (enabled) supersedeActiveActions();
    planEditBanner.classList.toggle("hidden", !enabled);
    refs.promptInput.placeholder = enabled ? "What should I add, remove, or change in this plan?" : streamCtrl.isGenerating() ? STEERING_PLACEHOLDER : DEFAULT_PLACEHOLDER;
    if (enabled) refs.promptInput.focus();
  };
  var updateChips = () => renderChips(chipsRow, { activeFileChip, includeActiveFile, manualFiles, pendingSelection, attachedImages }, vscode, () => {
    pendingSelection = null;
    updateChips();
  });
  var ac = createAutocompleteController({ atMenu, promptInput: refs.promptInput, slashCommands: SLASH_COMMANDS, onResize: autoResize, onAttachPath: (filePath) => vscode.postMessage({ type: "attachRelativePaths", paths: [filePath] }) });
  submitter = createPromptSubmitter({
    refs,
    vscode,
    ac,
    promptHistory,
    appendHooks,
    isGenerating: streamCtrl.isGenerating,
    getWorkspaceFiles: () => workspaceFiles,
    getAttachedImages: () => attachedImages,
    getPendingSelection: () => pendingSelection,
    clearPendingSelection: () => {
      pendingSelection = null;
    },
    setLastSentPrompt: (t) => {
      lastSentPrompt = t;
    },
    supersedeActiveActions,
    setPlanEditMode,
    autoResize,
    forceScrollToBottom: () => scrollMgr.forceScrollToBottom(),
    updateChips
  });
  initSettingsPanel(vscode);
  setupDragAndDrop($("dropOverlay"), (m) => vscode.postMessage(m));
  bindWebviewDomEvents({
    refs,
    statusDot,
    contextPopover: $("contextPopover"),
    vscode,
    ac,
    promptHistory,
    isGenerating: streamCtrl.isGenerating,
    getModels: () => models,
    onSendPrompt: submitter.sendPrompt,
    onSetPlanEditMode: setPlanEditMode,
    onAutoResize: autoResize,
    onPrefillAndFocus: prefillAndFocus,
    onClearChat: () => {
      supersedeActiveActions();
      toolCardEls.clear();
      renderEmptyState(refs.chatLog, prefillAndFocus);
      refs.expressProgressBar.classList.add("hidden");
      resetExpressProgress();
      setPlanEditMode(false);
      streamCtrl.resetStream();
      loadingGame.setGenerating(false);
      vscode.postMessage({ type: "clearChat" });
    }
  });
  renderEmptyState(refs.chatLog, prefillAndFocus);
  transport.onMessage((data) => handleExtensionMessage(data, {
    refs,
    toolCardEls,
    appendHooks,
    cardCtx: { chatLog: refs.chatLog, vscode, registerAction: (el2) => activeActionContainers.push(el2), setPlanEditMode, prefillAndFocus, triggerPush: () => submitter.submitText("/push"), scrollToBottomIfPinned: () => scrollMgr.scrollToBottomIfPinned() },
    onModels: (list, selectedId) => {
      models = list;
      syncSettingsPanelModels(list);
      renderModelSelector(refs, statusDot, list, selectedId);
    },
    onWorkspaceFiles: (files) => {
      workspaceFiles = files;
      ac.setWorkspaceFiles(files);
    },
    onPersonas: (p) => ac.setPersonas(p),
    onAttachments: (m) => {
      activeFileChip = m.activeFile || null;
      includeActiveFile = Boolean(m.includeActiveFile);
      manualFiles = m.manualFiles || [];
      attachedImages = m.images || [];
      updateChips();
    },
    onChangedFiles: (files) => renderChangedFilesTray(changedFilesTray, files, vscode),
    onSelection: (sel) => {
      pendingSelection = sel;
      updateChips();
    },
    onShowEmptyState: () => renderEmptyState(refs.chatLog, prefillAndFocus),
    onResetStreamState: streamCtrl.resetStream,
    onReasoningToken: streamCtrl.onReasoningToken,
    onStreamToken: streamCtrl.onStreamToken,
    onAssistantTurnEnd: streamCtrl.onAssistantTurnEnd,
    onGenerationStart: (p) => {
      streamCtrl.onGenerationStart(p);
      loadingGame.setGenerating(true);
    },
    onGenerationEnd: () => {
      streamCtrl.onGenerationEnd();
      loadingGame.setGenerating(false);
    },
    onStartTimer: streamCtrl.startTimer,
    onStopTimer: streamCtrl.stopTimer,
    isGenerating: streamCtrl.isGenerating,
    onAutoResize: autoResize,
    onForceScroll: () => scrollMgr.forceScrollToBottom(),
    onSeedPromptHistory: (items) => promptHistory.seedFromMessages(items),
    onSetActivePlanActions: (el2) => {
      activePlanCardActions?.remove();
      activePlanCardActions = el2;
    },
    onUiSettings: (s) => loadingGame.applySettings(s),
    onLoadingGamePack: (p, id) => loadingGame.setPack(p, id)
  }));
  vscode.postMessage({ type: "ready" });
})();
//# sourceMappingURL=webview.js.map
