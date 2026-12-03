import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useAnimationControls, useIsPresent } from 'motion/react';
import { CRATES, ITEMS_BY_ID, RARITY_LABELS, type CrateCounts, type CrateId, type CrateResult, type Rarity } from '@grochu/shared';
import { Button } from '../ui/Button';
import { ResourceCounter } from '../ui/ResourceCounter';
import { FireflyIcon } from '../ui/icons';
import { ItemLook } from '../ui/ItemLook';
import { ParticleLayer, type ParticleLayerHandle } from '../fx/ParticleLayer';
import { useAuth } from '../auth/useAuth';
import { useReducedMotion } from '../lib/motion';
import { rpc } from '../lib/rpc';
import { newId } from '../lib/id';
import { sfx } from '../lib/sfx';
import { Pod } from './Pod';
import './crates.css';

/** closed → (3 tapnięcia) → dark (tylko legendarny) → item → done (przycisk) → sold (tylko duplikat) */
type Phase = 'closed' | 'dark' | 'item' | 'done' | 'sold';

const COLORS: Record<Rarity, string> = { common: '#e8f5c8', rare: '#6e9fd1', epic: '#a784d6', legendary: '#f2d16b' };
const TAPS = 3;
const FLIES = 12;

interface Props {
  crate: CrateId;
  /** Zapas skrzynek po otwarciu. */
  onCrates: (crates: CrateCounts) => void;
  onClose: () => void;
}

/**
 * Otwieranie skrzynki (spec 1.7). Otwarcie (zużycie skrzynki z zapasu) idzie od razu po wejściu — wynik jest w bazie, zanim
 * gracz stuknie w strąk, więc zamknięcie karty niczego nie zabiera. Jedna instancja = jedna skrzynka
 * (kolejna dostaje nowy `key`).
 */
export function CrateOpening({ crate, onCrates, onClose }: Props) {
  const { profile, patchProfile } = useAuth();
  const reduced = useReducedMotion();
  /** false = trwa zamykanie; gasnąca nakładka nie może już łapać dotyku. */
  const present = useIsPresent();
  const [openId] = useState(newId);
  const [result, setResult] = useState<CrateResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [taps, setTaps] = useState(0);
  const [phase, setPhase] = useState<Phase>('closed');
  const [flying, setFlying] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLDivElement>(null);
  const podBtn = useRef<HTMLButtonElement>(null);
  const particles = useRef<ParticleLayerHandle>(null);
  const shake = useAnimationControls();
  const patch = useRef(patchProfile);
  patch.current = patchProfile;
  const crates = useRef(onCrates);
  crates.current = onCrates;
  const started = useRef(false);

  const open = useCallback(async () => {
    setError(null);
    try {
      const r = await rpc<CrateResult>('open_crate', { p_crate: crate, p_open: openId });
      // zwrot za duplikat dolicza się dopiero w animacji — nie zdradzaj wyniku
      patch.current({ swietliki: r.balance - r.refund, pity_counter: r.pityCounter });
      crates.current(r.crates);
      setResult(r);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [crate, openId]);

  useEffect(() => {
    if (started.current) return; // StrictMode odpala efekt dwa razy
    started.current = true;
    void open();
  }, [open]);

  // ekran zniknął przed końcem animacji (np. zaczęła się bitwa) → dolicz resztę salda
  const resultRef = useRef<CrateResult | null>(null);
  resultRef.current = result;
  const settled = useRef(false);
  /** Dolicza zwrot do licznika — raz, i zawsze przed otwarciem następnej skrzynki (inaczej stare saldo nadpisałoby nowe). */
  const settle = useCallback(() => {
    const r = resultRef.current;
    if (!r || settled.current) return;
    settled.current = true;
    if (r.refund) patch.current({ swietliki: r.balance });
  }, []);
  useEffect(() => settle, [settle]);

  useEffect(() => podBtn.current?.focus({ preventScroll: true }), []);

  const item = result ? ITEMS_BY_ID[result.itemId] : undefined;
  const rarity: Rarity = item?.rarity ?? 'common';
  const color = COLORS[rarity];

  const burst = (count: number, speed: number, c = color) => {
    const a = root.current?.getBoundingClientRect();
    const b = stage.current?.getBoundingClientRect();
    if (a && b) particles.current?.burst(b.left - a.left + b.width / 2, b.top - a.top + b.height / 2, { count, speed, color: c, life: 1300, spread: 30 });
  };

  const tap = () => {
    if (phase !== 'closed' || error) return;
    const last = taps + 1 >= TAPS;
    // ostatnie stuknięcie czeka na wynik z bazy
    if (last && !result) return;
    sfx.note(taps);
    if (!reduced) void shake.start({ rotate: [0, -4 - taps * 2, 4 + taps * 2, -3, 2, 0], scale: [1, 1.05, 1], transition: { duration: 0.4 } });
    burst(8 + taps * 6, 2.4, taps === 0 ? COLORS.common : color);
    setTaps(taps + 1);
    if (last) setPhase(rarity === 'legendary' && !reduced ? 'dark' : 'item');
  };

  // oś czasu po otwarciu
  useEffect(() => {
    if (phase === 'dark') {
      const t = window.setTimeout(() => setPhase('item'), 1100);
      return () => window.clearTimeout(t);
    }
    if (phase === 'item') {
      sfx.play('reveal');
      burst(rarity === 'legendary' ? 60 : rarity === 'epic' ? 36 : 22, rarity === 'legendary' ? 7 : 4.5);
      const t = window.setTimeout(() => setPhase('done'), reduced ? 250 : 1500);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // „Sprzedaj” — duplikat rozpada się na świetliki lecące do licznika (baza doliczyła je już przy otwarciu)
  const dup = result?.duplicate ?? false;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (phase !== 'sold') return;
    const a = stage.current?.getBoundingClientRect();
    const b = counter.current?.getBoundingClientRect();
    if (reduced || !a || !b) {
      settle();
      closeRef.current();
      return;
    }
    const x = a.left + a.width / 2;
    const y = a.top + a.height / 2;
    sfx.play('sparkle');
    setFlying({ x, y, dx: b.left + 24 - x, dy: b.top + b.height / 2 - y });
    const t1 = window.setTimeout(() => {
      sfx.play('ding');
      settle();
    }, 900);
    const t2 = window.setTimeout(() => closeRef.current(), 1700);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    if (!(phase === 'done' || error)) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, error, onClose]);

  const revealed = phase === 'item' || phase === 'done' || phase === 'sold';

  return createPortal(
    <motion.div
      ref={root}
      className="crateopen"
      role="dialog"
      aria-modal="true"
      aria-label={`Otwieranie: ${CRATES[crate].name}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{ pointerEvents: present ? 'auto' : 'none' }}
      transition={{ duration: 0.25 }}
    >
      <div className="crateopen__top">
        <div ref={counter} className="crateopen__counter">
          <ResourceCounter icon={<FireflyIcon size={36} />} value={profile?.swietliki ?? 0} label="Świetliki" />
        </div>
      </div>

      <div className="crateopen__stage" ref={stage}>
        {phase === 'item' && rarity === 'legendary' && !reduced && (
          <motion.div
            className="crateopen__flash"
            initial={{ opacity: 1, scale: 0.4 }}
            animate={{ opacity: 0, scale: 3 }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
          />
        )}
        {revealed && rarity !== 'common' && phase !== 'sold' && (
          <div className={`crateopen__rays ${reduced ? 'is-still' : ''}`} style={{ '--ray': color } as React.CSSProperties} />
        )}

        {phase !== 'dark' && (
          <motion.button
            ref={podBtn}
            type="button"
            className="crateopen__pod"
            disabled={phase !== 'closed'}
            aria-label={`${CRATES[crate].name} — stuknij, żeby otworzyć (${taps} z ${TAPS})`}
            onClick={tap}
            initial={reduced ? false : { scale: 0.6, y: 40 }}
            animate={revealed ? { opacity: 0, y: 90, scale: 1 } : { opacity: 1, y: 0, scale: 1 }}
            transition={revealed ? { delay: 0.25, duration: 0.4 } : { type: 'spring', stiffness: 200, damping: 18 }}
          >
            <motion.span className={`crateopen__shake ${reduced || taps ? '' : 'is-breathing'}`} animate={shake}>
              <Pod crate={crate} size={240} light={0.25 + taps * 0.3} glow={taps >= 2 ? color : COLORS.common} open={revealed} reduced={reduced} />
            </motion.span>
          </motion.button>
        )}

        <AnimatePresence>
          {revealed && item && phase !== 'sold' && (
            <motion.div
              key="item"
              className="crateopen__item"
              style={{ filter: `drop-shadow(0 0 22px ${color})` }}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.2, rotateY: 0 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, y: [40, -46, 0], scale: [0.2, 1.15, 1], rotateY: [0, 360, 360] }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.5, filter: 'blur(10px) brightness(2)', transition: { duration: 0.4 } }}
              transition={reduced ? { duration: 0.18 } : { duration: 1.3, times: [0, 0.6, 1], ease: 'easeInOut' }}
            >
              <ItemLook item={item} size={150} live={!reduced} />
            </motion.div>
          )}
        </AnimatePresence>

        {dup && phase === 'done' && (
          <motion.span
            className="crateopen__dup t-display"
            initial={{ opacity: 0, scale: reduced ? 1 : 1.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={reduced ? { duration: 0.18 } : { type: 'spring', stiffness: 320, damping: 18 }}
          >
            DUPLIKAT
          </motion.span>
        )}

        {phase === 'sold' && result && (
          <motion.div
            className="crateopen__refund num t-display"
            initial={{ opacity: 0, scale: reduced ? 1 : 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: reduced ? 0 : 0.35, type: 'spring', stiffness: 220, damping: 14 }}
          >
            +{result.refund} <FireflyIcon size={44} />
          </motion.div>
        )}
      </div>

      <div className="crateopen__info" aria-live="polite">
        {error ? (
          <>
            <p className="crateopen__hint">{error}</p>
            <div className="crateopen__btns">
              <Button onClick={() => void open()}>Spróbuj ponownie</Button>
              <Button variant="light" onClick={onClose}>
                Zamknij
              </Button>
            </div>
          </>
        ) : phase === 'closed' ? (
          <>
            <p className="crateopen__name t-display t-on-dark">{CRATES[crate].name}</p>
            <p className="crateopen__hint">{taps === TAPS - 1 && !result ? 'Chwila…' : taps === 0 ? 'Stuknij w strąk!' : 'Jeszcze!'}</p>
            <span className="crateopen__dots" aria-hidden="true">
              {Array.from({ length: TAPS }, (_, i) => (
                <i key={i} className={i < taps ? 'is-on' : ''} />
              ))}
            </span>
          </>
        ) : revealed && phase !== 'sold' && item ? (
          <motion.div
            className="crateopen__card"
            initial={{ opacity: 0, y: reduced ? 0 : 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduced ? 0 : 0.7, duration: 0.3 }}
          >
            <span className="crateopen__rarity" style={{ color }}>
              {RARITY_LABELS[rarity]}
            </span>
            <span className="crateopen__name t-display t-on-dark">{item.name}</span>
          </motion.div>
        ) : null}

        {phase === 'done' && result && (
          <motion.div className="crateopen__btns" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
            {dup ? (
              <Button onClick={() => setPhase('sold')}>Sprzedaj za {result.refund} Świetlików</Button>
            ) : (
              <Button onClick={onClose}>Odbierz</Button>
            )}
          </motion.div>
        )}
      </div>

      {phase === 'dark' && <motion.div className="crateopen__dark" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }} />}
      <ParticleLayer ref={particles} />
      {flying &&
        Array.from({ length: FLIES }, (_, i) => {
          const a = (i / FLIES) * Math.PI * 2;
          return (
            <motion.span
              key={i}
              className="crateopen__fly"
              style={{ left: flying.x, top: flying.y }}
              initial={{ x: 0, y: 0, opacity: 0 }}
              animate={{ x: [0, Math.cos(a) * 70, flying.dx], y: [0, Math.sin(a) * 60, flying.dy], opacity: [0, 1, 0.9], scale: [1, 1.2, 0.5] }}
              transition={{ duration: 0.9, delay: i * 0.045, times: [0, 0.35, 1], ease: 'easeInOut' }}
            />
          );
        })}
    </motion.div>,
    document.body,
  );
}
