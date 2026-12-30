import { FunctionsHttpError } from '@supabase/supabase-js';
import { db } from '../db/db';
import { supabase } from './supabase';
import { searchBooks } from './books-api';

export interface Recommendation {
  title: string;
  author?: string;
  reason?: string;
  /** Se completa después con Open Library; el modelo no la devuelve. */
  coverUrl?: string;
  year?: number;
}

/**
 * Perfil compacto del lector: lo justo para recomendar bien,
 * sin enviar el texto de las notas (privacidad + menos tokens).
 */
async function buildProfile() {
  const books = (await db.books.filter(b => !b.deletedAt).toArray()).map(b => ({
    title: b.title,
    author: b.author,
    status: b.status,
    rating: b.rating,
  }));

  const tagCounts: Record<string, number> = {};
  const typeCounts: Record<string, number> = {};
  await db.notes.filter(n => !n.deletedAt).each(n => {
    typeCounts[n.type] = (typeCounts[n.type] ?? 0) + 1;
    for (const t of n.tags) tagCounts[t] = (tagCounts[t] ?? 0) + 1;
  });

  const topTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([tag, count]) => ({ tag, count }));

  return { books: books.slice(0, 60), topTags, noteTypes: typeCounts };
}

/**
 * Busca la portada en Open Library. Sirve además de verificación:
 * si un libro no aparece en el catálogo, probablemente el modelo lo inventó.
 */
async function attachCover(rec: Recommendation): Promise<Recommendation> {
  try {
    const query = rec.author ? `${rec.title} ${rec.author}` : rec.title;
    const results = await searchBooks(query);
    if (results.length === 0) return rec;

    // Nos quedamos con el primero que tenga portada; si ninguno la tiene, el primero
    const withCover = results.find(r => r.coverUrl) ?? results[0];
    return {
      ...rec,
      coverUrl: withCover.coverUrl,
      year: withCover.year,
      // el autor de Open Library suele estar mejor escrito que el del modelo
      author: withCover.author ?? rec.author,
    };
  } catch {
    return rec; // la portada es decoración: nunca debe romper la recomendación
  }
}

export async function getRecommendations(): Promise<Recommendation[]> {
  if (!supabase) throw new Error('Configura Supabase para usar recomendaciones.');
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Inicia sesión (en Ajustes) para pedir recomendaciones.');

  const profile = await buildProfile();
  if (profile.books.length === 0) {
    throw new Error('Agrega al menos un libro para poder recomendarte.');
  }

  const { data, error } = await supabase.functions.invoke('recommend', { body: { profile } });
  if (error) {
    // La función explica el motivo (p. ej. límite diario) en el cuerpo de la respuesta
    const detail =
      error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    throw new Error(detail?.error ?? 'No se pudieron obtener recomendaciones. Intenta de nuevo.');
  }
  if (data?.error) throw new Error(data.error);

  const recs = (data?.recommendations ?? []) as Recommendation[];
  if (recs.length === 0) throw new Error('La respuesta llegó vacía. Intenta de nuevo.');

  // Las tres búsquedas van en paralelo: tarda lo que la más lenta, no la suma
  return Promise.all(recs.slice(0, 3).map(attachCover));
}
