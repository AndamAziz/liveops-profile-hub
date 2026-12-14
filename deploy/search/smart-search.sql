-- Smart search (reference copy of the migration `smart_search`).
create extension if not exists pg_trgm with schema extensions;

-- NFKC turns fancy letters (𝑺𝒂𝒎𝒂𝒏, ｓａｍ) into plain ones, folds Arabic-keyboard spellings onto Kurdish letters, drops tatweel/ZWNJ/harakat, lower-cases.
create or replace function public.kt_search_norm(_t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select lower(regexp_replace(
    translate(normalize(coalesce(_t, ''), NFKC), 'يىێكةهأإآٱۆؤڵڕڤ', 'یییکەەااااوولرف'),
    '[\u0640\u200C\u200D\u064B-\u065F\u0670]', '', 'g'))
$$;
-- The same, keeping letters and digits only (for usernames and compact matches).
create or replace function public.kt_search_key(_t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select regexp_replace(public.kt_search_norm(_t), '[^[:alnum:]]+', '', 'g')
$$;

-- Consonant skeleton across scripts: Kurdish/Arabic letters to Latin, vowels dropped
-- (سامان and saman both give smn), so a name is found whichever alphabet was typed.
create or replace function public.kt_search_skel(_t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select regexp_replace(translate(
    regexp_replace(regexp_replace(regexp_replace(regexp_replace(lower(normalize(coalesce(_t, ''), NFKC)),
      'sh', 's', 'g'), 'ch', 'c', 'g'), 'kh', 'x', 'g'), 'gh', 'g', 'g'),
    'ابپتثجچحخدذرڕزژسشصضطظعغفڤقکكگلڵمنهەةوۆؤیيىێئأإآٱqvçşaeiouywêîûéáíóúàè', '_bptsjchxdzrrzjsssztz_gffkkkgllmnh______________kfcs_________________'), '[^a-z0-9]+', '', 'g')
$$;
revoke all on function public.kt_search_skel(text) from public, anon, authenticated;
grant execute on function public.kt_search_skel(text) to service_role;

create or replace function public.search_suggest(_actor uuid, _q text, _limit int default 8)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare
  qn text := btrim(regexp_replace(public.kt_search_norm(ltrim(btrim(coalesce(_q, '')), '@#')), '\s+', ' ', 'g'));
  qk text := public.kt_search_key(ltrim(btrim(coalesce(_q, '')), '@#'));
  qs text := public.kt_search_skel(ltrim(btrim(coalesce(_q, '')), '@#'));
  people jsonb; tags jsonb;
begin
  if _actor is null or char_length(coalesce(_q, '')) > 80 or _limit not between 1 and 50 then
    raise exception 'Invalid query' using errcode = '22023';
  end if;
  if qk = '' then return jsonb_build_object('people', '[]'::jsonb, 'tags', '[]'::jsonb); end if;

  select coalesce(jsonb_agg(to_jsonb(x) - 'score' order by x.score desc, x.followers_count desc, x.id), '[]')
  into people from (
    select p.id, p.display_name, p.username, p.avatar_url, p.level, p.verified,
      exists(select 1 from follows f where f.follower_id = _actor and f.followed_id = p.id) as following,
      exists(select 1 from follows f where f.follower_id = p.id and f.followed_id = _actor) as follows_you,
      (select count(*) from follows f where f.followed_id = p.id) as followers_count,
      (select r.id from live_rooms r where r.host_id = p.id and r.status = 'live' and r.media_state = 'live'
        and not r.test_only and not is_live_banned(p.id) order by r.created_at desc limit 1) as live_room_id,
      s.score
      + case when exists(select 1 from follows f where f.follower_id = _actor and f.followed_id = p.id) then 6 else 0 end
      + case when exists(select 1 from follows f where f.follower_id = p.id and f.followed_id = _actor) then 4 else 0 end
      + case when p.verified then 3 else 0 end
      + ln(1 + (select count(*) from follows f where f.followed_id = p.id)) * 1.5 as score
    from profiles p
    cross join lateral (
      select public.kt_search_key(p.username) as uk, public.kt_search_key(p.display_name) as nk,
             ' ' || btrim(regexp_replace(public.kt_search_norm(p.display_name), '\s+', ' ', 'g')) as nn,
             public.kt_search_skel(p.username) as us, public.kt_search_skel(p.display_name) as ns
    ) k
    cross join lateral (
      select case
        when k.uk = qk then 100
        when k.nk = qk then 92
        when k.uk like qk || '%' then 82
        when k.nk like qk || '%' then 75
        when qn <> '' and strpos(k.nn, ' ' || qn) > 0 then 68
        when strpos(k.uk, qk) > 0 or strpos(k.nk, qk) > 0 then 55
        else greatest(
          -- a typo (trigrams)
          case when char_length(qk) >= 3 and greatest(word_similarity(qk, k.uk), word_similarity(qk, k.nk)) >= 0.45
            then greatest(word_similarity(qk, k.uk), word_similarity(qk, k.nk)) * 45 else 0 end,
          -- the other alphabet (consonant skeleton)
          case when char_length(qs) >= 2 and (k.us = qs or k.ns = qs) then 45
               when char_length(qs) >= 2 and (k.us like qs || '%' or k.ns like qs || '%') then 40
               when char_length(qs) >= 3 and (strpos(k.us, qs) > 0 or strpos(k.ns, qs) > 0) then 28
               else 0 end)
        end::numeric as score
    ) s
    where p.closed_at is null and p.id <> _actor and not accounts_blocked(_actor, p.id) and s.score >= 17
    order by score desc, p.id
    limit _limit
  ) x;

  select coalesce(jsonb_agg(jsonb_build_object('tag', t.tag, 'videos', t.videos, 'views', t.views)
    order by t.rank desc, t.videos desc, t.views desc, t.tag), '[]')
  into tags from (
    select h.tag, count(*) as videos, sum(v.views_count) as views,
      max(case when public.kt_search_key(h.tag) = qk then 3
               when public.kt_search_key(h.tag) like qk || '%' then 2 else 1 end) as rank
    from videos v cross join lateral unnest(v.hashtags) as h(tag)
    where v.deleted_at is null and v.visibility = 'public' and not accounts_blocked(_actor, v.author_id)
      and strpos(public.kt_search_key(h.tag), qk) > 0
    group by h.tag
    order by rank desc, videos desc
    limit 6
  ) t;

  return jsonb_build_object('people', people, 'tags', tags);
end $$;

revoke all on function public.search_suggest(uuid, text, int) from public, anon, authenticated;
grant execute on function public.search_suggest(uuid, text, int) to service_role;
revoke all on function public.kt_search_norm(text) from public, anon, authenticated;
revoke all on function public.kt_search_key(text) from public, anon, authenticated;
grant execute on function public.kt_search_norm(text), public.kt_search_key(text) to service_role;
