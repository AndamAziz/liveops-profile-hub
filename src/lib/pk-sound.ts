/**
 * Sound between the rooms of a PK (owner, 7 and 17 Dec 2026). A host (or LIVE admin) closes another
 * host's mic in their LIVE with the small mic by that host's name (room_control opponent_mute with
 * that room). That cuts the sound both ways: the other side (host and mic guests) is no longer
 * heard in this LIVE, and this LIVE is no longer heard there, because their room reads the switch
 * as `muted_me`. A mic the other host closed shows here as a quiet mic off that only they can open
 * again. With three or four hosts only those two rooms stop hearing each other.
 */
export type PkSoundState = {
  /** This room. */
  roomId: string;
  /** Taps still on their way to the server, by room (shown at once). */
  wish: Record<string, boolean>;
  /** This room's old all-hosts switch. */
  opponentMuted: boolean;
  /** Rooms this room closed one by one. */
  mutedRooms: string[];
  /** Rooms that closed this room (room_presentation `muted_me`). */
  mutedMe: string[];
};

export function pkSound(s: PkSoundState, room: string) {
  const here = s.wish[room] ?? (s.opponentMuted || s.mutedRooms.includes(room));
  const there = s.mutedMe.includes(room);
  return {
    /** This room's own switch for that room is closed. */
    here,
    /** That room closed its switch for this one. */
    there,
    /** Nothing from that room plays here (and nothing from here plays there). */
    silent: room !== s.roomId && (here || there),
    /** The mic by that host's name can be switched here (not when only they closed it). */
    canToggle: here || !there,
  };
}
