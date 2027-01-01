import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../db/db';
import { downloadBackup, findUnprotected, snoozeProtection } from './protection';

vi.mock('./exporter', () => ({
  exportJSON: async () => ({ filename: 'r.json', content: '{}' }),
  download: () => {},
}));

const DAY = 86_400_000;
const NOW = Date.now();
const ago = (days: number) => new Date(NOW - days * DAY).toISOString();

const note = (id: string, days: number, extra = {}) =>
  db.notes.put({
    id, bookId: 'b', type: 'idea', content: id, tags: [],
    createdAt: ago(days), updatedAt: ago(days), ...extra,
  });
const pushed = (days: number) =>
  db.meta.put({ key: 'sync', lastPulledAt: ago(days), lastPushedAt: ago(days), userId: 'ana' });

describe('notas sin proteger', () => {
  beforeEach(async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    await Promise.all([db.books.clear(), db.notes.clear(), db.pendings.clear(), db.meta.clear()]);
  });

  it('no molesta sin datos ni a quien empezó hoy', async () => {
    expect(await findUnprotected(NOW)).toBeNull();
    await note('a', 0.5);
    expect(await findUnprotected(NOW)).toBeNull();
  });

  it('avisa si solo están en este dispositivo, sin contar lo borrado', async () => {
    await note('a', 3);
    await note('b', 0.1);
    await note('c', 3, { deletedAt: ago(2) });
    expect(await findUnprotected(NOW)).toEqual({ notes: 2, books: 0 });
  });

  it('no avisa si ya se sincronizaron, y vuelve si la sincronización se detiene', async () => {
    await note('a', 9);
    await pushed(5);
    expect(await findUnprotected(NOW)).toBeNull();
    await note('b', 3);
    expect(await findUnprotected(NOW)).toEqual({ notes: 1, books: 0 });
  });

  it('un respaldo da dos semanas antes de volver a pedirlo', async () => {
    await note('a', 9);
    await downloadBackup();
    expect(await findUnprotected(NOW)).toBeNull();
    await note('b', -1);
    expect(await findUnprotected(NOW + 10 * DAY)).toBeNull();
    expect(await findUnprotected(NOW + 16 * DAY)).toEqual({ notes: 1, books: 0 });
  });

  it('"ahora no" lo calla una semana', async () => {
    await note('a', 9);
    snoozeProtection(NOW);
    expect(await findUnprotected(NOW + 6 * DAY)).toBeNull();
    expect(await findUnprotected(NOW + 8 * DAY)).not.toBeNull();
  });
});
