import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { Pea } from '../pea/Pea';
import type { Player } from './useConnections';

/** Wiersz gracza: miniatura groszka w jego wyglądzie, nick#tag, podpis i akcje po prawej. */
export function PlayerRow({ player, caption, actions }: { player: Player; caption?: string; actions?: ReactNode }) {
  return (
    <motion.div
      layout
      className="player-row"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 30 }}
      transition={{ type: 'spring', stiffness: 200, damping: 20 }}
    >
      <span className="friend__avatar">
        <Pea size={30} idle={false} look={player.look} />
      </span>
      <span className="friend__text">
        <span className="friend__nick">
          {player.nick}
          <span className="friend__tag">#{player.tag}</span>
        </span>
        {caption && <span className="friend__status">{caption}</span>}
      </span>
      {actions && <span className="player-row__actions">{actions}</span>}
    </motion.div>
  );
}
