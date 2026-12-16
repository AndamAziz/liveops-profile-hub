import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BETWEEN_SECONDS,
  KonkanError,
  LOBBY_SECONDS,
  MAX_PLAYERS,
  TURN_SECONDS,
  activePlayers,
  konkanLevel,
  currentPlayer,
  dealRound,
  gameOver,
  gameWinners,
  newGame,
  play,
  rejoinPlayer,
  removePlayer,
  roundOver,
  timeoutTurn,
  viewFor,
  type Action,
  type KonkanState,
} from "@/lib/konkan";

type Row = {
  id: string;
  room_id: string;
  created_by: string;
  status: "lobby" | "playing" | "between" | "finished" | "stopped";
  players: string[];
  state: KonkanState | null;
  version: number;
  lobby_ends_at: string | null;
  turn_ends_at: string | null;
  next_at: string | null;
  winners: string[];
  finished_at: string | null;
  awards?: KonkanAward[] | null;
};
/** XP a finished game gave each player, and their Konkan level before and after. */
export type KonkanAward = { user: string; xp: number; from: number; to: number };
export type KonkanCommand =
  { action: "state" | "create" | "join" | "leave" | "start" | "stop" | "rejoin" } | Action;

const OPEN = ["lobby", "playing", "between"];
const iso = (ms: number) => new Date(ms).toISOString();
const secure = () => {
  const b = new Uint32Array(1);
  crypto.getRandomValues(b);
  return b[0]! / 4294967296;
};

export class KonkanReject extends Error {
  constructor(
    public code: string,
    public status = 409,
  ) {
    super(code);
  }
}

/**
 * The room's Konkan game: the server owns the cards (dealt with a secure random), every change is
 * written with a version check (a lost race re-reads and tries again), and turns that ran out of
 * time, players who left the stage, the lobby's end and the next round are settled lazily by the
 * next read. Each change sends a data-free `konkan` signal; hands are only returned to their owner.
 */
export async function konkanCommand(
  db: SupabaseClient,
  actor: string,
  roomId: string,
  cmd: KonkanCommand,
) {
  const kind = "type" in cmd ? "move" : cmd.action;
  const access = await db.rpc("can_access_live_room", { _user_id: actor, _room_id: roomId });
  if (access.error || !access.data) throw new KonkanReject("access_denied", 403);
  for (let attempt = 0; attempt < 4; attempt++) {
    const [room, seats, games] = await Promise.all([
      db.from("live_rooms").select("host_id,status").eq("id", roomId).maybeSingle(),
      db.from("live_seats").select("user_id").eq("room_id", roomId).eq("status", "active"),
      db
        .from("konkan_games")
        .select("*")
        .eq("room_id", roomId)
        .order("created_at", { ascending: false })
        .limit(1),
    ]);
    if (room.error || seats.error || games.error || !room.data)
      throw new KonkanReject("unavailable", 503);
    const host = room.data.host_id as string;
    const live = room.data.status === "live";
    const onStage = new Set<string>([host, ...(seats.data ?? []).map((s) => s.user_id as string)]);
    const prev = (games.data?.[0] as Row | undefined) ?? null;
    const open = prev && OPEN.includes(prev.status) ? prev : null;
    const now = Date.now();

    // Settle what is due before the command (time-outs, leavers, lobby end, next round).
    let row = open ? settle({ ...open }, onStage, live, now) : null;
    const changedBySettle = Boolean(row && open && JSON.stringify(row) !== JSON.stringify(open));
    let created = false;

    if (kind !== "state") {
      if (!live) throw new KonkanReject("room_not_live");
      const seated = onStage.has(actor);
      switch (kind) {
        case "create": {
          if (!seated) throw new KonkanReject("seat_required", 403);
          if (row && OPEN.includes(row.status)) {
            if (row.status === "lobby" && !row.players.includes(actor)) row = join(row, actor);
            break;
          }
          created = true;
          row = {
            id: crypto.randomUUID(),
            room_id: roomId,
            created_by: actor,
            status: "lobby",
            players: [actor],
            state: null,
            version: 0,
            lobby_ends_at: iso(now + LOBBY_SECONDS * 1000),
            turn_ends_at: null,
            next_at: null,
            winners: [],
            finished_at: null,
          };
          break;
        }
        case "join": {
          if (!seated) throw new KonkanReject("seat_required", 403);
          if (!row || row.status !== "lobby") throw new KonkanReject("no_lobby");
          row = join(row, actor);
          break;
        }
        case "start": {
          if (!row || row.status !== "lobby") throw new KonkanReject("no_lobby");
          if (actor !== row.created_by && actor !== host)
            throw new KonkanReject("not_allowed", 403);
          if (row.players.length < 2) throw new KonkanReject("need_two");
          row = begin(row, now);
          break;
        }
        case "rejoin": {
          // A player who went out comes back while the game is still on (they must be on the mic).
          if (!seated) throw new KonkanReject("seat_required", 403);
          if (!row || !row.state || (row.status !== "playing" && row.status !== "between"))
            throw new KonkanReject("no_game");
          try {
            row = after({ ...row, state: rejoinPlayer(row.state, actor) }, now, false);
          } catch (e) {
            if (e instanceof KonkanError) throw new KonkanReject(e.code);
            throw e;
          }
          break;
        }
        case "leave": {
          if (!row) throw new KonkanReject("no_game");
          row = leave(row, actor, now);
          break;
        }
        case "stop": {
          if (!row) throw new KonkanReject("no_game");
          if (actor !== host && actor !== row.created_by)
            throw new KonkanReject("not_allowed", 403);
          row = { ...row, status: "stopped", finished_at: iso(now) };
          break;
        }
        default: {
          if (!row || row.status !== "playing" || !row.state) throw new KonkanReject("no_game");
          if (!("type" in cmd)) throw new KonkanReject("invalid");
          try {
            const state = play(row.state, actor, cmd);
            row = after({ ...row, state }, now, currentPlayer(row.state) !== currentPlayer(state));
          } catch (e) {
            if (e instanceof KonkanError) throw new KonkanReject(e.code);
            throw e;
          }
        }
      }
    }

    if (row && (created || changedBySettle || kind !== "state")) {
      const saved = await save(db, row, created);
      if (!saved) continue; // someone else changed it first: read again
      row = saved;
      if (row.status === "finished" && row.state && !row.awards) row = await award(db, row);
      void db.rpc("konkan_ring", { _room: roomId, _version: row.version }).then(
        () => {},
        () => {},
      );
    }
    let shown = row ?? (prev && recent(prev, now) ? prev : null);
    // XP is given once per game when it ends; if that failed, a later read (5s on, so it never
    // races the first attempt) gives it again.
    if (
      shown?.status === "finished" &&
      shown.state &&
      !shown.awards &&
      shown.finished_at &&
      now - Date.parse(shown.finished_at) > 5000
    )
      shown = await award(db, shown);
    return present(db, shown, actor, host, now);
  }
  throw new KonkanReject("busy", 503);
}

function join(row: Row, actor: string): Row {
  if (row.players.includes(actor)) return row;
  if (row.players.length >= MAX_PLAYERS) throw new KonkanReject("table_full");
  return { ...row, players: [...row.players, actor] };
}

function begin(row: Row, now: number): Row {
  return {
    ...row,
    status: "playing",
    state: newGame(row.players, secure),
    lobby_ends_at: null,
    turn_ends_at: iso(now + TURN_SECONDS * 1000),
  };
}

function leave(row: Row, actor: string, now: number): Row {
  if (row.status === "lobby") {
    const players = row.players.filter((p) => p !== actor);
    if (!players.length) return { ...row, players, status: "stopped", finished_at: iso(now) };
    return { ...row, players, created_by: actor === row.created_by ? players[0]! : row.created_by };
  }
  if (!row.state || !row.players.includes(actor)) return row;
  return after({ ...row, state: removePlayer(row.state, actor) }, now, true);
}

/** After a move: round or game over, or a fresh turn clock when the turn moved on. */
function after(row: Row, now: number, moved: boolean): Row {
  const s = row.state!;
  if (gameOver(s)) {
    return {
      ...row,
      status: "finished",
      winners: gameWinners(s),
      turn_ends_at: null,
      next_at: null,
      finished_at: iso(now),
    };
  }
  if (roundOver(s))
    return {
      ...row,
      status: "between",
      turn_ends_at: null,
      next_at: iso(now + BETWEEN_SECONDS * 1000),
    };
  return moved ? { ...row, turn_ends_at: iso(now + TURN_SECONDS * 1000) } : row;
}

/** Applies everything that became due: the lobby's end, leavers, a turn out of time, a new round. */
function settle(row: Row, onStage: Set<string>, live: boolean, now: number): Row {
  if (!live) return { ...row, status: "stopped", finished_at: iso(now) };
  // A game saved under the earlier rules cannot go on under the Erbil rules.
  if (row.state && (row.state as { v?: number }).v !== 2)
    return { ...row, status: "stopped", finished_at: iso(now) };
  if (row.status === "lobby") {
    const players = row.players.filter((p) => onStage.has(p));
    if (players.length !== row.players.length) row = { ...row, players };
    if (!players.length) return { ...row, status: "stopped", finished_at: iso(now) };
    if (row.lobby_ends_at && Date.parse(row.lobby_ends_at) <= now)
      return players.length >= 2
        ? begin(row, now)
        : { ...row, status: "stopped", finished_at: iso(now) };
    return row;
  }
  if (!row.state) return row;
  for (const p of activePlayers(row.state))
    if (!onStage.has(p) && row.state) {
      const turnBefore = currentPlayer(row.state);
      row = { ...row, state: removePlayer(row.state, p) };
      row = after(row, now, turnBefore !== currentPlayer(row.state!));
      if (row.status === "finished") return row;
    }
  if (row.status === "between" && row.next_at && Date.parse(row.next_at) <= now) {
    return {
      ...row,
      status: "playing",
      state: dealRound(row.state!, secure),
      next_at: null,
      turn_ends_at: iso(now + TURN_SECONDS * 1000),
    };
  }
  if (row.status === "playing" && row.turn_ends_at && Date.parse(row.turn_ends_at) <= now) {
    const state = timeoutTurn(row.state!);
    return after({ ...row, state }, now, true);
  }
  return row;
}

function recent(row: Row, now: number) {
  return (
    row.status === "finished" &&
    row.finished_at !== null &&
    now - Date.parse(row.finished_at) < 20000
  );
}

async function save(db: SupabaseClient, row: Row, created: boolean): Promise<Row | null> {
  const body = {
    status: row.status,
    players: row.players,
    state: row.state,
    created_by: row.created_by,
    lobby_ends_at: row.lobby_ends_at,
    turn_ends_at: row.turn_ends_at,
    next_at: row.next_at,
    winners: row.winners,
    finished_at: row.finished_at,
    updated_at: new Date().toISOString(),
  };
  if (created) {
    const r = await db
      .from("konkan_games")
      .insert({ id: row.id, room_id: row.room_id, ...body, version: 1 })
      .select("*")
      .maybeSingle();
    // Another game opened at the same moment (one open game per room): read again.
    if (r.error) return null;
    return r.data as Row;
  }
  const r = await db
    .from("konkan_games")
    .update({ ...body, version: row.version + 1 })
    .eq("id", row.id)
    .eq("version", row.version)
    .select("*")
    .maybeSingle();
  if (r.error) throw new KonkanReject("unavailable", 503);
  return (r.data as Row | null) ?? null;
}

/**
 * Konkan XP for a finished game (once per game and player, in konkan_award): players who stayed to
 * the end get 10, +5 per round won, +40 for the win (+10 more at a 4-player table); leavers get none.
 */
async function award(db: SupabaseClient, row: Row): Promise<Row> {
  const s = row.state!;
  const awards = s.players.map((p) => ({
    user: p,
    finished: !s.out.includes(p),
    rounds: s.rounds.filter((r) => r.winner === p).length,
    won: row.winners.includes(p),
  }));
  const r = await db.rpc("konkan_award", { _game: row.id, _players: s.players, _awards: awards });
  if (r.error) return row;
  const given = (r.data ?? []) as KonkanAward[];
  await db.from("konkan_games").update({ awards: given }).eq("id", row.id).is("awards", null);
  return { ...row, awards: given };
}

async function present(
  db: SupabaseClient,
  row: Row | null,
  actor: string,
  host: string,
  now: number,
) {
  if (!row) return { game: null, serverTime: iso(now) };
  const ids = row.state ? row.state.players : row.players;
  const [profiles, stats] = ids.length
    ? await Promise.all([
        db.from("profiles").select("id,display_name,username,avatar_url").in("id", ids),
        db.from("konkan_stats").select("user_id,xp").in("user_id", ids),
      ])
    : [{ data: [] }, { data: [] }];
  const xp = new Map((stats.data ?? []).map((x) => [x.user_id as string, Number(x.xp) || 0]));
  const people = Object.fromEntries(
    (profiles.data ?? []).map((p) => [
      p.id as string,
      {
        name: ((p.display_name as string | null) || (p.username as string | null) || "") as string,
        avatar: (p.avatar_url as string | null) ?? null,
        konkanLevel: konkanLevel(xp.get(p.id as string) ?? 0),
      },
    ]),
  );
  return {
    serverTime: iso(now),
    game: {
      id: row.id,
      status: row.status,
      version: row.version,
      createdBy: row.created_by,
      hostId: host,
      lobbyPlayers: row.players,
      lobbyEndsAt: row.lobby_ends_at,
      turnEndsAt: row.turn_ends_at,
      nextAt: row.next_at,
      winners: row.winners,
      awards: row.awards ?? [],
      people,
      view: row.state ? viewFor(row.state, actor) : null,
    },
  };
}
