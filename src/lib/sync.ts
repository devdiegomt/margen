import { db, now } from '../db/db';
import { supabase } from './supabase';
import type { Meta } from '../db/types';

/** camelCase <-> snake_case, para no mantener mapeos a mano por tabla. */
const toSnake = (obj: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(obj).map(([k, v]) => [
      k.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`),
      v === undefined ? null : v,
    ])
  );

const toCamel = (obj: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(obj)
      .filter(([k]) => k !== 'user_id' && k !== 'synced_at')
      .map(([k, v]) => [k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()), v ?? undefined])
  );

const TABLES = ['books', 'notes', 'pendings', 'sessions'] as const;
type TableName = (typeof TABLES)[number];

const localTable = (name: TableName) => db.table(name);

/** Campo que decide qué filas locales están "sucias" desde el último push. */
const changeField: Record<TableName, string> = {
  books: 'updatedAt',
  notes: 'updatedAt',
  pendings: 'updatedAt',
  sessions: 'endedAt', // inmutables: solo se crean
};

const EPOCH = '1970-01-01T00:00:00.000Z';

/** PostgREST corta en 1000 filas: pedimos de a menos y paginamos explícitamente. */
const PULL_PAGE = 500;
/** Lotes de subida, para no armar payloads gigantes en la primera sincronización. */
const PUSH_CHUNK = 200;

/**
 * Margen que se vuelve a bajar en cada pull. synced_at es la hora de inicio de la
 * transacción: una escritura lenta de otro dispositivo puede aparecer con una hora
 * anterior al cursor. Repetir filas es inocuo; saltárselas, no.
 */
const PULL_OVERLAP_MS = 60_000;

const DEFAULT_META: Meta = { key: 'sync', lastPulledAt: EPOCH, lastPushedAt: EPOCH };

async function getMeta(): Promise<Meta> {
  return (await db.meta.get('sync')) ?? DEFAULT_META;
}

/** Postgres y el cliente escriben las fechas distinto: se comparan como instantes, no como texto. */
const time = (iso: unknown): number => (typeof iso === 'string' ? Date.parse(iso) || 0 : 0);

export interface SyncResult {
  pushed: number;
  pulled: number;
}

/** Los datos locales son de otra cuenta: mezclarlos con la actual perdería o cruzaría notas. */
export class AccountMismatchError extends Error {
  constructor() {
    super('Este dispositivo tiene notas de otra cuenta.');
    this.name = 'AccountMismatchError';
  }
}

/** Marca que las escrituras que siguen vienen del pull, no del usuario. */
let applyingRemote = false;
export function isApplyingRemote(): boolean {
  return applyingRemote;
}

let inFlight: Promise<SyncResult> | null = null;

/**
 * Pull/push con last-write-wins por updatedAt. Un solo sync a la vez: si ya hay
 * uno corriendo, se reutiliza.
 * - Pull primero: así una edición más nueva de otro dispositivo gana antes de subir nada.
 * - Push: filas locales modificadas desde el último push, en lotes.
 * - Los tombstones también viajan. El servidor repite la misma regla con un trigger.
 *
 * Nota: el reloj de conflictos es el del dispositivo. Un equipo con la hora mal
 * configurada gana los conflictos hasta que se corrija.
 */
export function syncNow(): Promise<SyncResult> {
  inFlight ??= runSync().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function runSync(): Promise<SyncResult> {
  if (!supabase) throw new Error('Supabase no está configurado (revisa las variables VITE_SUPABASE_*).');
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Inicia sesión para sincronizar.');

  const meta = await getMeta();
  if (meta.userId && meta.userId !== auth.user.id) throw new AccountMismatchError();

  const syncStart = now();
  const cursors: Record<string, string> = { ...meta.cursors };
  const justPulled = new Set<string>(); // ya están en el servidor: no hay que devolverlas
  let pushed = 0;

  for (const name of TABLES) {
    const cursor = await pullTable(name, justPulled, cursors[name]);
    if (cursor) cursors[name] = cursor;
  }

  for (const name of TABLES) {
    const field = changeField[name];
    const since = time(meta.lastPushedAt);
    const dirty = await localTable(name)
      .filter(row => time(row[field]) >= since && !justPulled.has(row.id))
      .toArray();

    for (let i = 0; i < dirty.length; i += PUSH_CHUNK) {
      const chunk = dirty.slice(i, i + PUSH_CHUNK);
      const { error } = await supabase.from(name).upsert(chunk.map(toSnake));
      if (error) throw new Error(`Error subiendo ${name}: ${error.message}`);
      pushed += chunk.length;
    }
  }

  await db.transaction('rw', db.meta, async () => {
    const current = await getMeta();
    // Si se importó un respaldo mientras sincronizábamos, queda pendiente resubirlo.
    const imported = (current.repush ?? 0) !== (meta.repush ?? 0);
    await db.meta.put({
      ...current,
      cursors,
      userId: auth.user.id,
      lastPushedAt: imported ? EPOCH : syncStart,
    });
  });
  return { pushed, pulled: justPulled.size };
}

/** Baja las filas nuevas de una tabla, página a página. Anota las aplicadas y devuelve el cursor. */
async function pullTable(name: TableName, applied: Set<string>, savedCursor?: string) {
  const field = changeField[name];
  const start = savedCursor ? new Date(time(savedCursor) - PULL_OVERLAP_MS).toISOString() : EPOCH;
  let last: { syncedAt: string; id: string } | undefined;

  for (;;) {
    // Un lote subido junto comparte synced_at: el cursor necesita también el id,
    // o las filas empatadas que no cupieron en la página se saltarían.
    const query = supabase!.from(name).select('*');
    const pending = last
      ? query.or(`synced_at.gt."${last.syncedAt}",and(synced_at.eq."${last.syncedAt}",id.gt."${last.id}")`)
      : query.gt('synced_at', start);
    const page = await pending
      .order('synced_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(PULL_PAGE);
    if (page.error) throw new Error(`Error bajando ${name}: ${page.error.message}`);

    const rows: Record<string, unknown>[] = page.data ?? [];
    if (rows.length === 0) break;

    applyingRemote = true;
    try {
      // En transacción, para que una edición del usuario no quede entre el get y el put
      await db.transaction('rw', localTable(name), async () => {
        const incoming = rows.map(toCamel);
        const locals = await localTable(name).bulkGet(incoming.map(r => r.id as string));
        const newer = incoming.filter((r, i) => !locals[i] || time(r[field]) > time(locals[i][field]));
        await localTable(name).bulkPut(newer);
        for (const r of newer) applied.add(r.id as string);
      });
    } finally {
      applyingRemote = false;
    }

    const tail = rows[rows.length - 1];
    last = { syncedAt: tail.synced_at as string, id: tail.id as string };
    if (rows.length < PULL_PAGE) break; // última página
  }

  return last?.syncedAt ?? savedCursor;
}

/** Olvida el estado de sincronización, sin tocar las notas (tras eliminar la cuenta). */
export async function forgetSyncState(): Promise<void> {
  await inFlight?.catch(() => {});
  await db.meta.delete('sync');
}

/** Vacía el dispositivo para usarlo con otra cuenta. Lo no sincronizado se pierde. */
export async function clearLocalData(): Promise<void> {
  await inFlight?.catch(() => {});
  await db.transaction('rw', [db.books, db.notes, db.pendings, db.sessions, db.meta], async () => {
    await Promise.all([
      db.books.clear(), db.notes.clear(), db.pendings.clear(), db.sessions.clear(),
      db.meta.delete('sync'),
    ]);
  });
}
