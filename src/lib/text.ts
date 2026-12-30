/** Para comparar sin distinguir mayúsculas ni tildes: "Márquez" → "marquez". */
export const fold = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
