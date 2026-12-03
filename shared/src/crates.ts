import type { CrateId, Rarity } from './items';
import type { CrateCounts } from './shop';

/**
 * Skrzynki (spec 1.7) — do pokazania w UI. O wyniku decyduje baza: te same liczby
 * są w tabeli `crates` (0008_crates.sql, 0015_shop.sql) (zmieniasz tu → zmień i tam).
 */
export interface Crate {
  id: CrateId;
  name: string;
  price: number;
  /** Szanse w %. */
  chances: Record<Rarity, number>;
}

export const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'legendary'];

export const CRATES: Record<CrateId, Crate> = {
  strączek: { id: 'strączek', name: 'Strączek', price: 150, chances: { common: 65, rare: 27, epic: 7, legendary: 1 } },
  złoty_strąk: { id: 'złoty_strąk', name: 'Złoty Strąk', price: 450, chances: { common: 30, rare: 45, epic: 20, legendary: 5 } },
};

/** Ile Świetlików wraca za duplikat. */
export const DUPLICATE_REFUND: Record<Rarity, number> = { common: 30, rare: 80, epic: 200, legendary: 600 };

/** Tyle skrzynek bez epickiego+ → następna gwarantuje co najmniej epicki. */
export const PITY_LIMIT = 20;

/** Świetliki za wygraną pełną bitwę (`_award` w 0010_tweaks.sql). Przegrana = 0. */
export const WIN_REWARD = 50;

/** Odpowiedź `open_crate` z bazy. */
export interface CrateResult {
  crate: CrateId;
  itemId: string;
  duplicate: boolean;
  refund: number;
  /** Zadziałała gwarancja epickiego. */
  pity: boolean;
  balance: number;
  pityCounter: number;
  /** Zapas skrzynek po otwarciu. */
  crates: CrateCounts;
}
