import { useQuery } from "@tanstack/react-query";
import { directoryQuery } from "./community-queries";

/**
 * Who is LIVE right now: user id → room id, from the shared directory query (auto-refreshing):
 * every host and every mic guest on a LIVE (on_stage), plus the listed rooms' hosts.
 */
export function useLiveHosts() {
  const { data } = useQuery({ ...directoryQuery(), refetchInterval: 20000 });
  const map = new Map<string, string>();
  for (const p of data?.on_stage ?? []) map.set(p.user_id, p.room_id);
  for (const r of data?.rooms ?? []) map.set(r.host_id, r.id);
  return map;
}
