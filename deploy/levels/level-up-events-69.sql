-- Migration level_up_events_allow_69 (applied 17 Dec 2026).
-- Levels 51-69 are earned (levels-69.sql), but level_up_events still allowed only
-- new_level 2..50 / previous_level 1..49. apply_gift_level inserts one row per level
-- crossed inside the gift's own transaction, so the first gift that crossed 50 -> 51
-- failed this check and process_gift refused the whole gift (400) every time.
-- Any future change to the highest earned level must widen these two checks too.
alter table public.level_up_events drop constraint level_up_events_check;
alter table public.level_up_events drop constraint level_up_events_previous_level_check;
alter table public.level_up_events add constraint level_up_events_check
  check (new_level >= 2 and new_level <= 69 and new_level = previous_level + 1);
alter table public.level_up_events add constraint level_up_events_previous_level_check
  check (previous_level >= 1 and previous_level <= 68);
