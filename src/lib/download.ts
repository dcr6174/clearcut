/** Bytes in the q8 ONNX weights Transformers.js fetches for background removal. */
export const MODEL_BYTES = 44_315_205;

export type DownloadStats = { loaded: number; total: number; elapsedMs: number };

/** "44 MB" / "12.4 MB" — decimal megabytes, the way connection speeds are quoted. */
export function formatMB(bytes: number): string {
  const mb = Math.max(0, bytes) / 1e6;
  return mb >= 10 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
}

/** Seconds left if the speed so far holds. Null until there is enough to judge. */
export function estimateSecondsLeft({ loaded, total, elapsedMs }: DownloadStats): number | null {
  if (loaded <= 0 || total <= loaded || elapsedMs < 2000) return null;
  const bytesPerMs = loaded / elapsedMs;
  if (!Number.isFinite(bytesPerMs) || bytesPerMs <= 0) return null;
  return Math.round((total - loaded) / bytesPerMs / 1000);
}

/** A deliberately rough wait: "about 40 s", "about 2 min". */
export function formatWait(seconds: number): string {
  if (seconds < 60) return `about ${Math.max(5, Math.round(seconds / 5) * 5)} s`;
  const minutes = Math.round(seconds / 60);
  return minutes <= 1 ? 'about a minute' : `about ${minutes} min`;
}

/** Adds up the per-file progress events; the model size is the floor for the total. */
export function sumDownloads(files: Iterable<{ loaded: number; total: number }>): {
  loaded: number;
  total: number;
} {
  let loaded = 0;
  let total = 0;
  for (const file of files) {
    loaded += file.loaded;
    total += file.total;
  }
  return { loaded, total: Math.max(total, MODEL_BYTES) };
}

export function downloadMessage({ loaded, total }: DownloadStats): string {
  if (loaded <= 0 || loaded >= total * 0.999) return `Downloading model once · ${formatMB(total)}`;
  return `Downloading model once · ${formatMB(loaded)} of ${formatMB(total)}`;
}

export function downloadDetail({ loaded, total, elapsedMs }: DownloadStats): string {
  const size = `${formatMB(total)} model`;
  const eta = estimateSecondsLeft({ loaded, total, elapsedMs });
  if (eta === null) return `${size} · one-time download, usually a minute or two`;
  if (eta <= 3) return `${size} · almost done`;
  return `${size} · ${formatWait(eta)} left`;
}
