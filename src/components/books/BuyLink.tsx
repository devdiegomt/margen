import { buyUrl } from '../../lib/buy-link';

/** Enlace para comprar el libro, siempre con su aviso de comisión. */
export function BuyLink({ title, author }: { title: string; author?: string }) {
  const url = buyUrl({ title, author });
  if (!url) return null;
  return (
    <p className="buy">
      <a href={url} target="_blank" rel="noopener sponsored">Comprar este libro</a>
      <span className="buy__note">Margen puede recibir una comisión</span>
    </p>
  );
}
