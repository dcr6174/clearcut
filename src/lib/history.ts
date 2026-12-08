import { openDB } from 'idb';

export const HISTORY_LIMIT = 20;

export interface HistoryEntry {
  id: string;
  name: string;
  /** The cutout itself. Object URLs die with the tab, so the Blob is stored instead. */
  result: Blob;
  createdAt: number;
}

const db = () =>
  openDB('clearcut', 2, {
    upgrade(d, oldVersion, _newVersion, tx) {
      if (oldVersion < 1) d.createObjectStore('history', { keyPath: 'id' });
      // v1 stored blob: URLs that were dead after a reload; drop them.
      if (oldVersion === 1) void tx.objectStore('history').clear();
    },
  });

/** Ids that fall outside the newest `limit` entries. */
export function idsToPrune(
  entries: Pick<HistoryEntry, 'id' | 'createdAt'>[],
  limit = HISTORY_LIMIT,
): string[] {
  return [...entries]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(limit)
    .map((e) => e.id);
}

export async function saveHistory(entry: { name: string; result: Blob }): Promise<void> {
  const d = await db();
  await d.put('history', { ...entry, id: crypto.randomUUID(), createdAt: Date.now() });
  const all = (await d.getAll('history')) as HistoryEntry[];
  const stale = idsToPrune(all);
  if (stale.length) {
    const tx = d.transaction('history', 'readwrite');
    await Promise.all([...stale.map((id) => tx.store.delete(id)), tx.done]);
  }
}

export async function clearHistory(): Promise<void> {
  await (await db()).clear('history');
}
