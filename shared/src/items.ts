export type Slot = 'skin' | 'eyes' | 'emote' | 'head' | 'face' | 'back';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
/** Kolejne skrzynki dopisuj tu, w crates.ts i w tabeli `crates`. */
export type CrateId = 'strączek' | 'złoty_strąk';

export interface Item {
  id: string;
  name: string;
  slot: Slot;
  rarity: Rarity;
  image?: string; // warstwa PNG (dodatki, skiny)
  thumbnail: string; // ikona do szafy i skrzynek
  anim?: string; // nazwa animacji specjalnej
  crates: CrateId[];
}

export const SLOT_LABELS: Record<Slot, string> = {
  skin: 'Skin',
  eyes: 'Oczy',
  emote: 'Mina',
  head: 'Głowa',
  face: 'Twarz',
  back: 'Plecy',
};

export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'Pospolity',
  rare: 'Rzadki',
  epic: 'Epicki',
  legendary: 'Legendarny',
};

/** Obie skrzynki mają te same przedmioty — różnią się szansami. */
const POD: CrateId[] = ['strączek', 'złoty_strąk'];

/** Skiny ciała groszka (spec 1.6, 2.2). Wygląd: client/src/pea/skins.ts */
export const SKINS: Item[] = [
  { id: 'skin_classic', name: 'Klasyczny groszek', slot: 'skin', rarity: 'common', thumbnail: 'skins/classic.png', crates: [] },
  { id: 'skin_moss', name: 'Mchowy', slot: 'skin', rarity: 'rare', thumbnail: 'skins/moss.png', crates: POD },
  { id: 'skin_moon', name: 'Księżycowy', slot: 'skin', rarity: 'rare', thumbnail: 'skins/moon.png', crates: POD },
  { id: 'skin_night', name: 'Nocne Niebo', slot: 'skin', rarity: 'epic', thumbnail: 'skins/night.png', crates: POD },
  { id: 'skin_blossom', name: 'Kwiat Wiśni', slot: 'skin', rarity: 'epic', thumbnail: 'skins/blossom.png', crates: POD },
  { id: 'skin_gold', name: 'Złoty Groszek', slot: 'skin', rarity: 'legendary', thumbnail: 'skins/gold.png', crates: POD },
];

/** Miny (spec 1.6). `anim` = nazwa miny w komponencie <Pea />. */
export const EMOTES: Item[] = [
  { id: 'emote_calm', name: 'Spokój', slot: 'emote', rarity: 'common', thumbnail: 'emotes/calm.png', anim: 'calm', crates: [] },
  { id: 'emote_happy', name: 'Radość', slot: 'emote', rarity: 'common', thumbnail: 'emotes/happy.png', anim: 'happy', crates: POD },
  { id: 'emote_sad', name: 'Smutek', slot: 'emote', rarity: 'common', thumbnail: 'emotes/sad.png', anim: 'sad', crates: POD },
  { id: 'emote_smug', name: 'Pewniak', slot: 'emote', rarity: 'rare', thumbnail: 'emotes/smug.png', anim: 'smug', crates: POD },
  { id: 'emote_angry', name: 'Złość', slot: 'emote', rarity: 'rare', thumbnail: 'emotes/angry.png', anim: 'angry', crates: POD },
  { id: 'emote_shocked', name: 'Szok', slot: 'emote', rarity: 'epic', thumbnail: 'emotes/shocked.png', anim: 'shocked', crates: POD },
];

/** Kolor oczu — darmowy dla każdego, bez losowania. Bez przedmiotu = czarne. */
export const EYES: (Item & { color: string })[] = [
  { id: 'eyes_blue', name: 'Niebieskie', slot: 'eyes', rarity: 'common', thumbnail: '', color: '#4f9fea', crates: [] },
  { id: 'eyes_brown', name: 'Brązowe', slot: 'eyes', rarity: 'common', thumbnail: '', color: '#9c5f30', crates: [] },
  { id: 'eyes_green', name: 'Zielone', slot: 'eyes', rarity: 'common', thumbnail: '', color: '#2fc77a', crates: [] },
  { id: 'eyes_hazel', name: 'Orzechowe', slot: 'eyes', rarity: 'common', thumbnail: '', color: '#cf9d3c', crates: [] },
];
export const EYE_COLORS: Record<string, string> = Object.fromEntries(EYES.map((e) => [e.id, e.color]));

/** Sloty darmowe: wszystko w nich ma każdy gracz. Tak samo w `set_equipped` (0010_tweaks.sql). */
export const FREE_SLOTS: Slot[] = ['eyes'];

/** Co ma nowy gracz: tylko domyślny skin i mina (zakłada je `create_profile` w bazie). */
export const STARTER_ITEMS = ['skin_classic', 'emote_calm'] as const;

/** Dodatki. */
export const ACCESSORIES: Item[] = [
  { id: 'hat_acorn', name: 'Czapeczka z Żołędzia', slot: 'head', rarity: 'common', thumbnail: 'items/hat_acorn.png', crates: POD },
  { id: 'hat_leaf', name: 'Listek', slot: 'head', rarity: 'common', thumbnail: 'items/hat_leaf.png', anim: 'sway', crates: POD },
  {
    id: 'glasses_pixel',
    name: 'Pikselowe Okulary',
    slot: 'face',
    rarity: 'epic',
    thumbnail: 'items/glasses_pixel.png',
    anim: 'slide_down_on_win',
    crates: POD,
  },
  {
    id: 'lantern',
    name: 'Latarenka',
    slot: 'back',
    rarity: 'rare',
    thumbnail: 'items/lantern.png',
    anim: 'warm_light',
    crates: POD,
  },
  {
    id: 'leaf_wings',
    name: 'Skrzydła z Liści',
    slot: 'back',
    rarity: 'epic',
    thumbnail: 'items/leaf_wings.png',
    anim: 'flutter',
    crates: POD,
  },
];

export const ITEMS: Item[] = [...SKINS, ...EYES, ...EMOTES, ...ACCESSORIES];

export const ITEMS_BY_ID: Record<string, Item> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
