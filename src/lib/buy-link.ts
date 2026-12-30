/**
 * Enlace de compra (afiliado). Es una plantilla con {q} donde va la búsqueda:
 *   https://tienda.com/buscar?q={q}&afiliado=TU_CODIGO
 * Sin la variable no se muestra ningún enlace de compra.
 */
const TEMPLATE = import.meta.env.VITE_BUY_URL_TEMPLATE as string | undefined;

export function buyUrl(book: { title: string; author?: string }): string | null {
  if (!TEMPLATE?.startsWith('https://') || !TEMPLATE.includes('{q}')) return null;
  const q = [book.title, book.author].filter(Boolean).join(' ');
  return TEMPLATE.replace('{q}', () => encodeURIComponent(q));
}
