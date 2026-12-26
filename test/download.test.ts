import { describe, expect, it } from 'vitest';
import {
  MODEL_BYTES,
  downloadDetail,
  downloadMessage,
  estimateSecondsLeft,
  formatMB,
  formatWait,
  sumDownloads,
} from '../src/lib/download';

describe('formatMB', () => {
  it('shows the model size in whole megabytes', () => {
    expect(formatMB(MODEL_BYTES)).toBe('44 MB');
  });
  it('keeps one decimal for small amounts', () => {
    expect(formatMB(1_240_000)).toBe('1.2 MB');
    expect(formatMB(0)).toBe('0.0 MB');
  });
});

describe('estimateSecondsLeft', () => {
  it('scales the remaining bytes by the speed so far', () => {
    // 10 MB in 20 s -> 1 MB every 2 s -> 34 MB left -> 68 s
    expect(estimateSecondsLeft({ loaded: 10e6, total: 44e6, elapsedMs: 20_000 })).toBe(68);
  });
  it('stays quiet until there is enough evidence', () => {
    expect(estimateSecondsLeft({ loaded: 0, total: MODEL_BYTES, elapsedMs: 5000 })).toBeNull();
    expect(estimateSecondsLeft({ loaded: 1e6, total: MODEL_BYTES, elapsedMs: 500 })).toBeNull();
  });
  it('has nothing left to estimate once complete', () => {
    expect(estimateSecondsLeft({ loaded: MODEL_BYTES, total: MODEL_BYTES, elapsedMs: 30_000 })).toBeNull();
  });
});

describe('formatWait', () => {
  it('rounds to a friendly rough figure', () => {
    expect(formatWait(42)).toBe('about 40 s');
    expect(formatWait(1)).toBe('about 5 s');
    expect(formatWait(65)).toBe('about a minute');
    expect(formatWait(150)).toBe('about 3 min');
  });
});

describe('download copy', () => {
  it('shows the total size before any bytes arrive', () => {
    const stats = { loaded: 0, total: MODEL_BYTES, elapsedMs: 0 };
    expect(downloadMessage(stats)).toBe('Downloading model once · 44 MB');
    expect(downloadDetail(stats)).toMatch(/44 MB model/);
    expect(downloadDetail(stats)).toMatch(/one-time download, usually a minute or two/);
  });
  it('shows progress and an estimate while it runs', () => {
    const stats = { loaded: 20e6, total: MODEL_BYTES, elapsedMs: 20_000 };
    expect(downloadMessage(stats)).toBe('Downloading model once · 20 MB of 44 MB');
    expect(downloadDetail(stats)).toBe('44 MB model · about 25 s left');
  });
});

describe('sumDownloads', () => {
  it('never reports less than the model size while only a config file is known', () => {
    expect(sumDownloads([{ loaded: 0, total: 27 }])).toEqual({ loaded: 0, total: MODEL_BYTES });
  });
  it('adds every file once they are known', () => {
    expect(
      sumDownloads([
        { loaded: 20e6, total: MODEL_BYTES },
        { loaded: 27, total: 27 },
      ]),
    ).toEqual({ loaded: 20e6 + 27, total: MODEL_BYTES + 27 });
  });
});
