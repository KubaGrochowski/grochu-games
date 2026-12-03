/**
 * Dźwięki gry — syntezowane (WebAudio): miękkie, akustyczne, bez pisków i bez pobierania plików.
 * Podmiana na nagranie: wrzuć `client/src/assets/sfx/<nazwa>.mp3` (też .ogg/.wav/.m4a) — nazwy w `SfxName`.
 */
export type SfxName =
  | 'pop'
  | 'tick'
  | 'ding'
  | 'whoosh'
  | 'thud'
  | 'go'
  | 'sparkle'
  | 'clack'
  | 'reveal'
  | 'boing'
  | 'challenge'
  | 'creak'
  | 'whistle'
  | 'win'
  | 'lose';

const MUTE_KEY = 'grochu:muted';

const FILES: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/sfx/*.{mp3,ogg,wav,m4a}', { eager: true, query: '?url', import: 'default' })).map(([p, url]) => [
    p.slice(p.lastIndexOf('/') + 1, p.lastIndexOf('.')),
    url,
  ]),
);
const buffers: Record<string, AudioBuffer> = {};

let ctx: AudioContext | null = null;
let out: AudioNode | null = null;
/** Był już dotyk/klawisz — wcześniej przeglądarka i tak nie zagra. */
let unlocked = false;
let muted = false;
try {
  muted = localStorage.getItem(MUTE_KEY) === '1';
} catch {
  /* tryb prywatny — dźwięk włączony, bez zapamiętywania */
}

function audio(): AudioContext | null {
  // przed pierwszym dotykiem zegar audio stoi: dźwięki ustawiłyby się w kolejkę i zagrały naraz
  if (!unlocked || typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    // kompresor: kilka dźwięków naraz (bitwa, skrzynki) nie trzeszczy na głośniku telefonu
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    const master = ctx.createGain();
    master.gain.value = 1.25;
    master.connect(comp).connect(ctx.destination);
    out = master;
    for (const [name, url] of Object.entries(FILES)) {
      void fetch(url)
        .then((r) => r.arrayBuffer())
        .then((b) => ctx!.decodeAudioData(b))
        .then((b) => (buffers[name] = b))
        .catch(() => undefined); // zły plik → zostaje synteza
    }
  }
  // iOS po rozmowie / zablokowaniu ekranu zostawia kontekst w stanie „interrupted”
  if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  return ctx;
}

if (typeof window !== 'undefined') {
  const wake = () => {
    unlocked = true;
    audio();
  };
  for (const e of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(e, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    // w tle nie wyciszamy: „WYZWANIE!” ma być słychać też z innej karty
    if (ctx && !document.hidden) void ctx.resume().catch(() => undefined);
  });
}

/** Jedna nuta z miękkim atakiem; `at` = opóźnienie w sekundach (dokładniejsze niż setTimeout). */
function tone(freq: number, dur: number, type: OscillatorType, gain: number, slideTo?: number, at = 0) {
  const a = audio();
  if (!a || !out) return;
  const t = a.currentTime + at;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  play(name: SfxName) {
    if (muted) return;
    const buf = buffers[name];
    if (buf) {
      const a = audio();
      if (!a || !out) return;
      const src = a.createBufferSource();
      src.buffer = buf;
      src.connect(out);
      src.start();
      return;
    }
    switch (name) {
      case 'pop': // drewniane „pyk”
        tone(420, 0.09, 'sine', 0.18, 180);
        break;
      case 'tick':
        tone(1320, 0.12, 'triangle', 0.06);
        break;
      case 'ding': // ciepły dzwonek
        tone(880, 0.6, 'sine', 0.12);
        tone(1320, 0.4, 'sine', 0.04);
        break;
      case 'whoosh':
        tone(260, 0.3, 'triangle', 0.05, 720);
        break;
      case 'thud': // głuche „bum” — błąd / falstart
        tone(140, 0.22, 'sine', 0.22, 70);
        break;
      case 'go': // ciepłe „GO!”
        tone(660, 0.5, 'sine', 0.12);
        tone(990, 0.45, 'sine', 0.07);
        tone(1320, 0.35, 'triangle', 0.03);
        break;
      case 'clack': // drewniany klik żetonu na bębnie ruletki
        tone(900, 0.04, 'triangle', 0.05, 520);
        tone(220, 0.05, 'sine', 0.06, 140);
        break;
      case 'reveal': // ciepły akord + iskierki
        tone(523, 0.7, 'sine', 0.1);
        tone(659, 0.65, 'sine', 0.07);
        tone(784, 0.6, 'triangle', 0.04);
        tone(1568, 0.18, 'sine', 0.04, undefined, 0.09);
        tone(2093, 0.2, 'sine', 0.03, undefined, 0.17);
        break;
      case 'sparkle': // iskierka — trafienie
        tone(1760, 0.12, 'sine', 0.05);
        tone(2350, 0.14, 'sine', 0.04, undefined, 0.05);
        break;
      case 'boing': // mina — sprężynka
        tone(240, 0.16, 'sine', 0.14, 520);
        tone(520, 0.2, 'sine', 0.09, 340, 0.12);
        break;
      case 'challenge': // „WYZWANIE!” — dwa rogi
        tone(392, 0.2, 'triangle', 0.12);
        tone(392, 0.16, 'triangle', 0.12, undefined, 0.2);
        tone(587, 0.6, 'triangle', 0.14, undefined, 0.38);
        tone(294, 0.6, 'sine', 0.08, undefined, 0.38);
        break;
      case 'creak': // skrzypi liść, napina się proca
        tone(190, 0.16, 'triangle', 0.07, 250);
        tone(310, 0.12, 'triangle', 0.035, 240, 0.1);
        break;
      case 'whistle': // komiczne „fiuu” w dół
        tone(1250, 0.75, 'sine', 0.08, 240);
        break;
      case 'win': // mała fanfara
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i === 3 ? 0.9 : 0.22, 'triangle', 0.1, undefined, i * 0.13));
        tone(523, 1, 'sine', 0.07, undefined, 0.39);
        tone(784, 1, 'sine', 0.06, undefined, 0.39);
        break;
      case 'lose': // łagodne westchnienie w dół
        tone(440, 0.35, 'sine', 0.1, 392);
        tone(349, 0.4, 'sine', 0.1, 311, 0.28);
        tone(262, 0.8, 'sine', 0.1, 233, 0.6);
        break;
    }
  },
  /** Nuta 0..n (pentatonika) — grzybki w Simonie, stuknięcia w strąk. */
  note(i: number) {
    if (muted) return;
    const scale = [392, 494, 587, 698, 784, 880];
    tone(scale[i % scale.length], 0.32, 'sine', 0.11);
    tone(scale[i % scale.length] * 2, 0.18, 'triangle', 0.025);
  },
  setMuted(m: boolean) {
    muted = m;
    try {
      localStorage.setItem(MUTE_KEY, m ? '1' : '0');
    } catch {
      /* bez zapamiętywania */
    }
  },
  isMuted() {
    return muted;
  },
};
