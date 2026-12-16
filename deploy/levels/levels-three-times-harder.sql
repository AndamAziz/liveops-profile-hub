-- Applied as migration levels_three_times_harder (Dec 2026, owner: levels must not rise easily).
-- Every level 1–69 costs three times more. level_floor first keeps everyone's earned level
-- (its check caps it at 50; only the owner, who holds a grant, had earned more), so nobody
-- dropped (checked in a dry run: 0 dropped, 0 raised). Mirrored by src/lib/levels.ts rateFor.
-- Level 10 = 513,000; 30 = 50,571,000; 50 = 766,323,000; 51 = 2,206,323,000; 69 = 81,727,155,000.
UPDATE public.profiles SET level_floor = least(50, public.level_for_coins(total_coins_sent - level_coins_offset))
 WHERE least(50, public.level_for_coins(total_coins_sent - level_coins_offset)) > level_floor;
CREATE OR REPLACE FUNCTION public.level_threshold(level integer)
 RETURNS bigint
 LANGUAGE sql
 IMMUTABLE STRICT
 SET search_path TO 'public'
AS $function$
  SELECT coalesce(sum((CASE WHEN k <= 10 THEN 1800 WHEN k <= 20 THEN 3600 WHEN k <= 30 THEN 7200
    WHEN k <= 40 THEN 14400 WHEN k <= 49 THEN 28800 WHEN k <= 59 THEN 576000 ELSE 1728000 END)::bigint * k * k), 0)::bigint
    FROM generate_series(1, least(greatest(level, 1), 69) - 1) k;
$function$;
UPDATE public.profiles SET total_coins_sent = total_coins_sent;
