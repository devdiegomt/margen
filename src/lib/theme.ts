export type ThemePref = 'auto' | 'claro' | 'oscuro';

const KEY = 'margen:theme';

export function loadTheme(): ThemePref {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === 'claro' || raw === 'oscuro' || raw === 'auto') return raw;
  } catch {
    /* almacenamiento bloqueado */
  }
  return 'auto';
}

export function saveTheme(pref: ThemePref): void {
  try {
    localStorage.setItem(KEY, pref);
  } catch {
    /* ignorar */
  }
}

/** Resuelve 'auto' contra la preferencia del sistema. */
export function resolveTheme(pref: ThemePref): 'claro' | 'oscuro' {
  if (pref !== 'auto') return pref;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
}

/**
 * Aplica el tema al <html> y sincroniza la barra de estado del navegador.
 * En un TWA, theme-color es lo que pinta la barra superior del sistema.
 */
export function applyTheme(pref: ThemePref): void {
  const resolved = resolveTheme(pref);
  document.documentElement.dataset.theme = resolved;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', resolved === 'oscuro' ? '#161b24' : '#fbf9f3');
}

/** Se llama una vez, antes de montar React, para evitar el parpadeo inicial. */
export function initTheme(): void {
  applyTheme(loadTheme());
  // si el usuario está en 'auto', seguimos los cambios del sistema
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (loadTheme() === 'auto') applyTheme('auto');
  });
}
