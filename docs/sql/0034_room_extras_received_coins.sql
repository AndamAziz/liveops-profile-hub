-- Coins each person (host and mic guests) has received in this LIVE, for the counter next to their name.
DO $$ DECLARE d text; a text := '''gifters'', coalesce(('; BEGIN
  d := pg_get_functiondef('public.room_extras'::regproc);
  IF position(a IN d) = 0 THEN RAISE EXCEPTION 'room_extras anchor missing'; END IF;
  IF position('''received''' IN d) > 0 THEN RETURN; END IF;
  d := replace(d, a, '''received'', coalesce((
      SELECT jsonb_object_agg(c.recipient_id, c.coins)
      FROM (
        SELECT t.recipient_id, sum(t.total_coins)::bigint AS coins
          FROM public.gift_transactions t
         WHERE t.room_id = _room
         GROUP BY t.recipient_id
         LIMIT 50
      ) c
    ), ''{}''::jsonb),
    ' || a);
  EXECUTE d;
END $$;
