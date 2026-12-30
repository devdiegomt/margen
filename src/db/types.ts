export type BookStatus = 'pendiente' | 'leyendo' | 'terminado';
export type NoteType = 'idea' | 'cita' | 'reflexion';

export interface Book {
  id: string;
  title: string;
  author?: string;
  status: BookStatus;
  coverColor?: string;
  coverUrl?: string;
  year?: number;
  rating?: number; // 1-5, valoración personal
  startedAt?: string;
  finishedAt?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface Note {
  id: string;
  bookId: string;
  type: NoteType;
  content: string;
  quote?: string;
  page?: number;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface Pending {
  id: string;
  content: string;
  done: 0 | 1; // Dexie no indexa booleanos de forma fiable
  bookId?: string;
  dueAt?: string; // fecha 'YYYY-MM-DD'
  createdAt: string;
  completedAt?: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface Session {
  id: string;
  startedAt: string;
  endedAt: string;
  durationMs: number;
}

export interface Meta {
  key: string;
  lastPulledAt: string; // heredado: el cursor real es `cursors`, uno por tabla
  lastPushedAt: string;
  /** Último synced_at bajado de cada tabla. Si falta, se vuelve a bajar todo una vez. */
  cursors?: Record<string, string>;
  /** Cuenta a la que pertenecen los datos de este dispositivo. */
  userId?: string;
  /** Sube con cada importación: obliga a resubir todo en la próxima sincronización. */
  repush?: number;
}
