/**
 * Stały ekran: bez przesuwania całej strony (razem z `body { position: fixed }` w base.css), bez przybliżania palcami i podwójnym tapnięciem.
 * Android słucha znacznika viewport, iPhone go ignoruje — dlatego `touch-action` w base.css i te blokady gestu.
 */
/** Najbliższy element, który da się przewinąć w pionie (treść nie mieści się w nim). */
function scrollerOf(el: Element | null): Element | null {
  for (; el && el !== document.body; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
}

export function lockZoom() {
  const stop = (e: Event) => {
    if (e.cancelable) e.preventDefault();
  };
  // gest szczypania w Safari (iOS)
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, stop, { passive: false });

  // Jeden palec przewija tylko to, co ma co przewijać — inaczej iPhone przesuwa („gumuje”) całą stronę.
  let y0 = 0;
  let list: Element | null = null;
  document.addEventListener(
    'touchstart',
    (e) => {
      y0 = e.touches[0].clientY;
      list = scrollerOf(e.target as Element);
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    (e) => {
      // dwa palce na ekranie: tapanie działa dalej, samo przesuwanie już nie przybliża
      if (e.touches.length > 1 || !list) return stop(e);
      const dy = e.touches[0].clientY - y0;
      const atTop = list.scrollTop <= 0;
      const atEnd = list.scrollTop + list.clientHeight >= list.scrollHeight - 1;
      if ((dy > 0 && atTop) || (dy < 0 && atEnd)) stop(e);
    },
    { passive: false },
  );
  // iPhone po schowaniu klawiatury potrafi zostawić stronę przesuniętą
  document.addEventListener('focusout', () => window.scrollTo(0, 0));
}
