-- Kurd Tik LIVE: multi-guest seats (up to 10 per room, mic or camera) and PK opponent discovery.
-- Applied to the project's own Supabase database. Server code calls these functions with the
-- service role after verifying the caller; clients never write seats directly.

CREATE TABLE IF NOT EXISTS public.live_seats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.live_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  status text NOT NULL CHECK (status IN ('requested','invited','active','ended','rejected','cancelled')),
  media text NOT NULL DEFAULT 'audio' CHECK (media IN ('audio','video')),
  host_muted boolean NOT NULL DEFAULT false,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS live_seats_open_unique
  ON public.live_seats(room_id, user_id) WHERE status IN ('requested','invited','active');
CREATE INDEX IF NOT EXISTS live_seats_room_status ON public.live_seats(room_id, status);
CREATE INDEX IF NOT EXISTS live_seats_user_status ON public.live_seats(user_id, status);
ALTER TABLE public.live_seats ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS live_seats_room_read ON public.live_seats;
CREATE POLICY live_seats_room_read ON public.live_seats FOR SELECT TO authenticated
  USING (public.can_access_live_room((select auth.uid()), room_id));
REVOKE INSERT, UPDATE, DELETE ON public.live_seats FROM anon, authenticated;

DROP TRIGGER IF EXISTS live_seats_changed ON public.live_seats;
CREATE TRIGGER live_seats_changed AFTER INSERT OR UPDATE ON public.live_seats
  FOR EACH ROW EXECUTE FUNCTION public.ring_room_interaction();

-- One state machine for every seat change. Viewers request/cancel/accept/decline/leave their own
-- seat; the host approves, rejects, invites; host or room moderators kick and mute.
CREATE OR REPLACE FUNCTION public.seat_action(
  _actor uuid, _action text, _room uuid, _target uuid DEFAULT NULL, _media text DEFAULT 'audio'
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r public.live_rooms%ROWTYPE;
  s public.live_seats%ROWTYPE;
  who uuid;
  act text := _action;
  manager boolean;
BEGIN
  IF act NOT IN ('request','cancel','accept','decline','leave','approve','reject','invite','kick','mute','unmute') THEN
    RAISE EXCEPTION 'Invalid seat action' USING ERRCODE = '22023';
  END IF;
  IF coalesce(_media, 'audio') NOT IN ('audio','video') THEN
    RAISE EXCEPTION 'Invalid seat media' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _actor AND closed_at IS NULL)
     OR public.is_live_banned(_actor) THEN
    RAISE EXCEPTION 'Eligible account required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO r FROM public.live_rooms WHERE id = _room FOR UPDATE;
  IF r.id IS NULL OR r.status <> 'live' OR NOT public.can_access_live_room(_actor, _room) THEN
    RAISE EXCEPTION 'Room unavailable' USING ERRCODE = '22023';
  END IF;
  UPDATE public.live_seats SET status = 'cancelled', updated_at = clock_timestamp()
   WHERE room_id = _room AND status IN ('requested','invited') AND expires_at <= clock_timestamp();

  manager := r.host_id = _actor;
  who := CASE WHEN act IN ('request','cancel','accept','decline','leave') THEN _actor ELSE _target END;
  IF who IS NULL THEN RAISE EXCEPTION 'Seat member required' USING ERRCODE = '22023'; END IF;
  IF act IN ('approve','reject','invite') AND NOT manager THEN
    RAISE EXCEPTION 'Host required' USING ERRCODE = '42501';
  END IF;
  IF act IN ('kick','mute','unmute') AND NOT (manager OR public.can_moderate_room(_actor, _room)) THEN
    RAISE EXCEPTION 'Moderator required' USING ERRCODE = '42501';
  END IF;

  IF act IN ('request','invite') THEN
    IF who = r.host_id THEN RAISE EXCEPTION 'Host is already on stage' USING ERRCODE = '22023'; END IF;
    IF public.has_role(who, 'admin') OR public.is_live_banned(who)
       OR NOT public.can_access_live_room(who, _room) OR public.accounts_blocked(r.host_id, who)
       OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = who AND closed_at IS NULL) THEN
      RAISE EXCEPTION 'Eligible guest required' USING ERRCODE = '42501';
    END IF;
    IF EXISTS (SELECT 1 FROM public.live_rooms WHERE host_id = who AND status = 'live')
       OR EXISTS (SELECT 1 FROM public.live_seats WHERE user_id = who AND status = 'active' AND room_id <> _room) THEN
      RAISE EXCEPTION 'Guest busy' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO s FROM public.live_seats
     WHERE room_id = _room AND user_id = who AND status IN ('requested','invited','active') FOR UPDATE;
    IF s.id IS NULL THEN
      INSERT INTO public.live_seats(room_id, user_id, status, media, expires_at)
      VALUES (_room, who, CASE WHEN act = 'request' THEN 'requested' ELSE 'invited' END,
              coalesce(_media, 'audio'), clock_timestamp() + interval '2 minutes')
      RETURNING * INTO s;
      RETURN to_jsonb(s);
    END IF;
    -- A request meeting an invitation (or the reverse) completes the handshake.
    IF act = 'request' AND s.status = 'invited' THEN act := 'accept';
    ELSIF act = 'invite' AND s.status = 'requested' THEN act := 'approve';
    ELSE RETURN to_jsonb(s);
    END IF;
  END IF;

  SELECT * INTO s FROM public.live_seats
   WHERE room_id = _room AND user_id = who AND status IN ('requested','invited','active') FOR UPDATE;
  IF s.id IS NULL THEN RAISE EXCEPTION 'Seat unavailable' USING ERRCODE = '22023'; END IF;

  IF act IN ('approve','accept') THEN
    IF (act = 'approve' AND s.status <> 'requested') OR (act = 'accept' AND s.status <> 'invited') THEN
      RAISE EXCEPTION 'Seat unavailable' USING ERRCODE = '22023';
    END IF;
    IF (SELECT count(*) FROM public.live_seats WHERE room_id = _room AND status = 'active') >= 10 THEN
      RAISE EXCEPTION 'Seats are full' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (SELECT 1 FROM public.live_seats WHERE user_id = who AND status = 'active' AND room_id <> _room) THEN
      RAISE EXCEPTION 'Guest busy' USING ERRCODE = '22023';
    END IF;
    UPDATE public.live_seats SET status = 'active', expires_at = NULL, updated_at = clock_timestamp()
     WHERE id = s.id RETURNING * INTO s;
    INSERT INTO public.live_participants(room_id, user_id, participant_role)
    VALUES (_room, who, 'cohost')
    ON CONFLICT (room_id, user_id) DO UPDATE SET left_at = NULL;
  ELSIF act IN ('cancel','decline','reject') THEN
    IF (act = 'cancel' AND s.status <> 'requested') OR (act = 'decline' AND s.status <> 'invited')
       OR (act = 'reject' AND s.status NOT IN ('requested','invited')) THEN
      RAISE EXCEPTION 'Seat unavailable' USING ERRCODE = '22023';
    END IF;
    UPDATE public.live_seats
       SET status = CASE WHEN act = 'reject' THEN 'rejected' ELSE 'cancelled' END,
           updated_at = clock_timestamp()
     WHERE id = s.id RETURNING * INTO s;
  ELSIF act IN ('leave','kick') THEN
    IF s.status <> 'active' THEN RAISE EXCEPTION 'Seat unavailable' USING ERRCODE = '22023'; END IF;
    UPDATE public.live_seats SET status = 'ended', updated_at = clock_timestamp()
     WHERE id = s.id RETURNING * INTO s;
    UPDATE public.live_participants SET left_at = clock_timestamp()
     WHERE room_id = _room AND user_id = who AND left_at IS NULL;
  ELSE
    IF s.status <> 'active' THEN RAISE EXCEPTION 'Seat unavailable' USING ERRCODE = '22023'; END IF;
    UPDATE public.live_seats SET host_muted = (act = 'mute'), updated_at = clock_timestamp()
     WHERE id = s.id RETURNING * INTO s;
  END IF;
  RETURN to_jsonb(s);
END; $$;

-- Seats, top gifters and the caller's follow state for one room.
CREATE OR REPLACE FUNCTION public.room_extras(_actor uuid, _room uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.live_rooms%ROWTYPE;
BEGIN
  IF NOT public.can_access_live_room(_actor, _room) THEN
    RAISE EXCEPTION 'Room access denied' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO r FROM public.live_rooms WHERE id = _room;
  RETURN jsonb_build_object(
    'capacity', 10,
    'following', EXISTS (SELECT 1 FROM public.follows WHERE follower_id = _actor AND followed_id = r.host_id),
    'seats', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', s.id, 'user_id', s.user_id, 'status', s.status, 'media', s.media,
        'host_muted', s.host_muted, 'expires_at', s.expires_at, 'created_at', s.created_at,
        'name', p.display_name, 'username', p.username, 'avatar_url', p.avatar_url, 'level', p.level
      ) ORDER BY s.created_at)
      FROM public.live_seats s JOIN public.profiles p ON p.id = s.user_id
      WHERE s.room_id = _room AND p.closed_at IS NULL
        AND (s.status = 'active'
             OR (s.status IN ('requested','invited') AND s.expires_at > clock_timestamp()
                 AND (r.host_id = _actor OR s.user_id = _actor)))
    ), '[]'::jsonb),
    'gifters', coalesce((
      SELECT jsonb_agg(to_jsonb(g) ORDER BY g.coins DESC, g.user_id)
      FROM (
        SELECT t.sender_id AS user_id, p.display_name AS name, p.avatar_url, p.level,
               sum(t.total_coins)::bigint AS coins
          FROM public.gift_transactions t JOIN public.profiles p ON p.id = t.sender_id
         WHERE t.room_id = _room AND p.closed_at IS NULL AND NOT public.accounts_blocked(_actor, t.sender_id)
         GROUP BY t.sender_id, p.display_name, p.avatar_url, p.level
         ORDER BY sum(t.total_coins) DESC, t.sender_id
         LIMIT 3
      ) g
    ), '[]'::jsonb)
  );
END; $$;

-- Hosts who are LIVE right now and free for a PK battle.
CREATE OR REPLACE FUNCTION public.pk_candidates(_actor uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(_actor, 'host') OR public.has_role(_actor, 'admin') OR public.is_live_banned(_actor) THEN
    RAISE EXCEPTION 'Host required' USING ERRCODE = '42501';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(c) ORDER BY c.viewers DESC, c.started_at DESC)
    FROM (
      SELECT r.id AS room_id, r.title, r.host_id, r.created_at AS started_at,
             p.display_name AS name, p.username, p.avatar_url, p.level,
             (SELECT count(DISTINCT v.user_id) FROM public.live_viewer_sessions v
               WHERE v.room_id = r.id AND v.left_at IS NULL
                 AND v.last_seen_at > clock_timestamp() - interval '60 seconds'
                 AND v.user_id <> r.host_id) AS viewers,
             EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = _actor AND f.followed_id = r.host_id) AS following
        FROM public.live_rooms r JOIN public.profiles p ON p.id = r.host_id
       WHERE r.status = 'live' AND NOT r.test_only AND r.host_id <> _actor AND p.closed_at IS NULL
         AND public.has_role(r.host_id, 'host') AND NOT public.has_role(r.host_id, 'admin')
         AND NOT public.is_live_banned(r.host_id) AND NOT public.accounts_blocked(_actor, r.host_id)
         AND NOT EXISTS (
           SELECT 1 FROM public.pk_participants pp JOIN public.pk_battles b ON b.id = pp.battle_id
            WHERE pp.user_id = r.host_id AND b.phase IN ('invited','countdown','active','victory_lap'))
       ORDER BY r.created_at DESC
       LIMIT 50
    ) c
  ), '[]'::jsonb);
END; $$;

-- Ending a room closes every seat on it.
CREATE OR REPLACE FUNCTION public.finish_room_seats() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status <> 'live' AND OLD.status = 'live' THEN
    UPDATE public.live_seats
       SET status = CASE WHEN status = 'active' THEN 'ended' ELSE 'cancelled' END,
           updated_at = clock_timestamp()
     WHERE room_id = NEW.id AND status IN ('requested','invited','active');
    UPDATE public.live_participants SET left_at = clock_timestamp()
     WHERE room_id = NEW.id AND participant_role = 'cohost' AND left_at IS NULL;
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS finish_room_seats ON public.live_rooms;
CREATE TRIGGER finish_room_seats AFTER UPDATE OF status ON public.live_rooms
  FOR EACH ROW EXECUTE FUNCTION public.finish_room_seats();

REVOKE ALL ON FUNCTION public.seat_action(uuid,text,uuid,uuid,text), public.room_extras(uuid,uuid),
  public.pk_candidates(uuid), public.finish_room_seats() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.seat_action(uuid,text,uuid,uuid,text), public.room_extras(uuid,uuid),
  public.pk_candidates(uuid) TO service_role;
NOTIFY pgrst, 'reload schema';
