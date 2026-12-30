import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown> & { id: string };

/** Servidor mínimo: guarda filas, sella synced_at por lote y responde como PostgREST. */
const server = vi.hoisted(() => ({
  userId: 'ana',
  tables: {} as Record<string, Map<string, Row>>,
  tick: 0,
}));

vi.mock('./supabase', () => {
  const stamp = () => new Date(Date.UTC(2026, 0, 1) + server.tick++ * 3_600_000).toISOString();
  const from = (name: string) => {
    const table = (server.tables[name] ??= new Map());
    let keep: (r: Row) => boolean = () => true;
    const query = {
      select: () => query,
      gt: (_c: string, v: string) => {
        keep = r => String(r.synced_at) > v;
        return query;
      },
      or: (expr: string) => {
        const [, at, , id] = expr.match(/gt\."(.+?)",and\(synced_at\.eq\."(.+?)",id\.gt\."(.+?)"\)/)!;
        keep = r => String(r.synced_at) > at || (r.synced_at === at && r.id > id);
        return query;
      },
      order: () => query,
      limit: async (n: number) => ({
        data: [...table.values()]
          .filter(keep)
          .sort((a, b) => `${a.synced_at}${a.id}`.localeCompare(`${b.synced_at}${b.id}`))
          .slice(0, n),
        error: null,
      }),
      upsert: async (rows: Row[]) => {
        const synced_at = stamp();
        for (const r of rows) table.set(r.id, { ...r, synced_at });
        return { error: null };
      },
    };
    return query;
  };
  return { supabase: { from, auth: { getUser: async () => ({ data: { user: { id: server.userId } } }) } } };
});

import { db } from '../db/db';
import { AccountMismatchError, clearLocalData, syncNow } from './sync';
import { exportJSON, importJSON } from './exporter';

const T1 = '2026-01-01T00:00:00.000Z';
const T2 = '2026-02-01T00:00:00.000Z';
const note = (id: string, content = 'x', updatedAt = T1) => ({
  id, content, updatedAt, createdAt: T1, bookId: 'b', type: 'idea' as const, tags: [],
});
const remote = (id: string) => server.tables.notes?.get(id);

beforeEach(async () => {
  server.userId = 'ana';
  server.tables = {};
  server.tick = 0;
  await clearLocalData();
});

describe('sincronización', () => {
  it('un dispositivo nuevo baja todas las notas aunque los lotes no cuadren con la página', async () => {
    await db.notes.bulkAdd(Array.from({ length: 1350 }, (_, i) => note(String(i).padStart(5, '0'))));
    await syncNow();
    await clearLocalData();
    expect(await syncNow()).toEqual({ pushed: 0, pulled: 1350 });
    expect(await db.notes.count()).toBe(1350);
  });

  it('recupera las notas que se saltó la versión anterior', async () => {
    await db.notes.bulkAdd([note('a'), note('b')]);
    await syncNow();
    await clearLocalData();
    await db.meta.put({ key: 'sync', lastPulledAt: '2027-01-01T00:00:00.000Z', lastPushedAt: T2 });
    await syncNow();
    expect(await db.notes.count()).toBe(2);
  });

  it('una edición vieja sin subir no pisa una más nueva de otro dispositivo', async () => {
    await db.notes.add(note('a', 'nueva', T2));
    await syncNow();
    await clearLocalData();
    await db.notes.add(note('a', 'vieja', T1));
    await syncNow();
    expect((await db.notes.get('a'))?.content).toBe('nueva');
    expect(remote('a')?.content).toBe('nueva');
  });

  it('se niega a mezclar cuentas y no toca nada', async () => {
    await db.notes.add(note('a'));
    await syncNow();
    server.userId = 'beto';
    await expect(syncNow()).rejects.toBeInstanceOf(AccountMismatchError);
    expect(await db.notes.count()).toBe(1);
  });
});

describe('importar respaldo', () => {
  const backup = (notes: unknown[]) => JSON.stringify({ app: 'margen', version: 2, books: [], notes });

  it('sube lo importado aunque tenga fechas viejas', async () => {
    await syncNow();
    await importJSON(backup([note('a')]));
    await syncNow();
    expect(remote('a')).toBeDefined();
  });

  it('recupera lo borrado, también en la nube', async () => {
    await db.notes.add(note('a'));
    const { content } = await exportJSON();
    await db.notes.update('a', { deletedAt: T2, updatedAt: T2 });
    await syncNow();
    await importJSON(content);
    await syncNow();
    expect((await db.notes.get('a'))?.deletedAt).toBeUndefined();
    expect(remote('a')?.deleted_at ?? null).toBeNull();
  });

  it('conserva la edición más reciente y nunca borra algo vivo', async () => {
    await db.notes.bulkAdd([note('a', 'nueva', T2), note('b')]);
    await importJSON(backup([note('a', 'vieja'), { ...note('b', 'x', T2), deletedAt: T2 }]));
    expect((await db.notes.get('a'))?.content).toBe('nueva');
    expect((await db.notes.get('b'))?.deletedAt).toBeUndefined();
  });
});
