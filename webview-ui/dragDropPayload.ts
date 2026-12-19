export function hasDroppablePayload(dt: DataTransfer | null): boolean {
  if (!dt) return false;
  const types = Array.from(dt.types || []);
  return (
    types.includes('Files') ||
    types.includes('text/uri-list') ||
    types.includes('application/vnd.code.uri-list') ||
    types.includes('ResourceURLs') ||
    types.includes('codefiles')
  );
}

export function extractUrisFromTransfer(dt: DataTransfer | null): string[] {
  if (!dt) return [];
  const collected: string[] = [];

  for (const mime of ['application/vnd.code.uri-list', 'text/uri-list']) {
    const raw = dt.getData(mime);
    if (!raw) continue;
    for (const line of raw.split(/\r?\n/)) {
      const t = line.trim();
      if (t && !t.startsWith('#')) collected.push(t);
    }
  }

  for (const jsonMime of ['ResourceURLs', 'codefiles']) {
    const raw = dt.getData(jsonMime);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const u of parsed) {
          if (typeof u === 'string' && u.trim()) collected.push(u.trim());
        }
      }
    } catch (err) {
      console.warn('[dragDrop] malformed JSON payload:', err);
    }
  }

  return Array.from(new Set(collected));
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export async function dispatchDroppedFiles(files: FileList, postMessage: (msg: unknown) => void): Promise<void> {
  for (const file of Array.from(files)) {
    const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);
    if (isImage) {
      const dataUrl = await readFileAsDataUrl(file);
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
    } catch (err) {
      console.warn('[dragDrop] unreadable file:', err);
    }
  }
}
