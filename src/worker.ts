/// <reference lib="webworker" />
import { pipeline, env, RawImage } from '@huggingface/transformers';
import { MODEL_BYTES, downloadDetail, downloadMessage, formatMB } from './lib/download';
env.allowLocalModels = false;
env.useBrowserCache = true;
let remover: any;
const cancelled = new Set<number>();
// Progress events arrive per file, so the download is summed across all of them.
const downloads = new Map<string, { loaded: number; total: number }>();
let downloadStart = 0;
function trackDownload(event: any) {
  if (!downloadStart) downloadStart = Date.now();
  if (event?.file) {
    const file = downloads.get(event.file) ?? { loaded: 0, total: 0 };
    if (typeof event.loaded === 'number') file.loaded = event.loaded;
    if (typeof event.total === 'number' && event.total > 0) file.total = event.total;
    downloads.set(event.file, file);
  }
  let loaded = 0;
  let total = 0;
  downloads.forEach((file) => {
    loaded += file.loaded;
    total += file.total;
  });
  return { loaded, total: total || MODEL_BYTES, elapsedMs: Date.now() - downloadStart };
}
self.onmessage = async (e: MessageEvent) => {
  const { id, type } = e.data;
  if (type === 'cancel') {
    cancelled.add(id);
    return;
  }
  try {
    postMessage({
      id,
      type: 'progress',
      progress: {
        status: 'loading',
        progress: 4,
        message: `Downloading model once · ${formatMB(MODEL_BYTES)}`,
        detail: `${formatMB(MODEL_BYTES)} model · one-time download, then it runs on your device`,
      },
    });
    if (!remover) {
      try {
        remover = await pipeline('background-removal', 'onnx-community/ormbg-ONNX', {
          dtype: 'q8',
          progress_callback: (x: any) => {
            const stats = trackDownload(x);
            postMessage({
              id,
              type: 'progress',
              progress: {
                status: 'loading',
                progress: Math.round(x.progress ?? 12),
                message: x.status === 'progress' ? downloadMessage(stats) : 'Loading model',
                detail: downloadDetail(stats),
              },
            });
          },
        });
      } catch {
        remover = await pipeline('background-removal', 'onnx-community/ormbg-ONNX', {
          dtype: 'q8',
        });
      }
    }
    if (cancelled.has(id)) throw new DOMException('Cancelled', 'AbortError');
    postMessage({
      id,
      type: 'progress',
      progress: {
        status: 'processing',
        progress: 76,
        message: 'Separating subject',
        detail: 'Running on your device',
      },
    });
    const url = URL.createObjectURL(new Blob([e.data.bytes], { type: e.data.mime }));
    const image = await RawImage.fromURL(url);
    URL.revokeObjectURL(url);
    const out = await remover([image]);
    const cutout = Array.isArray(out) ? out[0] : out;
    const canvas = new OffscreenCanvas(cutout.width, cutout.height);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(cutout.toCanvas(), 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    const buffer = await blob.arrayBuffer();
    postMessage({ id, type: 'result', buffer }, [buffer]);
  } catch (err: any) {
    postMessage({ id, type: 'error', message: err?.message || 'Processing failed' });
  } finally {
    cancelled.delete(id);
  }
};
