import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Radio } from "lucide-react";
import { authenticatedApi } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import { UserShell } from "./user-shell";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
const inbox = z.object({
  isHost: z.boolean(),
  userId: z.string(),
  rooms: z.array(z.object({ id: z.string(), title: z.string(), media_state: z.string() })),
  invitations: z.array(
    z.object({
      id: z.string(),
      sender_id: z.string(),
      receiver_id: z.string(),
      status: z.string(),
      room_id: z.string(),
    }),
  ),
});
export function CommunityStudio() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ["community-inbox"],
    queryFn: async () => inbox.parse(await authenticatedApi("live/interactions", { op: "inbox" })),
    refetchInterval: 15000,
  });
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [targetRoom, setTargetRoom] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const room = query.data?.rooms[0];
  async function act(body: unknown, path = "live/interactions") {
    setBusy(true);
    setError("");
    try {
      await authenticatedApi(path, body);
      await query.refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Try again"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <UserShell>
      <div className="kt-page kt-narrow kt-studio">
        <header className="kt-page-head">
          <div>
            <h1>{t("Studio")}</h1>
            <p>{t("Start a LIVE, invite guests and challenge other hosts to PK battles.")}</p>
          </div>
          <span className="kt-live-badge kt-live-badge-lg">LIVE</span>
        </header>
        {query.isPending ? (
          <p>{t("Loading…")}</p>
        ) : query.data?.isHost ? (
          <section className="kt-card kt-studio-card">
            {room ? (
              <>
                <h2 className="text-lg">{room.title}</h2>
                <Button asChild>
                  <Link to="/room/$roomId" params={{ roomId: room.id }}>
                    <Radio />
                    {t("Studio")}
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => act({ op: "end_room", roomId: room.id })}
                >
                  {t("End room")}
                </Button>
                <label className="block text-sm">
                  {t("User ID")}
                  <Input value={target} onChange={(e) => setTarget(e.target.value)} dir="ltr" />
                </label>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    act({ op: "guest", action: "invite", roomId: room.id, receiverId: target })
                  }
                >
                  {t("Invite guest")}
                </Button>
                <label className="block text-sm">
                  PK · Room ID
                  <Input
                    value={targetRoom}
                    onChange={(e) => setTargetRoom(e.target.value)}
                    dir="ltr"
                  />
                </label>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      act(
                        { action: "invite", roomId: room.id, targetRoomId: targetRoom },
                        "pk-battles",
                      )
                    }
                  >
                    {t("PK Battles")}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => act({ action: "queue_join", roomId: room.id }, "pk-battles")}
                  >
                    {t("Find a host")}
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => act({ action: "queue_leave" }, "pk-battles")}
                  >
                    {t("Cancel")}
                  </Button>
                </div>
              </>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy(true);
                  try {
                    const r = z
                      .object({ roomId: z.string() })
                      .parse(await authenticatedApi("rooms", { title }));
                    await navigate({ to: "/room/$roomId", params: { roomId: r.roomId } });
                  } catch (e) {
                    setError(e instanceof Error ? e.message : t("Try again"));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <label className="block text-sm mb-4">
                  {t("Title")}
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={120}
                    required
                  />
                </label>
                <Button disabled={busy} type="submit">
                  <Radio />
                  {t("Start broadcast")}
                </Button>
              </form>
            )}
          </section>
        ) : (
          <div className="kt-card kt-center">
            <p className="kt-muted">{t("Host access required")}</p>
            <p className="kt-muted">
              {t("Ask the Kurd Tik team to enable LIVE hosting on your account.")}
            </p>
          </div>
        )}
        <section className="kt-card">
          <h2 className="kt-card-title">{t("Invitations")}</h2>
          {query.data?.invitations.map((i) => (
            <div key={i.id} className="flex flex-wrap gap-3 py-3 border-b border-border">
              <span className="text-sm">
                {i.status} · {i.id.slice(0, 8)}
              </span>
              {i.status === "pending" && i.receiver_id === query.data?.userId && (
                <>
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => act({ op: "guest", action: "accept", invitationId: i.id })}
                  >
                    {t("Accept")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => act({ op: "guest", action: "reject", invitationId: i.id })}
                  >
                    {t("Decline")}
                  </Button>
                </>
              )}
              {i.status === "pending" && i.sender_id === query.data?.userId && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => act({ op: "guest", action: "cancel", invitationId: i.id })}
                >
                  {t("Cancel")}
                </Button>
              )}
              {i.status === "accepted" && (
                <>
                  <Button asChild size="sm">
                    <Link to="/room/$roomId" params={{ roomId: i.room_id }}>
                      {t("Studio")}
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => act({ op: "guest", action: "leave", invitationId: i.id })}
                  >
                    {t("End room")}
                  </Button>
                </>
              )}
            </div>
          ))}
        </section>
        {error && (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        )}
      </div>
    </UserShell>
  );
}
