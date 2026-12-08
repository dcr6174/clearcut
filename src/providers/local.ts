import type { BackgroundRemovalProvider, Progress } from '../types';
let worker: Worker | null = null;
let seq = 0;
export class LocalBackgroundRemovalProvider implements BackgroundRemovalProvider {
  async removeBackground(file: File, onProgress: (p: Progress) => void, signal?: AbortSignal) {
    worker ??= new Worker(new URL('../worker.ts', import.meta.url), { type: 'module' });
    const id = ++seq;
    const bytes = await file.arrayBuffer();
    return new Promise<Blob>((resolve, reject) => {
      const abort = () => {
        worker?.postMessage({ type: 'cancel', id });
        reject(new DOMException('Cancelled', 'AbortError'));
      };
      signal?.addEventListener('abort', abort, { once: true });
      const handler = (e: MessageEvent) => {
        if (e.data.id !== id) return;
        if (e.data.type === 'progress') onProgress(e.data.progress);
        if (e.data.type === 'result') {
          cleanup();
          resolve(new Blob([e.data.buffer], { type: 'image/png' }));
        }
        if (e.data.type === 'error') {
          cleanup();
          reject(new Error(e.data.message));
        }
      };
      const cleanup = () => {
        worker?.removeEventListener('message', handler);
        signal?.removeEventListener('abort', abort);
      };
      worker!.addEventListener('message', handler);
      worker!.postMessage({ type: 'remove', id, bytes, mime: file.type }, [bytes]);
    });
  }
}
