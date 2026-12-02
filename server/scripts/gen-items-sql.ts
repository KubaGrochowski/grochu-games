/**
 * Generuje supabase/seed_items.sql z /shared/src/items.ts (jedno źródło prawdy).
 * Uruchom: npm run db:items — potem wklej plik do Supabase → SQL Editor.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ITEMS } from '@grochu/shared';

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

const rows = ITEMS.map(
  (it) =>
    `  (${q(it.id)}, ${q(it.name)}, ${q(it.slot)}, ${q(it.rarity)}, array[${it.crates.map(q).join(', ')}]::text[])`,
).join(',\n');

const sql = `-- WYGENEROWANE przez server/scripts/gen-items-sql.ts — nie edytuj ręcznie.
insert into public.items (id, name, slot, rarity, crates) values
${rows}
on conflict (id) do update set
  name = excluded.name, slot = excluded.slot, rarity = excluded.rarity, crates = excluded.crates;
`;

const out = fileURLToPath(new URL('../../supabase/seed_items.sql', import.meta.url));
writeFileSync(out, sql);
console.log(`[grochu] zapisano ${ITEMS.length} przedmiotów → supabase/seed_items.sql`);
