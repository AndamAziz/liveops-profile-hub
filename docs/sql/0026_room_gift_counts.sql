-- 0026: room_extras also returns how many gifts each person has sent in this LIVE, so the chat
-- can show a small gift count next to their name. Applied as migration "room_gift_counts".
DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.room_extras'::regproc);
  IF position('gift_counts' in d) = 0 THEN
    d := replace(d, '    ''gifters'', coalesce((',
'    ''gift_counts'', coalesce((
      SELECT jsonb_object_agg(c.sender_id, c.gifts)
      FROM (
        SELECT t.sender_id, sum(t.quantity)::bigint AS gifts
          FROM public.gift_transactions t
         WHERE t.room_id = _room
         GROUP BY t.sender_id
         ORDER BY sum(t.total_coins) DESC
         LIMIT 500
      ) c
    ), ''{}''::jsonb),
    ''gifters'', coalesce((');
    IF position('gift_counts' in d) = 0 THEN RAISE EXCEPTION 'room_extras anchor not found'; END IF;
    EXECUTE d;
  END IF;
END $$;
