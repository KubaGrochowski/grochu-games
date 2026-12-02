import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Ribbon } from '../ui/Panel';
import { Button } from '../ui/Button';
import { Pea } from '../pea/Pea';
import { sfx } from '../lib/sfx';
import { useReducedMotion } from '../lib/motion';
import { useBattle } from './useBattle';
import { useServerNow } from './useNow';
import { TIMING } from './types';
import './battle.css';

/**
 * Zaproszenie do bitwy (spec 1.4, scena 2): z góry zjeżdża panel ze wstęgą „WYZWANIE!”,
 * groszek wyzywającego z zadziornymi oczami, zielony pasek 30 s, „Przyjmij” / „Nie teraz”.
 */
export function ChallengeModal() {
  const { battle, incoming, respond, me } = useBattle();
  const reduced = useReducedMotion();
  const now = useServerNow(200);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const open = incoming && !!battle && battle.expiresAt > now;

  useEffect(() => {
    if (open) {
      sfx.play('challenge');
      setErr(null);
    }
  }, [open, battle?.id]);

  const host = battle?.players.find((p) => p.id === battle.hostId);
  const others = battle?.players.filter((p) => p.id !== battle.hostId && p.id !== me?.id && p.status !== 'declined') ?? [];
  const left = battle ? Math.max(0, battle.expiresAt - now) : 0;

  const answer = async (accept: boolean) => {
    setBusy(true);
    setErr(null);
    try {
      await respond(accept);
      if (accept) sfx.play('ding');
    } catch (e) {
      setErr((e as Error).message);
      sfx.play('thud');
    } finally {
      setBusy(false);
    }
  };

  const waiting = !!battle && battle.status === 'inviting' && me?.status === 'accepted' && battle.hostId !== me.id;

  return (
    <>
      <AnimatePresence>
        {waiting && (
          <motion.div
            className="accepted-banner"
            role="status"
            initial={{ y: -30, opacity: 0, x: '-50%' }}
            animate={{ y: 0, opacity: 1, x: '-50%' }}
            exit={{ y: -20, opacity: 0, x: '-50%' }}
          >
            <Pea size={26} idle={false} look={host?.look} emote="smug" />
            Przyjęte! Start za <span className="num">{Math.ceil(left / 1000)}</span> s albo gdy {host?.nick} ruszy
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {open && host && (
          <motion.div className="challenge-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div
              className="challenge panel"
              role="alertdialog"
              aria-modal="true"
              aria-label={`Wyzwanie od ${host.nick}`}
              initial={reduced ? { opacity: 0 } : { y: -260, rotate: -4 }}
              animate={reduced ? { opacity: 1 } : { y: 0, rotate: 0 }}
              exit={reduced ? { opacity: 0 } : { y: -260, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 220, damping: 16 }}
            >
              <Ribbon>WYZWANIE!</Ribbon>
              <div className="challenge__body">
                <div className="challenge__pea">
                  <Pea size={104} look={host.look} emote="angry" />
                </div>
                <p className="challenge__text">
                  <b>
                    {host.nick}
                    <span className="friend__tag">#{host.tag}</span>
                  </b>{' '}
                  wyzywa Cię na pojedynek!
                </p>
                {others.length > 0 && (
                  <div className="challenge__others">
                    {others.map((p) => (
                      <span key={p.id} className={`challenge__other challenge__other--${p.status}`} title={p.nick}>
                        <Pea size={26} idle={false} look={p.look} emote={p.status === 'accepted' ? 'happy' : 'calm'} />
                      </span>
                    ))}
                    <span className="challenge__others-label">też zaproszeni</span>
                  </div>
                )}
                <div className="challenge__bar" aria-label={`Zostało ${Math.ceil(left / 1000)} s`}>
                  <div className="challenge__fill" style={{ transform: `scaleX(${left / TIMING.inviteMs})` }} />
                </div>
                <div className="challenge__actions">
                  <Button variant="light" disabled={busy} onClick={() => void answer(false)}>
                    Nie teraz
                  </Button>
                  <Button size="lg" disabled={busy} onClick={() => void answer(true)}>
                    Przyjmij
                  </Button>
                </div>
                {err && <p className="auth__error">{err}</p>}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
