import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, motion, useMotionValue } from 'motion/react';
import { BottomNav, type NavId } from '../../ui/BottomNav';
import { ResourceCounter } from '../../ui/ResourceCounter';
import { Button } from '../../ui/Button';
import { FireflyIcon, GearIcon, SoundIcon } from '../../ui/icons';
import { useToast } from '../../ui/Toast';
import { Pea } from '../../pea/Pea';
import { useAuth } from '../../auth/useAuth';
import { PasswordModal } from '../../auth/PasswordModal';
import { useConnections } from '../../social/useConnections';
import { useReducedMotion } from '../../lib/motion';
import { sfx } from '../../lib/sfx';
import { DEMO } from '../../lib/demo';
import { rpc } from '../../lib/rpc';
import { serverNow } from '../../battle/clock';
import { giftWaiting, useShop } from '../../shop/useShop';
import { demoIncomingChallenge } from '../../battle/demoEngine';
import { Friends } from '../Friends';
import { Polana } from './Polana';
import { Ranking } from './Ranking';
import { Sklep } from './Sklep';
import { Szafa } from './Szafa';
import './home.css';

export const PAGES: NavId[] = ['sklep', 'szafa', 'bitwa', 'znajomi', 'ranking'];

/** Strona z hasha: #/sklep (dawniej #/skrzynki), #/szafa, #/znajomi, #/ranking; reszta → bitwa. */
export function pageFromHash(hash: string): NavId {
  const p = hash.match(/^#\/([a-z]+)/)?.[1].replace('skrzynki', 'sklep') as NavId | undefined;
  return p && PAGES.includes(p) ? p : 'bitwa';
}

function TopBar({ onSwietliki, admin }: { onSwietliki: () => void; admin: boolean }) {
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [muted, setMuted] = useState(sfx.isMuted());
  const [password, setPassword] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = () => {
      setOpen(false);
      setConfirmOut(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);

  return (
    <header className="topbar home__top">
      <div className="topbar__player">
        <span className="topbar__avatar">
          <Pea size={30} idle={false} look={auth.look} />
          <span className="topbar__level num">1</span>
        </span>
        <span className="topbar__nick t-display t-on-dark">
          {auth.profile?.nick}
          <span className="topbar__tag">#{auth.profile?.tag}</span>
        </span>
      </div>
      <ResourceCounter icon={<FireflyIcon size={36} />} value={auth.profile?.swietliki ?? 0} label="Świetliki" onPlus={onSwietliki} />
      <span className="home__gear">
        <Button
          variant="light"
          iconOnly
          aria-label="Ustawienia"
          aria-expanded={open}
          icon={<GearIcon size={30} />}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setOpen((o) => !o)}
        />
        <AnimatePresence>
          {open && (
            <motion.div
              className="home__menu"
              role="menu"
              initial={{ opacity: 0, scale: 0.85, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: -4 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <Button
                variant="light"
                size="sm"
                block
                role="menuitem"
                icon={<SoundIcon size={18} muted={muted} />}
                onClick={() => {
                  sfx.setMuted(!muted);
                  setMuted(!muted);
                }}
              >
                {muted ? 'Dźwięk: wył.' : 'Dźwięk: wł.'}
              </Button>
              {DEMO && (
                <Button
                  variant="light"
                  size="sm"
                  block
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    demoIncomingChallenge();
                  }}
                >
                  Demo: wyzwanie od Oli
                </Button>
              )}
              {admin && (
                <Button variant="light" size="sm" block role="menuitem" onClick={() => (location.hash = '#/admin/prezenty')}>
                  Ustaw prezenty
                </Button>
              )}
              {import.meta.env.DEV && (
                <Button variant="light" size="sm" block role="menuitem" onClick={() => (location.hash = '#/katalog')}>
                  Katalog komponentów
                </Button>
              )}
              <Button
                variant="light"
                size="sm"
                block
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  setPassword(true);
                }}
              >
                Zmień hasło
              </Button>
              {confirmOut ? (
                <Button size="sm" block role="menuitem" onClick={() => void auth.signOut()}>
                  Na pewno wylogować?
                </Button>
              ) : (
                <Button variant="light" size="sm" block role="menuitem" onClick={() => setConfirmOut(true)}>
                  Wyloguj
                </Button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </span>
      {createPortal(<AnimatePresence>{password && <PasswordModal onClose={() => setPassword(false)} />}</AnimatePresence>, document.body)}
    </header>
  );
}

/** Ekran główny „Polana Pojedynków”: pasek, 5 stron przewijanych palcem, dolne zakładki. */
export function Home({ page }: { page: NavId }) {
  const { incoming } = useConnections();
  const [toast, show] = useToast();
  const { patchProfile } = useAuth();
  const patch = useRef(patchProfile);
  patch.current = patchProfile;
  const setBalance = useCallback((swietliki: number) => patch.current({ swietliki }), []);
  const shop = useShop(rpc, serverNow, setBalance);
  const reduced = useReducedMotion();
  const viewport = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const x = useMotionValue(0);
  const index = PAGES.indexOf(page);
  /** Palec przesunął stronę — puszczenie nie może „kliknąć” elementu pod spodem. */
  const dragged = useRef(false);

  const go = (p: NavId) => {
    location.hash = p === 'bitwa' ? '#/' : `#/${p}`;
  };

  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // pierwsze ustawienie bez animacji, potem sprężynka do wybranej strony
  const placed = useRef(false);
  useEffect(() => {
    if (!width) return;
    const target = -index * width;
    if (!placed.current || reduced) {
      x.set(target);
      placed.current = true;
      return;
    }
    const c = animate(x, target, { type: 'spring', stiffness: 260, damping: 32 });
    return () => c.stop();
  }, [index, width, reduced, x]);

  return (
    <div className="home">
      <TopBar onSwietliki={() => go('sklep')} admin={!!shop.shop?.admin} />

      <div
        className="home__viewport"
        ref={viewport}
        onScroll={(e) => {
          // starsze przeglądarki bez overflow: clip — nie pozwól fokusowi przesunąć stron
          if (e.currentTarget.scrollLeft) e.currentTarget.scrollLeft = 0;
        }}
      >
        <motion.div
          className="home__track"
          style={{ x }}
          drag="x"
          dragDirectionLock
          dragMomentum={false}
          dragElastic={0.18}
          dragConstraints={{ left: -(PAGES.length - 1) * width, right: 0 }}
          onPointerDownCapture={() => {
            dragged.current = false;
          }}
          onDrag={(_, info) => {
            if (Math.abs(info.offset.x) > 8) dragged.current = true;
          }}
          onClickCapture={(e) => {
            if (!dragged.current) return;
            dragged.current = false;
            e.stopPropagation();
            e.preventDefault();
          }}
          onDragEnd={(_, info) => {
            const dx = info.offset.x;
            const v = info.velocity.x;
            let next = index;
            if (dx < -60 || v < -500) next = Math.min(PAGES.length - 1, index + 1);
            else if (dx > 60 || v > 500) next = Math.max(0, index - 1);
            if (next !== index) {
              sfx.play('whoosh');
              go(PAGES[next]);
            } else {
              animate(x, -index * width, { type: 'spring', stiffness: 260, damping: 32 });
            }
          }}
        >
          {PAGES.map((p) => (
            <section key={p} className="home__page" aria-hidden={p !== page} {...((p !== page ? { inert: '' } : {}) as object)}>
              {p === 'bitwa' && <Polana active={page === 'bitwa'} show={show} goTo={go} />}
              {p === 'znajomi' && <Friends embedded />}
              {p === 'sklep' && <Sklep state={shop} active={page === 'sklep'} show={show} />}
              {p === 'szafa' && <Szafa active={page === 'szafa'} show={show} goShop={() => go('sklep')} />}
              {p === 'ranking' && <Ranking />}
            </section>
          ))}
        </motion.div>
      </div>

      <div className="home__nav">
        <BottomNav value={page} onChange={go} badges={{ znajomi: incoming.length, sklep: giftWaiting(shop.shop) ? 1 : 0 }} />
      </div>
      {toast}
    </div>
  );
}
