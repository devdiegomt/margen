import { useState } from 'react';
import { applyTheme, loadTheme, saveTheme, type ThemePref } from '../../lib/theme';

const OPTIONS: { value: ThemePref; label: string; hint: string }[] = [
  { value: 'claro', label: 'Papel', hint: 'claro' },
  { value: 'oscuro', label: 'Tinta', hint: 'oscuro' },
  { value: 'auto', label: 'Automático', hint: 'según el sistema' },
];

export function ThemeCard() {
  const [pref, setPref] = useState<ThemePref>(loadTheme);

  const pick = (next: ThemePref) => {
    setPref(next);
    saveTheme(next);
    applyTheme(next);
  };

  return (
    <div className="card data-card">
      <h3>Apariencia</h3>
      <p>Elige cómo se ve Margen. «Automático» sigue el ajuste de tu teléfono.</p>
      <div className="theme-opts" role="radiogroup" aria-label="Tema">
        {OPTIONS.map(o => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={pref === o.value}
            className={`theme-opt theme-opt--${o.value} ${pref === o.value ? 'is-active' : ''}`}
            onClick={() => pick(o.value)}
          >
            <span className="theme-opt__swatch" aria-hidden="true" />
            <span className="theme-opt__label">{o.label}</span>
            <small>{o.hint}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
