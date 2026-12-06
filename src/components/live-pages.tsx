import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Radio, Users, Swords, Square, Plus, Clock3, Shield, ArrowUpRight } from "lucide-react";
import {
  liveRoomsQuery,
  pkBattlesQuery,
  liveRoomQuery,
  battleOptionsQuery,
} from "@/lib/live-queries";
import { createBattle, stopBattle } from "@/lib/live.functions";
import type { ListInput } from "@/lib/phase2-schemas";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { AdminHeading, ListToolbar, Pagination } from "./admin-list";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { LevelBadge } from "./level-badge";
import { ChatMessage } from "./chat-message";
import { ModerationPanel } from "./moderation-panel";

function LiveStatus({ status }: { status: string }) {
  return (
    <span className="live-connection">
      <Radio size={13} />
      {status}
    </span>
  );
}
function BattleSubscription({ battleId }: { battleId: string }) {
  useLiveUpdates(`battle:${battleId}`, "room");
  return null;
}
function BattleTimer({ end, active }: { end: string | null; active: boolean }) {
  const [now, setNow] = useState(0);
  const cache = useQueryClient();
  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  useEffect(() => {
    if (!active || !end) return;
    const t = setTimeout(
      () => {
        void cache.invalidateQueries({ queryKey: ["admin-pk-battles"] });
        void cache.invalidateQueries({ queryKey: ["admin-live-room"] });
      },
      Math.max(0, Date.parse(end) - Date.now()) + 1000,
    );
    return () => clearTimeout(t);
  }, [active, end, cache]);
  if (!active) return <span className="muted-copy">Ended</span>;
  const seconds = end && now ? Math.max(0, Math.ceil((Date.parse(end) - now) / 1000)) : 0;
  return (
    <span className="battle-timer">
      <Clock3 size={14} />
      {seconds
        ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
        : "Finalizing"}
    </span>
  );
}
function StopBattleControl({ battleId }: { battleId: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = useServerFn(stopBattle);
  const cache = useQueryClient();
  async function stop() {
    setBusy(true);
    setError("");
    try {
      await run({ data: { battleId } });
      await Promise.all(
        ["admin-pk-battles", "admin-live-rooms", "admin-live-room"].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      );
      setOpen(false);
    } catch {
      setError("Unable to stop battle.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} aria-label="Stop battle">
        <Square size={13} />
        Stop
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Stop this battle?</DialogTitle>
            <DialogDescription>
              The battle will be cancelled. Scores and gift history are preserved; no winner is
              awarded before time ends.
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="editor-footer">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Keep battle
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => {
                void stop();
              }}
            >
              <Square />
              {busy ? "Stopping…" : "Stop battle"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
function CreateBattleDialog({ onClose }: { onClose: () => void }) {
  const { data: rooms = [], error: loadError } = useQuery(battleOptionsQuery());
  const [roomA, setA] = useState("");
  const [roomB, setB] = useState("");
  const [duration, setDuration] = useState(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = useServerFn(createBattle);
  const cache = useQueryClient();
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await run({ data: { roomA, roomB, duration: duration * 60 } });
      await cache.invalidateQueries({ queryKey: ["admin-pk-battles"] });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create battle.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="battle-editor">
      {[0, 1].map((i) => (
        <div key={i}>
          <label>Host {i + 1}</label>
          <Select value={i === 0 ? roomA : roomB} onValueChange={i === 0 ? setA : setB}>
            <SelectTrigger aria-label={`Host ${i + 1}`}>
              <SelectValue placeholder="Choose live room" />
            </SelectTrigger>
            <SelectContent>
              {rooms
                .filter((r) => r.id !== (i === 0 ? roomB : roomA))
                .map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.profiles?.display_name || "Unnamed host"} · {r.title}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      ))}
      <label htmlFor="battle-minutes">Minutes</label>
      <input
        id="battle-minutes"
        className="editor-input"
        type="number"
        min={1}
        max={30}
        value={duration}
        onChange={(e) => setDuration(Number(e.target.value))}
        required
      />
      {(loadError || error) && (
        <p role="alert" className="form-error">
          {error || "Unable to load rooms."}
        </p>
      )}
      <div className="editor-footer">
        <Button variant="outline" type="button" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || !roomA || !roomB}>
          <Swords />
          {busy ? "Creating…" : "Start battle"}
        </Button>
      </div>
    </form>
  );
}
function RoomMonitor({ roomId }: { roomId: string }) {
  const { data, error } = useQuery(liveRoomQuery(roomId));
  const connection = useLiveUpdates(`room:${roomId}`, "room");
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);
  if (error)
    return (
      <p role="alert" className="form-error">
        Unable to load room.
      </p>
    );
  if (!data) return <p className="no-results">Loading room…</p>;
  return (
    <div className="room-monitor">
      {data.battle && <BattleSubscription battleId={data.battle.id} />}
      <div className="room-monitor-top">
        <span className="viewer-total">
          <Users size={16} />
          {data.viewerCount} viewers
        </span>
        <LiveStatus status={connection} />
      </div>
      {data.battle && (
        <div className="room-battle">
          <div className="room-battle-heading">
            <span>
              <Swords size={16} />
              PK battle · {data.battle.status}
            </span>
            <BattleTimer end={data.battle.ends_at} active={data.battle.status === "active"} />
          </div>
          <div className="score-pair">
            {data.battle.participants.map((p) => (
              <div key={p.id}>
                <span>
                  {p.name || "Unnamed host"}
                  <LevelBadge level={p.level} />
                </span>
                <strong>{p.score.toLocaleString()}</strong>
                {data.battle?.winner_id === p.user_id && <small>Winner</small>}
              </div>
            ))}
          </div>
          <div className="room-battle-footer">
            <span>
              {data.battle.result === "draw"
                ? "Draw"
                : data.battle.result === "stopped"
                  ? "Stopped by admin"
                  : ""}
            </span>
            {data.battle.status === "active" && <StopBattleControl battleId={data.battle.id} />}
          </div>
        </div>
      )}
      <h3>Live chat</h3>
      <div className="live-chat-list">
        {data.messages.length === 0 && <p className="no-results">No messages yet.</p>}
        {data.messages.map((m) => (
          <div className="chat-row" key={m.id}>
            <ChatMessage name={m.name} level={m.level ?? 1} body={m.body} />
            <Button
              variant="ghost"
              size="icon"
              title={`Moderate ${m.name || "user"}`}
              aria-label={`Moderate ${m.name || "user"}`}
              onClick={() => setTarget({ id: m.user_id, name: m.name })}
            >
              <Shield size={15} />
            </Button>
          </div>
        ))}
      </div>
      <Dialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
      >
        <DialogContent className="activity-dialog">
          <DialogHeader>
            <DialogTitle>{target?.name || "User"}</DialogTitle>
            <DialogDescription>Community moderation</DialogDescription>
          </DialogHeader>
          {target && <ModerationPanel userId={target.id} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
export function LiveRoomsPage({
  input,
  onSearch,
}: {
  input: ListInput;
  onSearch: (input: ListInput) => void;
}) {
  const { data } = useSuspenseQuery(liveRoomsQuery(input));
  const connection = useLiveUpdates("admin:live");
  const [room, setRoom] = useState<{ id: string; title: string } | null>(null);
  return (
    <main className="workspace operational-workspace">
      <AdminHeading
        title="Live Rooms"
        subtitle="Rooms and community activity."
        action={<LiveStatus status={connection} />}
      />
      <ListToolbar input={input} onSearch={onSearch} count={data.count} label="rooms" />
      <div className="data-table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Room</th>
              <th>Host</th>
              <th>Status</th>
              <th>Viewers</th>
              <th>Activity</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <strong className="text-foreground">{r.title}</strong>
                  <div className="record-id">{r.id.slice(0, 8)}</div>
                </td>
                <td>
                  <div className="user-name">
                    <strong>{r.profiles?.display_name || "Unnamed host"}</strong>
                    <LevelBadge level={r.profiles?.level} />
                  </div>
                </td>
                <td>
                  <span className={`room-status status-${r.status}`}>{r.status}</span>
                </td>
                <td className="numeric">{r.viewerCount}</td>
                <td>
                  <Button
                    variant="ghost"
                    size="icon"
                    title={`Open ${r.title}`}
                    aria-label={`Open ${r.title}`}
                    onClick={() => setRoom({ id: r.id, title: r.title })}
                  >
                    <ArrowUpRight />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.rows.length === 0 && <div className="no-results">No live rooms yet.</div>}
      <Pagination input={input} count={data.count} onChange={onSearch} />
      <Dialog
        open={room !== null}
        onOpenChange={(open) => {
          if (!open) setRoom(null);
        }}
      >
        <DialogContent className="room-dialog">
          <DialogHeader>
            <DialogTitle>{room?.title}</DialogTitle>
            <DialogDescription>Room activity</DialogDescription>
          </DialogHeader>
          {room && <RoomMonitor roomId={room.id} />}
        </DialogContent>
      </Dialog>
    </main>
  );
}
export function PkBattlesPage({
  input,
  onSearch,
}: {
  input: ListInput;
  onSearch: (input: ListInput) => void;
}) {
  const { data } = useSuspenseQuery(pkBattlesQuery(input));
  const connection = useLiveUpdates("admin:live");
  const [create, setCreate] = useState(false);
  return (
    <main className="workspace operational-workspace">
      <AdminHeading
        title="PK Battles"
        subtitle="Two hosts. One countdown."
        action={
          <Button onClick={() => setCreate(true)}>
            <Plus />
            Create battle
          </Button>
        }
      />
      <div className="battle-section-label">
        <Swords size={15} />
        <span>Battle history</span>
        <LiveStatus status={connection} />
      </div>
      <ListToolbar input={input} onSearch={onSearch} count={data.count} label="battles" />
      <div className="battle-list">
        {data.rows.map((b) => (
          <article className="battle-row" key={b.id}>
            <div className="battle-row-meta">
              <span className={`room-status status-${b.status}`}>{b.status}</span>
              <span className="record-id">{b.id.slice(0, 8)}</span>
              <BattleTimer end={b.ends_at} active={b.status === "active"} />
            </div>
            <div className="battle-matchup">
              {b.pk_participants.map((p, i) => (
                <div className="battle-host" key={p.id}>
                  <span className="user-avatar">
                    {(p.profiles?.display_name || "H").slice(0, 1)}
                  </span>
                  <div>
                    <div className="user-name">
                      <strong>{p.profiles?.display_name || "Unnamed host"}</strong>
                      <LevelBadge level={p.profiles?.level} />
                    </div>
                    <span className="battle-outcome">
                      {b.winner_id === p.user_id
                        ? "Winner"
                        : b.result === "draw"
                          ? "Draw"
                          : b.result === "stopped"
                            ? "Stopped"
                            : `Host ${i + 1}`}
                    </span>
                  </div>
                  <strong className="host-score">{p.score.toLocaleString()}</strong>
                </div>
              ))}
            </div>
            <div className="battle-row-foot">
              <span>{new Date(b.created_at).toLocaleString()}</span>
              {b.status === "active" && <StopBattleControl battleId={b.id} />}
            </div>
          </article>
        ))}
      </div>
      {data.rows.length === 0 && <div className="no-results">No battles yet.</div>}
      <Pagination input={input} count={data.count} onChange={onSearch} />
      <Dialog open={create} onOpenChange={setCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create PK battle</DialogTitle>
            <DialogDescription>Choose two live hosts.</DialogDescription>
          </DialogHeader>
          {create && <CreateBattleDialog onClose={() => setCreate(false)} />}
        </DialogContent>
      </Dialog>
    </main>
  );
}
