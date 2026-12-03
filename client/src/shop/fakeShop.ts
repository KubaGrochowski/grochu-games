import { CRATES, REWARD_CRATE, REWARD_MAX, addDays, nextRefresh, warsaw, type CrateCounts, type CrateId, type GiftState, type Reward, type ShopState } from '@grochu/shared';

/** Sklep bez bazy (tryb demo i katalog) — odwzorowuje 0015_shop.sql; zegar i portfel podaje właściciel. */
export class FakeShop {
  private gifts: Record<string, Reward[]>;
  private claimed: Set<string>;
  private crates: Record<CrateId, number> = { strączek: 0, złoty_strąk: 0 };

  constructor(
    private now: () => number,
    private wallet: { swietliki: number },
  ) {
    const d = (n: number) => addDays(this.today(), n);
    this.gifts = {
      [d(-2)]: [{ type: 'straczek', amount: 1 }],
      [d(-1)]: [{ type: 'swietliki', amount: 150 }],
      [d(0)]: [{ type: 'swietliki', amount: 300 }],
      [d(1)]: [{ type: 'straczek', amount: 1 }],
      [d(2)]: [{ type: 'straczek', amount: 2 }],
      [d(4)]: [{ type: 'zloty_strak', amount: 1 }],
    };
    this.claimed = new Set([d(-2)]);
  }

  private today() {
    return warsaw(this.now()).date;
  }

  takeCrate(id: CrateId): CrateCounts {
    if (!this.crates[id]) throw new Error('no_crates');
    this.crates[id]--;
    return { ...this.crates };
  }

  call(fn: string, args: Record<string, unknown> = {}): unknown {
    const today = this.today();
    switch (fn) {
      case 'shop_get': {
        const state = (d: string): GiftState => (this.claimed.has(d) ? 'claimed' : d === today ? 'today' : d < today ? 'missed' : 'future');
        return {
          now: this.now(),
          today,
          refreshAt: nextRefresh(this.now()),
          gifts: Object.keys(this.gifts)
            .filter((d) => d >= addDays(today, -2))
            .sort()
            .map((date) => ({ date, rewards: this.gifts[date], state: state(date) })),
          offers: Object.values(CRATES).map((c) => ({ type: 'crate' as const, id: c.id, price: c.price })),
          crates: { ...this.crates },
          balance: this.wallet.swietliki,
          admin: true,
        } satisfies ShopState;
      }
      case 'gift_claim': {
        const date = args.p_date as string;
        if (date !== today) throw new Error('gift_not_today');
        const rewards = this.gifts[date];
        if (!rewards) throw new Error('gift_missing');
        if (this.claimed.has(date)) throw new Error('gift_claimed');
        this.claimed.add(date);
        for (const r of rewards) {
          const crate = REWARD_CRATE[r.type];
          if (crate) this.crates[crate] += r.amount;
          else this.wallet.swietliki += r.amount;
        }
        return { rewards, balance: this.wallet.swietliki, crates: { ...this.crates } };
      }
      case 'crate_buy': {
        const c = CRATES[args.p_crate as CrateId];
        if (this.wallet.swietliki < c.price) throw new Error('not_enough_swietliki');
        this.wallet.swietliki -= c.price;
        this.crates[c.id]++;
        return { crates: { ...this.crates }, balance: this.wallet.swietliki };
      }
      case 'admin_set_gift': {
        const date = args.p_date as string;
        const rewards = args.p_rewards as Reward[] | null;
        if (date < today) throw new Error('gift_past');
        if (rewards?.some((r) => !Number.isInteger(r.amount) || r.amount < 1 || r.amount > REWARD_MAX[r.type])) throw new Error('bad_gift');
        if (rewards) this.gifts[date] = rewards;
        else delete this.gifts[date];
        return this.call('admin_gifts');
      }
      case 'admin_gifts':
        return Array.from({ length: 14 }, (_, i) => addDays(today, i)).map((date) => ({ date, rewards: this.gifts[date] ?? null }));
      default:
        throw new Error(`Sklep bez bazy nie zna: ${fn}`);
    }
  }
}
