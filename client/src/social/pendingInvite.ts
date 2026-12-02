/**
 * Kod z linku-zaproszenia przeżywa logowanie: magic link wraca na stronę bez hasha,
 * więc kod zapamiętujemy w przeglądarce i po powrocie wracamy na #/dodaj/<kod>.
 */
const KEY = 'grochu.pendingInvite';

export const INVITE_RE = /^#\/dodaj\/([a-f0-9]{16})$/i;

export function rememberPendingInvite(code: string) {
  try {
    localStorage.setItem(KEY, code);
  } catch {
    /* tryb prywatny — trudno, link trzeba będzie otworzyć ponownie */
  }
}

export function takePendingInvite(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function clearPendingInvite() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignoruj */
  }
}
