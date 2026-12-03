import type { FC } from 'react';
import type { GameMeta } from '@grochu/shared';

export interface MiniGameProps {
  seed: number;
  /** Czas startu (Date.now() w ms) — ten sam dla wszystkich graczy. */
  startAt: number;
  onFinish: (score: number) => void;
  /** Wyścig: ktoś już dobiegł do celu — oddaj to, co masz. */
  stop?: boolean;
}

/** Interfejs minigry ze specu 1.10 — metadane z /shared + komponent. */
export interface MiniGame extends GameMeta {
  Component: FC<MiniGameProps>;
}
