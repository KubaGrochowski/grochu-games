/** Wygląd skinów: gradient ciała (góra → środek → cień), poświata i opcjonalny wzór. */
export interface SkinStyle {
  light: string;
  base: string;
  shadow: string;
  glow: string;
  tendril: string;
  pattern?: 'stars' | 'petals' | 'leaves' | 'sheen';
}

export const SKIN_STYLES: Record<string, SkinStyle> = {
  skin_classic: { light: '#C7E39A', base: '#8FBF5A', shadow: '#4F7A34', glow: '#E8F5C8', tendril: '#6E9E45' },
  skin_moss: { light: '#B5CF86', base: '#6F9A47', shadow: '#3B5E2A', glow: '#D8EBB4', tendril: '#557D36', pattern: 'leaves' },
  skin_moon: { light: '#F1F3F6', base: '#B9C1CC', shadow: '#6C7685', glow: '#E8EEF8', tendril: '#9AA4B2' },
  skin_night: { light: '#5C6FA8', base: '#2E3A6B', shadow: '#161C3A', glow: '#9FB2E8', tendril: '#3D4C85', pattern: 'stars' },
  skin_blossom: { light: '#FADDE6', base: '#E7A3B7', shadow: '#A8617A', glow: '#FBE3EC', tendril: '#8FBF5A', pattern: 'petals' },
  skin_gold: { light: '#FFF0B3', base: '#E8BE4A', shadow: '#9A7322', glow: '#F2D16B', tendril: '#C29A35', pattern: 'sheen' },
};

export function skinStyle(id?: string): SkinStyle {
  return SKIN_STYLES[id ?? 'skin_classic'] ?? SKIN_STYLES.skin_classic;
}
