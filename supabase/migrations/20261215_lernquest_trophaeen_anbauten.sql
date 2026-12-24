-- Lernquest „Trophäen und Anbauten“ (Projekt „baukasten“, Auftrag des Nutzers vom 24.12.2026):
--   1. Anbauten: Dinge an der Hauswand (platz 'anbau') und auf dem Dach ('dach'), aus Truhen, Schmiede und Laden wie Möbel.
--      lq_haus.aussen hat dafür bis zu vier Plätze: [vorn, hinten, Anbau, Dach].
--   2. Trophäen beim Besuch: lq_besuch schickt die Abzeichen des Kindes als Stufe (1 Bronze, 2 Silber, 3 Gold), nur
--      verdiente, keine Zahlen, keine Zeiten.
--   3. Namen an den Häusern auch für Kinder (dieselben Namen wie auf der Klassenseite), damit man Freunde besuchen kann.
--   4. Abzeichen „Sammler“ zählt Möbel mit, und Schmieden nimmt nichts davon weg (daten.geschmiedet).
-- Dieselben Regeln stehen in src/lernquest/moebel.ts, schmiede.ts und rules.ts (ABZEICHEN); Tests vergleichen beide.
-- Ältere Apps laufen weiter: Anbauten bekommt nur, wessen App sie kennt (p_anbau); schickt eine App nur zwei Plätze
-- draußen, bleiben Anbau und Dach, wie sie sind. Ohne diese Migration zeigt die App nichts davon (`anbauten` fehlt).

alter table public.lq_moebel drop constraint lq_moebel_platz_check;
alter table public.lq_moebel add constraint lq_moebel_platz_check check (platz in ('boden', 'teppich', 'wand', 'aussen', 'anbau', 'dach'));

insert into public.lq_moebel (id, seltenheit, platz, start, quest) values
  ('m-schuppen', 0, 'anbau', false, false),
  ('m-gewaechshaus', 1, 'anbau', false, false),
  ('m-backofen', 1, 'anbau', false, false),
  ('m-rundturm', 2, 'anbau', false, false),
  ('m-windmuehle', 2, 'anbau', false, false),
  ('m-sternkuppel', 3, 'anbau', false, false),
  ('m-kristallturm', 4, 'anbau', false, false),
  ('m-dachgaube', 0, 'dach', false, false),
  ('m-dachgarten', 0, 'dach', false, false),
  ('m-taubenschlag', 1, 'dach', false, false),
  ('m-windrad', 1, 'dach', false, false),
  ('m-ausguck', 2, 'dach', false, false),
  ('m-ballon', 3, 'dach', false, false),
  ('m-wolkenschloss', 4, 'dach', false, false);

create or replace function public.lq_stand_json(k public.lq_kind) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'xp', k.xp,
    'xpHeute', case when k.xp_tag = (now() at time zone 'Europe/Berlin')::date then k.xp_heute else 0 end,
    'bestwerte', coalesce(k.daten -> 'bestwerte', '{}'::jsonb),
    'tage', coalesce(k.daten -> 'tage', '[]'::jsonb),
    'leitner', coalesce(k.daten -> 'leitner', '{}'::jsonb),
    'muenzen', k.muenzen,
    'muenzenHeute', case when k.muenzen_tag = (now() at time zone 'Europe/Berlin')::date then k.muenzen_heute else 0 end,
    'truhen', k.truhen,
    'pech', k.pech,
    'inventar', to_jsonb(k.inventar),
    'avatar', k.avatar,
    'klassenpunkte', k.klassenpunkte,
    'sterneRest', coalesce((k.daten ->> 'sterneRest')::int, 0),
    'sterneStationen', coalesce(k.daten -> 'sterneStationen', '{}'::jsonb),
    'sterneWoche', case when k.daten -> 'sterneWoche' ->> 'woche' = public.lq_woche()::date::text
                     then (k.daten -> 'sterneWoche' ->> 'n')::int else 0 end,
    'klassenAufgabe', public.lq_klassen_aufgabe(k.klasse),
    'klassenTruhe', coalesce(k.daten ->> 'klassenTruhe' = public.lq_woche()::date::text, false),
    'willkommen', k.daten ? 'willkommen',
    -- Neu: die besiegten Wächter (Regionen, 20261208), damit Karte und Held sie auf jedem Gerät zeigen.
    'waechter', case when jsonb_typeof(k.daten -> 'waechter') = 'array' then k.daten -> 'waechter' else '[]'::jsonb end,
    -- Lernzeit heute (Sekunden in Runden) und das Limit der Klasse in Minuten (null: keins).
    'zeit', jsonb_build_object('tag', ((now() at time zone 'Europe/Berlin')::date)::text,
      'sekunden', case when k.zeit_tag = (now() at time zone 'Europe/Berlin')::date then k.zeit_heute else 0 end,
      'limit', (select l.zeit_limit from public.lq_klasse l where l.id = k.klasse)),
    -- Neu: Ist die Klasse im Umbau, zeigt die App die Umbau-Seite.
    'umbau', (select l.umbau from public.lq_klasse l where l.id = k.klasse),
    -- Neu (Dorf 2.0): Möbel, Heldenpfad, Talente, Geschichten. Fehlt `moebel`, zeigt die App nichts davon.
    'moebel', to_jsonb(k.moebel),
    'pfad', coalesce((k.daten ->> 'pfad')::int, 1),
    'talente', coalesce(k.daten -> 'talente', '{}'::jsonb),
    'quests', coalesce(k.daten -> 'quests', '[]'::jsonb),
    'questTag', k.daten ->> 'questTag',
    -- Neu: Der Server kennt Anbauten und Trophäen; so oft hat das Kind geschmiedet.
    'anbauten', true,
    'geschmiedet', coalesce((k.daten ->> 'geschmiedet')::int, 0)
  ) || case when k.daten -> 'aufgaben' ->> 'tag' = ((now() at time zone 'Europe/Berlin')::date)::text
         then jsonb_build_object('aufgaben', k.daten -> 'aufgaben') else '{}'::jsonb end
$$;

/** Die Abzeichen eines Kindes als Stufe 1 bis 3, nur verdiente (ABZEICHEN und abzeichenWerte in rules.ts). */
create function public.lq_abzeichen(k public.lq_kind) returns jsonb
language sql stable set search_path = '' as $$
  with stationen as (
    select p.daten -> 'modul' ->> 'id' as modul,
           case when jsonb_typeof(p.daten -> 'modul' -> 'stunden') = 'array' then jsonb_array_length(p.daten -> 'modul' -> 'stunden') else 0 end as alle,
           greatest(public.lq_sterne(k.daten -> 'bestwerte' -> p.stunde, public.lq_stufen(p.daten -> 'uebungen')),
                    coalesce((k.daten -> 'sterneStationen' ->> p.stunde)::int, 0)) as sterne
      from public.lq_paket p where p.klasse = k.klasse
  ), werte (id, wert, stufen) as (
    values
      ('fleiss', (select count(distinct t.value) from jsonb_array_elements_text(coalesce(k.daten -> 'tage', '[]'::jsonb)) t), array[3, 10, 30]),
      ('gedaechtnis', (select count(*) from jsonb_each(coalesce(k.daten -> 'leitner', '{}'::jsonb)) l where (l.value ->> 0)::int >= 4), array[10, 40, 120]),
      ('sterne', (select coalesce(sum(s.sterne), 0) from stationen s), array[5, 20, 50]),
      ('perfekt', (select count(*) from jsonb_each(coalesce(k.daten -> 'bestwerte', '{}'::jsonb)) b,
                     jsonb_array_elements(case when jsonb_typeof(b.value) = 'array' then b.value else '[]'::jsonb end) w
                    where jsonb_typeof(w.value) = 'number' and (w.value #>> '{}')::numeric >= 100), array[1, 5, 15]),
      ('entdecker', (select count(*) from stationen s where s.sterne > 0), array[2, 8, 20]),
      ('regionen', (select count(*) from (
                      select s.modul from stationen s where s.modul is not null group by s.modul
                      having max(s.alle) > 0 and count(*) filter (where s.sterne > 0) >= max(s.alle)) r), array[1, 3, 6]),
      ('sammler', cardinality(k.inventar) + cardinality(k.moebel) + coalesce((k.daten ->> 'geschmiedet')::int, 0), array[5, 15, 35]),
      ('aufsteiger', public.lq_heldenstufe(k.xp), array[3, 8, 16])
  ), stufe as (
    select w.id, (select count(*) from unnest(w.stufen) g where w.wert >= g) as n from werte w
  )
  select coalesce(jsonb_object_agg(s.id, s.n), '{}'::jsonb) from stufe s where s.n > 0
$$;
revoke execute on function public.lq_abzeichen(public.lq_kind) from public, anon, authenticated;

/** Wie bisher; die Namen an den Häusern sehen jetzt auch die Kinder der Klasse, nicht nur die Lehrkraft. An leeren
 *  Grundstücken steht für Kinder kein Name. */
create or replace function public.lq_dorf_json(p_klasse uuid, p_kind uuid default null) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'an', l.dorf,
    'projekt', (select jsonb_build_object('id', p.id, 'gebaeude', p.gebaeude, 'ziel', p.ziel, 'stand', p.stand, 'belohnung', p.belohnung,
                  'helfer', (select count(distinct s.kind) from public.lq_spende s join public.lq_kind c on c.id = s.kind
                              where s.projekt = p.id and c.geloescht is null))
                from public.lq_dorf_projekt p where p.klasse = l.id and p.fertig is null),
    'fertig', coalesce((select jsonb_agg(jsonb_build_object('gebaeude', p.gebaeude, 'belohnung', p.belohnung,
                  'fertig', to_char(p.fertig at time zone 'Europe/Berlin', 'YYYY-MM-DD'),
                  'stifter', coalesce((select jsonb_agg(x.name order by x.name) from (
                      select distinct c.name from public.lq_spende s join public.lq_kind c on c.id = s.kind
                       where s.projekt = p.id and c.geloescht is null) x), '[]'::jsonb)
                ) order by p.fertig) from public.lq_dorf_projekt p where p.klasse = l.id and p.fertig is not null), '[]'::jsonb),
    'woche', case when p_kind is null then null else public.lq_spende_woche(p_kind) end,
    'haeuser', jsonb_build_object(
      'an', l.haeuser,
      'gruesse', case when p_kind is null then 0 else (select count(*) from public.lq_gruss g where g.an = p_kind and g.tag > (now() at time zone 'Europe/Berlin')::date - 7) end,
      'plaetze', case when p_kind is not null and not l.haeuser then '[]'::jsonb else coalesce((
          select jsonb_agg(jsonb_build_object('stufe', h.stufe, 'name', case when p_kind is null or h.stufe is not null then c.name end, 'aussehen', h.aussehen, 'aussen', h.aussen) order by c.erstellt, c.id)
            from public.lq_kind c left join public.lq_haus h on h.kind = c.id
           where c.klasse = l.id and c.geloescht is null), '[]'::jsonb) end,
      'ich', case when p_kind is null or not l.haeuser then null else (
          select x.nr - 1 from (select c.id, row_number() over (order by c.erstellt, c.id) as nr
                                  from public.lq_kind c where c.klasse = l.id and c.geloescht is null) x
           where x.id = p_kind) end
    )
  )
  from public.lq_klasse l where l.id = p_klasse
$$;

drop function public.lq_truhe_oeffnen(text, boolean);
/** Öffnet eine Truhe. Wie bisher; Anbauten sind dabei, wenn die App sie kennt (p_anbau). */
create function public.lq_truhe_oeffnen(p_token text, p_moebel boolean default false, p_anbau boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k public.lq_kind := public.lq_sitzung_pruefen(p_token);
  r double precision := random() * 100;
  s int;
  nur_muenzen boolean := r < 55;
  t public.lq_teil;
  m public.lq_moebel;
  doppelt boolean := false;
  wert int := 0;
begin
  select c.* into k from public.lq_kind c where c.id = k.id for update;
  if k.truhen < 1 then raise exception 'ungueltig'; end if;
  if nur_muenzen then
    -- Münzen: 10 (12 %), 15 (18 %), 25 (16 %), 40 (9 %); 10 und 15 zählen als gewöhnlich, 25 und 40 als ungewöhnlich.
    wert := case when r < 12 then 10 when r < 30 then 15 when r < 46 then 25 else 40 end;
    s := case when r < 30 then 0 else 1 end;
  else
    s := case when r < 80 then 0 when r < 92 then 1 when r < 97.5 then 2 when r < 99.5 then 3 else 4 end;
  end if;
  if s < 2 and k.pech >= 6 - coalesce((k.daten -> 'talente' ->> 'glueck')::int, 0) then
    nur_muenzen := false;
    wert := 0;
    r := random() * 17;
    s := case when r < 12 then 2 when r < 16 then 3 else 4 end;
  end if;
  if not nur_muenzen and coalesce(p_moebel, false) and random() < 0.4 then
    select * into m from public.lq_moebel x where x.seltenheit = s and not x.start and not x.quest
      and (coalesce(p_anbau, false) or x.platz not in ('anbau', 'dach')) order by random() limit 1;
  end if;
  if not nur_muenzen and m.id is null then
    select * into t from public.lq_teil x where not x.start and x.aktiv and not x.nur_laden
     order by abs(x.seltenheit - s), x.seltenheit desc, random() limit 1;
    if t.id is null then
      nur_muenzen := true;
      s := 0;
      wert := 15;
    else
      s := t.seltenheit;
    end if;
  end if;
  if not nur_muenzen then
    doppelt := case when m.id is null then t.id = any (k.inventar) else m.id = any (k.moebel) end;
    if doppelt then wert := (array[10, 20, 40, 80, 150])[s + 1]; end if;
  end if;
  update public.lq_kind set truhen = truhen - 1, pech = case when s >= 2 then 0 else pech + 1 end,
    inventar = case when t.id is null or doppelt then inventar else inventar || t.id end,
    moebel = case when m.id is null or doppelt then moebel else moebel || m.id end, muenzen = muenzen + wert
   where id = k.id returning * into k;
  return jsonb_build_object('teil', t.id, 'moebel', m.id, 'seltenheit', s, 'doppelt', doppelt, 'muenzen', wert, 'stand', public.lq_stand_json(k));
end;
$$;

drop function public.lq_schmieden(text, text, text);
/** Schmiedet zwei Dinge einer Seltenheit zu einem zufälligen, noch nicht gefundenen der nächsten. 'benutzt': eins wird
 *  getragen oder steht im Haus; 'alles': in der nächsten Seltenheit gibt es nichts Neues mehr. Anbauten nur mit p_anbau. */
create function public.lq_schmieden(p_token text, p_a text, p_b text, p_anbau boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k public.lq_kind := public.lq_sitzung_pruefen(p_token);
  h public.lq_haus;
  z record;
  ein record;
  n int := 0;
  s int;
begin
  if p_a is null or p_b is null or p_a = p_b then raise exception 'ungueltig'; end if;
  select c.* into k from public.lq_kind c where c.id = k.id for update;
  select * into h from public.lq_haus x where x.kind = k.id for update;
  for ein in
    select t.id, t.seltenheit from public.lq_teil t
     where t.id in (p_a, p_b) and t.id = any (k.inventar) and not t.start and not (t.nur_truhe and t.nur_laden)
    union all
    select m.id, m.seltenheit from public.lq_moebel m
     where m.id in (p_a, p_b) and m.id = any (k.moebel) and not m.start and not m.quest
  loop
    if ein.seltenheit >= 4 or (s is not null and s <> ein.seltenheit) then raise exception 'ungueltig'; end if;
    s := ein.seltenheit;
    n := n + 1;
    if ein.id = 'frisur-' || public.lq_frisur_von(k.avatar)
       or exists (select 1 from jsonb_each_text(k.avatar) e where e.key in ('kopf', 'augen', 'kleidung', 'werkzeug', 'begleiter', 'hintergrund') and e.value = ein.id)
       or coalesce(h.aussen ? ein.id, false)
       or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(h.innen -> 'dinge') = 'array' then h.innen -> 'dinge' else '[]'::jsonb end) d where d ->> 0 = ein.id) then
      raise exception 'benutzt';
    end if;
  end loop;
  if n <> 2 then raise exception 'ungueltig'; end if;
  select x.id, x.moebel into z from (
    select t.id, false as moebel from public.lq_teil t
     where t.seltenheit = s + 1 and not t.start and t.aktiv and not t.nur_laden and not t.id = any (k.inventar)
    union all
    select m.id, true from public.lq_moebel m
     where m.seltenheit = s + 1 and not m.start and not m.quest and not m.id = any (k.moebel)
       and (coalesce(p_anbau, false) or m.platz not in ('anbau', 'dach'))
  ) x order by random() limit 1;
  if z.id is null then raise exception 'alles'; end if;
  update public.lq_kind c set
    inventar = array_remove(array_remove(c.inventar, p_a), p_b) || case when z.moebel then '{}'::text[] else array[z.id] end,
    moebel = array_remove(array_remove(c.moebel, p_a), p_b) || case when z.moebel then array[z.id] else '{}'::text[] end,
    -- Aus zwei wird eins: Das Abzeichen „Sammler“ soll dadurch nicht kleiner werden.
    daten = jsonb_set(c.daten, '{geschmiedet}', to_jsonb(coalesce((c.daten ->> 'geschmiedet')::int, 0) + 1))
   where c.id = k.id returning * into k;
  return jsonb_build_object('teil', case when z.moebel then null else z.id end, 'moebel', case when z.moebel then z.id else null end,
    'seltenheit', s + 1, 'stand', public.lq_stand_json(k));
end;
$$;

/** Zimmer und die Plätze draußen: vorn, hinten, ab der Hütte auch Anbau und Dach. */
create or replace function public.lq_haus_einrichten(p_token text, p_innen jsonb, p_aussen jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k public.lq_kind := public.lq_sitzung_pruefen(p_token);
  stufe_jetzt int;
  aussen_alt jsonb;
  aussen_neu jsonb;
begin
  if not public.lq_haeuser_an(k.klasse) then raise exception 'ungueltig'; end if;
  select c.* into k from public.lq_kind c where c.id = k.id for update;
  select h.stufe, h.aussen into stufe_jetzt, aussen_alt from public.lq_haus h where h.kind = k.id for update;
  if stufe_jetzt is null or not public.lq_innen_ok(p_innen, stufe_jetzt, k.moebel) then raise exception 'ungueltig'; end if;
  if coalesce(jsonb_typeof(p_aussen), '') <> 'array' then raise exception 'ungueltig'; end if;
  -- Ältere Apps schicken nur die zwei Plätze im Garten: Anbau und Dach bleiben dann, wie sie sind.
  aussen_neu := case when jsonb_array_length(p_aussen) = 2 and jsonb_array_length(aussen_alt) = 4
                     then p_aussen || jsonb_build_array(aussen_alt -> 2, aussen_alt -> 3) else p_aussen end;
  if jsonb_array_length(aussen_neu) not in (2, 4) or (aussen_neu ->> 0) = (aussen_neu ->> 1)
     or exists (select 1 from jsonb_array_elements(aussen_neu) with ordinality e(value, nr)
                 where jsonb_typeof(e.value) <> 'null'
                   and (jsonb_typeof(e.value) <> 'string' or (e.nr > 2 and stufe_jetzt < 1)
                        or not public.lq_moebel_ok(e.value #>> '{}', array[(array['aussen', 'aussen', 'anbau', 'dach'])[e.nr::int]], k.moebel))) then
    raise exception 'ungueltig';
  end if;
  update public.lq_haus set innen = p_innen, aussen = aussen_neu where kind = k.id;
  return jsonb_build_object('dorf', public.lq_dorf_json(k.klasse, k.id));
end;
$$;

/** Besuch bei Grundstück p_platz der eigenen Klasse (auch beim eigenen Haus, dann mit den Grüßen der letzten 14 Tage). Mit den Trophäen. */
create or replace function public.lq_besuch(p_token text, p_platz int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k public.lq_kind := public.lq_sitzung_pruefen(p_token);
  b public.lq_kind;
  h public.lq_haus;
  heute date := (now() at time zone 'Europe/Berlin')::date;
begin
  if p_platz is null or p_platz not between 0 and 500 or not public.lq_haeuser_an(k.klasse) then raise exception 'ungueltig'; end if;
  select c.* into b from public.lq_kind c where c.id = public.lq_platz_kind(k.klasse, p_platz);
  select * into h from public.lq_haus x where x.kind = b.id;
  if b.id is null or h.kind is null then raise exception 'ungueltig'; end if;
  return jsonb_build_object(
    'platz', p_platz, 'ich', b.id = k.id, 'name', b.name, 'avatar', b.avatar, 'heldenstufe', public.lq_heldenstufe(b.xp),
    'haus', h.stufe, 'aussehen', h.aussehen, 'aussen', h.aussen, 'innen', h.innen,
    'waechter', case when jsonb_typeof(b.daten -> 'waechter') = 'array' then jsonb_array_length(b.daten -> 'waechter') else 0 end,
    'quests', jsonb_array_length(coalesce(b.daten -> 'quests', '[]'::jsonb)),
    'sammlung', cardinality(b.inventar) + cardinality(b.moebel),
    'abzeichen', public.lq_abzeichen(b),
    'gegruesst', exists (select 1 from public.lq_gruss g where g.von = k.id and g.an = b.id and g.tag = heute),
    'rest', greatest(0, 5 - (select count(*) from public.lq_gruss g where g.von = k.id and g.tag = heute)),
    'gruesse', case when b.id <> k.id then '[]'::jsonb else coalesce((
        select jsonb_agg(jsonb_build_object('von', c.name, 'art', g.art, 'tag', g.tag) order by g.tag desc, c.name)
          from public.lq_gruss g join public.lq_kind c on c.id = g.von
         where g.an = k.id and g.tag > heute - 14 and c.geloescht is null and c.klasse = k.klasse), '[]'::jsonb) end
  );
end;
$$;
