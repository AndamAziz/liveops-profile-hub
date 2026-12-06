import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { liveEventNames } from "@/lib/phase3-schemas";
import { supabase } from "@/integrations/supabase/client";

export function useLiveUpdates(topic: string, scope: "admin" | "room" | "community" = "admin") {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("Connecting");
  useEffect(() => {
    let disposed = false;
    let subscribed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const keys =
      scope === "community" ? ["community-directory", "community-notifications", "community-room", "community-inbox", "community-viewers"] : scope === "admin"
        ? ["admin-live-rooms", "admin-pk-battles", "admin-battle-options"]
        : ["admin-live-room", "admin-pk-battles"];
    const refresh = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = undefined;
        if (!disposed)
          for (const key of keys) void queryClient.invalidateQueries({ queryKey: [key] });
      }, 150);
    };
    const channel = supabase
      .channel(topic, { config: { private: true } })
      .on("broadcast", { event: "changed" }, refresh);
    for (const event of liveEventNames) channel.on("broadcast", { event }, refresh);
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
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [topic, scope, queryClient]);
  return status;
}
