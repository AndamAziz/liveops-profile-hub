import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Camera, Gamepad2, Mic, PenLine, Radio } from "lucide-react";
import { canShareScreen, saveLiveMode, type LiveMode } from "@/lib/live-mode";
import {
  backgroundExists,
  cleanupLiveBackgrounds,
  lastLiveBackground,
  rememberLiveBackground,
  setRoomBackground,
} from "@/lib/live-background";
import { BackgroundPicker } from "./kt/background-picker";
import { GoLivePreview } from "./kt/golive-preview";
import { LiveElsewhere } from "./kt/live-elsewhere";
import { isLiveHere, markCountdown, markLiveHere } from "@/lib/live-device";
import { askPosition } from "@/lib/live-position";
import { authenticatedApi, directoryQuery } from "@/lib/community-queries";
import { community } from "@/lib/community.functions";
import { useI18n } from "@/lib/i18n";
import { UserShell } from "./user-shell";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
/**
 * Phones: once the keyboard is up, scroll so the title field and the Go LIVE
 * button under it both sit just above the keyboard (no manual scrolling).
 */
function keepTitleInView(input: HTMLInputElement) {
  const go = input.form?.querySelector<HTMLElement>(".kt-golive-go");
  if (!go || !window.matchMedia("(max-width: 899.98px)").matches) return;
  const vv = window.visualViewport;
  let done = false;
  const place = () => {
    if (done || document.activeElement !== input) return;
    done = true;
    vv?.removeEventListener("resize", place);
    go.scrollIntoView({ block: "end", behavior: "smooth" });
  };
  vv?.addEventListener("resize", place);
  // The keyboard was already open, or the browser does not resize: place it anyway.
  setTimeout(place, 450);
}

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
/**
 * The Go LIVE page. `extra` sits under the Go LIVE button (the "+" tab puts the
 * video Upload / Record buttons there).
 */
export function CommunityStudio({ extra }: { extra?: ReactNode } = {}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ["community-inbox"],
    queryFn: async () => inbox.parse(await authenticatedApi("live/interactions", { op: "inbox" })),
    refetchInterval: 15000,
  });
  // Our own picture and name for the Voice only preview (already cached by the app shell).
  const me = useQuery(directoryQuery());
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<LiveMode>("camera");
  // The picture behind the host while the camera is off; the last one is offered again.
  const [background, setBackground] = useState<string | null>(() => lastLiveBackground());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // While the LIVE is being created the preview lets go of the camera, so the room can open it.
  const [starting, setStarting] = useState(false);
  const room = query.data?.rooms[0];
  const chooseBackground = (url: string | null) => {
    setBackground(url);
    // The picture is seen while the camera is off: start without the camera.
    if (url && mode === "camera") setMode("voice");
    rememberLiveBackground(url);
    // Only the chosen picture is kept in storage.
    if (query.data) void cleanupLiveBackgrounds(query.data.userId, [url]);
  };
  // A remembered picture may have been replaced on another device; drop it if it is gone.
  useEffect(() => {
    const saved = lastLiveBackground();
    if (!saved) return;
    let live = true;
    void backgroundExists(saved).then((ok) => {
      if (live && !ok) {
        rememberLiveBackground(null);
        setBackground((v) => (v === saved ? null : v));
      }
    });
    return () => {
      live = false;
    };
  }, []);
  async function act(body: unknown, path = "live/interactions") {
    setBusy(true);
    setError("");
    try {
      await authenticatedApi(path, body);
      await query.refetch();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Try again"));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <UserShell>
      <div className="kt-page kt-narrow kt-studio">
        <header className="kt-page-head">
          <div>
            <h1>{t("Go LIVE")}</h1>
            <p>{t("Go LIVE with your camera, your voice or your game screen.")}</p>
          </div>
        </header>
        {query.isPending ? (
          <>
            <p>{t("Loading…")}</p>
            {extra}
          </>
        ) : query.data?.isHost ? (
          <section className="kt-card kt-golive">
            {room && !isLiveHere(room.id) ? (
              // Started on another phone or browser: ask before ending it there.
              <LiveElsewhere
                roomId={room.id}
                title={room.title}
                onEnded={() => void query.refetch()}
              />
            ) : room ? (
              <div className="kt-golive-active">
                <span className="kt-live-badge">LIVE</span>
                <h2>{room.title}</h2>
                <p className="kt-muted">{t("Your LIVE is still on.")}</p>
                <Button asChild className="kt-golive-go">
                  <Link to="/room/$roomId" params={{ roomId: room.id }}>
                    <Radio />
                    {t("Return to LIVE")}
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={async () => {
                    if (await act({ op: "end_room", roomId: room.id }))
                      void navigate({ to: "/live-report/$roomId", params: { roomId: room.id } });
                  }}
                >
                  {t("End LIVE")}
                </Button>
              </div>
            ) : (
              <form
                className="kt-golive-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy(true);
                  setStarting(true);
                  let left = false;
                  // Ask the phone where it is now (its own prompt, once); the LIVE never waits.
                  const where = askPosition();
                  try {
                    const r = z
                      .object({ roomId: z.string() })
                      .parse(await authenticatedApi("rooms", { title }));
                    void where.then((pos) =>
                      pos
                        ? community({ data: { op: "live_place", room: r.roomId, ...pos } }).catch(
                            () => {},
                          )
                        : null,
                    );
                    markLiveHere(r.roomId);
                    markCountdown(r.roomId);
                    saveLiveMode(r.roomId, mode);
                    // Best effort (one retry): the LIVE still starts if the picture cannot be set,
                    // and the host can set it again from Room controls.
                    if (background)
                      await setRoomBackground(r.roomId, background)
                        .catch(() => setRoomBackground(r.roomId, background))
                        .catch(() => {});
                    await navigate({ to: "/room/$roomId", params: { roomId: r.roomId } });
                    left = true;
                  } catch (e) {
                    setError(e instanceof Error ? e.message : t("Try again"));
                    // Refused because this account went LIVE elsewhere meanwhile: show that LIVE.
                    void query.refetch();
                  } finally {
                    setBusy(false);
                    if (!left) setStarting(false);
                  }
                }}
              >
                <GoLivePreview
                  mode={mode}
                  active={!starting}
                  background={background}
                  userId={query.data?.userId}
                  avatar={me.data?.self.avatar_url}
                  name={me.data?.self.display_name}
                  onBackground={chooseBackground}
                >
                  <div className="kt-golive-modes" role="radiogroup" aria-label={t("LIVE type")}>
                    {(
                      [
                        { id: "camera", icon: Camera, label: "Camera" },
                        { id: "voice", icon: Mic, label: "Voice only" },
                        { id: "screen", icon: Gamepad2, label: "Gaming" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        role="radio"
                        aria-checked={mode === m.id}
                        className={mode === m.id ? "is-active" : ""}
                        onClick={() => setMode(m.id)}
                      >
                        <m.icon size={17} />
                        <span>{t(m.label)}</span>
                      </button>
                    ))}
                  </div>
                </GoLivePreview>
                {mode === "screen" && (
                  <p className="kt-golive-note">
                    {canShareScreen()
                      ? t(
                          "After you go LIVE, tap “Share your game screen” and pick the game window. You can turn your camera on too.",
                        )
                      : t(
                          "This browser cannot share the screen. Use a computer browser (Chrome, Edge or Firefox) to stream PC games. Phone games such as PUBG MOBILE need the Kurd Tik app.",
                        )}
                  </p>
                )}
                <label className="kt-golive-title">
                  <span className="sr-only">{t("Title")}</span>
                  <PenLine size={17} aria-hidden="true" />
                  <Input
                    value={title}
                    placeholder={t("Add a title")}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={120}
                    enterKeyHint="go"
                    required
                    onFocus={(e) => keepTitleInView(e.currentTarget)}
                  />
                </label>
                {query.data && (
                  <BackgroundPicker
                    userId={query.data.userId}
                    value={background}
                    onChange={chooseBackground}
                  />
                )}
                <Button disabled={busy} type="submit" className="kt-golive-go">
                  <Radio />
                  {t("Go LIVE")}
                </Button>
              </form>
            )}
            {extra}
          </section>
        ) : (
          <div className="kt-card kt-center">
            <p className="kt-muted">{t("Host access required")}</p>
            <p className="kt-muted">
              {t("Confirm your email address, then come back to go LIVE.")}
            </p>
            {extra}
          </div>
        )}
        {(query.data?.invitations.length ?? 0) > 0 && (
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
        )}
        {error && (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        )}
      </div>
    </UserShell>
  );
}
