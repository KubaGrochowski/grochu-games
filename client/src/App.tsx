import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import type { GameId } from '@grochu/shared';
import { GameBackground } from './world/GameBackground';
import { setWorldCalm } from './world/calm';
import { Home, pageFromHash } from './screens/home/Home';
import { InviteAccept } from './screens/InviteAccept';
import { AuthProvider, useAuth } from './auth/useAuth';
import { AuthGate } from './auth/AuthGate';
import { ConnectionsProvider, useConnections } from './social/useConnections';
import { reportBoot, useAppBoot } from './lib/boot';
import { LoadingScreen } from './screens/loading/LoadingScreen';
import { PresenceProvider, usePresence } from './social/usePresence';
import { BattleProvider, useBattle } from './battle/useBattle';
import { BattleScreen } from './battle/BattleScreen';
import { ChallengeModal } from './battle/ChallengeModal';
import { INVITE_RE, rememberPendingInvite, takePendingInvite } from './social/pendingInvite';

// narzędzia do podglądu — osobne pliki, gracze ich nie pobierają
const Catalog = lazy(() => import('./screens/Catalog').then((m) => ({ default: m.Catalog })));
const AdminGifts = lazy(() => import('./screens/AdminGifts').then((m) => ({ default: m.AdminGifts })));
const GameTest = lazy(() => import('./screens/GameTest').then((m) => ({ default: m.GameTest })));

function useHash() {
  const [hash, setHash] = useState(() => location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

function Routes({ hash }: { hash: string }) {
  const invite = hash.match(INVITE_RE)?.[1];
  if (invite) return <InviteAccept key={invite} code={invite.toLowerCase()} />;
  if (hash.startsWith('#/katalog')) return <Catalog />;
  if (hash.startsWith('#/admin/prezenty')) return <AdminGifts />;
  const game = hash.match(GAME_RE)?.[1] as GameId | undefined;
  if (game) return <GameTest key={game} gameId={game} />;
  return <Home page={pageFromHash(hash)} />;
}

/** W trakcie bitwy jej ekran zastępuje resztę (ogródek wraca po „Do ogródka”). */
function Screen({ hash }: { hash: string }) {
  const { inBattle } = useBattle();
  return inBattle ? (
    <BattleScreen />
  ) : (
    <Suspense fallback={null}>
      <Routes hash={hash} />
    </Suspense>
  );
}

const GAME_RE = /^#\/gra\/([a-z]+)/;

/** W minigrze znajomi widzą „W grze” zamiast „Online”. */
function StatusSync({ hash }: { hash: string }) {
  const { setMyStatus } = usePresence();
  const { inBattle } = useBattle();
  const inGame = inBattle || GAME_RE.test(hash);
  useEffect(() => setMyStatus(inGame ? 'ingame' : 'online'), [inGame, setMyStatus]);
  useEffect(() => {
    setWorldCalm(inGame);
    return () => setWorldCalm(false);
  }, [inGame]);
  return null;
}

/** Zgłasza ekranowi ładowania, co już działa: kanał na żywo, lista znajomych, trwająca bitwa. */
function BootReport() {
  const { connected } = usePresence();
  const { loading, error, reload } = useConnections();
  const { inBattle } = useBattle();
  useEffect(
    () => reportBoot({ realtime: connected, friends: !loading && !error, inBattle, reload: () => void reload() }),
    [connected, loading, error, inBattle, reload],
  );
  return null;
}

/**
 * Ekran ładowania na wierzchu, a pod nim aplikacja łączy się z bazą. Sam ogródek powstaje dopiero,
 * gdy strąk się zamknie (`open`) — nie zabiera klatek animacji — i chwilę później ładowanie znika.
 */
function Boot({ hash }: { hash: string }) {
  const boot = useAppBoot();
  const { look } = useAuth();
  const [open, setOpen] = useState(false);
  const [curtain, setCurtain] = useState(true);
  const done = useCallback(() => setOpen(true), []);

  useEffect(() => {
    if (boot.inBattle) setOpen(true);
  }, [boot.inBattle]);
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => setCurtain(false), 60);
    return () => window.clearTimeout(t);
  }, [open]);

  return (
    <>
      {open && <GameBackground />}
      <AuthGate hold={!open}>
        <ConnectionsProvider>
          <PresenceProvider>
            <BattleProvider>
              <BootReport />
              <StatusSync hash={hash} />
              {open && (
                <>
                  <Screen hash={hash} />
                  <ChallengeModal />
                </>
              )}
            </BattleProvider>
          </PresenceProvider>
        </ConnectionsProvider>
      </AuthGate>
      <AnimatePresence>
        {curtain && <LoadingScreen key="load" progress={boot.progress} status={boot.status} onRetry={boot.retry} onDone={done} look={look} />}
      </AnimatePresence>
    </>
  );
}

/**
 * Routing po hashu:
 * - `#/`, `#/sklep`, `#/szafa`, `#/znajomi`, `#/ranking` — ekran główny (strony przewijane palcem)
 * - `#/dodaj/<kod>` — wejście z linku-zaproszenia
 * - `#/gra/<id>` — offline'owy tester minigry
 * - `#/katalog` — katalog komponentów
 * - `#/admin/prezenty` — kalendarz prezentów (dostęp sprawdza baza)
 * Wszystko za bramką logowania (konto + profil z nickiem i tagiem).
 */
export function App() {
  const hash = useHash();

  // kod z linku-zaproszenia przeżywa logowanie magic linkiem
  useEffect(() => {
    const code = location.hash.match(INVITE_RE)?.[1];
    if (code) rememberPendingInvite(code.toLowerCase());
    else if (!location.hash || location.hash === '#') {
      const pending = takePendingInvite();
      if (pending) location.hash = `#/dodaj/${pending}`;
    }
  }, []);

  return (
    <AuthProvider>
      <Boot hash={hash} />
    </AuthProvider>
  );
}
