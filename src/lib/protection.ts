import { db } from '../db/db';
import { download, exportJSON } from './exporter';

/**
 * Detecta lo que solo existe en este dispositivo: ni subido a la cuenta ni
 * incluido en el último respaldo descargado. Todo se calcula localmente.
 */

const DAY = 86_400_000;
const BACKUP_KEY = 'margen:last-backup';
const SNOOZE_KEY = 'margen:protect-snooze';

/** Recién escrito no es urgente: no interrumpimos a quien apenas empieza. */
const GRACE_MS = DAY;
/** Quien ya descargó un respaldo no necesita otro con cada nota nueva. */
const GRACE_AFTER_BACKUP_MS = 14 * DAY;
const SNOOZE_MS = 7 * DAY;

export interface Unprotected {
  notes: number;
  books: number;
}

const time = (iso?: string | null) => Date.parse(iso ?? '') || 0;

function read(key: string): number {
  try {
    return time(localStorage.getItem(key));
  } catch {
    return 0;
  }
}

function write(key: string, at: number) {
  try {
    localStorage.setItem(key, new Date(at).toISOString());
  } catch {
    /* almacenamiento bloqueado: el aviso volverá a salir */
  }
}

/** Lo que se perdería con el dispositivo, o null si no hace falta avisar. */
export async function findUnprotected(at = Date.now()): Promise<Unprotected | null> {
  if (read(SNOOZE_KEY) > at) return null;

  const backup = read(BACKUP_KEY);
  const pushed = time((await db.meta.get('sync'))?.lastPushedAt);
  const safeUntil = Math.max(backup, pushed);
  const grace = backup > pushed ? GRACE_AFTER_BACKUP_MS : GRACE_MS;

  const atRisk = (row: { updatedAt: string; deletedAt?: string }) =>
    !row.deletedAt && time(row.updatedAt) > safeUntil;
  const [books, notes, pendings] = await Promise.all([
    db.books.filter(atRisk).toArray(),
    db.notes.filter(atRisk).toArray(),
    db.pendings.filter(atRisk).toArray(),
  ]);

  const waiting = [...books, ...notes, ...pendings].some(r => at - time(r.updatedAt) > grace);
  return waiting ? { notes: notes.length, books: books.length } : null;
}

export function snoozeProtection(at = Date.now()): void {
  write(SNOOZE_KEY, at + SNOOZE_MS);
}

/** Descarga el respaldo completo y recuerda hasta cuándo quedó todo a salvo. */
export async function downloadBackup(): Promise<void> {
  const startedAt = Date.now(); // lo que se escriba mientras tanto no queda incluido
  const { filename, content } = await exportJSON();
  download(filename, content, 'application/json');
  write(BACKUP_KEY, startedAt);
}
