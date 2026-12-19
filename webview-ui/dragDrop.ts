import { dispatchDroppedFiles, extractUrisFromTransfer, hasDroppablePayload } from './dragDropPayload';

export function setupDragAndDrop(
  dropOverlay: HTMLElement,
  postMessage: (msg: unknown) => void
): void {
  let dragDepth = 0;

  const resetDragOverlay = () => {
    dragDepth = 0;
    dropOverlay.classList.add('hidden');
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
        await dispatchDroppedFiles(dt.files, postMessage);
      }
    },
    { capture: true }
  );
}
