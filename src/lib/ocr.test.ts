import { describe, expect, it } from 'vitest';
import { cleanOcrText } from './ocr';

describe('limpieza del texto escaneado', () => {
  it('une renglones y palabras cortadas', () => {
    expect(cleanOcrText('En un lugar de la Man-\ncha, de cuyo nombre\n\nno quiero acordarme\n')).toBe(
      'En un lugar de la Mancha, de cuyo nombre no quiero acordarme'
    );
  });

  it('une la palabra aunque el borde de la página salga como una raya', () => {
    expect(cleanOcrText('lentejas los vier- |\n| nes, algún palomino')).toBe('lentejas los viernes, algún palomino');
  });

  it('respeta guiones que no son de corte', () => {
    expect(cleanOcrText('la guerra franco-prusiana\nde 1870')).toBe('la guerra franco-prusiana de 1870');
  });

  it('conserva los diálogos en su renglón y descarta manchas', () => {
    expect(cleanOcrText('| ~\nDijo:\n—No me iré\nde aquí.\n—Está bien.\n___')).toBe(
      'Dijo:\n—No me iré de aquí.\n—Está bien.'
    );
  });
});
