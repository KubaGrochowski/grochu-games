/**
 * Tryb demo — TYLKO `npm run dev` z `?demo` w adresie (np. http://localhost:5173/?demo).
 * Udaje zalogowanego gracza i kilku znajomych, bez Supabase. Do oglądania układu ekranów.
 * W buildzie produkcyjnym `import.meta.env.DEV` = false, więc cały ten kod wypada.
 */
export const DEMO = import.meta.env.DEV && new URLSearchParams(location.search).has('demo');

export const DEMO_ME = {
  id: 'demo-me',
  nick: 'Groszek',
  tag: '0001',
  swietliki: 1240,
  pity_counter: 0,
  created_at: new Date().toISOString(),
};

/** Wygląd i ekwipunek gracza w demo (zmienia je Szafa). */
export const demoLook: { current: Record<string, string> } = {
  current: { skin: 'skin_classic', emote: 'emote_calm', head: 'hat_acorn', back: 'leaf_wings' },
};
export const demoInventory = [
  'skin_classic', 'skin_moss', 'skin_blossom', 'emote_calm', 'emote_happy', 'emote_angry',
  'hat_acorn', 'hat_leaf', 'glasses_pixel', 'leaf_wings', 'lantern',
];

/** Saldo Świetlików w demo (zmienia je silnik demo po bitwie). */
export const demoWallet = { swietliki: 1240, pity: 0 };
/** `?demo&los=legendary` — wymuś rzadkość ze skrzynki (oglądanie animacji). */
export const demoForcedRarity = DEMO ? new URLSearchParams(location.search).get('los') : null;

export const DEMO_FRIENDS = [
  { id: 'd-ola', nick: 'Ola', tag: '1204', relation: 'friends' as const, look: { skin: 'skin_blossom', head: 'hat_leaf', eyes: 'eyes_blue' } },
  { id: 'd-bartek', nick: 'Bartek', tag: '7781', relation: 'friends' as const, look: { skin: 'skin_classic', face: 'glasses_pixel' } },
  { id: 'd-maja', nick: 'Maja', tag: '3309', relation: 'friends' as const, look: { skin: 'skin_night' } },
  { id: 'd-tomek', nick: 'Tomek', tag: '0042', relation: 'friends' as const, look: { skin: 'skin_moss', head: 'hat_acorn' } },
  { id: 'd-zosia', nick: 'Zosia', tag: '5150', relation: 'friends' as const, look: { skin: 'skin_moon', back: 'lantern' } },
  { id: 'd-kuba', nick: 'Kuba', tag: '4821', relation: 'incoming' as const, look: { skin: 'skin_gold' } },
];

/** Tomek co 6 s wchodzi/wychodzi — żeby było widać animację „wchodzi online”. */
export const DEMO_STATUS: Record<string, 'online' | 'ingame' | 'offline'> = {
  'd-ola': 'online',
  'd-bartek': 'online',
  'd-maja': 'ingame',
  'd-tomek': 'offline',
  'd-zosia': 'offline',
};
