import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Pea } from '../pea/Pea';
import { Button } from '../ui/Button';
import { sfx } from '../lib/sfx';
import { useBattle } from './useBattle';
import { useServerNow } from './useNow';
import { TIMING } from './types';
import './battle.css';

/**
 * Przycisk BATTLE po wysłaniu wyzwania: odliczanie 30 s i groszki zaproszonych,
 * które „zapalają się” po przyjęciu (smutnieją i bledną po odmowie).
 */
export function InviteWait({ show }: { show: (t: string) => void }) {
  const { battle, startNow, leave } = useBattle();
  const now = useServerNow(250);
  const prev = useRef<Record<string, string>>({});

  const invitees = battle?.players.filter((p) => p.id !== battle.hostId) ?? [];
  const accepted = invitees.filter((p) => p.status === 'accepted');

  // dźwięk przy każdej odpowiedzi
  useEffect(() => {
    for (const p of invitees) {
      const was = prev.current[p.id];
      if (was && was !== p.status) sfx.play(p.status === 'accepted' ? 'ding' : 'thud');
      prev.current[p.id] = p.status;
    }
  });

  if (!battle) return null;
  const left = Math.max(0, battle.expiresAt - now);
  const secs = Math.ceil(left / 1000);
  const frac = left / TIMING.inviteMs;

  return (
    <div className="invwait" role="status" aria-live="polite">
      <div className="invwait__top">
        <span className="invwait__secs num">{secs}</span>
        <span className="invwait__label">
          {accepted.length ? `Przyjęło: ${accepted.length} z ${invitees.length}` : 'Czekam na odpowiedź…'}
        </span>
      </div>
      <div className="invwait__bar">
        <div className="invwait__fill" style={{ transform: `scaleX(${frac})` }} />
      </div>
      <div className="invwait__peas">
        {invitees.map((p) => (
          <motion.div
            key={p.id}
            className={`invwait__pea invwait__pea--${p.status}`}
            animate={p.status === 'accepted' ? { y: [0, -14, 0], scale: [1, 1.15, 1] } : { y: 0, scale: 1 }}
            transition={{ duration: 0.5 }}
          >
            <Pea
              size={34}
              idle={p.status === 'accepted'}
              look={p.look}
              emote={p.status === 'accepted' ? 'happy' : p.status === 'declined' ? 'sad' : 'calm'}
            />
            <span className="invwait__nick">{p.nick}</span>
          </motion.div>
        ))}
      </div>
      <div className="invwait__actions">
        <Button variant="light" size="sm" onClick={() => void leave()}>
          Anuluj
        </Button>
        <Button size="sm" disabled={!accepted.length} onClick={() => startNow().catch((e: Error) => show(e.message))}>
          Start teraz
        </Button>
      </div>
    </div>
  );
}
