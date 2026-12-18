import { useEffect, useRef, useState } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { liveEventNames } from "@/lib/phase3-schemas";
import { supabase } from "@/integrations/supabase/client";

/**
 * Listens to a private channel and refreshes the matching queries. `onEvent` runs at once for
 * every signal (no debounce) with its payload, so a page can take its own fast path: PK
 * `score_updated` carries the battle scores and `gift_sent` the gift's presentation.
 *
 * `keysFor` narrows what a signal refreshes (each viewer refreshing everything on every gift
 * or score was most of the database's work): it returns the query keys to refresh, or [] for
 * none. Without it every signal refreshes the scope's keys. After a reconnect (or the device
 * coming back online) everything in the scope is refreshed, so nothing missed stays stale.
 */
export function useLiveUpdates(
  topic: string,
  scope: "admin" | "room" | "community" = "admin",
  onEvent?: (event: string, payload?: unknown) => void,
  keysFor?: (event: string, payload?: unknown) => QueryKey[],
) {
  const queryClient = useQueryClient();
  const eventRef = useRef(onEvent);
  eventRef.current = onEvent;
  const keysRef = useRef(keysFor);
  keysRef.current = keysFor;
  const [status, setStatus] = useState("Connecting");
  useEffect(() => {
    let disposed = false;
    let subscribed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const keys =
      scope === "community"
        ? [
            "community-directory",
            "community-notifications",
            "community-room",
            "community-inbox",
            "community-viewers",
          ]
        : scope === "admin"
          ? ["admin-live-rooms", "admin-pk-battles", "admin-battle-options"]
          : ["admin-live-room", "admin-pk-battles"];
    const all: QueryKey[] = keys.map((key) => [key]);
    /** What the next run refreshes (signals in a burst add up; one fetch each). */
    const pending = new Map<string, QueryKey>();
    // A burst of signals (a gift combo) must not keep cancelling the refetch that is already
    // running, or nothing would arrive until the burst ends: wait for it, then fetch once more.
    const run = () => {
      timer = undefined;
      if (disposed) return;
      const due = [...pending.values()];
      if (due.some((queryKey) => queryClient.isFetching({ queryKey }) > 0)) {
        timer = setTimeout(run, 120);
        return;
      }
      pending.clear();
      for (const queryKey of due)
        void queryClient.invalidateQueries({ queryKey }, { cancelRefetch: false });
    };
    const refresh = (which: QueryKey[] = all) => {
      for (const queryKey of which) pending.set(JSON.stringify(queryKey), queryKey);
      if (timer || !pending.size) return;
      timer = setTimeout(run, 150);
    };
    const signal = (event: string) => (message?: { payload?: unknown }) => {
      if (disposed) return;
      eventRef.current?.(event, message?.payload);
      // Likes arrive many times a second and carry their own count, and stage emoji reactions
      // carry everything they show: never a refetch.
      if (event === "likes_updated" || event === "stage_react" || event === "mod_action") return;
      refresh(keysRef.current ? keysRef.current(event, message?.payload) : all);
    };
    // Back online: catch up on everything at once instead of waiting for the next signal.
    const online = () => refresh();
    window.addEventListener("online", online);
    const channel = supabase
      .channel(topic, { config: { private: true } })
      .on("broadcast", { event: "changed" }, signal("changed"));
    for (const event of liveEventNames) channel.on("broadcast", { event }, signal(event));
    void supabase.auth.getSession().then(({ data }) => {
      if (disposed || !data.session) return;
      void supabase.realtime.setAuth(data.session.access_token).then(() => {
        if (disposed) return;
        channel.subscribe((value) => {
          if (disposed) return;
          setStatus(
            value === "SUBSCRIBED"
              ? "Connected"
              : value === "CHANNEL_ERROR" || value === "TIMED_OUT"
                ? "Reconnecting"
                : "Connecting",
          );
          if (value !== "SUBSCRIBED") return;
          const stale = keys.some((key) =>
            queryClient.getQueriesData({ queryKey: [key] }).some(([queryKey]) => {
              const state = queryClient.getQueryState(queryKey);
              return (
                state &&
                state.fetchStatus !== "fetching" &&
                Date.now() - state.dataUpdatedAt > 10000
              );
            }),
          );
          if (subscribed || stale) refresh();
          subscribed = true;
        });
      });
    });
    return () => {
      disposed = true;
      window.removeEventListener("online", online);
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [topic, scope, queryClient]);
  return status;
}
