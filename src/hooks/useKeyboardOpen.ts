import { useEffect } from 'react';

/** Safari en iOS descoloca los elementos `position: fixed` al subir el teclado.
 *  Chrome en Android los maneja bien, así que ahí no hacemos nada. */
function isIOS(): boolean {
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    // iPadOS moderno se identifica como Mac con pantalla táctil
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/**
 * Marca el <body> con `keyboard-open` mientras hay un campo enfocado,
 * pero SOLO en iOS. En Android la barra de pestañas debe permanecer visible.
 */
export function useKeyboardOpen(): void {
  useEffect(() => {
    if (!isIOS()) return;

    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);

    const onFocusIn = (e: FocusEvent) => {
      if (isField(e.target)) document.body.classList.add('keyboard-open');
    };
    const onFocusOut = (e: FocusEvent) => {
      if (isField(e.target)) document.body.classList.remove('keyboard-open');
    };

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.body.classList.remove('keyboard-open');
    };
  }, []);
}
