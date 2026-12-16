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

  // webview-ui/emptyState.ts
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
    } catch {
    }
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
    title.textContent = "Studio Companion";
    const sub = document.createElement("div");
    sub.className = "empty-sub";
    sub.innerHTML = "Use <code>@file</code>, <code>#persona</code>, <code>/push</code>, or drop images.";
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
    langBar.append(langLabel, langSelect);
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
    langSelect.addEventListener("change", () => {
      const next = LANGUAGE_PRESETS.find((p) => p.id === langSelect.value) || LANGUAGE_PRESETS[0];
      setSavedLanguage(next.id);
      renderPills(next);
    });
    renderPills(preset);
    wrap.append(badge, title, sub, langBar, actions);
    chatLog.innerHTML = "";
    chatLog.appendChild(wrap);
  }

  // webview-ui/toolCards.ts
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
      if (opts.argsText) {
        const argsDiv = document.createElement("div");
        argsDiv.className = "tool-args";
        argsDiv.textContent = opts.argsText;
        body.appendChild(argsDiv);
      }
      if (opts.resultText) {
        const resDiv = document.createElement("div");
        resDiv.className = "tool-args";
        resDiv.textContent = opts.resultText.slice(0, 260);
        body.appendChild(resDiv);
      }
    }
    card.appendChild(body);
    return card;
  }
  function collapseOlderToolCards(chatLog) {
    const openTools = chatLog.querySelectorAll("details.tool-card[open]");
    openTools.forEach((el2) => {
      if (!el2.classList.contains("running")) {
        el2.open = false;
      }
    });
    const openThinks = chatLog.querySelectorAll("details.think-card[open]");
    openThinks.forEach((el2) => {
      el2.open = false;
    });
    const children = Array.from(chatLog.children);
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
    for (const child of children) {
      if (child instanceof HTMLDetailsElement && child.classList.contains("tool-card") && !child.classList.contains("running")) {
        run.push(child);
      } else {
        flushRun();
      }
    }
    flushRun();
  }

  // webview-ui/dragDrop.ts
  function setupDragAndDrop(dropOverlay, postMessage) {
    let dragDepth = 0;
    const resetDragOverlay = () => {
      dragDepth = 0;
      dropOverlay.classList.add("hidden");
    };
    const extractUrisFromTransfer = (dt) => {
      if (!dt) return [];
      const collected = [];
      for (const mime of ["application/vnd.code.uri-list", "text/uri-list"]) {
        const raw = dt.getData(mime);
        if (raw) {
          for (const line of raw.split(/\r?\n/)) {
            const t = line.trim();
            if (t && !t.startsWith("#")) collected.push(t);
          }
        }
      }
      for (const jsonMime of ["ResourceURLs", "codefiles"]) {
        const raw = dt.getData(jsonMime);
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              for (const u of parsed) {
                if (typeof u === "string" && u.trim()) collected.push(u.trim());
              }
            }
          } catch {
          }
        }
      }
      return Array.from(new Set(collected));
    };
    const hasDroppablePayload = (dt) => {
      if (!dt) return false;
      const types = Array.from(dt.types || []);
      return types.includes("Files") || types.includes("text/uri-list") || types.includes("application/vnd.code.uri-list") || types.includes("ResourceURLs") || types.includes("codefiles");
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
          for (const file of Array.from(dt.files)) {
            const isImage = file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);
            if (isImage) {
              const dataUrl = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
                reader.onerror = () => resolve("");
                reader.readAsDataURL(file);
              });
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
            } catch {
            }
          }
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
      const val = promptInput.value;
      const before = val.slice(0, atTokenRange.start);
      const after = val.slice(atTokenRange.end);
      let inserted = "";
      if (atMenuMode === "slash") {
        const chosen = slashMatches[idx];
        if (!chosen) return;
        inserted = chosen.cmd;
      } else if (atMenuMode === "hash") {
        const chosen = hashMatches[idx];
        if (!chosen) return;
        inserted = `#${chosen.id} `;
      } else {
        const chosen = atMatches[idx];
        if (!chosen) return;
        inserted = `@${chosen} `;
        if (!SMART_MENTIONS.includes(chosen)) onAttachPath(chosen);
      }
      promptInput.value = `${before}${inserted}${after}`;
      const nextCaret = before.length + inserted.length;
      promptInput.setSelectionRange(nextCaret, nextCaret);
      promptInput.focus();
      onResize();
      hide();
    };
    const render = () => {
      atMenu2.innerHTML = "";
      if (getActiveMenuLength() === 0) {
        atMenu2.classList.add("hidden");
        return;
      }
      const addItem = (idx, leftText, rightText) => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = `at-item${idx === atSelectedIndex ? " active" : ""}`;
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
          selectAtMatch(idx);
        });
        atMenu2.appendChild(item);
      };
      if (atMenuMode === "slash") slashMatches.forEach((sc, idx) => addItem(idx, sc.cmd.trim(), sc.description));
      else if (atMenuMode === "hash") hashMatches.forEach((p, idx) => addItem(idx, `#${p.id}`, p.description || p.name));
      else atMatches.forEach((fp, idx) => {
        const slash = fp.lastIndexOf("/");
        addItem(idx, slash >= 0 ? fp.slice(slash + 1) : fp, slash >= 0 ? fp.slice(0, slash) : void 0);
      });
      atMenu2.classList.remove("hidden");
      atMenu2.querySelector(".at-item.active")?.scrollIntoView({ block: "nearest" });
    };
    const update = () => {
      const caret = promptInput.selectionStart ?? promptInput.value.length;
      const before = promptInput.value.slice(0, caret);
      if (before.startsWith("/") && !/\s/.test(before)) {
        const query = before.slice(1).toLowerCase();
        slashMatches = slashCommands.filter((s) => s.cmd.trim().slice(1).toLowerCase().startsWith(query));
        if (!slashMatches.length) return hide();
        atMenuMode = "slash";
        atTokenRange = { start: 0, end: caret };
        atSelectedIndex = 0;
        return render();
      }
      const hashMatch = before.match(/(?:^|\s)#([^\s#]*)$/);
      if (hashMatch) {
        const q = hashMatch[1].toLowerCase();
        hashMatches = personas.filter((p) => !q || p.id.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)).slice(0, 12);
        if (!hashMatches.length) return hide();
        atMenuMode = "hash";
        atTokenRange = { start: before.lastIndexOf("#"), end: caret };
        atSelectedIndex = 0;
        return render();
      }
      const atMatch = before.match(/(?:^|\s)@([^\s@]*)$/);
      if (!atMatch) return hide();
      atMatches = matchWorkspaceFiles(workspaceFiles2, atMatch[1], 12);
      if (!atMatches.length) return hide();
      atMenuMode = "at";
      atTokenRange = { start: before.lastIndexOf("@"), end: caret };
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

  // webview-ui/changedFilesTray.ts
  var cftExpanded = true;
  function renderChangedFilesTray(tray, files, vscode2) {
    if (!files || files.length === 0) {
      tray.classList.add("hidden");
      tray.innerHTML = "";
      return;
    }
    tray.classList.remove("hidden");
    tray.innerHTML = "";
    const totalAdded = files.reduce((s, f) => s + (f.added || 0), 0);
    const totalRemoved = files.reduce((s, f) => s + (f.removed || 0), 0);
    const header = document.createElement("div");
    header.className = "cft-header";
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "cft-toggle";
    toggleBtn.title = cftExpanded ? "Collapse changed files" : "Expand changed files";
    toggleBtn.innerHTML = `<span class="cft-chevron">${cftExpanded ? "\u25BE" : "\u25B8"}</span><span>${files.length} file${files.length > 1 ? "s" : ""} changed</span><span class="diff-plus">+${totalAdded}</span><span class="diff-minus">-${totalRemoved}</span>`;
    toggleBtn.onclick = () => {
      cftExpanded = !cftExpanded;
      renderChangedFilesTray(tray, files, vscode2);
    };
    header.appendChild(toggleBtn);
    const bulkActions = document.createElement("div");
    bulkActions.className = "cft-actions";
    const acceptAllBtn = document.createElement("button");
    acceptAllBtn.type = "button";
    acceptAllBtn.className = "btn primary mini";
    acceptAllBtn.textContent = "Accept All";
    acceptAllBtn.onclick = () => vscode2.postMessage({ type: "keepAllChangedFiles" });
    const declineAllBtn = document.createElement("button");
    declineAllBtn.type = "button";
    declineAllBtn.className = "btn secondary mini";
    declineAllBtn.textContent = "Revert All";
    declineAllBtn.onclick = () => vscode2.postMessage({ type: "undoAllChangedFiles" });
    bulkActions.append(acceptAllBtn, declineAllBtn);
    header.appendChild(bulkActions);
    tray.appendChild(header);
    if (!cftExpanded) return;
    const list = document.createElement("div");
    list.className = "cft-list";
    for (const f of files) {
      const row = document.createElement("div");
      row.className = "cft-row";
      const badge = document.createElement("span");
      badge.className = `cft-badge ${f.existed ? "mod" : "new"}`;
      badge.textContent = f.existed ? "M" : "A";
      const nameBtn = document.createElement("button");
      nameBtn.type = "button";
      nameBtn.className = "cft-file-btn";
      nameBtn.textContent = f.filePath;
      nameBtn.onclick = () => vscode2.postMessage({ type: "diffChangedFile", filePath: f.filePath });
      const stats = document.createElement("span");
      stats.className = "cft-stats";
      stats.innerHTML = `<span class="diff-plus">+${f.added}</span><span class="diff-minus">-${f.removed}</span>`;
      const acceptBtn = document.createElement("button");
      acceptBtn.type = "button";
      acceptBtn.className = "btn icon-sm keep";
      acceptBtn.textContent = "\u2713";
      acceptBtn.onclick = () => vscode2.postMessage({ type: "keepChangedFile", filePath: f.filePath });
      const declineBtn = document.createElement("button");
      declineBtn.type = "button";
      declineBtn.className = "btn icon-sm undo";
      declineBtn.textContent = "\u21BA";
      declineBtn.onclick = () => vscode2.postMessage({ type: "undoChangedFile", filePath: f.filePath });
      row.append(badge, nameBtn, stats, acceptBtn, declineBtn);
      list.appendChild(row);
    }
    tray.appendChild(list);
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

  // webview-ui/markdown.ts
  function formatInline(text) {
    return escapeHtml(text).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>");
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
      if (/^[-*+]\s+/.test(trimmed)) {
        const ul = document.createElement("ul");
        while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
          const li = document.createElement("li");
          li.innerHTML = formatInline(lines[i++].trim().replace(/^[-*+]\s+/, ""));
          ul.appendChild(li);
        }
        frag.appendChild(ul);
        continue;
      }
      if (/^\d+\.\s+/.test(trimmed)) {
        const ol = document.createElement("ol");
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          const li = document.createElement("li");
          li.innerHTML = formatInline(lines[i++].trim().replace(/^\d+\.\s+/, ""));
          ol.appendChild(li);
        }
        frag.appendChild(ol);
        continue;
      }
      const paraLines = [];
      while (i < lines.length && lines[i].trim() && !isTableStart(lines, i) && !/^(#{1,4}\s+|[-*+]\s+|\d+\.\s+|>|([-*_]){3,}$)/.test(lines[i].trim())) {
        paraLines.push(lines[i++]);
      }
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
    if (msg.hitMaxSteps) {
      nextSteps.push({
        label: `\u25B6 Continue (+${msg.maxStepsLimit || 12} steps)`,
        action: () => {
          ctx.prefillAndFocus("Continue from where you stopped and finish the remaining steps.");
          document.getElementById("sendBtn")?.click();
        }
      });
    }
    nextSteps.push(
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

  // webview-ui/sessionRestore.ts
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
  function appendChatMessage(chatLog, role, text, hooks) {
    chatLog.querySelector(".empty-state")?.remove();
    const div = document.createElement("div");
    div.className = `msg ${role}`;
    if (role === "assistant") {
      renderMarkdown(div, text, hooks.mdHooks);
      if (text.trim()) attachMsgHoverActions(div, "assistant", text, hooks);
    } else if (role === "error") {
      const msgSpan = document.createElement("div");
      msgSpan.textContent = text;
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
      const logsBtn = document.createElement("button");
      logsBtn.type = "button";
      logsBtn.className = "btn mini secondary";
      logsBtn.textContent = "Open Logs";
      logsBtn.addEventListener("click", () => hooks.vscode.postMessage({ type: "openLogs" }));
      actions.appendChild(logsBtn);
      div.append(msgSpan, actions);
    } else {
      div.textContent = text;
      if (role === "user" && text.trim()) attachMsgHoverActions(div, "user", text, hooks);
    }
    chatLog.appendChild(div);
    return div;
  }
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
      } else if (item.type === "think") {
        const card = document.createElement("details");
        card.className = "think-card";
        const summary = document.createElement("summary");
        summary.textContent = "Thought process";
        const body = document.createElement("div");
        body.className = "think-body";
        body.textContent = item.text || "";
        card.append(summary, body);
        chatLog.appendChild(card);
      } else if (item.type === "tool") {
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
      } else if (item.type === "compacted" && item.compactResult) {
        renderCompactedCard(item.compactResult, chatLog);
      }
    }
    collapseOlderToolCards(chatLog);
    forceScrollToBottom();
  }

  // webview-ui/expressCards.ts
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
    const retryBtn = document.createElement("button");
    retryBtn.className = "btn primary mini";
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
    actions.append(retryBtn, skipBtn, openBtn, stopBtn);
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
    const selectedSet = /* @__PURE__ */ new Set();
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
        } else {
          selectedSet.add(opt);
          pill.classList.add("selected");
        }
      };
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
      ctx.vscode.postMessage({
        type: "doubtResponse",
        skipped,
        selected: skipped ? [] : selected,
        otherText: skipped ? "" : otherText
      });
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

  // webview-ui/toolMessageHandlers.ts
  function parseTerminalCommand(rawArgs) {
    try {
      const parsed = JSON.parse(rawArgs || "{}");
      return typeof parsed.command === "string" ? parsed.command : "";
    } catch {
      return "";
    }
  }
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
      const streamPre = document.createElement("pre");
      streamPre.className = "tool-stream-log hidden";
      body.appendChild(streamPre);
      const killBtn = document.createElement("button");
      killBtn.type = "button";
      killBtn.className = "btn secondary mini term-kill-btn";
      killBtn.textContent = "\u25A0 Stop Process";
      killBtn.onclick = () => {
        killBtn.disabled = true;
        killBtn.textContent = "Stopping...";
        cb.appendHooks.vscode.postMessage({ type: "killTerminal", callId: msg.call.id });
      };
      body.appendChild(killBtn);
    }
    if (msg.requiresApproval) {
      const actions = document.createElement("div");
      actions.className = "tool-actions";
      const approve = document.createElement("button");
      approve.className = "btn primary mini";
      approve.textContent = "\u2713 Approve";
      const reject = document.createElement("button");
      reject.className = "btn secondary mini";
      reject.textContent = "\u2715 Reject";
      approve.onclick = () => {
        actions.remove();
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
      (body || card).appendChild(actions);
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
    } else if (!msg.diff && !hasStreamed) {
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

  // webview-ui/settingsPanel.ts
  var lastSettings = {};
  var el = (id) => document.getElementById(id);
  var GRANULARITY_LABELS = { "1": "Small & Fast", "2": "Balanced", "3": "Batch" };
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
  function syncSettingsPanelModels(models2) {
    const fastVal = String(lastSettings.smallModel || "");
    populateModelSelect(el("settingDefaultModel"), models2, "(Auto / First Loaded)", String(lastSettings.defaultModel || ""));
    populateModelSelect(el("settingSmallModel"), models2, "(None / Same as Main)", fastVal);
  }
  function applyUiSettings(settings) {
    if (!settings) return;
    lastSettings = settings;
    const setVal = (id, val) => {
      const node = el(id);
      if (node && (typeof val === "string" || typeof val === "number")) node.value = String(val);
    };
    const setChk = (id, val) => {
      const chk = el(id);
      if (chk) chk.checked = Boolean(val);
    };
    setVal("settingProvider", settings.provider);
    setVal("settingBaseUrl", settings.baseUrl);
    setVal("settingDefaultModel", settings.defaultModel);
    setVal("settingSmallModel", settings.smallModel);
    setVal("settingRoutingStrategy", settings.routingStrategy);
    setVal("settingDefaultEffort", settings.defaultReasoningEffort);
    setVal("settingReasoningControl", settings.reasoningControl);
    setVal("settingTheme", settings.theme);
    setVal("settingDevelopmentGranularity", settings.developmentGranularity ?? 1);
    updateGranularityLabel(settings.developmentGranularity ?? 1);
    setVal("settingPerformanceProfile", settings.performanceProfile || "medium");
    setVal("settingDefaultContextLimit", settings.defaultContextLimit);
    setVal("settingEvalBatchSize", settings.lmstudioLoadEvalBatchSize);
    setVal("settingMaxConcurrent", settings.lmstudioLoadMaxConcurrentPredictions);
    setVal("settingGpuOffload", settings.lmstudioLoadGpuOffload ?? "");
    setVal("settingCpuThreads", settings.lmstudioLoadCpuThreads ?? "");
    setChk("settingUnifiedKvCache", settings.lmstudioLoadUnifiedKvCache);
    setChk("settingEnableInlineAutocomplete", settings.enableInlineAutocomplete);
    setVal("settingAutocompleteDebounceMs", settings.autocompleteDebounceMs ?? 350);
    setVal("settingAutocompleteMaxTokens", settings.autocompleteMaxTokens ?? 64);
    setVal("settingAutocompleteContextLines", settings.autocompleteContextLines ?? 40);
    setVal("settingMaxFileLines", settings.maxFileLines ?? 100);
    setVal("settingMaxAgentSteps", settings.maxAgentSteps);
    setVal("settingMaxToolRetries", settings.maxToolRetries);
    setVal("settingTemperature", settings.temperature);
    setVal("settingAutoCompact", settings.autoCompactThreshold);
    setVal("settingStreamBatchMs", settings.streamBatchIntervalMs);
    setVal("settingToolOutputMaxChars", settings.toolOutputMaxChars);
    setVal("settingStreamIdleTimeout", settings.streamIdleTimeoutSeconds);
    setVal("settingTerminalTimeout", settings.terminalTimeoutSeconds);
    setVal("settingRouterTimeoutMs", settings.llmRouterTimeoutMs);
    setVal("settingVerifyCommand", settings.verifyCommand);
    setChk("settingUseLlmRouter", settings.useLlmRouter);
  }
  function initSettingsPanel(vscode2) {
    const pop = el("settingsPopover");
    const btn = el("settingsBtn");
    const closeBtn = el("closeSettingsBtn");
    if (btn && pop) btn.onclick = () => pop.classList.toggle("hidden");
    if (closeBtn && pop) closeBtn.onclick = () => pop.classList.add("hidden");
    const bindSelect = (id, key) => {
      const s = el(id);
      if (s) s.onchange = () => vscode2.postMessage({ type: "updateSetting", key, value: s.value });
    };
    const bindNum = (id, key, min, max, isInt) => {
      const inp = el(id);
      if (!inp) return;
      inp.onchange = () => {
        const raw = Number(inp.value);
        if (!Number.isFinite(raw)) return;
        vscode2.postMessage({ type: "updateSetting", key, value: Math.min(max, Math.max(min, isInt ? Math.round(raw) : raw)) });
      };
    };
    const bindChk = (id, key) => {
      const chk = el(id);
      if (chk) chk.onchange = () => vscode2.postMessage({ type: "updateSetting", key, value: chk.checked });
    };
    bindSelect("settingProvider", "provider");
    bindSelect("settingDefaultModel", "defaultModel");
    bindSelect("settingSmallModel", "smallModel");
    bindSelect("settingRoutingStrategy", "routingStrategy");
    bindSelect("settingDefaultEffort", "defaultReasoningEffort");
    bindSelect("settingReasoningControl", "reasoningControl");
    bindSelect("settingTheme", "theme");
    bindSelect("settingPerformanceProfile", "performanceProfile");
    bindNum("settingDefaultContextLimit", "defaultContextLimit", 512, 131072, true);
    bindNum("settingEvalBatchSize", "lmstudioLoadEvalBatchSize", 1, 4096, true);
    bindNum("settingMaxConcurrent", "lmstudioLoadMaxConcurrentPredictions", 1, 16, true);
    bindNum("settingGpuOffload", "lmstudioLoadGpuOffload", 0, 1, false);
    bindNum("settingCpuThreads", "lmstudioLoadCpuThreads", 0, 128, true);
    bindNum("settingAutocompleteDebounceMs", "autocompleteDebounceMs", 50, 2e3, true);
    bindNum("settingAutocompleteMaxTokens", "autocompleteMaxTokens", 16, 256, true);
    bindNum("settingAutocompleteContextLines", "autocompleteContextLines", 10, 150, true);
    bindNum("settingMaxFileLines", "maxFileLines", 20, 2e3, true);
    bindNum("settingMaxAgentSteps", "maxAgentSteps", 1, 200, true);
    bindNum("settingMaxToolRetries", "maxToolRetries", 1, 10, true);
    bindNum("settingTemperature", "temperature", 0, 2, false);
    bindNum("settingAutoCompact", "autoCompactThreshold", 0.3, 0.95, false);
    bindNum("settingStreamBatchMs", "streamBatchIntervalMs", 0, 250, true);
    bindNum("settingToolOutputMaxChars", "toolOutputMaxChars", 500, 2e4, true);
    bindNum("settingStreamIdleTimeout", "streamIdleTimeoutSeconds", 15, 1800, true);
    bindNum("settingTerminalTimeout", "terminalTimeoutSeconds", 5, 600, true);
    bindNum("settingRouterTimeoutMs", "llmRouterTimeoutMs", 500, 3e4, true);
    bindChk("settingUnifiedKvCache", "lmstudioLoadUnifiedKvCache");
    bindChk("settingEnableInlineAutocomplete", "enableInlineAutocomplete");
    bindChk("settingUseLlmRouter", "useLlmRouter");
    const gran = el("settingDevelopmentGranularity");
    if (gran) {
      gran.oninput = () => updateGranularityLabel(gran.value);
      gran.onchange = () => vscode2.postMessage({ type: "updateSetting", key: "developmentGranularity", value: Math.min(3, Math.max(1, Math.round(Number(gran.value) || 1))) });
    }
    const urlInput = el("settingBaseUrl");
    if (urlInput) urlInput.onchange = () => vscode2.postMessage({ type: "updateSetting", key: "baseUrl", value: urlInput.value.trim() || "http://localhost:1234" });
    const verifyInput = el("settingVerifyCommand");
    if (verifyInput) verifyInput.onchange = () => vscode2.postMessage({ type: "updateSetting", key: "verifyCommand", value: verifyInput.value.trim() });
  }

  // webview-ui/webviewHandlers.ts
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
  function handleExtensionMessage(msg, cb) {
    const { refs: refs2 } = cb;
    switch (msg.type) {
      case "initMode":
        if ([...refs2.modeSelect.options].some((o) => o.value === msg.mode)) refs2.modeSelect.value = msg.mode;
        else refs2.modeSelect.value = "manual";
        if (msg.methodology) refs2.methodologySelect.value = msg.methodology;
        break;
      case "pipelines":
        updateCustomPipelineOptions(refs2.modeSelect, Array.isArray(msg.pipelines) ? msg.pipelines : []);
        break;
      case "restoreSession": {
        const sess = msg.session;
        if (!sess) break;
        if (sess.mode && [...refs2.modeSelect.options].some((o) => o.value === sess.mode)) refs2.modeSelect.value = sess.mode;
        if (sess.methodology) refs2.methodologySelect.value = sess.methodology;
        cb.onResetStreamState();
        cb.toolCardEls.clear();
        const msgs = Array.isArray(sess.uiMessages) ? sess.uiMessages : [];
        cb.onSeedPromptHistory?.(msgs);
        restoreSessionMessages(refs2.chatLog, msgs, cb.appendHooks, cb.onShowEmptyState, cb.onForceScroll);
        break;
      }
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
        break;
      case "micState":
        applyMicState(msg, refs2.micBtn);
        break;
      case "sttTranscript": {
        const t = String(msg.text || "").trim();
        if (t) {
          refs2.promptInput.value = refs2.promptInput.value ? `${refs2.promptInput.value.trimEnd()} ${t}` : t;
          cb.onAutoResize();
          refs2.promptInput.focus();
        }
        break;
      }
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
      case "expressProgress": {
        refs2.expressProgressBar.classList.remove("hidden");
        const idx = Number(msg.taskIndex || 0) + 1;
        const total = Math.max(1, Number(msg.totalTasks || 1));
        refs2.epbLabel.textContent = `Task ${idx}/${total}: ${msg.title}`;
        refs2.epbAttempt.textContent = `Attempt ${msg.attempt}/3`;
        refs2.epbFill.style.width = `${Math.round(idx / total * 100)}%`;
        const banner = document.createElement("div");
        banner.className = "express-progress";
        banner.textContent = `Task ${idx}/${total} (Attempt ${msg.attempt}/3) \xB7 ${msg.title}`;
        refs2.chatLog.appendChild(banner);
        cb.cardCtx.scrollToBottomIfPinned();
        break;
      }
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
      case "attentionAlert": {
        const b = document.getElementById("attentionBanner");
        const t = document.getElementById("attentionText");
        const j = document.getElementById("attentionJumpBtn");
        const d = document.getElementById("attentionDismissBtn");
        if (b && t) {
          t.textContent = String(msg.message || "Action needed");
          b.classList.toggle("warn", msg.level === "warn" || Boolean(msg.needsAction));
          b.classList.remove("hidden");
          if (j) j.onclick = () => {
            cb.onForceScroll();
            b.classList.add("hidden");
          };
          if (d) d.onclick = () => b.classList.add("hidden");
        }
        break;
      }
      case "clearAttention":
        document.getElementById("attentionBanner")?.classList.add("hidden");
        break;
      case "info":
        appendChatMessage(refs2.chatLog, "info", msg.message, cb.appendHooks);
        cb.cardCtx.scrollToBottomIfPinned();
        break;
      case "error":
        appendChatMessage(refs2.chatLog, "error", msg.message, cb.appendHooks);
        cb.cardCtx.scrollToBottomIfPinned();
        break;
    }
  }

  // webview-ui/streamState.ts
  var SEND_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 1.5l13 6.5-13 6.5 2-5.5 6-1-6-1-2-5.5z"/></svg>';
  var STOP_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5"/></svg>';
  function createStreamController(opts) {
    const { refs: refs2, liveStatus: liveStatus2, liveTimer, mdHooks: mdHooks2, appendHooks: appendHooks2, scrollToBottomIfPinned } = opts;
    let generating = false;
    let timerInterval = null;
    let generationStartedAt = 0;
    let firstTokenAt = 0;
    let lastTokenAt = 0;
    let streamChunks = 0;
    let streamChars = 0;
    const recordToken = (delta) => {
      const now = Date.now();
      if (!firstTokenAt) firstTokenAt = now;
      lastTokenAt = now;
      streamChunks++;
      streamChars += delta.length;
    };
    let currentThinkEl = null;
    let currentThinkBody = null;
    let pendingThinkText = "";
    let currentAssistantEl = null;
    let currentAssistantRaw = "";
    let renderTimerId = null;
    let mdState = { committedLen: 0, committedHost: null, tailHost: null };
    const flushThinkText = () => {
      if (pendingThinkText && currentThinkBody) {
        currentThinkBody.appendChild(document.createTextNode(pendingThinkText));
        pendingThinkText = "";
      }
    };
    const flushRender = () => {
      renderTimerId = null;
      flushThinkText();
      if (currentAssistantEl && currentAssistantRaw) {
        renderMarkdownIncremental(currentAssistantEl, currentAssistantRaw, mdHooks2, mdState);
      }
      scrollToBottomIfPinned();
    };
    const scheduleFlush = () => {
      if (renderTimerId === null) {
        const tailLen = currentAssistantRaw.length - mdState.committedLen;
        const delay = tailLen > 4e3 ? 80 : 16;
        renderTimerId = window.setTimeout(flushRender, delay);
      }
    };
    const startTimer = (phase = "WORKING") => {
      generationStartedAt = Date.now();
      refs2.livePhase.textContent = phase;
      liveStatus2.classList.remove("hidden");
      if (timerInterval !== null) clearInterval(timerInterval);
      timerInterval = window.setInterval(() => {
        const elapsed = (Date.now() - generationStartedAt) / 1e3;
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
      currentThinkEl = null;
      currentThinkBody = null;
      pendingThinkText = "";
      currentAssistantEl = null;
      currentAssistantRaw = "";
      firstTokenAt = 0;
      lastTokenAt = 0;
      streamChunks = 0;
      streamChars = 0;
      mdState = { committedLen: 0, committedHost: null, tailHost: null };
    };
    return {
      isGenerating: () => generating,
      startTimer,
      stopTimer,
      resetStream,
      onReasoningToken: (delta) => {
        recordToken(delta);
        refs2.livePhase.textContent = "THINKING";
        if (!currentThinkEl) {
          currentThinkEl = document.createElement("details");
          currentThinkEl.className = "think-card";
          currentThinkEl.innerHTML = '<summary>Thought process (click to expand)</summary><div class="think-body"></div>';
          currentThinkBody = currentThinkEl.querySelector(".think-body");
          refs2.chatLog.appendChild(currentThinkEl);
        }
        pendingThinkText += delta;
        scheduleFlush();
      },
      onStreamToken: (delta) => {
        recordToken(delta);
        if (currentThinkEl) {
          flushThinkText();
          currentThinkEl.open = false;
          currentThinkEl = null;
          currentThinkBody = null;
        }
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
        if (currentThinkEl) currentThinkEl.open = false;
        resetStream();
      },
      onGenerationStart: (phase) => {
        generating = true;
        refs2.sendBtn.innerHTML = STOP_ICON;
        refs2.sendBtn.title = "Stop generation";
        refs2.promptInput.placeholder = STEERING_PLACEHOLDER;
        resetStream();
        refs2.liveStatusText.textContent = "Connecting to LM Studio...";
        startTimer(phase || "WORKING");
      },
      onGenerationEnd: () => {
        if (renderTimerId !== null) {
          window.clearTimeout(renderTimerId);
          renderTimerId = null;
        }
        flushRender();
        generating = false;
        refs2.sendBtn.innerHTML = SEND_ICON;
        refs2.sendBtn.title = "Send message";
        refs2.promptInput.placeholder = DEFAULT_PLACEHOLDER;
        stopTimer();
        refs2.expressProgressBar.classList.add("hidden");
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
    btn("editContextLimitBtn").onclick = () => {
      contextPopover.classList.add("hidden");
      vscode2.postMessage({ type: "openContextConfig" });
    };
    refs2.compactNowBtn.onclick = () => {
      contextPopover.classList.add("hidden");
      vscode2.postMessage({ type: "compactNow" });
    };
    refs2.micBtn.onclick = () => vscode2.postMessage({ type: "toggleMic" });
    refs2.sendBtn.onclick = () => opts.onSendPrompt(false);
    refs2.modeSelect.onchange = () => vscode2.postMessage({ type: "setMode", mode: refs2.modeSelect.value });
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
    const queue = [];
    const listeners = /* @__PURE__ */ new Set();
    const connect = () => {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        while (queue.length > 0) ws?.send(queue.shift());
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
        else queue.push(payload);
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

  // webview-ui/main.ts
  var { api: vscode, transport } = resolveClientTransport();
  window.addEventListener("error", (ev) => {
    vscode.postMessage({ type: "webviewError", message: ev.message || "Uncaught webview error", stack: ev.error?.stack });
  });
  window.addEventListener("unhandledrejection", (ev) => {
    const r = ev.reason;
    vscode.postMessage({ type: "webviewError", message: r instanceof Error ? r.message : String(r || "Unhandled rejection"), stack: r instanceof Error ? r.stack : void 0 });
  });
  var $ = (id) => document.getElementById(id);
  var refs = {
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
    sendBtn: $("sendBtn"),
    promptInput: $("promptInput"),
    contextMeterBtn: $("contextMeterBtn"),
    meterFill: $("meterFill"),
    meterLabel: $("meterLabel"),
    contextBreakdown: $("contextBreakdown"),
    compactNowBtn: $("compactNowBtn")
  };
  var liveStatus = $("liveStatus");
  var statusDot = $("statusDot");
  var changedFilesTray = $("changedFilesTray");
  var planEditBanner = $("planEditBanner");
  var chipsRow = $("chipsRow");
  var atMenu = $("atMenu");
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
  var jumpLatestBtn = document.createElement("button");
  jumpLatestBtn.type = "button";
  jumpLatestBtn.className = "jump-latest-btn hidden";
  jumpLatestBtn.textContent = "\u2193 Jump to latest";
  refs.chatLog.parentElement?.insertBefore(jumpLatestBtn, liveStatus);
  var scrollMgr = createScrollManager(refs.chatLog, (pinned) => jumpLatestBtn.classList.toggle("hidden", pinned));
  jumpLatestBtn.addEventListener("click", () => scrollMgr.forceScrollToBottom());
  var mdHooks = {
    onInsertCode: (code) => vscode.postMessage({ type: "insertCode", code }),
    onRunInTerminal: (command) => vscode.postMessage({ type: "runInTerminal", command })
  };
  var streamCtrl;
  var promptHistory = createPromptHistory();
  var appendHooks = {
    mdHooks,
    vscode,
    canRetry: () => Boolean(lastSentPrompt) && !streamCtrl.isGenerating(),
    onRetryLast: () => {
      if (lastSentPrompt && !streamCtrl.isGenerating()) submitText(lastSentPrompt);
    },
    onReusePrompt: (t) => prefillAndFocus(t)
  };
  streamCtrl = createStreamController({
    refs,
    liveStatus,
    liveTimer: $("liveTimer"),
    mdHooks,
    appendHooks,
    scrollToBottomIfPinned: () => scrollMgr.scrollToBottomIfPinned()
  });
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
  var ac = createAutocompleteController({
    atMenu,
    promptInput: refs.promptInput,
    slashCommands: SLASH_COMMANDS,
    onResize: autoResize,
    onAttachPath: (filePath) => vscode.postMessage({ type: "attachRelativePaths", paths: [filePath] })
  });
  function submitText(text) {
    supersedeActiveActions();
    collapseOlderToolCards(refs.chatLog);
    ac.hide();
    lastSentPrompt = text;
    promptHistory.push(text);
    setPlanEditMode(false);
    appendChatMessage(refs.chatLog, "user", text, appendHooks);
    scrollMgr.forceScrollToBottom();
    vscode.postMessage({ type: "sendMessage", modelId: refs.modelSelect.value, mode: refs.modeSelect.value, methodology: refs.methodologySelect.value, text, attachment: pendingSelection });
    pendingSelection = null;
    updateChips();
  }
  function sendPrompt(fromEnter = false) {
    const raw = refs.promptInput.value.trim();
    if (streamCtrl.isGenerating()) {
      if (fromEnter && raw) {
        appendChatMessage(refs.chatLog, "user", `[Steering] ${raw}`, appendHooks);
        refs.promptInput.value = "";
        autoResize();
        scrollMgr.forceScrollToBottom();
        vscode.postMessage({ type: "steerMessage", text: raw });
      } else vscode.postMessage({ type: "stopGeneration" });
      return;
    }
    if (!raw && attachedImages.length === 0) return;
    const text = raw || "Describe or analyze the attached image(s).";
    const atPaths = Array.from(new Set([...text.matchAll(/(?:^|\s)@([^\s@]+)/g)].map((m) => workspaceFiles.find((f) => f.toLowerCase() === m[1].toLowerCase())).filter((x) => Boolean(x))));
    if (atPaths.length) vscode.postMessage({ type: "attachRelativePaths", paths: atPaths });
    refs.promptInput.value = "";
    autoResize();
    submitText(text);
  }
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
    onSendPrompt: sendPrompt,
    onSetPlanEditMode: setPlanEditMode,
    onAutoResize: autoResize,
    onPrefillAndFocus: prefillAndFocus,
    onClearChat: () => {
      supersedeActiveActions();
      toolCardEls.clear();
      renderEmptyState(refs.chatLog, prefillAndFocus);
      refs.expressProgressBar.classList.add("hidden");
      setPlanEditMode(false);
      streamCtrl.resetStream();
      vscode.postMessage({ type: "clearChat" });
    }
  });
  renderEmptyState(refs.chatLog, prefillAndFocus);
  transport.onMessage((data) => handleExtensionMessage(data, {
    refs,
    toolCardEls,
    appendHooks,
    cardCtx: {
      chatLog: refs.chatLog,
      vscode,
      registerAction: (el2) => activeActionContainers.push(el2),
      setPlanEditMode,
      prefillAndFocus,
      triggerPush: () => submitText("/push"),
      scrollToBottomIfPinned: () => scrollMgr.scrollToBottomIfPinned()
    },
    onModels: (list, selectedId) => {
      models = list;
      syncSettingsPanelModels(list);
      refs.modelSelect.replaceChildren(...list.length ? list.map((m) => {
        const o = document.createElement("option");
        o.value = m.id;
        o.textContent = m.id;
        return o;
      }) : [Object.assign(document.createElement("option"), { value: "", textContent: "No models found" })]);
      if (selectedId && list.some((m) => m.id === selectedId)) refs.modelSelect.value = selectedId;
      const sel = list.find((m) => m.id === refs.modelSelect.value);
      statusDot.className = `dot ${sel?.state === "loaded" ? "loaded" : "unloaded"}`;
      refs.loadBtn.textContent = sel?.state === "loaded" ? "Unload" : "Load";
      refs.loadBtn.disabled = !sel;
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
    onGenerationStart: streamCtrl.onGenerationStart,
    onGenerationEnd: streamCtrl.onGenerationEnd,
    onStartTimer: streamCtrl.startTimer,
    onStopTimer: streamCtrl.stopTimer,
    isGenerating: streamCtrl.isGenerating,
    onAutoResize: autoResize,
    onForceScroll: () => scrollMgr.forceScrollToBottom(),
    onSeedPromptHistory: (items) => promptHistory.seedFromMessages(items),
    onSetActivePlanActions: (el2) => {
      activePlanCardActions?.remove();
      activePlanCardActions = el2;
    }
  }));
  vscode.postMessage({ type: "ready" });
})();
//# sourceMappingURL=webview.js.map
