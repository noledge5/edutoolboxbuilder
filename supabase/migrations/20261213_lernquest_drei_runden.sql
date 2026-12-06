-- Lernquest: höchstens drei Runden je Station, wie bei Duolingo (Wunsch der Lehrkraft, 06.12.2026: „maximal 3 Runden“).
-- Vorher 3 bis 5 Runden mit höchstens 8 Übungen; jetzt 3 Runden mit höchstens 10 Übungen, so passen die etwa 30
-- Fragen des KI-Pools hinein. Gleich in src/lernquest/rules.ts (RUNDEN_MAX, RUNDE_MAX, rundenZahl, rundeVon,
-- rundenStufen); beide zusammen ändern.
-- Sterne zählen danach die drei Runden. Verdient bleibt verdient: die App zeigt nie weniger Sterne als in
-- daten.sterneStationen stehen, und Truhen gibt es nur für Sterne darüber hinaus (lq_runde_melden, unverändert).

create or replace function public.lq_runden(n int) returns int
language sql immutable set search_path = '' as $$
  select case when n <= 0 then 0 when n <= 5 then 1 else 3 end
$$;

create or replace function public.lq_stufen(uebungen jsonb) returns int[]
language plpgsql immutable set search_path = '' as $$
declare
  n int := case when jsonb_typeof(uebungen) = 'array' then jsonb_array_length(uebungen) else 0 end;
  runden int := public.lq_runden(n);
  take int;
  stufe int;
  out int[] := '{}';
begin
  if runden = 0 then return out; end if;
  take := least(10, greatest(least(5, n), ceil(n::numeric / runden)::int));
  for r in 0 .. runden - 1 loop
    select max(public.lq_niveau(uebungen -> ((floor(r * n::numeric / runden)::int + k) % n))) into stufe
      from generate_series(0, take - 1) k;
    out := out || stufe;
  end loop;
  return out;
end;
$$;
