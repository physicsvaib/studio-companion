export function setupDragAndDrop(
  dropOverlay: HTMLElement,
  postMessage: (msg: unknown) => void
): void {
  let dragDepth = 0;

  const resetDragOverlay = () => {
    dragDepth = 0;
    dropOverlay.classList.add('hidden');
  };

  const extractUrisFromTransfer = (dt: DataTransfer | null): string[] => {
    if (!dt) return [];
    const collected: string[] = [];

    for (const mime of ['application/vnd.code.uri-list', 'text/uri-list']) {
      const raw = dt.getData(mime);
      if (raw) {
        for (const line of raw.split(/\r?\n/)) {
          const t = line.trim();
          if (t && !t.startsWith('#')) collected.push(t);
        }
      }
    }

    for (const jsonMime of ['ResourceURLs', 'codefiles']) {
      const raw = dt.getData(jsonMime);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            for (const u of parsed) {
              if (typeof u === 'string' && u.trim()) collected.push(u.trim());
            }
          }
        } catch {
          // Ignore malformed JSON
        }
      }
    }

    return Array.from(new Set(collected));
  };

  const hasDroppablePayload = (dt: DataTransfer | null): boolean => {
    if (!dt) return false;
    const types = Array.from(dt.types || []);
    return (
      types.includes('Files') ||
      types.includes('text/uri-list') ||
      types.includes('application/vnd.code.uri-list') ||
      types.includes('ResourceURLs') ||
      types.includes('codefiles')
    );
  };

  window.addEventListener(
    'dragenter',
    (e) => {
      if (!hasDroppablePayload(e.dataTransfer)) return;
      e.preventDefault();
      dragDepth++;
      dropOverlay.classList.remove('hidden');
    },
    { capture: true }
  );

  window.addEventListener(
    'dragover',
    (e) => {
      if (!hasDroppablePayload(e.dataTransfer)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      dropOverlay.classList.remove('hidden');
    },
    { capture: true }
  );

  window.addEventListener(
    'dragleave',
    () => {
      if (dragDepth <= 0) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) dropOverlay.classList.add('hidden');
    },
    { capture: true }
  );

  window.addEventListener('dragend', resetDragOverlay, { capture: true });

  window.addEventListener(
    'drop',
    async (e) => {
      const dt = e.dataTransfer;
      if (!hasDroppablePayload(dt)) return;
      e.preventDefault();
      e.stopPropagation();
      resetDragOverlay();

      const uris = extractUrisFromTransfer(dt);
      if (uris.length > 0) {
        postMessage({ type: 'attachUris', uris });
        return;
      }

      if (dt?.files && dt.files.length > 0) {
        for (const file of Array.from(dt.files)) {
          const isImage =
            file.type.startsWith('image/') ||
            /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);
          if (isImage) {
            const dataUrl = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
              reader.onerror = () => resolve('');
              reader.readAsDataURL(file);
            });
            if (dataUrl) {
              postMessage({
                type: 'attachImage',
                name: file.name || 'dropped-image.png',
                mimeType: file.type || 'image/png',
                dataUrl,
              });
            }
            continue;
          }
          try {
            const text = await file.text();
            postMessage({ type: 'attachDroppedContent', name: file.name, content: text });
          } catch {
            // Ignore binary/unreadable files
          }
        }
      }
    },
    { capture: true }
  );
}
