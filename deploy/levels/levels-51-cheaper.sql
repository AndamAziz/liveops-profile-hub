-- Applied as migration levels_51_cheaper (Dec 2026, owner): levels 51–69 cost 48 times less.
-- 50→51 = 4000·50² = 10,000,000 coins (was 480 million); steps out of 60–68 use 12000.
-- Level 51 = 265,441,000, level 61 = 417,781,000, level 69 = 817,669,000 (level 50 unchanged,
-- so level_coins_offset still holds). Mirrored by rateFor in src/lib/levels.ts.
CREATE OR REPLACE FUNCTION public.level_threshold(level integer)
 RETURNS bigint
 LANGUAGE sql
 IMMUTABLE STRICT
 SET search_path TO 'public'
AS $function$
  SELECT coalesce(sum((CASE WHEN k <= 10 THEN 600 WHEN k <= 20 THEN 1200 WHEN k <= 30 THEN 2400
    WHEN k <= 40 THEN 4800 WHEN k <= 49 THEN 9600 WHEN k <= 59 THEN 4000 ELSE 12000 END)::bigint * k * k), 0)::bigint
    FROM generate_series(1, least(greatest(level, 1), 69) - 1) k;
$function$;
UPDATE public.profiles SET total_coins_sent = total_coins_sent
 WHERE total_coins_sent - level_coins_offset >= public.level_threshold(51);
