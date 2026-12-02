/**
 * Stały ekran: bez przybliżania palcami i podwójnym tapnięciem.
 * Android słucha znacznika viewport, iPhone go ignoruje — dlatego `touch-action` w base.css i te blokady gestu.
 */
export function lockZoom() {
  const stop = (e: Event) => {
    if (e.cancelable) e.preventDefault();
  };
  // gest szczypania w Safari (iOS)
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, stop, { passive: false });
  // dwa palce na ekranie: tapanie działa dalej, samo przesuwanie już nie przybliża
  document.addEventListener('touchmove', (e) => e.touches.length > 1 && stop(e), { passive: false });
}
