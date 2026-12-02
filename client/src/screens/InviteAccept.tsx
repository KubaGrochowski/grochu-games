import { useState } from 'react';
import { Panel } from '../ui/Panel';
import { Button } from '../ui/Button';
import { Pea } from '../pea/Pea';
import { useConnections, type Player } from '../social/useConnections';
import { clearPendingInvite } from '../social/pendingInvite';
import { sfx } from '../lib/sfx';
import './friends.css';

/** Wejście z linku-zaproszenia #/dodaj/<kod>. */
export function InviteAccept({ code }: { code: string }) {
  const { acceptInvite } = useConnections();
  const [busy, setBusy] = useState(false);
  const [friend, setFriend] = useState<Player | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const accept = async () => {
    setBusy(true);
    setErr(null);
    try {
      setFriend(await acceptInvite(code));
      sfx.play('ding');
    } catch (e) {
      sfx.play('thud');
      setErr((e as Error).message);
    } finally {
      clearPendingInvite();
      setBusy(false);
    }
  };

  const leave = (to: string) => {
    clearPendingInvite();
    location.hash = to;
  };

  return (
    <div className="invite-screen">
      <Panel title={friend ? 'Nowy znajomy!' : 'Zaproszenie'}>
        <div className="invite-card">
          {friend ? (
            <>
              <Pea size={110} emote="happy" look={friend.look} />
              <span className="invite-card__nick">
                {friend.nick}
                <span className="friend__tag">#{friend.tag}</span>
              </span>
              <p>Jesteście teraz znajomymi — możecie wyzywać się na pojedynki.</p>
              <Button size="lg" onClick={() => leave('#/znajomi')}>
                Do znajomych
              </Button>
            </>
          ) : (
            <>
              <Pea size={110} emote={err ? 'sad' : 'calm'} />
              <p>Ktoś zaprasza Cię do znajomych w Grochu Games.</p>
              <Button size="lg" disabled={busy} onClick={accept}>
                {busy ? 'Chwila…' : 'Przyjmij zaproszenie'}
              </Button>
              <Button variant="light" onClick={() => leave('')}>
                Nie teraz
              </Button>
            </>
          )}
          {err && <p className="auth__error">{err}</p>}
        </div>
      </Panel>
    </div>
  );
}
