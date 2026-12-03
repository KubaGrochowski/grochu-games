-- WYGENEROWANE przez server/scripts/gen-items-sql.ts — nie edytuj ręcznie.
insert into public.items (id, name, slot, rarity, crates) values
  ('skin_classic', 'Klasyczny groszek', 'skin', 'common', array[]::text[]),
  ('skin_moss', 'Mchowy', 'skin', 'rare', array['strączek', 'złoty_strąk']::text[]),
  ('skin_moon', 'Księżycowy', 'skin', 'rare', array['strączek', 'złoty_strąk']::text[]),
  ('skin_night', 'Nocne Niebo', 'skin', 'epic', array['strączek', 'złoty_strąk']::text[]),
  ('skin_blossom', 'Kwiat Wiśni', 'skin', 'epic', array['strączek', 'złoty_strąk']::text[]),
  ('skin_gold', 'Złoty Groszek', 'skin', 'legendary', array['strączek', 'złoty_strąk']::text[]),
  ('eyes_blue', 'Niebieskie', 'eyes', 'common', array[]::text[]),
  ('eyes_brown', 'Brązowe', 'eyes', 'common', array[]::text[]),
  ('eyes_green', 'Zielone', 'eyes', 'common', array[]::text[]),
  ('eyes_hazel', 'Orzechowe', 'eyes', 'common', array[]::text[]),
  ('emote_calm', 'Spokój', 'emote', 'common', array[]::text[]),
  ('emote_happy', 'Radość', 'emote', 'common', array['strączek', 'złoty_strąk']::text[]),
  ('emote_sad', 'Smutek', 'emote', 'common', array['strączek', 'złoty_strąk']::text[]),
  ('emote_smug', 'Pewniak', 'emote', 'rare', array['strączek', 'złoty_strąk']::text[]),
  ('emote_angry', 'Złość', 'emote', 'rare', array['strączek', 'złoty_strąk']::text[]),
  ('emote_shocked', 'Szok', 'emote', 'epic', array['strączek', 'złoty_strąk']::text[]),
  ('hat_acorn', 'Czapeczka z Żołędzia', 'head', 'common', array['strączek', 'złoty_strąk']::text[]),
  ('hat_leaf', 'Listek', 'head', 'common', array['strączek', 'złoty_strąk']::text[]),
  ('glasses_pixel', 'Pikselowe Okulary', 'face', 'epic', array['strączek', 'złoty_strąk']::text[]),
  ('lantern', 'Latarenka', 'back', 'rare', array['strączek', 'złoty_strąk']::text[]),
  ('leaf_wings', 'Skrzydła z Liści', 'back', 'epic', array['strączek', 'złoty_strąk']::text[])
on conflict (id) do update set
  name = excluded.name, slot = excluded.slot, rarity = excluded.rarity, crates = excluded.crates;
