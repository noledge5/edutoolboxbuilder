-- Lernquest „Dorf 2.0“ (Projekt „baukasten“, Auftrag des Nutzers vom 23.12.2026):
--   1. Möbel und Dinge fürs Haus (lq_moebel), gefunden in Truhen wie Teile des Helden, zum Teil zu kaufen.
--   2. Zimmer einrichten, zwei Dinge vor dem Haus, mehr Auswahl beim Gestalten.
--   3. Sich besuchen: nur Kinder derselben Klasse, nur wenn die Lehrkraft Dorf und Häuser eingeschaltet hat. Zu sehen sind
--      Name und Held (wie auf der Klassenseite), Haus, Zimmer und ein Regal mit Zahlen; keine Leistungen, keine Zeiten.
--      Ein Gruß ist ein Aufkleber aus einer festen Liste, nie Text: je Haus und Tag einer, höchstens 5 am Tag.
--   4. Schmiede: zwei Dinge einer Seltenheit werden ein zufälliges neues der nächsten (Legendär ausgenommen). Der Server
--      zieht; Getragenes, Aufgestelltes, Startdinge und Dinge aus Geschichten sind geschützt.
--   5. Heldenpfad: Belohnung je Heldenstufe und Talente mit Wirkung (Münzen, Herzen, Schaden, Truhenglück).
--   6. Geschichten (lq_quest): ein Kapitel am Tag, die Belohnung einmal.
-- Dieselben Regeln stehen in src/lernquest/moebel.ts, schmiede.ts, pfad.ts, quests.ts und dorf.ts (AUSSEHEN); Tests
-- vergleichen beide. Ältere Apps laufen weiter: lq_truhe_oeffnen zieht Möbel nur, wenn die App sie kennt (p_moebel).

-- — Tabellen —

create table public.lq_moebel (
  id text primary key check (id ~ '^m-[a-z0-9]{1,24}$'),
  seltenheit int not null check (seltenheit between 0 and 4),
  platz text not null check (platz in ('boden', 'teppich', 'wand', 'aussen')),
  start boolean not null default false,
  quest boolean not null default false
);
create table public.lq_quest (
  id text primary key,
  nr int not null unique,
  ab int not null,
  teil text references public.lq_teil (id),
  moebel text references public.lq_moebel (id)
);
create table public.lq_gruss (
  von uuid not null references public.lq_kind (id) on delete cascade,
  an uuid not null references public.lq_kind (id) on delete cascade,
  tag date not null,
  art text not null check (art in ('stern', 'herz', 'daumen', 'krone')),
  primary key (von, an, tag),
  check (von <> an)
);
create index lq_gruss_an on public.lq_gruss (an, tag);
alter table public.lq_moebel enable row level security;
alter table public.lq_quest enable row level security;
alter table public.lq_gruss enable row level security;
revoke all on public.lq_moebel, public.lq_quest, public.lq_gruss from anon, authenticated;

alter table public.lq_kind add column moebel text[] not null default '{}';
alter table public.lq_haus add column innen jsonb;
alter table public.lq_haus add column aussen jsonb not null default '[null, null]'::jsonb;

insert into public.lq_moebel (id, seltenheit, platz, start, quest) values
  ('m-bett', 0, 'boden', true, false),
  ('m-tisch', 0, 'boden', true, false),
  ('m-hocker', 0, 'boden', true, false),
  ('m-kiste', 0, 'boden', true, false),
  ('m-flickenteppich', 0, 'teppich', false, false),
  ('m-topfpflanze', 0, 'boden', false, false),
  ('m-korb', 0, 'boden', false, false),
  ('m-fass', 0, 'boden', false, false),
  ('m-kerzen', 0, 'boden', false, false),
  ('m-bergbild', 0, 'wand', false, false),
  ('m-wandregal', 0, 'wand', false, false),
  ('m-wimpelkette', 0, 'wand', false, false),
  ('m-vogelhaus', 0, 'aussen', false, false),
  ('m-blumenkuebel', 0, 'aussen', false, false),
  ('m-holzstapel', 0, 'aussen', false, false),
  ('m-sessel', 1, 'boden', false, false),
  ('m-buecherregal', 1, 'boden', false, false),
  ('m-schreibtisch', 1, 'boden', false, false),
  ('m-rundteppich', 1, 'teppich', false, false),
  ('m-standuhr', 1, 'boden', false, false),
  ('m-globus', 1, 'boden', false, false),
  ('m-katzenkorb', 1, 'boden', false, false),
  ('m-weltkarte', 1, 'wand', false, false),
  ('m-spiegel', 1, 'wand', false, false),
  ('m-schubkarre', 1, 'aussen', false, false),
  ('m-vogelscheuche', 1, 'aussen', false, false),
  ('m-kamin', 2, 'boden', false, false),
  ('m-staffelei', 2, 'boden', false, false),
  ('m-aquarium', 2, 'boden', false, false),
  ('m-stehlampe', 2, 'boden', false, false),
  ('m-sternteppich', 2, 'teppich', false, false),
  ('m-wappen', 2, 'wand', false, false),
  ('m-kuckucksuhr', 2, 'wand', false, false),
  ('m-schaukel', 2, 'aussen', false, false),
  ('m-bienenkorb', 2, 'aussen', false, false),
  ('m-himmelbett', 3, 'boden', false, false),
  ('m-teleskop', 3, 'boden', false, false),
  ('m-klavier', 3, 'boden', false, false),
  ('m-ruestung', 3, 'boden', false, false),
  ('m-buntglas', 3, 'wand', false, false),
  ('m-springbrunnen', 3, 'aussen', false, false),
  ('m-steindrache', 3, 'aussen', false, false),
  ('m-thron', 4, 'boden', false, false),
  ('m-schatz', 4, 'boden', false, false),
  ('m-kristallbaum', 4, 'boden', false, false),
  ('m-weltentor', 4, 'boden', false, false),
  ('m-goldbaum', 4, 'aussen', false, false),
  ('m-nebelglas', 2, 'boden', false, true),
  ('m-dorfglocke', 2, 'aussen', false, true),
  ('m-erinnerungsbaum', 3, 'boden', false, true);

-- Vier Teile des Helden, nur aus Geschichten (nicht im Laden, nicht in Truhen).
insert into public.lq_teil (id, slot, seltenheit, start, bonus_muenzen, bonus_herz, bonus_schaden, nur_truhe, nur_laden) values
  ('nebellaterne', 'werkzeug', 2, false, 5, 0, 0, true, true),
  ('goldfeder', 'werkzeug', 2, false, 10, 0, 0, true, true),
  ('nebelchen', 'begleiter', 3, false, 5, 1, 0, true, true),
  ('lichtkrone', 'kopf', 4, false, 10, 1, 1, true, true)
on conflict (id) do nothing;

insert into public.lq_quest (id, nr, ab, teil, moebel) values
  ('leeres-buch', 1, 1, 'nebellaterne', null),
  ('kaltes-feuer', 2, 2, null, 'm-nebelglas'),
  ('brot-ohne-namen', 3, 3, null, null),
  ('bruecke-im-nebel', 4, 4, 'goldfeder', null),
  ('kapitaen-ohne-kurs', 5, 5, null, null),
  ('dunkler-turm', 6, 6, null, 'm-dorfglocke'),
  ('sternkarte', 7, 8, null, null),
  ('burgtor', 8, 10, null, 'm-erinnerungsbaum'),
  ('herz-des-nebels', 9, 12, 'nebelchen', null),
  ('fest-der-erinnerung', 10, 14, 'lichtkrone', null);

-- — Hilfen (nicht von außen) —

/** Boni eines Kindes: angelegte Teile (lq_bonus, lq_bonus_schaden) und Talente (TALENTE in pfad.ts). */
create function public.lq_bonus_kind(k public.lq_kind, out muenzen int, out herz int, out schaden int)
language sql stable set search_path = '' as $$
  select b.muenzen + 10 * coalesce((k.daten -> 'talente' ->> 'fleiss')::int, 0),
         b.herz + coalesce((k.daten -> 'talente' ->> 'mut')::int, 0),
         public.lq_bonus_schaden(k.avatar) + 2 * coalesce((k.daten -> 'talente' ->> 'kraft')::int, 0)
    from public.lq_bonus(k.avatar) b
$$;

/** Dorf und Häuser sind für die Klasse an. */
create function public.lq_haeuser_an(p_klasse uuid) returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select l.dorf and l.haeuser from public.lq_klasse l where l.id = p_klasse), false)
$$;

/** Darf das Kind dieses Ding hier aufstellen? */
create function public.lq_moebel_ok(p_id text, p_platz text[], p_besitz text[]) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.lq_moebel m where m.id = p_id and m.platz = any (p_platz) and (m.start or m.id = any (p_besitz)))
$$;

/** Das Zimmer (wie readInnen in moebel.ts): Boden und Wand nach Hausstufe, höchstens 40 eigene Dinge, jedes einmal,
 *  im Raum (4 bis 8 Felder). Ob sich Dinge überschneiden, prüft nur die App (nur Aussehen). */
create function public.lq_innen_ok(p_innen jsonb, p_stufe int, p_besitz text[]) returns boolean
language plpgsql stable set search_path = '' as $$
declare
  n int := (array[4, 5, 6, 7, 8])[p_stufe + 1];
  ab int[] := array[0, 0, 1, 2, 3, 4];
  e jsonb;
  x int;
  y int;
  gesehen text[] := '{}';
begin
  if p_innen is null or jsonb_typeof(p_innen) <> 'object' or pg_column_size(p_innen) > 8000
     or (select count(*) from jsonb_object_keys(p_innen)) <> 3
     or coalesce(p_innen ->> 'boden', '') !~ '^[0-5]$' or coalesce(p_innen ->> 'wand', '') !~ '^[0-5]$'
     or jsonb_typeof(p_innen -> 'boden') <> 'number' or jsonb_typeof(p_innen -> 'wand') <> 'number'
     or coalesce(jsonb_typeof(p_innen -> 'dinge'), '') <> 'array' then
    return false;
  end if;
  if ab[(p_innen ->> 'boden')::int + 1] > p_stufe or ab[(p_innen ->> 'wand')::int + 1] > p_stufe
     or jsonb_array_length(p_innen -> 'dinge') > 40 then
    return false;
  end if;
  for e in select value from jsonb_array_elements(p_innen -> 'dinge') loop
    if jsonb_typeof(e) <> 'array' then return false; end if;
    if jsonb_array_length(e) <> 3 or jsonb_typeof(e -> 0) <> 'string'
       or (e ->> 1) !~ '^(-1|[0-7])$' or (e ->> 2) !~ '^(-1|[0-7])$' or jsonb_typeof(e -> 1) <> 'number' or jsonb_typeof(e -> 2) <> 'number'
       or (e ->> 0) = any (gesehen) then
      return false;
    end if;
    x := (e ->> 1)::int;
    y := (e ->> 2)::int;
    gesehen := gesehen || (e ->> 0);
    if x >= n or y >= n then return false; end if;
    if x = -1 or y = -1 then
      if x = y or not public.lq_moebel_ok(e ->> 0, array['wand'], p_besitz) then return false; end if;
    elsif not public.lq_moebel_ok(e ->> 0, array['boden', 'teppich'], p_besitz) then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

/** Das Kind auf Grundstück p_platz (0, 1, …) der Klasse, in der Reihenfolge von lq_dorf_json. */
create function public.lq_platz_kind(p_klasse uuid, p_platz int) returns uuid
language sql stable set search_path = '' as $$
  select x.id from (select c.id, row_number() over (order by c.erstellt, c.id) as nr
                      from public.lq_kind c where c.klasse = p_klasse and c.geloescht is null) x
   where x.nr = p_platz + 1
$$;

revoke execute on function public.lq_bonus_kind(public.lq_kind), public.lq_haeuser_an(uuid), public.lq_moebel_ok(text, text[], text[]),
  public.lq_innen_ok(jsonb, int, text[]), public.lq_platz_kind(uuid, int) from public, anon, authenticated;

-- — Spielstand, Runde, Boss: Talente zählen mit —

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
    'questTag', k.daten ->> 'questTag'
  ) || case when k.daten -> 'aufgaben' ->> 'tag' = ((now() at time zone 'Europe/Berlin')::date)::text
         then jsonb_build_object('aufgaben', k.daten -> 'aufgaben') else '{}'::jsonb end
$$;

create or replace function public.lq_runde_melden(p_token text, p_stunde text, p_runde int, p_richtig int, p_gesamt int, p_leitner jsonb, p_sekunden int default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k public.lq_kind := public.lq_sitzung_pruefen(p_token);
  heute date := (now() at time zone 'Europe/Berlin')::date;
  woche date := date_trunc('week', (now() at time zone 'Europe/Berlin'))::date;
  schon int;
  plus int;
  m_schon int;
  m_plus int;
  m_roh int;
  t_plus int := 0;
  p_plus int := 0;
  b record;
  herzen int;
  d jsonb;
  best jsonb;
  prozent int;
  e record;
  tage jsonb;
  stufen int[];
  s_vorher int;
  s_jetzt int;
  s_plus int;
  s_rest int;
  wdh boolean;
  a jsonb;
  z jsonb;
  w text;
  t record;
  a_neu jsonb := '[]'::jsonb;
  a_plus int := 0;
  kw_n int;
  ka jsonb;
  z_schon int;
  z_limit int;
  ev jsonb;
begin
  if p_gesamt is null or p_gesamt < 1 or p_gesamt > 20 or p_richtig is null or p_richtig < 0 or p_richtig > p_gesamt
     or p_runde is null or p_runde < 0 or p_runde > 9 then
    raise exception 'ungueltig';
  end if;
  if p_stunde <> '' and not exists (select 1 from public.lq_paket p where p.klasse = k.klasse and p.stunde = p_stunde) then
    raise exception 'ungueltig';
  end if;
  -- Neu: Event der Klasse. Läuft eins, nimmt der Server nur Runden seiner Stationen an; Wiederholen (stunde '') bleibt.
  select l.event into ev from public.lq_klasse l where l.id = k.klasse;
  if p_stunde <> '' and ev is not null and heute between (ev ->> 'ab')::date and (ev ->> 'bis')::date
     and not coalesce((ev -> 'stunden') ? p_stunde, false) then
    raise exception 'ungueltig';
  end if;
  select c.* into k from public.lq_kind c where c.id = k.id for update;
  -- Neu: Lernzeit. Ist das Limit der Klasse vor dieser Runde schon erreicht, nimmt der Server keine Runde mehr an.
  z_schon := case when k.zeit_tag = heute then k.zeit_heute else 0 end;
  select l.zeit_limit into z_limit from public.lq_klasse l where l.id = k.klasse;
  if z_limit is not null and z_schon >= z_limit * 60 then raise exception 'zeit'; end if;
  -- Wiederholung: Runde „Wiederholen“ oder diese Stationsrunde war schon geschafft (ab 60 %, vor dieser Runde).
  wdh := p_stunde = '' or coalesce((k.daten -> 'bestwerte' -> p_stunde ->> p_runde)::int, 0) >= 60;
  schon := case when k.xp_tag = heute then k.xp_heute else 0 end;
  plus := 10 + 2 * p_richtig + case when p_richtig = p_gesamt then 5 else 0 end;
  -- Neu: eine schon geschaffte Station gibt nur 2 Erfahrung und 1 Münze; „Wiederholen“ bleibt bei einem Drittel.
  if p_stunde = '' then plus := plus / 3; elsif wdh then plus := 2; end if;
  plus := least(plus, greatest(0, 300 - schon));
  -- Neu: angelegte Teile und Talente zusammen.
  select * into b from public.lq_bonus_kind(k);
  herzen := 3 + b.herz;
  m_roh := 5 + p_richtig + 2 * greatest(0, herzen - (p_gesamt - p_richtig));
  m_roh := m_roh + (m_roh * b.muenzen) / 100;
  if p_stunde = '' then m_roh := m_roh / 3; elsif wdh then m_roh := 1; end if;
  m_schon := case when k.muenzen_tag = heute then k.muenzen_heute else 0 end;
  m_plus := least(m_roh, greatest(0, 200 - m_schon));
  d := k.daten;
  if p_stunde <> '' then
    select public.lq_stufen(p.daten -> 'uebungen') into stufen
      from public.lq_paket p where p.klasse = k.klasse and p.stunde = p_stunde;
    prozent := round(100.0 * p_richtig / p_gesamt);
    best := coalesce(d -> 'bestwerte' -> p_stunde, '[]'::jsonb);
    s_vorher := public.lq_sterne(best, stufen);
    while jsonb_array_length(best) <= p_runde loop best := best || '0'::jsonb; end loop;
    if prozent > (best ->> p_runde)::int then best := jsonb_set(best, array[p_runde::text], to_jsonb(prozent)); end if;
    d := jsonb_set(d, '{bestwerte}', coalesce(d -> 'bestwerte', '{}'::jsonb) || jsonb_build_object(p_stunde, best));
    -- Je 3 neue Sterne eine Truhe. Gezählt ist je Station der höchste Stand; eine alte Station ohne Eintrag (ihre
    -- Truhe gab es schon fürs Durchspielen) zählt ab den Sternen vor dieser Runde.
    s_jetzt := public.lq_sterne(best, stufen);
    s_plus := greatest(0, s_jetzt - coalesce((d -> 'sterneStationen' ->> p_stunde)::int, s_vorher));
    if s_plus > 0 then
      s_rest := coalesce((d ->> 'sterneRest')::int, 0) + s_plus;
      t_plus := t_plus + s_rest / 3;
      d := jsonb_set(d, '{sterneRest}', to_jsonb(s_rest % 3));
      d := jsonb_set(d, '{sterneStationen}', coalesce(d -> 'sterneStationen', '{}'::jsonb) || jsonb_build_object(p_stunde, s_jetzt));
      -- Neu: die neuen Sterne zählen auch für die Klassen-Aufgabe dieser Woche.
      kw_n := case when d -> 'sterneWoche' ->> 'woche' = woche::text then coalesce((d -> 'sterneWoche' ->> 'n')::int, 0) else 0 end + s_plus;
      d := jsonb_set(d, '{sterneWoche}', jsonb_build_object('woche', woche::text, 'n', kw_n));
    end if;
  end if;
  tage := coalesce(d -> 'tage', '[]'::jsonb);
  if not tage ? heute::text then
    tage := (select coalesce(jsonb_agg(x order by x), '[]'::jsonb) from (
      select x from jsonb_array_elements_text(tage || to_jsonb(heute::text)) x order by x desc limit 70) t);
  end if;
  d := jsonb_set(d, '{tage}', tage);
  if (select count(*) from jsonb_array_elements_text(tage) x where x::date >= woche) >= 3
     and not coalesce(d -> 'truheWochen', '[]'::jsonb) ? woche::text then
    t_plus := t_plus + 1;
    p_plus := 3;
    d := jsonb_set(d, '{truheWochen}', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select x from jsonb_array_elements_text(coalesce(d -> 'truheWochen', '[]'::jsonb) || to_jsonb(woche::text)) x order by x desc limit 20) t));
  end if;
  -- Tagesaufgaben (wie aufgabenNach in rules.ts): Zähler des Tages, erfüllte Aufgaben je 15 Münzen, die dritte 30
  -- dazu; nicht in der Tagesgrenze von 200.
  a := case when d -> 'aufgaben' ->> 'tag' = heute::text then d -> 'aufgaben'
    else jsonb_build_object('tag', heute::text, 'zaehler', '{}'::jsonb, 'erledigt', '[]'::jsonb) end;
  z := a -> 'zaehler';
  w := case when wdh then 'wdh' else 'neu' end;
  z := z || jsonb_build_object(
    'runden', coalesce((z ->> 'runden')::int, 0) + 1,
    'geschafft', coalesce((z ->> 'geschafft')::int, 0) + case when round(100.0 * p_richtig / p_gesamt) >= 60 then 1 else 0 end,
    'fehlerfrei', coalesce((z ->> 'fehlerfrei')::int, 0) + case when p_richtig = p_gesamt then 1 else 0 end,
    'richtig', coalesce((z ->> 'richtig')::int, 0) + p_richtig,
    'sterne', coalesce((z ->> 'sterne')::int, 0) + greatest(0, coalesce(s_jetzt - s_vorher, 0)),
    w, coalesce((z ->> w)::int, 0) + 1);
  for t in select * from public.lq_aufgaben(heute) loop
    if not (a -> 'erledigt') ? t.id and coalesce((z ->> t.zaehler)::int, 0) >= t.ziel then a_neu := a_neu || to_jsonb(t.id); end if;
  end loop;
  a_plus := 15 * jsonb_array_length(a_neu)
    + case when jsonb_array_length(a_neu) > 0 and jsonb_array_length((a -> 'erledigt') || a_neu) = 3 then 30 else 0 end;
  d := jsonb_set(d, '{aufgaben}', jsonb_build_object('tag', heute::text, 'zaehler', z, 'erledigt', (a -> 'erledigt') || a_neu));
  if p_leitner is not null and jsonb_typeof(p_leitner) = 'object' then
    if (select count(*) from jsonb_object_keys(p_leitner)) > 200 then raise exception 'ungueltig'; end if;
    for e in select key, value from jsonb_each(p_leitner) loop
      if char_length(e.key) <= 160 and jsonb_typeof(e.value) = 'array' and jsonb_array_length(e.value) = 2
         and jsonb_typeof(e.value -> 0) = 'number' and jsonb_typeof(e.value -> 1) = 'number' then
        d := jsonb_set(d, '{leitner}', coalesce(d -> 'leitner', '{}'::jsonb) || jsonb_build_object(e.key,
          jsonb_build_array(greatest(1, least(5, (e.value ->> 0)::int)), (e.value ->> 1)::int)));
      end if;
    end loop;
    if (select count(*) from jsonb_object_keys(d -> 'leitner')) > 3000 then raise exception 'voll'; end if;
  end if;
  -- Neu: Klassen-Aufgabe der Woche. Ist das Ziel erreicht, bekommt jedes Kind mit Sternen in dieser Woche eine Truhe,
  -- einmal je Woche; wer erst danach Sterne holt, bekommt sie bei seiner Runde. Kinder, die gerade selbst eine Runde
  -- melden (Zeile gesperrt), werden übersprungen und bekommen sie bei ihrer nächsten Runde (kein Deadlock).
  if d -> 'sterneWoche' ->> 'woche' = woche::text and coalesce(d ->> 'klassenTruhe', '') <> woche::text then
    ka := public.lq_klassen_aufgabe(k.klasse, k.id, (d -> 'sterneWoche' ->> 'n')::int);
    if (ka ->> 'geschafft')::boolean or (ka ->> 'sterne')::int >= (ka ->> 'ziel')::int then
      insert into public.lq_klasse_woche (klasse, woche) values (k.klasse, woche) on conflict do nothing;
      t_plus := t_plus + 1;
      d := jsonb_set(d, '{klassenTruhe}', to_jsonb(woche::text));
      update public.lq_kind c set truhen = c.truhen + 1, daten = jsonb_set(c.daten, '{klassenTruhe}', to_jsonb(woche::text))
       where c.id in (select x.id from public.lq_kind x
                       where x.klasse = k.klasse and x.id <> k.id and x.geloescht is null
                         and x.daten -> 'sterneWoche' ->> 'woche' = woche::text
                         and coalesce(x.daten ->> 'klassenTruhe', '') <> woche::text
                         for update skip locked);
    end if;
  end if;
  update public.lq_kind set xp = xp + plus, xp_tag = heute, xp_heute = schon + plus,
    muenzen = muenzen + m_plus + a_plus, muenzen_tag = heute, muenzen_heute = m_schon + m_plus, truhen = truhen + t_plus,
    klassenpunkte = klassenpunkte + p_plus, daten = d, zuletzt = now(),
    zeit_tag = heute, zeit_heute = z_schon + least(900, greatest(0, coalesce(p_sekunden, 120)))
   where id = k.id returning * into k;
  return jsonb_build_object('plus', plus, 'muenzenPlus', m_plus, 'truhenPlus', t_plus, 'punktePlus', p_plus,
    'aufgabenPlus', a_plus, 'aufgabenNeu', a_neu, 'wiederholung', wdh, 'stand', public.lq_stand_json(k));
end;
$$;

create or replace function public.lq_boss_antworten(p_token text, p_boss uuid, p_frage int, p_wahl int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k public.lq_kind := public.lq_sitzung_pruefen(p_token);
  b public.lq_boss;
  f jsonb;
  s int;
  ok boolean;
  ms double precision;
  schaden int := 0;
begin
  if not exists (select 1 from public.lq_boss x where x.id = p_boss and x.klasse = k.klasse) then raise exception 'ungueltig'; end if;
  b := public.lq_boss_ticken(p_boss);
  if b.modus <> 'geraete' then return jsonb_build_object('angenommen', false); end if;
  perform public.lq_boss_dazu(b, k.id);
  select * into b from public.lq_boss x where x.id = p_boss for update;
  if p_frage is null or b.phase <> 'frage' or b.frage <> p_frage or now() > b.start + interval '21.5 seconds' then
    return jsonb_build_object('angenommen', false);
  end if;
  f := b.fragen -> b.frage;
  if p_wahl is null or p_wahl < 0 or p_wahl >= jsonb_array_length(f -> 'optionen') then raise exception 'ungueltig'; end if;
  if exists (select 1 from public.lq_boss_antwort a where a.boss = b.id and a.kind = k.id and a.frage = b.frage) then
    return jsonb_build_object('angenommen', false);
  end if;
  select x.serie into s from public.lq_boss_kind x where x.boss = b.id and x.kind = k.id for update;
  ok := p_wahl = (f ->> 'richtig')::int;
  s := case when ok then s + 1 else 0 end;
  if ok then
    ms := greatest(0, extract(epoch from (now() - b.start)) * 1000);
    schaden := ((10 + round((10 * greatest(0, 1 - ms / 20000))::numeric))::int + (select x.schaden from public.lq_bonus_kind(k) x))
      * case when s >= 3 then 2 else 1 end;
  end if;
  insert into public.lq_boss_antwort (boss, kind, frage, wahl, richtig, schaden) values (b.id, k.id, b.frage, p_wahl, ok, schaden);
  update public.lq_boss_kind set serie = s where boss = b.id and kind = k.id;
  if schaden > 0 then update public.lq_boss set lp = greatest(0, lp - schaden) where id = b.id; end if;
  return jsonb_build_object('angenommen', true);
end;
$$;

create or replace function public.lq_boss_aufloesen(p_boss uuid) returns public.lq_boss
language plpgsql security definer set search_path = '' as $$
declare
  b public.lq_boss;
  a record;
  n int;
  r int;
  h int;
  s int;
  sch int;
  summe int := 0;
  vorbei boolean;
  gefallen boolean;
begin
  select * into b from public.lq_boss x where x.id = p_boss for update;
  if b.id is null then raise exception 'ungueltig'; end if;
  if b.phase <> 'frage' then return b; end if;
  if b.modus = 'karten' then
    for a in
      select x.kind, x.richtig, c.avatar from public.lq_boss_antwort x join public.lq_kind c on c.id = x.kind
       where x.boss = b.id and x.frage = b.frage
    loop
      select k.serie into s from public.lq_boss_kind k where k.boss = b.id and k.kind = a.kind for update;
      s := case when a.richtig then coalesce(s, 0) + 1 else 0 end;
      sch := case when a.richtig then (15 + (select t.schaden from public.lq_kind kk, lateral public.lq_bonus_kind(kk) t where kk.id = a.kind)) * case when s >= 3 then 2 else 1 end else 0 end;
      update public.lq_boss_antwort set schaden = sch where boss = b.id and kind = a.kind and frage = b.frage;
      update public.lq_boss_kind set serie = s where boss = b.id and kind = a.kind;
      summe := summe + sch;
    end loop;
    update public.lq_boss set lp = greatest(0, lp - summe) where id = b.id returning * into b;
  end if;
  select count(*) into n from public.lq_boss_kind k where k.boss = b.id;
  select count(*) into r from public.lq_boss_antwort x where x.boss = b.id and x.frage = b.frage and x.richtig;
  update public.lq_boss_kind k set serie = 0 where k.boss = b.id and k.serie <> 0
     and not exists (select 1 from public.lq_boss_antwort x where x.boss = b.id and x.kind = k.kind and x.frage = b.frage);
  h := b.herzen - case when r * 2 < n then 1 else 0 end;
  gefallen := b.lp <= 0 and b.lp_max > 0;
  vorbei := gefallen or h <= 0 or b.frage >= jsonb_array_length(b.fragen) - 1;
  update public.lq_boss set herzen = greatest(0, h), phase = case when vorbei then 'ende' else 'aufloesung' end,
    sieg = case when vorbei then gefallen else null end
   where id = b.id returning * into b;
  if b.sieg then
    with dabei as (
      select distinct x.kind from public.lq_boss_antwort x join public.lq_kind c on c.id = x.kind
       where x.boss = b.id and c.geloescht is null
    ), neu as (
      insert into public.lq_boss_sieg (kind, region) select d.kind, b.region from dabei d
      on conflict do nothing returning kind
    ), markiert as (
      update public.lq_boss_kind k set truhe = true where k.boss = b.id and k.kind in (select kind from neu) returning k.kind
    )
    update public.lq_kind c set truhen = c.truhen + 1, klassenpunkte = c.klassenpunkte + 2
     where c.id in (select kind from markiert);
  end if;
  return b;
end;
$$;

-- — Dorf: auch die Dinge vor den Häusern, dazu die Zahl der Grüße der letzten 7 Tage —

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
          select jsonb_agg(case when p_kind is null then jsonb_build_object('stufe', h.stufe, 'name', c.name, 'aussehen', h.aussehen, 'aussen', h.aussen)
                                else jsonb_build_object('stufe', h.stufe, 'aussehen', h.aussehen, 'aussen', h.aussen) end order by c.erstellt, c.id)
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

/** Mehr Auswahl beim Gestalten (AUSSEHEN in dorf.ts): die sieben Teile von bisher (ältere Apps) oder alle elf. */
create or replace function public.lq_aussehen_ok(p_aussehen jsonb, p_stufe int) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_aussehen) = 'object' then
    (select count(*) from jsonb_object_keys(p_aussehen)) in (7, 11)
    and (select bool_and(
          case when not p_aussehen ? t.teil then t.nr > 7 and (select count(*) from jsonb_object_keys(p_aussehen)) = 7
               when jsonb_typeof(p_aussehen -> t.teil) = 'number' and (p_aussehen ->> t.teil) ~ '^[0-9]{1,2}$'
               then (p_aussehen ->> t.teil)::int < cardinality(t.ab) and t.ab[(p_aussehen ->> t.teil)::int + 1] <= p_stufe
               else false end)
      from (select v.teil, v.ab, row_number() over () as nr from (values
        ('dach', array[0, 1, 2, 2, 3, 4, 2, 3, 3, 4]),
        ('wand', array[0, 1, 1, 2, 2, 3, 2, 2, 3, 4]),
        ('tuer', array[0, 1, 1, 2, 2, 3, 1, 2, 2, 3]),
        ('fahne', array[0, 0, 0, 0, 2, 2, 0, 0, 2, 3]),
        ('zaun', array[0, 1, 2, 2, 3, 3, 4]),
        ('garten', array[0, 1, 1, 2, 3, 2, 2, 3]),
        ('deko', array[0, 1, 2, 2, 3, 4, 1, 2, 3, 4]),
        ('fenster', array[0, 1, 1, 2, 2, 4]),
        ('weg', array[0, 1, 1, 2, 3, 4]),
        ('licht', array[0, 1, 2, 2, 4]),
        ('first', array[0, 1, 2, 2, 3, 4])
      ) as v(teil, ab)) t)
  else false end
$$;

-- — Truhe, Laden, Schmiede —

drop function public.lq_truhe_oeffnen(text);
/** Öffnet eine Truhe. Wie bisher; kennt die App Möbel (p_moebel), ist jeder zweite bis dritte Fund (40 %) eines. Das
 *  Talent Glück holt die Garantie auf Seltenes je Punkt eine Truhe nach vorn. */
create function public.lq_truhe_oeffnen(p_token text, p_moebel boolean default false) returns jsonb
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
    select * into m from public.lq_moebel x where x.seltenheit = s and not x.start and not x.quest order by random() limit 1;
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

/** Kauft ein Möbelstück: 60 / 120 / 240 / 480 Münzen, ab den Heldenstufen des Ladens; Legendäres nie. */
create function public.lq_moebel_kaufen(p_token text, p_moebel text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k public.lq_kind := public.lq_sitzung_pruefen(p_token);
  m public.lq_moebel;
  preis int;
begin
  select c.* into k from public.lq_kind c where c.id = k.id for update;
  select * into m from public.lq_moebel x where x.id = p_moebel and not x.start and not x.quest and x.seltenheit < 4;
  if m.id is null or m.id = any (k.moebel) then raise exception 'ungueltig'; end if;
  if public.lq_heldenstufe(k.xp) < (array[1, 3, 5, 12])[m.seltenheit + 1] then raise exception 'stufe'; end if;
  preis := (array[60, 120, 240, 480])[m.seltenheit + 1];
  if k.muenzen < preis then raise exception 'muenzen'; end if;
  update public.lq_kind set muenzen = muenzen - preis, moebel = moebel || m.id where id = k.id returning * into k;
  return public.lq_stand_json(k);
end;
$$;

/** Schmiedet zwei Dinge einer Seltenheit zu einem zufälligen, noch nicht gefundenen der nächsten. 'benutzt': eins wird
 *  getragen oder steht im Haus; 'alles': in der nächsten Seltenheit gibt es nichts Neues mehr. */
create function public.lq_schmieden(p_token text, p_a text, p_b text) returns jsonb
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
  ) x order by random() limit 1;
  if z.id is null then raise exception 'alles'; end if;
  update public.lq_kind c set
    inventar = array_remove(array_remove(c.inventar, p_a), p_b) || case when z.moebel then '{}'::text[] else array[z.id] end,
    moebel = array_remove(array_remove(c.moebel, p_a), p_b) || case when z.moebel then array[z.id] else '{}'::text[] end
   where c.id = k.id returning * into k;
  return jsonb_build_object('teil', case when z.moebel then null else z.id end, 'moebel', case when z.moebel then z.id else null end,
    'seltenheit', s + 1, 'stand', public.lq_stand_json(k));
end;
$$;

-- — Heldenpfad und Talente —

/** Holt die Belohnungen aller neu erreichten Heldenstufen (lohn in pfad.ts): jede dritte eine Truhe, sonst Münzen. */
create function public.lq_pfad_holen(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k public.lq_kind := public.lq_sitzung_pruefen(p_token);
  von int;
  bis int;
  m int;
  t int;
begin
  select c.* into k from public.lq_kind c where c.id = k.id for update;
  von := coalesce((k.daten ->> 'pfad')::int, 1);
  bis := public.lq_heldenstufe(k.xp);
  select coalesce(sum(case when s % 3 = 0 then 0 else least(100, 20 + 5 * s) end), 0), count(*) filter (where s % 3 = 0)
    into m, t from generate_series(von + 1, bis) s;
  if bis > von then
    update public.lq_kind c set muenzen = c.muenzen + m, truhen = c.truhen + t, daten = jsonb_set(c.daten, '{pfad}', to_jsonb(bis))
     where c.id = k.id returning * into k;
  end if;
  return jsonb_build_object('muenzen', m, 'truhen', t, 'stand', public.lq_stand_json(k));
end;
$$;

/** Verteilt die Talentpunkte neu (jederzeit, kostenlos): je Talent 0 bis 2, zusammen höchstens einer je 4 Heldenstufen. */
create function public.lq_talente_setzen(p_token text, p_talente jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k public.lq_kind := public.lq_sitzung_pruefen(p_token);
  e record;
  summe int := 0;
  neu jsonb := '{}'::jsonb;
begin
  if p_talente is null or jsonb_typeof(p_talente) <> 'object' then raise exception 'ungueltig'; end if;
  for e in select key, value from jsonb_each(p_talente) loop
    if e.key not in ('fleiss', 'mut', 'kraft', 'glueck') or jsonb_typeof(e.value) <> 'number' or e.value::text !~ '^[0-2]$' then
      raise exception 'ungueltig';
    end if;
    summe := summe + (e.value::text)::int;
    neu := neu || jsonb_build_object(e.key, (e.value::text)::int);
  end loop;
  select c.* into k from public.lq_kind c where c.id = k.id for update;
  if summe > least(8, public.lq_heldenstufe(k.xp) / 4) then raise exception 'ungueltig'; end if;
  update public.lq_kind c set daten = jsonb_set(c.daten, '{talente}', neu) where c.id = k.id returning * into k;
  return public.lq_stand_json(k);
end;
$$;

-- — Geschichten —

/** Ein Kapitel ist geschafft: Truhe und Belohnung, einmal. Der Reihe nach, ab der Heldenstufe des Kapitels, eins am Tag;
 *  die Runde dazu muss heute schon gemeldet sein. Was nicht passt, bringt nur keine Belohnung (kein Fehler). */
create function public.lq_quest_melden(p_token text, p_quest text, p_richtig int, p_gesamt int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k public.lq_kind := public.lq_sitzung_pruefen(p_token);
  q public.lq_quest;
  heute date := (now() at time zone 'Europe/Berlin')::date;
  schon jsonb;
begin
  if p_gesamt is null or p_gesamt < 3 or p_gesamt > 20 or p_richtig is null or p_richtig < 0 or p_richtig > p_gesamt then
    raise exception 'ungueltig';
  end if;
  select * into q from public.lq_quest x where x.id = p_quest;
  if q.id is null then raise exception 'ungueltig'; end if;
  select c.* into k from public.lq_kind c where c.id = k.id for update;
  schon := coalesce(k.daten -> 'quests', '[]'::jsonb);
  if schon ? q.id or k.daten ->> 'questTag' = heute::text or k.xp_tag is distinct from heute
     or public.lq_heldenstufe(k.xp) < q.ab
     or exists (select 1 from public.lq_quest x where x.nr < q.nr and not schon ? x.id) then
    return jsonb_build_object('neu', false, 'stand', public.lq_stand_json(k));
  end if;
  update public.lq_kind c set truhen = c.truhen + 1,
    inventar = case when q.teil is null or q.teil = any (c.inventar) then c.inventar else c.inventar || q.teil end,
    moebel = case when q.moebel is null or q.moebel = any (c.moebel) then c.moebel else c.moebel || q.moebel end,
    daten = jsonb_set(jsonb_set(c.daten, '{quests}', schon || to_jsonb(q.id)), '{questTag}', to_jsonb(heute::text)),
    zuletzt = now()
   where c.id = k.id returning * into k;
  return jsonb_build_object('neu', true, 'teil', q.teil, 'moebel', q.moebel, 'stand', public.lq_stand_json(k));
end;
$$;

-- — Zimmer, Besuch, Gruß —

/** Speichert das Zimmer und die zwei Dinge vor dem Haus. */
create function public.lq_haus_einrichten(p_token text, p_innen jsonb, p_aussen jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k public.lq_kind := public.lq_sitzung_pruefen(p_token);
  stufe_jetzt int;
begin
  if not public.lq_haeuser_an(k.klasse) then raise exception 'ungueltig'; end if;
  select c.* into k from public.lq_kind c where c.id = k.id for update;
  select h.stufe into stufe_jetzt from public.lq_haus h where h.kind = k.id for update;
  if stufe_jetzt is null or not public.lq_innen_ok(p_innen, stufe_jetzt, k.moebel) then raise exception 'ungueltig'; end if;
  if coalesce(jsonb_typeof(p_aussen), '') <> 'array' then raise exception 'ungueltig'; end if;
  if jsonb_array_length(p_aussen) <> 2 or (p_aussen ->> 0) = (p_aussen ->> 1)
     or exists (select 1 from jsonb_array_elements(p_aussen) e
                 where jsonb_typeof(e.value) <> 'null'
                   and (jsonb_typeof(e.value) <> 'string' or not public.lq_moebel_ok(e.value #>> '{}', array['aussen'], k.moebel))) then
    raise exception 'ungueltig';
  end if;
  update public.lq_haus set innen = p_innen, aussen = p_aussen where kind = k.id;
  return jsonb_build_object('dorf', public.lq_dorf_json(k.klasse, k.id));
end;
$$;

/** Besuch bei Grundstück p_platz der eigenen Klasse (auch beim eigenen Haus, dann mit den Grüßen der letzten 14 Tage). */
create function public.lq_besuch(p_token text, p_platz int) returns jsonb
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
    'gegruesst', exists (select 1 from public.lq_gruss g where g.von = k.id and g.an = b.id and g.tag = heute),
    'rest', greatest(0, 5 - (select count(*) from public.lq_gruss g where g.von = k.id and g.tag = heute)),
    'gruesse', case when b.id <> k.id then '[]'::jsonb else coalesce((
        select jsonb_agg(jsonb_build_object('von', c.name, 'art', g.art, 'tag', g.tag) order by g.tag desc, c.name)
          from public.lq_gruss g join public.lq_kind c on c.id = g.von
         where g.an = k.id and g.tag > heute - 14 and c.geloescht is null and c.klasse = k.klasse), '[]'::jsonb) end
  );
end;
$$;

/** Lässt einen Gruß da: ein Aufkleber je Haus und Tag, höchstens 5 am Tag ('grenze'). Alte Grüße (60 Tage) gehen weg. */
create function public.lq_gruessen(p_token text, p_platz int, p_art text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k public.lq_kind := public.lq_sitzung_pruefen(p_token);
  ziel uuid;
  heute date := (now() at time zone 'Europe/Berlin')::date;
begin
  if p_platz is null or p_platz not between 0 and 500 or p_art is null or p_art not in ('stern', 'herz', 'daumen', 'krone')
     or not public.lq_haeuser_an(k.klasse) then raise exception 'ungueltig'; end if;
  ziel := public.lq_platz_kind(k.klasse, p_platz);
  if ziel is null or ziel = k.id or not exists (select 1 from public.lq_haus h where h.kind = ziel) then raise exception 'ungueltig'; end if;
  -- Das eigene Kind sperren, damit zwei Geräte zusammen nicht über die Grenze kommen.
  perform 1 from public.lq_kind c where c.id = k.id for update;
  if not exists (select 1 from public.lq_gruss g where g.von = k.id and g.an = ziel and g.tag = heute)
     and (select count(*) from public.lq_gruss g where g.von = k.id and g.tag = heute) >= 5 then
    raise exception 'grenze';
  end if;
  insert into public.lq_gruss (von, an, tag, art) values (k.id, ziel, heute, p_art) on conflict (von, an, tag) do nothing;
  delete from public.lq_gruss g where g.an = ziel and g.tag < heute - 60;
  return public.lq_besuch(p_token, p_platz);
end;
$$;
