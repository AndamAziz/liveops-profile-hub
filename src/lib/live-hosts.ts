import { useQuery } from "@tanstack/react-query";
import { directoryQuery } from "./community-queries";

/** Who is LIVE right now: host id → room id, from the shared directory query (auto-refreshing). */
export function useLiveHosts() {
  const { data } = useQuery({ ...directoryQuery(), refetchInterval: 30000 });
  const map = new Map<string, string>();
  for (const r of data?.rooms ?? []) map.set(r.host_id, r.id);
  return map;
}
