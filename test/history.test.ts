import { describe, expect, it } from 'vitest';
import { idsToPrune } from '../src/lib/history';

describe('idsToPrune', () => {
  const entries = Array.from({ length: 25 }, (_, i) => ({ id: `e${i}`, createdAt: 1000 + i }));
  it('keeps the newest entries and prunes the rest', () => {
    const pruned = idsToPrune(entries, 20);
    expect(pruned).toHaveLength(5);
    expect(pruned.sort()).toEqual(['e0', 'e1', 'e2', 'e3', 'e4'].sort());
  });
  it('does not depend on input order', () => {
    expect(idsToPrune([...entries].reverse(), 20).sort()).toEqual(idsToPrune(entries, 20).sort());
  });
  it('prunes nothing under the limit', () => {
    expect(idsToPrune(entries.slice(0, 3), 20)).toEqual([]);
  });
});
