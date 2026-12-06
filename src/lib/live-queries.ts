import { queryOptions } from "@tanstack/react-query";
import {
  listLiveRooms,
  listPkBattles,
  getLiveRoom,
  battleRoomOptions,
  userModeration,
} from "./live.functions";
import type { ListInput } from "./phase2-schemas";

export const liveRoomsQuery = (input: ListInput) =>
  queryOptions({
    queryKey: ["admin-live-rooms", input],
    queryFn: () => listLiveRooms({ data: input }),
    refetchInterval: 30000,
  });
export const pkBattlesQuery = (input: ListInput) =>
  queryOptions({
    queryKey: ["admin-pk-battles", input],
    queryFn: () => listPkBattles({ data: input }),
    refetchInterval: 30000,
  });
export const liveRoomQuery = (roomId: string) =>
  queryOptions({
    queryKey: ["admin-live-room", roomId],
    queryFn: () => getLiveRoom({ data: { roomId } }),
    refetchInterval: 30000,
  });
export const battleOptionsQuery = () =>
  queryOptions({ queryKey: ["admin-battle-options"], queryFn: () => battleRoomOptions() });
export const moderationQuery = (userId: string) =>
  queryOptions({
    queryKey: ["admin-moderation", userId],
    queryFn: () => userModeration({ data: { userId } }),
  });
