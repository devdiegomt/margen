import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

export interface DayStat {
  date: string;   // 'YYYY-MM-DD' local
  label: string;  // 'lun', 'mar'…
  minutes: number;
  sessions: number;
}

function localKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Estadísticas de la semana: no solo pomodoros, también lo escrito y lo leído.
 * La página se llama Enfoque, pero medir solo el temporizador daba puros ceros
 * a quien lee sin usarlo.
 */
export function useFocusStats() {
  return useLiveQuery(async () => {
    const since = new Date();
    since.setDate(since.getDate() - 6);
    since.setHours(0, 0, 0, 0);

    // ---- sesiones del temporizador ----
    const allSessions = await db.sessions.toArray();
    const recent = allSessions.filter(s => new Date(s.endedAt) >= since);

    const fmt = new Intl.DateTimeFormat('es-CO', { weekday: 'short' });
    const days: DayStat[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push({ date: localKey(d), label: fmt.format(d), minutes: 0, sessions: 0 });
    }
    for (const s of recent) {
      const day = days.find(d => d.date === localKey(new Date(s.endedAt)));
      if (day) {
        day.sessions += 1;
        day.minutes += Math.round(s.durationMs / 60000);
      }
    }

    // ---- notas ----
    const notes = await db.notes.filter(n => !n.deletedAt).toArray();
    const notesWeek = notes.filter(n => new Date(n.createdAt) >= since).length;
    const quotesTotal = notes.filter(n => n.type === 'cita').length;

    // ---- libros ----
    const books = await db.books.filter(b => !b.deletedAt).toArray();
    const reading = books.filter(b => b.status === 'leyendo').length;
    const finished = books.filter(b => b.status === 'terminado').length;

    const todayStat = days.find(d => d.date === localKey(new Date()));

    return {
      days,
      minutesToday: todayStat?.minutes ?? 0,
      minutesWeek: recent.reduce((acc, s) => acc + Math.round(s.durationMs / 60000), 0),
      sessionsTotal: allSessions.length,
      notesWeek,
      notesTotal: notes.length,
      quotesTotal,
      reading,
      finished,
      hasAnyActivity: allSessions.length > 0 || notes.length > 0,
    };
  }, []);
}
