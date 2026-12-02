-- WYGENEROWANE przez server/scripts/gen-items-sql.ts — nie edytuj ręcznie.
insert into public.items (id, name, slot, rarity, crates) values
  ('skin_classic', 'Klasyczny groszek', 'skin', 'common', array[]::text[]),
  ('skin_moss', 'Mchowy', 'skin', 'rare', array['strączek']::text[]),
  ('skin_moon', 'Księżycowy', 'skin', 'rare', array['strączek']::text[]),
  ('skin_night', 'Nocne Niebo', 'skin', 'epic', array['strączek']::text[]),
  ('skin_blossom', 'Kwiat Wiśni', 'skin', 'epic', array['strączek']::text[]),
  ('skin_gold', 'Złoty Groszek', 'skin', 'legendary', array['strączek']::text[]),
  ('eyes_blue', 'Niebieskie', 'eyes', 'common', array[]::text[]),
  ('eyes_brown', 'Brązowe', 'eyes', 'common', array[]::text[]),
  ('eyes_green', 'Zielone', 'eyes', 'common', array[]::text[]),
  ('eyes_hazel', 'Orzechowe', 'eyes', 'common', array[]::text[]),
  ('emote_calm', 'Spokój', 'emote', 'common', array[]::text[]),
  ('emote_happy', 'Radość', 'emote', 'common', array['strączek']::text[]),
  ('emote_sad', 'Smutek', 'emote', 'common', array['strączek']::text[]),
  ('emote_smug', 'Pewniak', 'emote', 'rare', array['strączek']::text[]),
  ('emote_angry', 'Złość', 'emote', 'rare', array['strączek']::text[]),
  ('emote_shocked', 'Szok', 'emote', 'epic', array['strączek']::text[]),
  ('hat_acorn', 'Czapeczka z Żołędzia', 'head', 'common', array['strączek']::text[]),
  ('hat_leaf', 'Listek', 'head', 'common', array['strączek']::text[]),
  ('glasses_pixel', 'Pikselowe Okulary', 'face', 'epic', array['strączek']::text[]),
  ('lantern', 'Latarenka', 'back', 'rare', array['strączek']::text[]),
  ('leaf_wings', 'Skrzydła z Liści', 'back', 'epic', array['strączek']::text[])
on conflict (id) do update set
  name = excluded.name, slot = excluded.slot, rarity = excluded.rarity, crates = excluded.crates;
