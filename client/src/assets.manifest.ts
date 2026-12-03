/**
 * Co wczytać, zanim pokażemy ogródek: grafiki i dźwięki z `assets/` (dojdą same po wrzuceniu pliku) oraz fonty.
 * Brakujący albo powolny plik nigdy nie zatrzymuje gry — liczy się jako wczytany, a w grze działa zastępczy rysunek.
 */
const images = import.meta.glob<string>(['./assets/items/*.png', './assets/games/*.png', './assets/ui/*.png', './assets/battle/*.png'], { eager: true, query: '?url', import: 'default' });
const sounds = import.meta.glob<string>('./assets/sfx/*.{mp3,ogg,wav,m4a}', { eager: true, query: '?url', import: 'default' });
const FONTS = ['800 20px "Baloo 2"', '700 16px "Nunito"', '800 16px "Nunito"', '900 16px "Nunito"'];

const GIVE_UP_MS = 6000;

const image = (url: string) =>
  new Promise<void>((ok) => {
    const img = new Image();
    img.onload = img.onerror = () => ok();
    img.src = url;
  });

/** Arkusz z fontami dociąga się w tle (index.html), więc najpierw czekamy na niego. */
const sheet = () =>
  new Promise<void>((ok) => {
    const link = document.getElementById('fonts') as HTMLLinkElement | null;
    if (!link || link.media !== 'print') return ok();
    link.addEventListener('load', () => ok());
    link.addEventListener('error', () => ok());
  });

const JOBS: (() => Promise<unknown>)[] = [
  ...Object.values(images).map((url) => () => image(url)),
  ...Object.values(sounds).map((url) => () => fetch(url).then((r) => r.arrayBuffer())),
  ...FONTS.map((font) => () => sheet().then(() => document.fonts.load(font, 'Aąż1'))),
];

export const ASSET_COUNT = JOBS.length;

export function loadAssets(onOne: () => void) {
  for (const job of JOBS) {
    const late = new Promise((ok) => window.setTimeout(ok, GIVE_UP_MS));
    void Promise.race([job().catch(() => undefined), late]).then(onOne);
  }
}
