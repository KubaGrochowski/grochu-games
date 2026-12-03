import { GAMES, type GameId } from '@grochu/shared';
import type { MiniGame } from './types';
import { Refleks } from './refleks/Refleks';
import { Celownik } from './celownik/Celownik';
import { Simon } from './simon/Simon';
import { Matma } from './matma/Matma';
import { Ile } from './ile/Ile';
import { Stroop } from './stroop/Stroop';
import { Klikacz } from './klikacz/Klikacz';
import { Balans } from './balans/Balans';
import { Rzut } from './rzut/Rzut';

/** Rejestr minigier (metadane z /shared + komponent). */
export const MINI_GAMES: Partial<Record<GameId, MiniGame>> = {
  refleks: { ...GAMES.refleks, Component: Refleks },
  celownik: { ...GAMES.celownik, Component: Celownik },
  simon: { ...GAMES.simon, Component: Simon },
  matma: { ...GAMES.matma, Component: Matma },
  ile: { ...GAMES.ile, Component: Ile },
  stroop: { ...GAMES.stroop, Component: Stroop },
  klikacz: { ...GAMES.klikacz, Component: Klikacz },
  balans: { ...GAMES.balans, Component: Balans },
  rzut: { ...GAMES.rzut, Component: Rzut },
};
