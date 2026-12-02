import { useEffect, useState } from 'react';
import { rpc } from '../../lib/rpc';
import { motion } from 'motion/react';
import { Panel } from '../../ui/Panel';
import { Button } from '../../ui/Button';
import { SwordsIcon } from '../../ui/icons';
import { Pea } from '../../pea/Pea';
import { equippedEmote } from '../../pea/emote';
import type { FriendRowData } from '../../ui/FriendRow';

const STATUS: Record<FriendRowData['status'], string> = {
  online: 'Online — gotowy do walki',
  ingame: 'Właśnie gra',
  offline: 'Offline — śpi',
};

interface Props {
  friend: FriendRowData;
  selected: boolean;
  onChallenge: () => void;
  onClose: () => void;
}

/** Karta gracza (przytrzymanie wiersza): duży groszek, status, bilans pojedynków. */
export function PlayerCard({ friend, selected, onChallenge, onClose }: Props) {
  const [h2h, setH2h] = useState<{ wins: number; losses: number; draws: number; total: number } | null>(null);
  useEffect(() => {
    let alive = true;
    rpc<{ wins: number; losses: number; draws: number; total: number }>('head_to_head', { p_other: friend.id })
      .then((r) => alive && setH2h(r))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [friend.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const online = friend.status === 'online';

  return (
    <motion.div
      className="pcard-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Karta gracza ${friend.nick}`}
    >
      <div className="pcard" onClick={(e) => e.stopPropagation()}>
        <Panel title={friend.nick}>
          <div className="pcard__pea">
            <Pea size={120} look={friend.look} emote={friend.status === 'offline' ? 'sleep' : equippedEmote(friend.look, 'smug')} />
          </div>
          <p className="pcard__tag num">#{friend.tag}</p>
          <p className={`pcard__status pcard__status--${friend.status}`}>{STATUS[friend.status]}</p>
          <div className="pcard__stats">
            <div>
              <span className="pcard__num num">{h2h ? h2h.wins : '–'}</span>
              <span className="pcard__label">wygrane</span>
            </div>
            <div>
              <span className="pcard__num num">{h2h ? h2h.losses : '–'}</span>
              <span className="pcard__label">przegrane</span>
            </div>
            <div>
              <span className="pcard__num num">{h2h ? h2h.total : '–'}</span>
              <span className="pcard__label">bitwy razem</span>
            </div>
          </div>
          <div className="pcard__actions">
            <Button variant="light" onClick={onClose}>
              Zamknij
            </Button>
            <Button icon={<SwordsIcon size={20} />} disabled={!online} onClick={onChallenge}>
              {selected ? 'Wybrany ✓' : 'BATTLE'}
            </Button>
          </div>
        </Panel>
      </div>
    </motion.div>
  );
}
