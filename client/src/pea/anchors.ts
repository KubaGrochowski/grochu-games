import type { Slot } from '@grochu/shared';

export type AnchorName = 'head_top' | 'face' | 'back';

/** Punkty zaczepienia dodatków — względem środka ciała groszka (spec 1.5). */
export const ANCHORS: Record<AnchorName, { x: number; y: number }> = {
  head_top: { x: 0, y: -30 },
  face: { x: 0, y: -4 },
  back: { x: 0, y: -6 },
};

export const SLOT_ANCHOR: Partial<Record<Slot, AnchorName>> = {
  head: 'head_top',
  face: 'face',
  back: 'back',
};

/**
 * Jak wpasować warstwę dodatku (SVG z ItemArt albo PNG z assets/items):
 * rozmiar w jednostkach viewBoxa groszka, przesunięcie od punktu zaczepienia, czy za ciałem.
 */
export interface LayerFit {
  size: number;
  dx?: number;
  dy?: number;
  behind?: boolean;
  rotate?: number;
}

export const LAYER_FIT: Record<string, LayerFit> = {
  hat_acorn: { size: 30, dy: -3.5 },
  hat_leaf: { size: 26, dx: -6, dy: -6, rotate: -15 },
  glasses_pixel: { size: 56, dy: 4 },
  lantern: { size: 50, dx: 34, dy: -16, behind: true },
  leaf_wings: { size: 98, dy: 0, behind: true },
};
