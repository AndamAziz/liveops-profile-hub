import { canShareNatively, copyText, shareLink } from "@/lib/share";
import { LiveCountdown } from "@/components/kt/live-countdown";
import { beautySupported, useBeauty } from "@/lib/beauty";
import { CameraFilters } from "@/components/kt/camera-filters";
import { isTiledLayout, stageView, type StageLayout } from "@/lib/stage-layout";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type TouchEvent,
} from "react";
import { useQuery, useQueryClient, useSuspenseQuery, type QueryKey } from "@tanstack/react-query";
import { Link, useBlocker, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import {
  Armchair,
  Send,
  Heart,
  Clock,
  Settings,
  X,
  Swords,
  Reply,
  Gift,
  Crown,
  Coins,
  ArrowLeftRight,
  LoaderCircle,
  LogOut,
  Plus,
  Check,
  Mic,
  UserRound,
  MicOff,
  Ban,
  ShieldCheck,
  UserPlus,
  ChevronDown,
  Volume2,
  VolumeX,
  ChevronRight,
  Users,
  Pin,
  Trash2,
  ShieldOff,
  SwitchCamera,
  Flag,
  Sparkles,
  Languages,
  ShieldUser,
  MessageSquare,
  MessageSquareOff,
  Video,
  VideoOff,
  Maximize2,
  Minimize2,
  Dices,
  Spade,
  ChevronLeft,
  Lock,
  LockOpen,
  MessageCircle,
  MessageCircleOff,
} from "lucide-react";
import {
  authenticatedApi,
  BUSY_MESSAGE,
  OFFLINE_MESSAGE,
  directoryQuery,
  liveRankQuery,
  presentationSchema,
  roomQuery,
} from "@/lib/community-queries";
import { swipeLive } from "@/lib/live-rank";
import { haptic } from "@/lib/haptics";
import { community } from "@/lib/community.functions";
import { isFinalError } from "@/lib/query-retry";
import { translate } from "@/lib/translate.functions";
import { deviceLanguage, type TranslateResponse } from "@/lib/translate-schemas";
import { BlockedPeople } from "./kt/blocked-people";
import { roomBlockedListSchema } from "@/lib/room-blocks";
import { CommentMenu } from "./kt/comment-menu";
import { LikeHearts, type LikeHeartsHandle } from "./kt/like-hearts";
import { LikeMilestone } from "./kt/like-milestone";
import { likesSignal } from "@/lib/live-signals";
import { BackgroundTool } from "./kt/background-picker";
import {
  cleanupLiveBackgrounds,
  rememberLiveBackground,
  setRoomBackground,
} from "@/lib/live-background";
import {
  ACTIVE_BATTLE_PHASES,
  PK_MAX_HOSTS,
  pkJoinInvite,
  pkInboxQuery,
  roomExtrasQuery,
  seatAction,
  type Seat,
} from "@/lib/live-room";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import {
  GiftLevelStrip,
  GifterLevelSheet,
  GifterRulesSheet,
  type GifterMe,
} from "./kt/gifter-level";
import { levelForCoins } from "@/lib/levels";
import { useI18n } from "@/lib/i18n";
import {
  MOD_NOTICE_LATE_MS,
  MOD_NOTICE_MS,
  modNotice,
  queueModNotice,
  type ModNotice,
} from "@/lib/mod-notice";
import { ModChatLine, ModNoticeBar } from "@/components/kt/mod-notice";
import { usePlayApp } from "@/lib/store-build";
import { giftSoundEnabled, playGiftSound, setGiftSoundEnabled } from "@/lib/gift-sound";
import { badgeForLevel } from "@/lib/phase2-schemas";
import { UserShell } from "./user-shell";
import { ProfilePreview } from "./profile-preview";
import { LevelBadge } from "./level-badge";
import { GiftArt } from "./gift-art";
import { Switch } from "./ui/switch";
import { Avatar } from "./kt/avatar";
import { Sheet } from "./kt/sheet";
import { LiveStage, type StageMember } from "./kt/live-stage";
import { HostSeatPanel, SeatInvitePrompt, ViewerSeatPanel } from "./kt/room-seats";
import { TeamMatchBar, TeamMatchPanel, TeamWinCelebration } from "./kt/team-match";
import { useHiddenLevels, VerifiedTick } from "./kt/verified";
import { DisplayName } from "./kt/display-name";
import { FitName } from "./kt/fit-name";
import { FitLine } from "./kt/fit-text";
import { giftHeat } from "@/lib/gift-heat";
import { flipStageCamera, setStageCamera, setStageMic, useStageState } from "@/lib/stage-control";
import { setFacing, useCameraChoice, useFacing } from "@/lib/camera-facing";
import { CameraSidePick } from "./kt/camera-side";
import {
  PkIncoming,
  PkJoinIncoming,
  PkMatchIncoming,
  PkMatchSetup,
  PkPanel,
  pkInvites,
  refreshPk,
  usePkSearch,
} from "./kt/room-pk";
import { GiftScene, type SceneGift } from "./kt/gift-scene";
import {
  enqueueScene,
  isComboScene,
  type QueuedScene,
  sceneDuration,
  takeScene,
} from "@/lib/gift-queue";
import { VideoGiftScene } from "./kt/video-gift";
import { FaceGiftScene } from "./kt/face-gift";
import { DiceLayer, Die } from "./kt/dice-game";
import { KonkanCrowns, KonkanLayer, KONKAN_OPEN, type KonkanGame } from "./kt/konkan";
import { mergeDiceRound, diceWinners, type DiceRound } from "@/lib/dice-game";
import { isFaceGift } from "@/lib/face-gifts";
import { preloadVideoGifts, VIDEO_GIFT_KEYS, videoGift } from "@/lib/video-gifts";
import { readLiveMode, type LiveMode } from "@/lib/live-mode";
import { mergeFeed, type FeedLine } from "@/lib/chat-feed";
import { enterLandscape, exitLandscape, onFullscreenLeft, turnedScroll } from "@/lib/landscape";
import { GiftBoxIcon, GuestsIcon, MatchIcon, ShareArrowIcon, WaveIcon } from "./kt/room-icons";
import { compactNumber } from "@/lib/video-queries";
import { pkScore } from "@/lib/pk-score";
import { pkSound } from "@/lib/pk-sound";
import { battleSnapshotSchema, type LiveSnapshot } from "@/lib/phase3-schemas";
import { OWN_POINTS_MS, withOwnGifts, type OwnPoints } from "@/lib/pk-own-points";
import { teamSupporters } from "@/lib/pk-supporters";
import { PkEmoji } from "./kt/pk-emoji";
import { ReactBubble, ReactionPicker } from "./kt/stage-reactions";
import {
  addReaction,
  liveReactions,
  REACT_MS,
  reactNonce,
  reactSignal,
  type ShownReactions,
  type StageReaction,
} from "@/lib/stage-reactions";
import {
  applyScoreSignal,
  diceSignal,
  modSignal,
  giftSignal,
  newerOrSame,
  scoreSignal,
} from "@/lib/live-signals";
import {
  battlePlaces,
  matchRequest,
  mvpOf,
  pkNotice,
  boostMultiplier,
  placeLabel,
  winnerNames,
  type MatchDraft,
} from "@/lib/pk-notice";
import { useAway } from "@/hooks/use-away";
import { usePip } from "@/lib/pip";
import { useSharingScreen } from "@/lib/screen-share";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { markWatched } from "@/lib/recent-lives";
import { createChatSender } from "@/lib/chat-send";
import { WORDS_MESSAGE } from "@/lib/word-filter";
import { RoomLayerContext, pushView, type LayerView, type RoomLayerApi } from "@/lib/room-layer";
import { RoomLayer } from "./kt/room-layer";

/** What a refused comment tells its writer (the server's 403/409 are muted, off or filtered). */
function chatError(message: string) {
  if (message === "reason:words") return WORDS_MESSAGE;
  return message === "Action not permitted" ? "This comment can't be sent right now" : message;
}

const catalogSchema = z.object({
  gifts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      coin_cost: z.number(),
      art_key: z.string(),
      rarity: z.string(),
      animation_type: z.string(),
    }),
  ),
});
const eventsSchema = z.object({
  nextCursor: z.number(),
  events: z.array(
    z.object({
      id: z.coerce.number(),
      event_type: z.string(),
      created_at: z.string(),
      payload: z.record(z.string(), z.unknown()),
    }),
  ),
});
type RoomEvent = z.infer<typeof eventsSchema>["events"][number];
const engageSchema = z.object({
  likes: z.number().optional(),
  /** Your own likes in this LIVE so far (additive). */
  mine: z.number().optional(),
  accepted: z.number().optional(),
  shares: z.number().optional(),
});

type GiftBanner = {
  key: string;
  sender: string;
  senderId: string;
  avatar: string | null;
  level: number | null;
  name: string;
  art: string;
  count: number;
  at: number;
  /** Who the gift went to (shown small after the gift's name). */
  to?: string | undefined;
};
/** A viewer's gift lifted their level: the whole LIVE sees it. */
type LevelUp = {
  id: string;
  userId: string;
  name: string;
  avatar: string | null;
  from: number;
  to: number;
};
type Entrance = {
  id: string;
  userId: string;
  name: string;
  avatar: string | null;
  level: number;
};
type RoomMessage = LiveSnapshot["messages"][number];
type ChatItem =
  | { type: "msg"; key: string; at: number; m: RoomMessage }
  | { type: "line"; key: string; at: number; l: FeedLine };

/** Levels from which an entrance is announced, plays a chime, and gets the royal treatment. */
const ENTRANCE_LEVEL = 11;

function str(v: unknown, fallback = "") {
  return typeof v === "string" ? v : fallback;
}
function num(v: unknown) {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/**
 * What a room or host signal refreshes. Scores, supporters and gifts take their own quick path
 * (the signal carries them, or the page pulls only the battle/events), so they never reload the
 * whole room; a gift only refreshes the stage's coins and top gifters. Room changes reload the
 * room, PK phase changes also the PK inbox. The account (directory, notifications) has its own
 * user channel.
 */
function roomSignalKeys(roomId: string | null) {
  return (event: string): QueryKey[] => {
    // PK scores and likes carry their own data: nothing to refetch.
    if (
      [
        "score_updated",
        "supporters_updated",
        "likes_updated",
        "dice_rolled",
        "stage_react",
        "mod_action",
      ].includes(event)
    )
      return [];
    if (event === "gift_sent") return roomId ? [["community-room", roomId, "extras"]] : [];
    // The Konkan table changed: re-read only the game (hands come back to their owner only).
    if (event === "konkan") return roomId ? [["konkan", roomId]] : [];
    const room: QueryKey = roomId ? ["community-room", roomId] : ["community-room"];
    if (event === "changed") return [room, ["community-viewers"]];
    return [room, ["community-inbox"]];
  };
}

/** Subscribes a host to their private battle channel so requests arrive at once. */
function HostChannel({ selfId }: { selfId: string }) {
  useLiveUpdates(`host:${selfId}`, "community", undefined, roomSignalKeys(null));
  return null;
}

export function CommunityRoom({ roomId }: { roomId: string }) {
  const query = useSuspenseQuery(roomQuery(roomId));
  const { data: directory } = useSuspenseQuery(directoryQuery());
  // Coins you sent here since your profile was last read: the gift drawer's level line moves
  // at once, and a fresh read (a few seconds after the last gift) takes over.
  const [sentHere, setSentHere] = useState(0);
  const sentTotal = directory.self.total_coins_sent;
  useEffect(() => setSentHere(0), [sentTotal]);
  const levelRefresh = useRef<ReturnType<typeof setTimeout> | null>(null);
  const levelCoins = directory.self.level_coins ?? directory.self.total_coins_sent;
  const me: GifterMe = {
    level: Math.max(directory.self.level ?? 1, levelForCoins(levelCoins + sentHere)),
    total: levelCoins + sentHere,
    name: directory.self.display_name || directory.self.username || "",
    avatar: directory.self.avatar_url,
  };
  const data = query.data;
  const p = presentationSchema.parse(data.presentation);
  const selfId = directory.self.id;
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const navigate = useNavigate();
  /** Runs at once for each room signal (PK scores and gifts take a quick path, see below). */
  const onSignal = useRef<(event: string, payload?: unknown) => void>(() => {});
  const signalKeys = useMemo(() => roomSignalKeys(roomId), [roomId]);
  useLiveUpdates(
    `room:${roomId}`,
    "community",
    (event, payload) => onSignal.current(event, payload),
    signalKeys,
  );
  const extras = useQuery(roomExtrasQuery(roomId));
  const inbox = useQuery(pkInboxQuery(p.is_host));
  const search = usePkSearch(roomId, inbox.data, selfId);
  const [profile, setProfile] = useState<string | null>(null);
  /** Profiles, follow lists and videos opened over the LIVE (it keeps playing underneath). */
  const [layer, setLayer] = useState<LayerView[]>([]);
  const layerApi = useMemo<RoomLayerApi>(
    () => ({
      roomId,
      open: (view) => setLayer((cur) => pushView(cur, view)),
      close: () => setLayer([]),
    }),
    [roomId],
  );
  /** Person picked by tapping their tile on the stage; the gift panel opens for them. */
  const [giftTo, setGiftTo] = useState<string | null>(null);
  const [actionsFor, setActionsFor] = useState<{
    userId: string;
    message?: RoomMessage;
    limited?: boolean;
  } | null>(null);
  const [message, setMessage] = useState("");
  const [sheet, setSheet] = useState<
    | ""
    | "gift"
    | "seats"
    | "team"
    | "pk"
    | "pkadd"
    | "match"
    | "viewers"
    | "settings"
    | "admins"
    | "seat"
    | "level"
    | "rules"
  >("");
  const [error, setError] = useState("");
  const [typing, setTyping] = useState(false);
  // Android closes the keyboard with Back (or its hide key) without leaving the input, which
  // kept the chat in its typing layout over the stage until the next tap. When the screen
  // grows back after the keyboard was up, leave the input too.
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!vv) return;
    let full = vv.height;
    let opened = false;
    const onResize = () => {
      const focused = document.activeElement === input.current;
      if (!focused) {
        full = vv.height;
        opened = false;
        return;
      }
      if (vv.height < full * 0.8) opened = true;
      else if (opened && vv.height > full * 0.9) {
        opened = false;
        input.current?.blur();
      }
    };
    vv.addEventListener("resize", onResize);
    return () => vv.removeEventListener("resize", onResize);
  }, []);
  // iPhone (and any browser that lays the keyboard over the page instead of resizing it, which
  // interactive-widget=resizes-content asks for) scrolled the room so only the comment box and
  // the chat stayed in view and the LIVE went off the top. While typing, fit the room into the
  // part of the screen above the keyboard, TikTok style, so the LIVE stays visible.
  const roomEl = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    const room = roomEl.current;
    if (!vv || !room || !typing) return;
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const covered = window.innerHeight - vv.height > 80;
        room.classList.toggle("is-kb-over", covered);
        if (covered) {
          room.style.setProperty("--kt-vv-top", `${Math.max(0, vv.offsetTop)}px`);
          room.style.setProperty("--kt-vv-h", `${vv.height}px`);
        }
      });
    };
    fit();
    const late = window.setTimeout(fit, 350);
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(late);
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
      room.classList.remove("is-kb-over");
      room.style.removeProperty("--kt-vv-top");
      room.style.removeProperty("--kt-vv-h");
    };
  }, [typing]);
  /**
   * Own comments shown the moment Send is tapped, until the server's copy (same id) arrives;
   * a failed one is taken back and its text returns to the input.
   */
  const [ownPending, setOwnPending] = useState<(RoomMessage & { serverId?: string })[]>([]);
  /** One sender per room: comments leave in order and never faster than the server allows. */
  const [sendChat] = useState(() =>
    createChatSender((body, key) =>
      authenticatedApi("live/interactions", { op: "chat", roomId, body, idempotencyKey: key }),
    ),
  );
  const [now, setNow] = useState(0);
  const [followBusy, setFollowBusy] = useState(false);
  /** Guests followed from their tile's "+" (hidden at once, before the server confirms). */
  const [justFollowed, setJustFollowed] = useState<string[]>([]);
  // Chosen on the Go LIVE screen: camera, voice only, or gaming (screen share).
  const [liveMode] = useState<LiveMode>(() => readLiveMode(roomId));
  const hostCamera = liveMode === "camera";
  const [clean, setClean] = useState(false);
  const swipe = useRef<{ x: number; y: number; at: number } | null>(null);
  const swiping = useRef(false);
  const [sound, setSound] = useState(true);
  const messageKey = useRef<string | null>(null);
  /** The comment whose TikTok-style menu is open (reply, translate, +1, report). */
  const [menuFor, setMenuFor] = useState<RoomMessage | null>(null);
  /** Someone on the stage whose coin count was tapped: who sent them those coins. */
  const [pointsFor, setPointsFor] = useState<string | null>(null);
  // The PK side whose contributors sheet is open (that side's host id).
  const [teamFor, setTeamFor] = useState<string[] | null>(null);
  /** Comments translated into the device language, by message id. */
  const [translations, setTranslations] = useState<
    Record<string, (TranslateResponse & { same: boolean }) | "loading" | "error">
  >({});
  const eventCursor = useRef<number | null>(null);
  const [banners, setBanners] = useState<GiftBanner[]>([]);
  const nameOfRef = useRef<(id: string) => string>(() => "");
  // People who turned "Show my level" off: no badge, entrance or LEVEL UP card for them.
  const hiddenLevels = useHiddenLevels();
  const hiddenRef = useRef(hiddenLevels);
  hiddenRef.current = hiddenLevels;
  // Gift prices (the gift panel's own catalog query), so a banner can heat up with its coins.
  const { data: giftCatalog } = useQuery({
    queryKey: ["community-catalog"],
    queryFn: async () => catalogSchema.parse(await authenticatedApi("gifts")),
    staleTime: 5 * 60_000,
  });
  const priceOf = useMemo(
    () => new Map(giftCatalog?.gifts.map((g) => [g.art_key, g.coin_cost]) ?? []),
    [giftCatalog],
  );
  const priceRef = useRef(priceOf);
  priceRef.current = priceOf;
  // One gift scene at a time; big gifts go first and cheap combos never pile up (gift-queue.ts).
  const [scene, setSceneState] = useState<QueuedScene | null>(null);
  const sceneRef = useRef<QueuedScene | null>(null);
  const sceneQueue = useRef<QueuedScene[]>([]);
  const showScene = useCallback((next: QueuedScene | null) => {
    sceneRef.current = next;
    setSceneState(next);
  }, []);
  const nextScene = useCallback(
    () => showScene(takeScene(sceneQueue.current, Date.now())),
    [showScene],
  );
  const queueScene = useCallback(
    (item: Omit<QueuedScene, "combo" | "queuedAt">) => {
      const full: QueuedScene = {
        ...item,
        combo: isComboScene(item.type, priceRef.current.get(item.art), COMBO_MAX_COINS),
        queuedAt: Date.now(),
      };
      const res = enqueueScene(sceneQueue.current, full, sceneRef.current);
      if (res.kind === "current") {
        if (sceneRef.current) showScene({ ...sceneRef.current, quantity: res.quantity });
      } else if (res.kind === "preempt" || !sceneRef.current) {
        showScene(takeScene(sceneQueue.current, Date.now()));
      }
    },
    [showScene],
  );
  /** Own gifts shown the moment they are tapped, by art key; the server's copies are skipped. */
  const ownShown = useRef(new Map<string, number>());
  const selfRef = useRef(selfId);
  selfRef.current = selfId;
  const showOwnGift = useCallback(
    (g: {
      name: string;
      art: string;
      type: string;
      quantity: number;
      recipient?: string;
      to?: string;
    }) => {
      ownShown.current.set(g.art, (ownShown.current.get(g.art) ?? 0) + 1);
      const me = directory.self;
      const sender = me.display_name || me.username || "";
      const now = Date.now();
      const key = `${me.id}:${g.name}:${g.recipient ?? ""}`;
      setBanners((list) => {
        const found = list.find((b) => b.key === key);
        const rest = list.filter((b) => b.key !== key);
        return [
          ...rest,
          found
            ? { ...found, count: found.count + g.quantity, at: now }
            : {
                key,
                senderId: me.id,
                name: g.name,
                sender,
                avatar: me.avatar_url,
                level: me.level,
                art: g.art,
                count: g.quantity,
                at: now,
                to: g.to,
              },
        ].slice(-2);
      });
      const type = isFaceGift(g.art) ? "face" : videoGift(g.art) ? "video" : g.type;
      if (type === "fullscreen" || type === "medium" || type === "video" || type === "face") {
        queueScene({
          id: `own-${now}-${Math.random()}`,
          senderId: me.id,
          type,
          target: g.recipient ?? null,
          to: g.to,
          name: g.name,
          art: g.art,
          sender,
          avatar: me.avatar_url,
          level: hiddenRef.current?.has(me.id) ? null : me.level,
          quantity: g.quantity,
        });
      }
      // Small gifts (banner only) are silent; only big gifts' scenes make a sound.
    },
    [directory.self, queueScene],
  );
  /** A tap that failed: its server copy will never come, so stop waiting to skip it. */
  const forgetOwnGift = useCallback((art: string) => {
    const n = ownShown.current.get(art) ?? 0;
    if (n > 0) ownShown.current.set(art, n - 1);
  }, []);
  // Big video gifts download quietly a moment after joining, so they start at once.
  useEffect(() => {
    const timer = window.setTimeout(() => preloadVideoGifts(VIDEO_GIFT_KEYS), 3000);
    return () => window.clearTimeout(timer);
  }, []);
  const [feed, setFeed] = useState<FeedLine[]>([]);
  const [entrance, setEntrance] = useState<Entrance | null>(null);
  const entranceQueue = useRef<Entrance[]>([]);
  const [levelUp, setLevelUp] = useState<LevelUp | null>(null);
  /** The stage dice game's current round (host and mic guests roll, highest total wins). */
  const [dice, setDice] = useState<DiceRound | null>(null);
  // The gift each mic guest just received, shown small by their coins for 4s.
  const [guestGifts, setGuestGifts] = useState<
    Record<string, { art: string; key: string; at: number }>
  >({});
  const markGuestGift = (to: string, art: string) => {
    if (!to || !art) return;
    setGuestGifts((cur) => ({
      ...cur,
      [to]: { art, key: `${art}-${Date.now()}`, at: Date.now() },
    }));
  };
  useEffect(() => {
    const ats = Object.values(guestGifts).map((g) => g.at);
    if (ats.length === 0) return undefined;
    const timer = setTimeout(
      () =>
        setGuestGifts((cur) =>
          Object.fromEntries(Object.entries(cur).filter(([, g]) => Date.now() - g.at < 3900)),
        ),
      Math.max(100, Math.min(...ats) + 4000 - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [guestGifts]);
  // Emoji reactions from the host and mic guests (also the other PK rooms'), one per person.
  const [reactions, setReactions] = useState<ShownReactions>({});
  useEffect(() => {
    const ats = Object.values(reactions).map((r) => r.at);
    if (ats.length === 0) return undefined;
    const timer = setTimeout(
      () => setReactions((cur) => liveReactions(cur, Date.now())),
      Math.max(100, Math.min(...ats) + REACT_MS - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [reactions]);
  const [diceBusy, setDiceBusy] = useState(false);
  /** Server clock minus this device's, for events that do not carry their own serverTime. */
  const offsetRef = useRef(0);
  const levelQueue = useRef<LevelUp[]>([]);
  const heartsRef = useRef<LikeHeartsHandle>(null);
  const chatBox = useRef<HTMLElement>(null);
  // Gift and entrance banners sit right on top of the chat, however tall it currently is.
  useEffect(() => {
    const box = chatBox.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    const set = () =>
      box.parentElement?.style.setProperty("--chat-h", `${Math.round(box.offsetHeight)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);
  // Grid (multi-guest) layout: the chat starts under the guest tiles instead of covering them.
  useEffect(() => {
    const root = chatBox.current?.parentElement;
    if (!root || typeof ResizeObserver === "undefined") return;
    let grid: Element | null = null;
    let frame = 0;
    const measure = () => {
      if (!grid) {
        root.style.removeProperty("--grid-bottom");
        return;
      }
      // The lowest tile, not the grid box: a screen share or a fixed-height grid can let the
      // guest tiles hang below the box, and the chat must start under every one of them.
      let lowest = grid.getBoundingClientRect().bottom;
      for (const tile of root.querySelectorAll(".kt-stage.is-tiktok .kt-stage-grid .kt-tile")) {
        const box = tile.getBoundingClientRect();
        if (box.height > 0) lowest = Math.max(lowest, box.bottom);
      }
      const bottom = Math.round(lowest - root.getBoundingClientRect().top);
      if (root.style.getPropertyValue("--grid-bottom") !== `${bottom}px`)
        root.style.setProperty("--grid-bottom", `${bottom}px`);
    };
    const ro = new ResizeObserver(measure);
    const find = () => {
      frame = 0;
      const next = root.querySelector(".kt-stage.is-tiktok .kt-stage-grid");
      if (next !== grid) {
        if (grid) ro.unobserve(grid);
        grid = next;
        if (grid) ro.observe(grid);
      }
      measure();
    };
    const mo = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(find);
    });
    mo.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    find();
    // The grid can move without changing size (the header or a banner above it): check again
    // now and then, and whenever the window changes.
    const tick = setInterval(measure, 1000);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(tick);
      window.removeEventListener("resize", measure);
      mo.disconnect();
      ro.disconnect();
    };
  }, []);
  const stuck = useRef(true);
  const [unread, setUnread] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  // Tap likes are counted locally and sent in batches of at most 30, about once a second.
  const pendingTaps = useRef(0);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => {});
  const [pendingShown, setPendingShown] = useState(0);
  const [serverLikes, setServerLikes] = useState(0);
  const seenLikes = useRef(p.likes);
  /** Your own likes in this LIVE (server count) and the last 100 you were celebrated for. */
  const myLikes = useRef(p.my_likes);
  const milestoneAt = useRef(Math.floor(p.my_likes / 100) * 100);
  const [milestone, setMilestone] = useState<{ id: number; count: number } | null>(null);
  /** Moderation notices waiting for the top of the LIVE; the first shows for 3 seconds. */
  const [modQueue, setModQueue] = useState<ModNotice[]>([]);
  const modNow = modQueue[0];
  useEffect(() => {
    if (!modNow) return;
    const timer = setTimeout(() => setModQueue((q) => q.slice(1)), MOD_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [modNow]);
  const [serverShares, setServerShares] = useState(0);
  const announcedBattles = useRef(new Set<string>());
  /** The latest score-only PK snapshot, fetched the moment a score signal arrives. */
  const [fastBattle, setFastBattle] = useState<BattleSnapshot | null>(null);
  /** Points of the viewer's own gifts, shown at once (see withOwnGifts). */
  const [ownPoints, setOwnPoints] = useState<OwnPoints[]>([]);
  const battleFetch = useRef<"idle" | "busy" | "again">("idle");

  const seats = extras.data?.seats ?? [];
  const capacity = extras.data?.capacity ?? 10;
  const activeSeats = seats.filter((s) => s.status === "active");
  const mySeat = seats.find(
    (s) => s.user_id === selfId && ["requested", "invited", "active"].includes(s.status),
  );
  const pendingRequests = seats.filter((s) => s.status === "requested").length;
  const manager = p.is_host || p.can_moderate;
  // LIVE admins and moderators are viewers too: they can ask for the mic or manage the guests.
  const [seatView, setSeatView] = useState<"join" | "manage">("join");
  const managing = p.is_host || (p.can_moderate && seatView === "manage");
  // Hosts and on-mic guests are asked before a stray tap takes them out of the LIVE.
  const onAir = p.is_host || mySeat?.status === "active";
  const ending = useRef(false);
  // A sheet, card or menu is open: the phone's Back closes it (TikTok style) instead of leaving.
  // Gaming LIVE watched in landscape full screen (TikTok style), see src/lib/landscape.ts.
  const [hostScreen, setHostScreen] = useState(false);
  const [land, setLand] = useState(false);
  const [landChat, setLandChat] = useState(false);
  const [landLocked, setLandLocked] = useState(false);
  // The phone's keyboard only opens upright, so writing a comment turns the page back for a
  // moment (the input keeps its focus) and full screen returns once the keyboard closes.
  const landOn = land && !data.battle && !typing;
  // TikTok style: in full screen the controls fade after a few quiet seconds; any touch on the
  // LIVE (a like included) brings them back.
  const [landIdle, setLandIdle] = useState(false);
  const landWake = useRef<() => void>(() => {});
  useEffect(() => {
    const root = roomEl.current;
    if (!landOn || !root) {
      setLandIdle(false);
      return undefined;
    }
    let timer = 0;
    const wake = (landWake.current = () => {
      setLandIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setLandIdle(true), 4000);
    });
    wake();
    root.addEventListener("pointerdown", wake, true);
    root.addEventListener("touchstart", wake, { capture: true, passive: true });
    root.addEventListener("keydown", wake, true);
    return () => {
      window.clearTimeout(timer);
      root.removeEventListener("pointerdown", wake, true);
      root.removeEventListener("touchstart", wake, true);
      root.removeEventListener("keydown", wake, true);
    };
  }, [landOn]);
  // Full screen ends when the host stops sharing, but not on a short hiccup of the screen track.
  useEffect(() => {
    if (!land || hostScreen) return undefined;
    const t = window.setTimeout(() => setLand(false), 2500);
    return () => window.clearTimeout(t);
  }, [land, hostScreen]);
  // The full-screen button sits in the room's own top layer (nothing on the stage can cover
  // it), placed on the top end corner of the host's shared screen.
  const [fullAt, setFullAt] = useState<{ top: number; end: number } | null>(null);
  const canFull = hostScreen && !p.is_host && !data.battle && !landOn;
  useEffect(() => {
    if (!canFull) {
      setFullAt(null);
      return undefined;
    }
    const place = () => {
      const root = roomEl.current;
      const tile = root?.querySelector(".kt-stage.has-screen .kt-tile.is-host");
      if (!root || !tile) return;
      const r = root.getBoundingClientRect();
      const b = tile.getBoundingClientRect();
      const rtl = getComputedStyle(root).direction === "rtl";
      const next = {
        top: Math.round(b.top - r.top + 8),
        end: Math.round(rtl ? b.left - r.left + 8 : r.right - b.right + 8),
      };
      setFullAt((cur) => (cur && cur.top === next.top && cur.end === next.end ? cur : next));
    };
    place();
    const timer = window.setInterval(place, 1000);
    window.addEventListener("resize", place);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", place);
    };
  }, [canFull]);
  // The page turns under the finger that tapped full screen: for a moment the controls that
  // land where that finger was (back, host pill) ignore taps, so a second tap never leaves.
  const [landSettling, setLandSettling] = useState(false);
  useEffect(() => {
    if (!landOn) return undefined;
    void enterLandscape();
    setLandSettling(true);
    const settle = window.setTimeout(() => setLandSettling(false), 900);
    const off = onFullscreenLeft(() => setLand(false));
    const offScroll = turnedScroll();
    return () => {
      offScroll();
      window.clearTimeout(settle);
      off();
      exitLandscape();
    };
  }, [landOn]);
  useEffect(() => {
    if (!land) {
      setLandChat(false);
      setLandLocked(false);
    }
  }, [land]);
  const overlayOpen = Boolean(
    sheet || profile || actionsFor || menuFor || pointsFor || teamFor || landOn || layer.length,
  );
  const dismissOnly = useRef(false);
  function closeOverlays() {
    setLand(false);
    setSheet("");
    setProfile(null);
    setActionsFor(null);
    setMenuFor(null);
    setPointsFor(null);
    setTeamFor(null);
    setLayer([]);
  }
  const leave = useBlocker({
    shouldBlockFn: ({ next, action }) => {
      if (ending.current || next.pathname.startsWith(`/room/${roomId}`)) return false;
      dismissOnly.current = action === "BACK" && overlayOpen;
      return dismissOnly.current || onAir;
    },
    enableBeforeUnload: () => onAir && !ending.current,
    withResolver: true,
  });
  // The leave question sits above everything: an open sheet (a modal that takes every tap on
  // the page) closes first, so Stay / Leave answer at once.
  const blocked = leave.status === "blocked";
  useEffect(() => {
    if (!blocked) return;
    // The phone's Back inside the profile layer steps back one view (a card or sheet open on
    // top of it closes first).
    const sheetsOpen = Boolean(sheet || profile || actionsFor || menuFor || pointsFor || teamFor);
    if (dismissOnly.current && layer.length && !sheetsOpen) setLayer((cur) => cur.slice(0, -1));
    else if (dismissOnly.current && layer.length) {
      setSheet("");
      setProfile(null);
      setActionsFor(null);
      setMenuFor(null);
      setPointsFor(null);
      setTeamFor(null);
    } else closeOverlays();
    if (dismissOnly.current) {
      dismissOnly.current = false;
      leave.reset?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocked]);
  const [leaving, setLeaving] = useState(false);
  // PK scores: the room snapshot or the quick score-only snapshot, whichever the server made
  // last (a slower room refresh never takes a score back), plus the sender's own gifts shown
  // the moment they are tapped until the server count includes them.
  const roomBattle = data.battle;
  const freshest =
    fastBattle &&
    roomBattle &&
    fastBattle.id === roomBattle.id &&
    Date.parse(fastBattle.serverTime) > Date.parse(roomBattle.serverTime)
      ? fastBattle
      : roomBattle;
  const liveBattle =
    freshest && (ACTIVE_BATTLE_PHASES as readonly string[]).includes(freshest.phase)
      ? freshest
      : null;
  const battle = withOwnGifts(liveBattle, ownPoints, now);
  const battleRef = useRef<string | null>(null);
  battleRef.current = liveBattle?.id ?? null;
  /** One score-only request at a time; a signal meanwhile asks for one more right after. */
  const pullBattle = useRef<() => void>(() => {});
  pullBattle.current = () => {
    const id = battleRef.current;
    if (!id) return;
    if (battleFetch.current !== "idle") {
      battleFetch.current = "again";
      return;
    }
    battleFetch.current = "busy";
    void authenticatedApi(`pk-battles?battleId=${id}`)
      .then((raw) => {
        const snap = battleSnapshotSchema.parse(raw);
        if (alive.current && snap.id === battleRef.current)
          setFastBattle((cur) =>
            cur && cur.id === snap.id && Date.parse(cur.serverTime) >= Date.parse(snap.serverTime)
              ? cur
              : snap,
          );
      })
      .catch(() => {})
      .finally(() => {
        const again = battleFetch.current === "again";
        battleFetch.current = "idle";
        if (again && alive.current) pullBattle.current();
      });
  };
  // Guests joining or leaving the other host's mic send no signal here: refresh the PK
  // snapshot every 8 seconds while two LIVEs are connected.
  const battleOn = liveBattle?.id ?? null;
  useEffect(() => {
    if (!battleOn) return;
    const timer = setInterval(() => pullBattle.current(), 8000);
    return () => clearInterval(timer);
  }, [battleOn]);
  // A PK button answered (Start match, Accept, Leave…): read the new phase right away.
  useEffect(() => {
    const pull = () => pullBattle.current();
    window.addEventListener("kt-pk-changed", pull);
    return () => window.removeEventListener("kt-pk-changed", pull);
  }, []);
  /** A gift tapped for a PK host counts on their side at once (the server confirms it). */
  function addOwnPoints(user: string, coins: number) {
    const b = battle;
    if (!b || b.phase !== "active" || coins <= 0) return;
    const side = b.participants.find((x) => x.user_id === user);
    if (!side) return;
    const at = Date.now();
    setOwnPoints((list) => {
      const kept = list.filter((o) => o.until > at && o.battle === b.id);
      // Quick taps build on each other, even before the screen has caught up.
      const base = kept.reduce((m, o) => (o.user === user ? Math.max(m, o.target) : m), side.score);
      // Inside the mid-match boost a gift counts its multiplier in points (never in coins).
      const points = coins * boostMultiplier(b, at + offset);
      return [...kept, { battle: b.id, user, target: base + points, until: at + OWN_POINTS_MS }];
    });
  }
  onSignal.current = (event, payload) => {
    if (event === "score_updated") {
      // The new scores ride on the signal itself: shown at once, no request in between.
      const signal = scoreSignal(payload);
      if (!signal) return pullBattle.current();
      setFastBattle((cur) => {
        const base =
          cur && cur.id === signal.battleId && (!roomBattle || newerOrSame(cur, roomBattle))
            ? cur
            : roomBattle;
        return applyScoreSignal(base, signal) ?? cur;
      });
    }
    if (event === "supporters_updated") pullBattle.current();
    if (event === "likes_updated") {
      // Someone's likes: the new total and their hearts rising, for the host and every viewer.
      const like = likesSignal(payload);
      if (!like) return;
      seenLikes.current = Math.max(seenLikes.current, like.likes);
      setServerLikes((l) => Math.max(l, like.likes));
      if (like.userId !== selfId) heartsRef.current?.float(like.n);
    }
    if (event === "stage_react") {
      // Someone on a stage answered with an emoji: shown small by their name, nothing to fetch.
      // Your own shows the moment you tap it, so its copy coming back is skipped.
      const r = reactSignal(payload);
      if (r && r.userId !== selfId)
        setReactions((cur) => addReaction(cur, r, Date.now(), Date.now() + offsetRef.current));
    }
    if (event === "mod_action") {
      // A host, LIVE admin or the Kurd Tik team acted on someone: shown at once, nothing to fetch.
      const m = modSignal(payload);
      if (m) showEvents([m]);
    }
    if (event === "dice_rolled") {
      // Someone on the stage rolled: their dice tumble at once, then the pull catches up.
      const roll = diceSignal(payload);
      if (roll) showEvents([roll]);
      pullEvents.current();
    }
    if (event === "gift_sent") {
      // So does the gift: its banner, scene and chat line show before the event pull returns.
      const gift = giftSignal(payload);
      if (gift) showEvents([gift]);
      pullEvents.current();
    }
  };
  const { incoming, skew } = pkInvites(inbox.data, selfId, now || Date.now());
  // Hosts already LIVE together asking this host to join them (as a 3rd or 4th host).
  const joinInvite = p.is_host ? pkJoinInvite(inbox.data, now || Date.now()) : undefined;
  // A host outside asking this host to let them join the PK (answered here, even mid-match).
  const joinAsk = p.is_host ? pkJoinInvite(inbox.data, now || Date.now(), "request") : undefined;
  const offset = Date.parse(data.serverTime) - query.dataUpdatedAt;
  offsetRef.current = offset;
  // The server picks the mid-match boost's multiplier when its window opens and sends no signal
  // for it, so pull the battle right then (and once more just after) to show it at once.
  const boostAt =
    liveBattle?.phase === "active" && liveBattle.boost && !liveBattle.boost.multiplier
      ? liveBattle.boost.startsAt
      : null;
  useEffect(() => {
    if (!boostAt) return undefined;
    const wait = Math.max(0, Date.parse(boostAt) - (Date.now() + offset));
    const timers = [wait + 300, wait + 1500].map((ms) =>
      setTimeout(() => pullBattle.current(), ms),
    );
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- offset changes with every refresh
  }, [boostAt]);
  // A 3–4 host match request this host has not answered yet (the pop-up), and the setup draft.
  const matchAsk =
    p.is_host && battle && battle.participants.length > 2
      ? matchRequest(battle, (now || Date.now()) + offset)
      : null;
  const matchPending = Boolean(matchAsk && !matchAsk.ready.has(selfId));
  const [matchDraft, setMatchDraft] = useState<MatchDraft | null>(null);
  function openMatchSetup(draft: MatchDraft | null) {
    setMatchDraft(draft);
    setSheet("match");
  }
  const likes = Math.max(p.likes, serverLikes) + pendingShown;
  const shares = Math.max(p.shares, serverShares);
  // The PK sheet gets out of the way as soon as the other host is connected side by side.
  const battleId = battle?.id ?? null;
  useEffect(() => {
    if (battleId) setSheet((s) => (s === "pk" ? "" : s));
  }, [battleId]);

  // Closing the app (or leaving it in the background) takes you out of the LIVE after a grace —
  // a minute on the stage, so a picture picker or a quick app switch never ends it — and opening
  // it again joins and reconnects. A host away that long ends their LIVE on the server.
  // Sharing the screen hides this page on purpose (the host looks at another window), so it
  // never counts as away while the share runs.
  const sharingScreen = useSharingScreen();
  // In the Android app, going Home or to another app floats the LIVE in a small window
  // (picture-in-picture, like TikTok) instead of leaving it; that never counts as away.
  const pip = usePip(true);
  const away = useAway(onAir ? 60000 : 15000, sharingScreen || pip);
  // The screen stays on while watching or hosting, like TikTok LIVE.
  useWakeLock(!away);
  useEffect(() => {
    if (away) return undefined;
    let gone = false;
    const join = () =>
      void authenticatedApi("rooms/action", { action: "join", roomId }).catch(() => {});
    join();
    const timer = setInterval(() => {
      if (!gone && navigator.onLine)
        void authenticatedApi("rooms/action", { action: "heartbeat", roomId }).catch(() => {});
    }, 30000);
    // Back from a dropped network: count this viewer again at once (the 60s lease may have run
    // out) and send the likes that were waiting.
    const online = () => {
      if (gone) return;
      join();
      if (pendingTaps.current > 0 && !flushTimer.current)
        flushTimer.current = setTimeout(() => void flushRef.current(), 300);
    };
    window.addEventListener("online", online);
    return () => {
      gone = true;
      clearInterval(timer);
      window.removeEventListener("online", online);
      void authenticatedApi("rooms/action", { action: "leave", roomId }).catch(() => {});
    };
  }, [roomId, away]);
  // The clock re-renders the whole room, so it ticks every second only while something on
  // screen counts down (a PK, a pinned comment, a team match, a PK invite) and only while the
  // page can be seen; otherwise every 10s, which keeps taps on a phone quick.
  const ticking =
    Boolean(liveBattle) ||
    Boolean(p.pinned) ||
    p.team?.phase === "active" ||
    incoming.length > 0 ||
    Boolean(joinInvite) ||
    Boolean(joinAsk) ||
    matchPending;
  useEffect(() => {
    setNow(Date.now());
    setSound(giftSoundEnabled());
  }, []);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(
      () => {
        if (document.visibilityState === "visible") setNow(Date.now());
      },
      ticking ? 1000 : 10000,
    );
    return () => clearInterval(timer);
  }, [ticking]);
  // The team match finishes lazily on read: refetch once its clock runs out.
  const teamEnds = p.team?.phase === "active" ? p.team.ends_at : null;
  useEffect(() => {
    if (!teamEnds) return;
    const wait = Math.max(0, Date.parse(teamEnds) - Date.now()) + 1200;
    const timer = setTimeout(() => void query.refetch(), wait);
    return () => clearTimeout(timer);
  }, [teamEnds, query]);
  // Likes from other viewers do not broadcast; a light refresh keeps the counter moving.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void query.refetch();
    }, 12000);
    return () => clearInterval(timer);
  }, [query]);

  // A finished red / blue team match gets a chat line too: "Red team won the match · MVP".
  const teamAnnounced = useRef(new Set<string>());
  const finishedTeam = p.team?.phase === "ended" && p.team.winner_team ? p.team : null;
  useEffect(() => {
    if (!finishedTeam || teamAnnounced.current.has(finishedTeam.id)) return;
    teamAnnounced.current.add(finishedTeam.id);
    if (Date.now() - Date.parse(finishedTeam.ends_at) > 90000) return;
    const side = finishedTeam.winner_team;
    const top = finishedTeam.members
      .filter((m) => m.team === side)
      .sort((x, y) => y.score - x.score)[0];
    pushFeed([
      {
        id: `team-${finishedTeam.id}`,
        kind: "result",
        at: Date.now(),
        userId: "",
        name: t(side === 1 ? "Red team" : "Blue team"),
        avatar: null,
        level: null,
        ...(top && top.score > 0 ? { mvp: top.name } : {}),
      },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finishedTeam?.id]);

  function pushFeed(lines: FeedLine[]) {
    if (!lines.length) return;
    setFeed((list) => mergeFeed(list, lines));
  }

  // Room events become chat lines, entrance banners, gift banners and gift scenes. They are
  // pulled the moment a gift signal arrives (not after a whole room refresh), one request at a
  // time: a signal during a request asks for one more pull right after it, so a combo never
  // starves the feed and no event is taken twice.
  const pulling = useRef<"idle" | "busy" | "again">("idle");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const pullEvents = useRef<() => void>(() => {});
  pullEvents.current = () => {
    if (eventCursor.current === null) return;
    if (pulling.current !== "idle") {
      pulling.current = "again";
      return;
    }
    pulling.current = "busy";
    void authenticatedApi(`rooms/events?roomId=${roomId}&after=${eventCursor.current}`)
      .then((raw) => {
        const parsed = eventsSchema.parse(raw);
        if (!alive.current) return;
        eventCursor.current = parsed.nextCursor;
        showEvents(parsed.events);
      })
      .catch(() => {})
      .finally(() => {
        const again = pulling.current === "again";
        pulling.current = "idle";
        if (again && alive.current) pullEvents.current();
      });
  };
  /** Events already shown (a gift arrives in its signal first, then again in the pull). */
  const seenEvents = useRef(new Set<number>());
  function showEvents(events: RoomEvent[]) {
    const lines: FeedLine[] = [];
    const arrivals: Entrance[] = [];
    const gifts: FeedLine[] = [];
    const ups: LevelUp[] = [];
    for (const e of events) {
      if (seenEvents.current.has(e.id)) continue;
      seenEvents.current.add(e.id);
      if (seenEvents.current.size > 600)
        for (const old of [...seenEvents.current].slice(0, 200)) seenEvents.current.delete(old);
      const at = Date.parse(e.created_at) || Date.now();
      const pl = e.payload;
      if (e.event_type === "gift_sent") {
        const line: FeedLine = {
          id: `e${e.id}`,
          kind: "gift",
          at,
          userId: str(pl["senderId"]),
          name: str(pl["senderName"]),
          avatar: typeof pl["senderAvatar"] === "string" ? pl["senderAvatar"] : null,
          level: num(pl["level"]),
          gift: {
            name: str(pl["giftName"]),
            art: str(pl["artKey"], "gift"),
            quantity: num(pl["quantity"]) ?? 1,
            toId: str(pl["recipientId"]) || undefined,
            to: str(pl["recipientName"]) || nameOfRef.current(str(pl["recipientId"])) || undefined,
          },
        };
        lines.push(line);
        if (line.userId !== selfRef.current) markGuestGift(str(pl["recipientId"]), line.gift!.art);
        // Already shown on this phone the moment it was tapped: only the chat line is new.
        const shown = ownShown.current.get(line.gift!.art) ?? 0;
        if (line.userId === selfRef.current && shown > 0) {
          ownShown.current.set(line.gift!.art, shown - 1);
          continue;
        }
        gifts.push(line);
        const type = isFaceGift(line.gift!.art)
          ? "face"
          : videoGift(line.gift!.art)
            ? "video"
            : str(pl["animationType"], "small");
        // Small gifts only get a banner and stay silent; big gifts play a scene with sound.
        if (type === "fullscreen" || type === "medium" || type === "video" || type === "face")
          queueScene({
            id: str(pl["eventId"], `e${e.id}`),
            senderId: line.userId,
            type,
            target: str(pl["recipientId"]) || null,
            to: line.gift!.to,
            name: line.gift!.name,
            art: line.gift!.art,
            sender: line.name,
            avatar: line.avatar,
            level: hiddenRef.current?.has(line.userId) ? null : line.level,
            quantity: line.gift!.quantity,
          });
        continue;
      }
      if (e.event_type === "mod_action") {
        const m = modNotice(`e${e.id}`, pl, e.created_at);
        if (!m) continue;
        lines.push({
          id: `e${e.id}`,
          kind: "mod",
          at,
          userId: m.actorId ?? "",
          name: m.actorName,
          avatar: m.actorAvatar,
          level: null,
          mod: m,
        });
        // Only fresh ones at the top: an old action read when joining stays a chat line.
        if (Date.now() + offsetRef.current - m.at < MOD_NOTICE_LATE_MS)
          setModQueue((q) => queueModNotice(q, m));
        continue;
      }
      if (e.event_type === "dice_rolled") {
        const d1 = num(pl["d1"]);
        const d2 = num(pl["d2"]);
        if (d1 === null || d2 === null) continue;
        const serverTime = Date.parse(str(pl["serverTime"]));
        const skew = Number.isFinite(serverTime) ? serverTime - Date.now() : offsetRef.current;
        setDice((cur) => mergeDiceRound(cur, pl, Date.now(), skew));
        lines.push({
          id: `e${e.id}`,
          kind: "dice",
          at,
          userId: str(pl["userId"]),
          name: str(pl["name"]),
          avatar: typeof pl["avatar"] === "string" ? pl["avatar"] : null,
          level: num(pl["level"]),
          dice: { d1, d2 },
        });
        continue;
      }
      if (e.event_type === "level_up") {
        const to = num(pl["to"]);
        const from = num(pl["from"]);
        if (to === null || from === null || to <= from) continue;
        if (hiddenRef.current?.has(str(pl["userId"]))) continue;
        const up: LevelUp = {
          id: `e${e.id}`,
          userId: str(pl["userId"]),
          name: str(pl["name"]),
          avatar: typeof pl["avatar"] === "string" ? pl["avatar"] : null,
          from,
          to,
        };
        ups.push(up);
        lines.push({
          id: up.id,
          kind: "level",
          at,
          userId: up.userId,
          name: up.name,
          avatar: up.avatar,
          level: from,
          to,
        });
        continue;
      }
      const kind =
        e.event_type === "user_joined"
          ? "join"
          : e.event_type === "room_liked"
            ? "like"
            : e.event_type === "room_shared"
              ? "share"
              : null;
      if (!kind) continue;
      const line: FeedLine = {
        id: `e${e.id}`,
        kind,
        at,
        userId: str(pl["userId"]),
        name: str(pl["name"]),
        avatar: typeof pl["avatar"] === "string" ? pl["avatar"] : null,
        level: num(pl["level"]),
      };
      lines.push(line);
      if (
        kind === "join" &&
        (line.level ?? 1) >= ENTRANCE_LEVEL &&
        !hiddenRef.current?.has(line.userId)
      )
        arrivals.push({
          id: line.id,
          userId: line.userId,
          name: line.name,
          avatar: line.avatar,
          level: line.level ?? ENTRANCE_LEVEL,
        });
    }
    pushFeed(lines);
    if (ups.length) {
      levelQueue.current.push(...ups);
      setLevelUp((current) => current ?? levelQueue.current.shift() ?? null);
    }
    if (arrivals.length) {
      entranceQueue.current.push(...arrivals);
      setEntrance((current) => current ?? entranceQueue.current.shift() ?? null);
    }
    if (!gifts.length) return;
    const now = Date.now();
    setBanners((list) => {
      let next = [...list];
      for (const g of gifts) {
        const key = `${g.userId}:${g.gift!.name}:${g.gift!.toId ?? ""}`;
        const found = next.find((b) => b.key === key);
        if (found)
          next = [
            ...next.filter((b) => b.key !== key),
            { ...found, count: found.count + g.gift!.quantity, at: now },
          ];
        else
          next.push({
            key,
            senderId: g.userId,
            name: g.gift!.name,
            sender: g.name,
            avatar: g.avatar ?? null,
            level: g.level,
            art: g.gift!.art,
            count: g.gift!.quantity,
            at: now,
            to: g.gift!.to,
          });
      }
      return next.slice(-2);
    });
  }
  useEffect(() => {
    if (eventCursor.current === null) {
      eventCursor.current = data.eventCursor;
      return;
    }
    pullEvents.current();
  }, [data.eventCursor, roomId]);
  useEffect(() => {
    if (!banners.length) return;
    const timer = setTimeout(() => {
      const cutoff = Date.now() - 3500;
      setBanners((list) => list.filter((b) => b.at > cutoff));
    }, 3600);
    return () => clearTimeout(timer);
  }, [banners]);
  useEffect(() => {
    // Video gifts end themselves (VideoGiftScene calls nextScene when the clip ends).
    if (!scene || scene.type === "video" || scene.type === "face") return;
    // Keyed by id: a merged ×N on the playing scene does not keep it on screen longer.
    const timer = setTimeout(nextScene, sceneDuration(scene.type, sceneQueue.current.length));
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene?.id, nextScene]);
  useEffect(() => {
    if (!entrance) return;
    // Entrances are silent (only the picture and banner); LEVEL UP keeps its sound.
    const timer = setTimeout(
      () => setEntrance(entranceQueue.current.shift() ?? null),
      badgeForLevel(entrance.level) === "legend" ? 4200 : 3000,
    );
    return () => clearTimeout(timer);
  }, [entrance]);
  // Level-up celebrations play one after another; a new badge colour gets a little longer.
  useEffect(() => {
    if (!levelUp) return;
    const tierUp = badgeForLevel(levelUp.to) !== badgeForLevel(levelUp.from);
    playGiftSound(tierUp ? "entrance_royal" : "entrance", tierUp ? "legendary" : "epic");
    if (levelUp.userId === selfId) haptic("success");
    const timer = setTimeout(
      () => setLevelUp(levelQueue.current.shift() ?? null),
      tierUp ? 4200 : 3000,
    );
    return () => clearTimeout(timer);
  }, [levelUp, selfId]);
  // "LIVE Match has started!" once per battle.
  useEffect(() => {
    if (!battle || battle.phase !== "active" || announcedBattles.current.has(battle.id)) return;
    announcedBattles.current.add(battle.id);
    pushFeed([
      {
        id: `match-${battle.id}`,
        kind: "match",
        at: Date.now() + offset,
        userId: "",
        name: "",
        avatar: null,
        level: null,
      },
    ]);
  }, [battle?.id, battle?.phase]);
  // "<winner> won the match · MVP <name>" once per battle, when the victory lap starts.
  const announcedResults = useRef(new Set<string>());
  useEffect(() => {
    if (!battle || battle.phase !== "victory_lap" || announcedResults.current.has(battle.id))
      return;
    announcedResults.current.add(battle.id);
    const winner =
      battle.result !== "draw" && battle.winner_id
        ? battle.participants.find((x) => x.user_id === battle.winner_id)
        : undefined;
    const mvp = winner ? mvpOf(battle, winner)?.name : undefined;
    // 3–4 hosts each for themselves: this room's host hears their own place too.
    const home = battle.participants.find((x) => x.room_id === roomId);
    const place =
      battle.participants.length > 2 && battle.format !== "teams" && home?.rank && home.rank > 1
        ? { place: home.rank, placeName: home.name }
        : {};
    pushFeed([
      {
        id: `result-${battle.id}`,
        kind: "result",
        at: Date.now() + offset,
        userId: winner?.user_id ?? "",
        name: winnerNames(battle),
        avatar: winner?.avatar_url ?? null,
        level: null,
        ...(mvp ? { mvp } : {}),
        ...place,
      },
    ]);
  }, [battle?.id, battle?.phase, roomId]);
  // Likes from others float up on the right.
  useEffect(() => {
    const diff = p.likes - seenLikes.current;
    seenLikes.current = Math.max(seenLikes.current, p.likes);
    if (diff > 0) heartsRef.current?.float(diff);
  }, [p.likes]);
  useEffect(
    () => () => {
      if (flushTimer.current) clearTimeout(flushTimer.current);
      const count = Math.min(30, pendingTaps.current);
      if (count)
        void authenticatedApi("live/interactions", {
          op: "engage",
          roomId,
          kind: "tap",
          count,
        }).catch(() => {});
    },
    [roomId],
  );

  // Own comments leave the pending list once the server's copy is in the room.
  useEffect(() => {
    setOwnPending((list) => {
      const next = list.filter(
        (m) => !m.serverId || !data.messages.some((x) => x.id === m.serverId),
      );
      return next.length === list.length ? list : next;
    });
  }, [data.messages]);
  const chatItems = useMemo<ChatItem[]>(
    () =>
      [
        ...data.messages.map((m): ChatItem => ({
          type: "msg",
          key: m.id,
          at: Date.parse(m.created_at),
          m,
        })),
        ...ownPending
          .filter((m) => !m.serverId || !data.messages.some((x) => x.id === m.serverId))
          .map((m): ChatItem => ({ type: "msg", key: m.id, at: Date.parse(m.created_at), m })),
        ...feed.map((l): ChatItem => ({ type: "line", key: l.id, at: l.at, l })),
      ]
        .sort((a, b) => a.at - b.at)
        .slice(-90),
    [data.messages, feed, ownPending],
  );
  const lastKey = chatItems.at(-1)?.key;
  // Stay pinned to the newest line unless the viewer scrolled up to read; then count what's new.
  useEffect(() => {
    const box = chatBox.current;
    if (!box || !lastKey) return;
    if (stuck.current) box.scrollTop = box.scrollHeight;
    else setUnread((n) => n + 1);
  }, [lastKey]);
  // Opening the keyboard (or any resize of the chat box) keeps the newest comments in view.
  useEffect(() => {
    const box = chatBox.current;
    if (!box) return;
    if (typing) {
      stuck.current = true;
      setUnread(0);
    }
    const toBottom = () => {
      if (stuck.current) box.scrollTop = box.scrollHeight;
    };
    toBottom();
    const frame = requestAnimationFrame(toBottom);
    if (typeof ResizeObserver === "undefined") return () => cancelAnimationFrame(frame);
    const watch = new ResizeObserver(toBottom);
    watch.observe(box);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [typing]);
  // Only the viewer's own finger or wheel unpins the chat. Lines growing (a gift count, a name
  // fitting, a picture loading), the chat box resizing under the stage or lines leaving at the
  // top also fire scroll events, and those used to leave it stuck above with "New comments".
  const handled = useRef(0);
  function onChatHand() {
    handled.current = Date.now();
  }
  function onChatScroll() {
    const box = chatBox.current;
    if (!box) return;
    const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 48;
    if (atBottom) {
      stuck.current = true;
      setUnread(0);
    } else if (Date.now() - handled.current < 1200) stuck.current = false;
    else if (stuck.current) box.scrollTop = box.scrollHeight;
  }
  // Keep following the newest line through every change inside the chat while pinned.
  useEffect(() => {
    const box = chatBox.current;
    if (!box || typeof MutationObserver === "undefined") return;
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (stuck.current) box.scrollTop = box.scrollHeight;
      });
    };
    const watch = new MutationObserver(follow);
    watch.observe(box, { childList: true, subtree: true, characterData: true });
    box.addEventListener("load", follow, true);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      box.removeEventListener("load", follow, true);
    };
  }, []);
  // Someone who scrolled up to read comes back to the newest comments after 8s without
  // touching the chat, like TikTok.
  useEffect(() => {
    if (unread === 0) return;
    const timer = setTimeout(() => {
      if (Date.now() - handled.current < 7000) return;
      const box = chatBox.current;
      stuck.current = true;
      if (box) box.scrollTop = box.scrollHeight;
      setUnread(0);
    }, 8000);
    return () => clearTimeout(timer);
  }, [unread]);
  function toLatest() {
    const box = chatBox.current;
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
    stuck.current = true;
    setUnread(0);
  }

  // The comment shows at once and the box empties but keeps the cursor for the next one; the
  // server copy replaces it quietly, and a refused one comes back to the input to try again.
  function send(e?: FormEvent) {
    e?.preventDefault();
    const body = message.trim();
    if (!body || !p.comments_enabled) return;
    const key = messageKey.current ?? crypto.randomUUID();
    messageKey.current = null;
    setMessage("");
    // Like every chat: the box stays ready for the next comment (keyboard and cursor stay).
    input.current?.focus();
    postComment(body, key);
  }
  /**
   * Shows the comment at once and posts it through the room's sender (in order, spaced to the
   * server's rate limit, a passing refusal retried with the same key), so quick comments in a
   * row all arrive instead of the second one bouncing back.
   */
  function postComment(body: string, key: string = crypto.randomUUID()) {
    setError("");
    const me = directory.self;
    const local = {
      id: `local-${key}`,
      user_id: selfId,
      name: me.display_name || me.username || "",
      username: me.username,
      avatar_url: me.avatar_url,
      level: me.level,
      badge_tier: "",
      body,
      created_at: new Date().toISOString(),
    };
    setOwnPending((list) => [...list.slice(-9), local]);
    stuck.current = true;
    void sendChat(body, key)
      .then((raw) => {
        const id = z.object({ id: z.string().nullish() }).safeParse(raw);
        const serverId = id.success ? (id.data.id ?? undefined) : undefined;
        setOwnPending((list) =>
          serverId
            ? list.map((m) => (m.id === local.id ? { ...m, serverId } : m))
            : list.filter((m) => m.id !== local.id),
        );
        void query.refetch({ cancelRefetch: false });
        // The copy goes once the server's is in the room (effect below); this is a last resort.
        setTimeout(() => setOwnPending((list) => list.filter((m) => m.id !== local.id)), 120000);
      })
      .catch((err: unknown) => {
        setOwnPending((list) => list.filter((m) => m.id !== local.id));
        setMessage((cur) => {
          if (cur) return cur;
          messageKey.current = key;
          return body;
        });
        setError(err instanceof Error ? t(chatError(err.message)) : t("Try again"));
      });
  }
  async function control(action: string, extra: Record<string, unknown> = {}) {
    try {
      await authenticatedApi("live/interactions", { op: "control", roomId, action, ...extra });
      await query.refetch();
      return true;
    } catch {
      setError(t("Try again"));
      return false;
    }
  }
  async function flushTaps() {
    flushTimer.current = null;
    const count = Math.min(30, pendingTaps.current);
    if (!count) return;
    try {
      const r = engageSchema.parse(
        await authenticatedApi("live/interactions", { op: "engage", roomId, kind: "tap", count }),
      );
      const accepted = r.accepted ?? 0;
      if (typeof r.mine === "number") myLikes.current = Math.max(myLikes.current, r.mine);
      pendingTaps.current = Math.max(0, pendingTaps.current - accepted);
      setPendingShown(pendingTaps.current);
      if (typeof r.likes === "number") {
        const total = r.likes;
        seenLikes.current = Math.max(seenLikes.current, total);
        setServerLikes((l) => Math.max(l, total));
      }
      if (pendingTaps.current > 0) flushTimer.current = setTimeout(() => void flushTaps(), 450);
    } catch (e) {
      // A weak network or a busy moment keeps the likes (and their PK points) and sends them
      // again; only a final answer (the LIVE ended, no access) drops them.
      if (isFinalError(e)) {
        pendingTaps.current = 0;
        setPendingShown(0);
      } else if (!flushTimer.current) {
        flushTimer.current = setTimeout(() => void flushTaps(), navigator.onLine ? 1500 : 3000);
      }
    }
  }
  flushRef.current = flushTaps;
  /** One tap = one like, with a heart where the finger landed (or by the like button). */
  function tapLike(x?: number, y?: number, local = false) {
    haptic("tap");
    pendingTaps.current = Math.min(300, pendingTaps.current + 1);
    setPendingShown(pendingTaps.current);
    heartsRef.current?.float();
    const box = local ? { left: 0, top: 0 } : stageRef.current?.getBoundingClientRect();
    if (box && x !== undefined && y !== undefined)
      heartsRef.current?.tap(x - box.left, y - box.top);
    // Every 100 likes of your own in this LIVE gets a small celebration by the like count.
    const mine = myLikes.current + pendingTaps.current;
    const step = Math.floor(mine / 100) * 100;
    if (step >= 100 && step > milestoneAt.current && mine - step < 3) {
      milestoneAt.current = step;
      setMilestone({ id: Date.now(), count: step });
    }
    // Sent quickly so PK scores move with the taps (the server accepts a batch every 400ms).
    flushTimer.current ??= setTimeout(() => void flushTaps(), 350);
  }
  /** Only the host's picture (and the chat's empty space) is a like surface, TikTok style:
   *  a tap on a guest's tile opens that guest, and a tap on the PK opponent's side opens
   *  the other host (with Watch LIVE to go to their room). */
  function onStageTap(e: MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, video[controls]")) return;
    const other = target.closest<HTMLElement>(".kt-battle-side[data-opponent]");
    if (other) {
      // A guest on the other host's mic opens that guest; anywhere else the other host.
      const guest = target.closest<HTMLElement>(".kt-tile[data-member]:not([data-host])");
      return void setProfile(guest?.dataset["member"] || other.dataset["opponent"] || null);
    }
    // A guest's picture or video opens the gift panel for them; their name opens the profile.
    const guest = target.closest<HTMLElement>(".kt-tile[data-member]:not([data-host])");
    if (guest) return void giftOnStage(guest.dataset["member"] ?? "");
    // The host in a small tile (a guest was made big) opens the host instead of liking.
    if (target.closest(".kt-tile[data-host]:not(.is-host)"))
      return void (p.is_host ? undefined : setProfile(data.room.host_id));
    if (p.is_host || target.closest(".kt-tile-free, .kt-stage-side, .kt-stage-mini")) return;
    tapLike(e.clientX, e.clientY);
  }
  function onChatTap(e: MouseEvent<HTMLElement>) {
    if (p.is_host || typing) return;
    if ((e.target as HTMLElement).closest(".kt-room-msg, .kt-room-pin, button, a, input")) return;
    tapLike(e.clientX, e.clientY);
  }
  async function follow(target = data.room.host_id) {
    if (target === data.room.host_id) setFollowBusy(true);
    else setJustFollowed((list) => [...list, target]);
    try {
      await community({ data: { op: "social", action: "follow", target } });
      await cache.invalidateQueries({ queryKey: ["community-room", roomId, "extras"] });
    } catch {
      setError(t("Try again"));
      setJustFollowed((list) => list.filter((id) => id !== target));
    } finally {
      setFollowBusy(false);
    }
  }
  async function share() {
    const url = `${window.location.origin}/room/${roomId}`;
    void authenticatedApi("live/interactions", { op: "engage", roomId, kind: "share" })
      .then((raw) => {
        const r = engageSchema.parse(raw);
        if (typeof r.shares === "number") {
          const total = r.shares;
          setServerShares((s) => Math.max(s, total));
        }
      })
      .catch(() => {});
    try {
      if (canShareNatively()) await shareLink({ title: data.room.title, url });
      else {
        await copyText(url);
        setError(t("Link copied"));
      }
    } catch {
      /* dismissed */
    }
  }
  async function setLayout(layout: StageLayout) {
    try {
      await authenticatedApi("live/interactions", { op: "engage", roomId, kind: "layout", layout });
      await query.refetch();
    } catch {
      setError(t("Try again"));
    }
  }
  /** Host: put a mic guest in the big place (the host takes theirs), or null for back to normal. */
  async function setFeatured(target: string | null) {
    try {
      await authenticatedApi("live/interactions", {
        op: "engage",
        roomId,
        kind: "feature",
        target,
      });
      await query.refetch();
    } catch {
      setError(t("Try again"));
    }
  }
  function toggleSound() {
    setGiftSoundEnabled(!sound);
    setSound(!sound);
  }
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(""), 3500);
    return () => clearTimeout(timer);
  }, [error]);
  // The feed's LIVE preview marks hosts watched here "Recently watched".
  const watchedHost = data.room.host_id;
  useEffect(() => {
    if (watchedHost !== selfId) markWatched(watchedHost);
  }, [watchedHost, selfId]);

  const hostMember: StageMember = {
    id: data.room.host_id,
    name: p.host_name || p.host_username || "",
    avatar: p.host_avatar,
    background: p.background_url,
  };
  const guestMembers: StageMember[] = activeSeats.map((s) => ({
    id: s.user_id,
    name: s.name || s.username || "",
    avatar: s.avatar_url,
    muted: s.host_muted,
    coins: extras.data?.received[s.user_id] ?? 0,
    background: s.background,
    gift: guestGifts[s.user_id],
    react: reactions[s.user_id],
    followed: extras.data
      ? extras.data.followed.includes(s.user_id) || justFollowed.includes(s.user_id)
      : undefined,
  }));
  // Names of everyone a gift can go to here (host, mic guests, PK hosts and their guests), so
  // a gift's banner and chat line can say who it went to.
  nameOfRef.current = (id: string) => {
    if (!id) return "";
    if (id === hostMember.id) return hostMember.name;
    const guest = guestMembers.find((m) => m.id === id);
    if (guest) return guest.name;
    for (const h of battle?.participants ?? []) {
      if (h.user_id === id) return h.name;
      const g = h.guests?.find((x) => x.user_id === id);
      if (g) return g.name;
    }
    return "";
  };
  const publishing = p.is_host || mySeat?.status === "active";
  const openProfile = (id: string) => {
    if (!id) return;
    if (p.can_moderate && id !== selfId && id !== data.room.host_id) setActionsFor({ userId: id });
    else setProfile(id);
  };
  /** Tapping someone's picture on the stage: their profile (member actions for managers);
   *  your own guest tile opens "My seat". */
  /** The round Combo button in the corner of the LIVE, after a cheap gift was sent. */
  const [giftCombo, setGiftCombo] = useState<GiftCombo | null>(null);
  const comboSpent = useRef(0);
  const comboFailed = useRef(false);
  const giftTapped = (g: {
    name: string;
    art: string;
    type: string;
    quantity: number;
    coins: number;
    recipient: string;
  }) => {
    setSentHere((n) => n + g.coins);
    showOwnGift({ ...g, to: nameOfRef.current(g.recipient) });
    addOwnPoints(g.recipient, g.coins);
    markGuestGift(g.recipient, g.art);
  };
  useEffect(() => {
    if (!giftCombo) return undefined;
    // Gone when the ring runs out without another tap.
    const timer = setTimeout(() => setGiftCombo(null), COMBO_MS);
    return () => clearTimeout(timer);
  }, [giftCombo]);
  /** One more of the combo's gift: shown at once, sent in the background. */
  const comboTap = () => {
    const c = giftCombo;
    if (!c) return;
    const price = c.gift.coin_cost * c.quantity;
    const w = cache.getQueryData<{ wallet: { balance: number; unlimited: boolean } }>([
      "community-wallet",
    ]);
    if (w && !w.wallet.unlimited && w.wallet.balance - comboSpent.current < price) {
      setGiftCombo(null);
      setError(t("Not enough coins"));
      return;
    }
    haptic("send");
    giftTapped({
      name: c.gift.name,
      art: c.gift.art_key,
      type: c.gift.animation_type,
      quantity: c.quantity,
      coins: price,
      recipient: c.recipient,
    });
    setGiftCombo({ ...c, count: c.count + c.quantity, at: Date.now() });
    comboSpent.current += price;
    void postGift({
      giftId: c.gift.id,
      roomId: c.roomId,
      recipientId: c.recipient,
      quantity: c.quantity,
      idempotencyKey: crypto.randomUUID(),
    })
      .catch((e: unknown) => {
        forgetOwnGift(c.gift.art_key);
        setOwnPoints([]);
        // One refusal ends the combo (no coins, match over) and says why.
        if (!comboFailed.current) setError(t(e instanceof Error ? e.message : "Try again"));
        comboFailed.current = true;
        setGiftCombo(null);
      })
      .finally(() =>
        afterGifts(cache, {
          done: () => (comboSpent.current -= price),
          refresh: () => {
            pullBattle.current();
            void query.refetch({ cancelRefetch: false });
          },
        }),
      );
  };
  /** The host and mic guests can play the stage dice game. */
  const canDice = p.is_host || mySeat?.status === "active";
  /** Your own emoji: by your name at once, then sent (the server checks the seat and the pace). */
  const sendReaction = (emoji: StageReaction) => {
    const nonce = reactNonce();
    setReactions((cur) => addReaction(cur, { userId: selfId, emoji, nonce }, Date.now()));
    const takeBack = () =>
      setReactions((cur) => {
        if (cur[selfId]?.key !== `${selfId}:${nonce}`) return cur;
        const rest = { ...cur };
        delete rest[selfId];
        return rest;
      });
    void authenticatedApi("live/interactions", { op: "react", roomId, emoji, nonce })
      .then((r) => {
        // Too quick after the last one (the server keeps a gentle pace): not shown.
        if (r && typeof r === "object" && "ok" in r && r.ok === false) takeBack();
      })
      .catch(() => {
        takeBack();
        setError(t("Try again"));
      });
  };
  /** Rolls this person's two dice (the server throws them; everyone sees them at once). */
  const rollDice = () => {
    if (diceBusy) return;
    setDiceBusy(true);
    setError("");
    void authenticatedApi("live/interactions", { op: "dice", roomId })
      .then((raw) => {
        const roll = diceSignal(raw);
        if (roll) showEvents([roll]);
      })
      .catch((e: unknown) =>
        setError(
          t(
            e instanceof Error && e.message === "reason:already_rolled"
              ? "You already rolled this round"
              : "Try again",
          ),
        ),
      )
      .finally(() => setDiceBusy(false));
  };
  const onDiceResult = useCallback((round: DiceRound) => {
    const result = diceWinners(round);
    if (!result) return;
    const first = result.winners[0]!;
    pushFeed([
      {
        id: `dice-${round.id}`,
        kind: "dicewin",
        at: Date.now(),
        userId: first.userId,
        name: result.winners.map((w) => w.name).join(" · "),
        avatar: first.avatar,
        level: null,
        diceTop: result.top,
        diceDraw: result.winners.length > 1,
      },
    ]);
  }, []);
  const onDiceDone = useCallback(() => setDice(null), []);
  /** A finished Konkan game: one chat line naming the winner(s). */
  const onKonkanWin = useCallback((game: KonkanGame) => {
    const first = game.winners[0];
    if (!first) return;
    pushFeed([
      {
        id: `konkan-${game.id}`,
        kind: "konkanwin",
        at: Date.now(),
        userId: first,
        name: game.winners.map((w) => game.people[w]?.name ?? "").join(" · "),
        avatar: game.people[first]?.avatar ?? null,
        level: null,
        // Everyone else at the table lost; the winner's XP from this game.
        lost: (game.view?.players.map((p) => p.id) ?? Object.keys(game.people))
          .filter((id) => !game.winners.includes(id))
          .map((id) => game.people[id]?.name ?? "")
          .filter(Boolean)
          .join(" · "),
        xp: game.awards?.find((a) => a.user === first)?.xp ?? 0,
      },
      // Konkan level-ups (separate from gift levels) get their own line.
      ...(game.awards ?? [])
        .filter((a) => a.to > a.from)
        .map((a) => ({
          id: `konkan-${game.id}-${a.user}`,
          kind: "konkanlevel" as const,
          at: Date.now(),
          userId: a.user,
          name: game.people[a.user]?.name ?? "",
          avatar: game.people[a.user]?.avatar ?? null,
          level: null,
          to: a.to,
        })),
    ]);
  }, []);
  const selectOnStage = (id: string) => {
    if (id && id === selfId && !p.is_host && mySeat?.status === "active") return setSheet("seat");
    if (!id || id === selfId) return;
    openProfile(id);
  };
  /** Tapping someone's picture on the stage: the gift panel with them chosen (TikTok style). */
  const giftOnStage = (id: string) => {
    if (id && id === selfId && !p.is_host && mySeat?.status === "active") return setSheet("seat");
    if (!id || id === selfId) return;
    setGiftTo(id);
    setSheet("gift");
  };
  /** Hosts and LIVE admins get comment actions (pin, delete, mute, ban); everyone else a profile. */
  /** Tapping someone's comment starts a reply: "@username " goes in front of the draft. */
  const myHandle = directory.self.username?.toLowerCase() ?? null;
  const replyTo = (m: RoomMessage) => {
    if (!p.comments_enabled || m.user_id === selfId || !m.username) return;
    const handle = m.username;
    setMessage((cur) => `@${handle} ${cur.replace(/^@[a-z0-9_]+\s*/i, "")}`.slice(0, 500));
    messageKey.current = null;
    input.current?.focus();
  };
  async function translateMessage(m: RoomMessage) {
    const current = translations[m.id];
    if (current === "loading") return;
    if (current && current !== "error") {
      // Translated already: tapping again shows the original words.
      setTranslations(({ [m.id]: _gone, ...rest }) => rest);
      return;
    }
    const to = deviceLanguage();
    setTranslations((all) => ({ ...all, [m.id]: "loading" }));
    try {
      const r = await translate({ data: { text: m.body, to } });
      const same = Boolean(r.from && r.from.split("-")[0] === to.split("-")[0]);
      setTranslations((all) => ({ ...all, [m.id]: { ...r, same } }));
    } catch {
      setTranslations((all) => ({ ...all, [m.id]: "error" }));
    }
  }
  /** "+1 Copy to send": the same words go into the comment box; Send (or Enter) posts them. */
  const copyToBox = (m: RoomMessage) => {
    if (!p.comments_enabled) return;
    setMessage(m.body.slice(0, 500));
    messageKey.current = null;
    const el = input.current;
    if (!el) return;
    el.focus();
    // The cursor at the end, so Enter sends it as it is (or the person changes it first).
    requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length));
  };
  const openMessage = (m: RoomMessage) => {
    if (!p.can_moderate) return setProfile(m.user_id);
    setActionsFor({
      userId: m.user_id,
      message: m,
      limited: m.user_id === selfId || m.user_id === data.room.host_id,
    });
  };
  const admins = new Set(p.admins);
  const pinnedLeft = p.pinned ? Date.parse(p.pinned.until) - (now + offset) : 0;
  const pinned = p.pinned && pinnedLeft > 0 ? p.pinned : null;
  const gifters = extras.data?.gifters ?? [];
  // The header shows only top gifters who are still in the LIVE (chat ranks stay LIVE-wide).
  const giftersHere = extras.data?.gifters_here ?? [];
  const giftCounts = extras.data?.gift_counts ?? {};
  /** The three biggest gifters of this LIVE are "Top 1–3"; everyone else shows a gift count. */
  const topRank = new Map(gifters.slice(0, 3).map((g, i) => [g.user_id, i + 1]));
  const showFollow = !p.is_host && extras.data && !extras.data.following;
  const canRequest = mySeat?.status !== "active" && activeSeats.length < capacity;

  /** Like TikTok: swipe right to clear the comments and buttons, swipe left to bring them back. */
  function onSwipeStart(e: TouchEvent) {
    const touch = e.touches[0];
    const target = e.target instanceof Element ? e.target : null;
    swipe.current =
      touch && e.touches.length === 1 && !target?.closest("input, textarea, [data-no-swipe]")
        ? { x: touch.clientX, y: touch.clientY, at: Date.now() }
        : null;
  }
  function onSwipeEnd(e: TouchEvent) {
    const start = swipe.current;
    swipe.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch || typing) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Date.now() - start.at > 800) return;
    if (Math.abs(dy) >= 90 && Math.abs(dy) > Math.abs(dx) * 1.6) {
      if (canSwipeLive(e.target)) void swipeToLive(dy < 0 ? 1 : -1);
      return;
    }
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    setClean(dx > 0);
  }
  /**
   * Viewers swipe up / down to the next / previous LIVE, TikTok style (the For you order);
   * with no other LIVE on, the swipe opens the video feed. Never for the host or a mic guest
   * (that would leave the stage), nor from the chat, a sheet, a card or a game.
   */
  function canSwipeLive(target: EventTarget | null) {
    const el = target instanceof Element ? target : null;
    if (onAir || overlayOpen || layer.length || !el || !roomEl.current?.contains(el)) return false;
    return !el.closest(
      ".kt-room-chat, .kt-kk, .kt-sheet, [role='dialog'], [data-no-swipe], input, textarea",
    );
  }
  async function swipeToLive(dir: 1 | -1) {
    if (swiping.current) return;
    swiping.current = true;
    try {
      const [dir0, rank] = await Promise.all([
        cache.fetchQuery(directoryQuery()),
        cache.fetchQuery(liveRankQuery()).catch(() => undefined),
      ]);
      const next = swipeLive(dir0.rooms, rank, roomId, dir0.self.id, dir);
      if (next) await navigate({ to: "/room/$roomId", params: { roomId: next.id }, replace: true });
      else await navigate({ to: "/home", replace: true });
    } catch {
      await navigate({ to: "/home", replace: true }).catch(() => {});
    } finally {
      swiping.current = false;
    }
  }
  // While a video gift plays, its sender pill stands in for that person's banner of the gift.
  const videoScene = scene?.type === "video" && videoGift(scene.art) ? scene : null;
  const sameAsVideo = (b: GiftBanner) =>
    !!videoScene && b.art === videoScene.art && b.sender === videoScene.sender;
  return (
    <RoomLayerContext.Provider value={layerApi}>
      <UserShell immersive>
        {p.is_host && <HostChannel selfId={selfId} />}
        <div
          ref={roomEl}
          className={`kt-room ${battle ? "has-battle" : ""} ${clean && !landOn ? "is-clean" : ""} ${typing ? "is-typing" : ""} ${landOn ? "is-land" : ""} ${landOn && landChat ? "is-land-chat" : ""} ${landOn && landLocked ? "is-land-locked" : ""} ${landOn && landSettling ? "is-land-settling" : ""} ${landOn && landIdle && !typing && !sheet ? "is-land-idle" : ""}`}
          onTouchStart={landOn ? undefined : onSwipeStart}
          onTouchEnd={landOn ? undefined : onSwipeEnd}
        >
          <div className="kt-room-stage" ref={stageRef}>
            <div
              className={`kt-room-media ${battle ? "is-battle" : ""} ${!battle && guestMembers.length && isTiledLayout(stageView(p.stage_layout, guestMembers.length, hostScreen)) ? "has-guests" : ""}`}
              onClick={onStageTap}
            >
              {battle ? (
                <BattleView
                  battle={battle}
                  roomId={roomId}
                  selfId={selfId}
                  now={now}
                  offset={offset}
                  hostAvatar={p.host_avatar}
                  hostBackground={p.background_url}
                  opponentMuted={p.opponent_muted}
                  mutedByOpponent={p.muted_by_opponent}
                  mutedRooms={p.muted_rooms}
                  mutedMe={p.muted_me}
                  canManage={p.can_moderate}
                  own={{
                    guests: guestMembers,
                    publishing,
                    startCamera: p.is_host ? hostCamera : mySeat?.media === "video",
                    hostMuted: !p.is_host && Boolean(mySeat?.host_muted),
                    away,
                  }}
                  onProfile={setProfile}
                  onSelectOwn={selectOnStage}
                  onPoints={setPointsFor}
                  onTeam={setTeamFor}
                  reactions={reactions}
                  onGiftOwn={giftOnStage}
                  onAddHost={p.is_host ? () => setSheet("pkadd") : undefined}
                  onMatchSetup={p.is_host ? () => openMatchSetup(null) : undefined}
                />
              ) : (
                <LiveStage
                  roomId={roomId}
                  host={hostMember}
                  guests={guestMembers}
                  selfId={selfId}
                  publishing={publishing}
                  startCamera={p.is_host ? hostCamera : mySeat?.media === "video"}
                  startScreen={p.is_host && liveMode === "screen"}
                  onHostScreen={setHostScreen}
                  hostMuted={!p.is_host && Boolean(mySeat?.host_muted)}
                  away={away}
                  onPoints={setPointsFor}
                  layout={p.stage_layout}
                  featured={p.featured_user_id}
                  onRequest={
                    !p.is_host && canRequest && guestMembers.length > 0
                      ? () => setSheet("seats")
                      : undefined
                  }
                  onInvite={manager ? () => setSheet("seats") : undefined}
                  onClosed={() =>
                    void cache.invalidateQueries({ queryKey: ["community-room", roomId] })
                  }
                  capacity={capacity}
                  onLeaveSeat={
                    !p.is_host && mySeat?.status === "active"
                      ? () =>
                          void seatAction(roomId, "leave")
                            .then(() =>
                              cache.invalidateQueries({ queryKey: ["community-room", roomId] }),
                            )
                            .catch(() => setError(t("Try again")))
                      : undefined
                  }
                  onSelect={selectOnStage}
                  onGift={giftOnStage}
                  onFollow={(id) => void follow(id)}
                  onGuestMic={
                    manager
                      ? (id, mute) =>
                          void seatAction(roomId, mute ? "mute" : "unmute", { targetId: id })
                            .then(() =>
                              cache.invalidateQueries({ queryKey: ["community-room", roomId] }),
                            )
                            .catch(() => setError(t("Try again")))
                      : undefined
                  }
                />
              )}
              {p.is_host && <LiveCountdown roomId={roomId} />}
            </div>
            <div className="kt-room-shade" />
            {canFull && fullAt && (
              <button
                type="button"
                className="kt-room-full"
                style={{ top: fullAt.top, insetInlineEnd: fullAt.end }}
                title={t("Full screen")}
                aria-label={t("Full screen")}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setLand(true);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setLand(true);
                }}
              >
                <Maximize2 size={20} strokeWidth={2.4} />
              </button>
            )}
            {landOn && (
              // Full screen catches its own taps over the game: a touch brings the controls back
              // and likes (hearts at the finger, in the turned page's own coordinates).
              <div
                className="kt-land-tap"
                onPointerDown={() => landWake.current()}
                onClick={(e) => {
                  landWake.current();
                  if (landLocked || p.is_host) return;
                  tapLike(e.nativeEvent.offsetX, e.nativeEvent.offsetY, true);
                }}
              />
            )}
            {landOn && (
              <div className="kt-land-ui">
                <button
                  type="button"
                  className="kt-land-back"
                  aria-label={t("Back")}
                  onClick={() => setLand(false)}
                >
                  <ChevronLeft size={26} strokeWidth={2.6} />
                </button>
                <button
                  type="button"
                  className={`kt-land-lock ${landLocked ? "is-on" : ""}`}
                  aria-label={t(landLocked ? "Unlock screen" : "Lock screen")}
                  title={t(landLocked ? "Unlock screen" : "Lock screen")}
                  onClick={() => setLandLocked((v) => !v)}
                >
                  {landLocked ? <Lock size={22} /> : <LockOpen size={22} />}
                </button>
                <div className="kt-land-actions">
                  <button
                    type="button"
                    className="kt-room-round kt-room-gift"
                    aria-label={t("Gift")}
                    title={t("Gift")}
                    onClick={() => setSheet("gift")}
                  >
                    <GiftBoxIcon size={25} />
                  </button>
                  <button
                    type="button"
                    className={`kt-room-round kt-land-chat ${landChat ? "is-on" : ""}`}
                    aria-label={t(landChat ? "Hide comments" : "Show comments")}
                    title={t(landChat ? "Hide comments" : "Show comments")}
                    onClick={() => setLandChat((v) => !v)}
                  >
                    {landChat ? <MessageCircleOff size={22} /> : <MessageCircle size={22} />}
                  </button>
                  <button
                    type="button"
                    className="kt-room-round kt-land-exit"
                    aria-label={t("Exit full screen")}
                    title={t("Exit full screen")}
                    onClick={() => setLand(false)}
                  >
                    <Minimize2 size={22} />
                  </button>
                </div>
              </div>
            )}

            <header className="kt-room-top">
              {milestone && (
                <LikeMilestone
                  key={milestone.id}
                  count={milestone.count}
                  onDone={() => setMilestone(null)}
                />
              )}
              <div className="kt-room-host">
                <button
                  type="button"
                  className="kt-room-host-id"
                  onClick={() => setProfile(data.room.host_id)}
                >
                  <Avatar src={p.host_avatar} name={p.host_name} size={34} />
                  <span>
                    <strong>
                      <DisplayName name={p.host_name || p.host_username || ""} />
                      <VerifiedTick id={data.room.host_id} size={15} />
                    </strong>
                    <small>
                      {/* TikTok shows the LIVE's likes under the host's name, never their coins. */}
                      <span className="kt-room-host-likes" title={t("Likes")}>
                        <Heart size={10} fill="currentColor" /> {compactNumber(likes, locale)}
                      </span>
                    </small>
                  </span>
                </button>
                {showFollow && (
                  <button
                    type="button"
                    className="kt-room-follow"
                    disabled={followBusy}
                    onClick={() => void follow()}
                    aria-label={t(extras.data?.follows_you ? "Follow back" : "Follow")}
                  >
                    {followBusy ? (
                      <LoaderCircle className="spinner" size={14} />
                    ) : (
                      <Plus size={15} />
                    )}
                    <span>{t(extras.data?.follows_you ? "Follow back" : "Follow")}</span>
                  </button>
                )}
                {!p.is_host && extras.data?.following && (
                  <span className="kt-room-following" title={t("Following")}>
                    <Check size={14} />
                  </span>
                )}
                {/* The host's emoji reaction, by their picture (their name lives up here). */}
                {reactions[data.room.host_id] && (
                  <ReactBubble
                    key={reactions[data.room.host_id]!.key}
                    emoji={reactions[data.room.host_id]!.emoji}
                    className="kt-room-react"
                  />
                )}
              </div>
              <div className="kt-room-top-end">
                {/* TikTok's two seats: Top 1 gold and Top 2 silver, a chair while nobody holds it. */}
                <div className="kt-room-gifters is-seats">
                  {[0, 1].map((i) => {
                    const g = giftersHere[i];
                    return g ? (
                      <button
                        key={g.user_id}
                        type="button"
                        className={`rank-${i + 1}`}
                        title={`No. ${i + 1} · ${g.name} · ${g.coins.toLocaleString()}`}
                        onClick={() => setProfile(g.user_id)}
                      >
                        <Avatar src={g.avatar_url} name={g.name} size={32} />
                        {/* Coins first; a viewer who only liked shows their likes. */}
                        {g.coins > 0 ? (
                          <em>{compactNumber(g.coins, locale)}</em>
                        ) : g.likes > 0 ? (
                          <em className="is-likes">
                            <Heart size={7} fill="currentColor" strokeWidth={0} />
                            {compactNumber(g.likes, locale)}
                          </em>
                        ) : null}
                      </button>
                    ) : (
                      <button
                        key={`seat-${i}`}
                        type="button"
                        className={`kt-room-seat rank-${i + 1}`}
                        aria-label={`${t("Top gifters")} · No. ${i + 1}`}
                        onClick={() => setSheet("viewers")}
                      >
                        <Armchair size={15} strokeWidth={2.2} />
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className="kt-room-viewers"
                  onClick={() => setSheet("viewers")}
                >
                  <UserRound size={14} />
                  {compactNumber(data.viewerCount, locale)}
                </button>
                <Link to="/live" className="kt-room-icon" aria-label={t("Close")}>
                  <X size={20} />
                </Link>
              </div>
            </header>
            {modNow && <ModNoticeBar key={modNow.id} notice={modNow} />}
            <div className="kt-room-title">
              <span className="kt-live-badge">LIVE</span>
              <span className="kt-room-title-text">{data.room.title}</span>
              {activeSeats.length > 0 && (
                <button type="button" className="kt-room-chip" onClick={() => setSheet("seats")}>
                  <Mic size={12} /> {activeSeats.length}/{capacity}
                </button>
              )}
              <button
                type="button"
                className="kt-room-chip"
                aria-pressed={sound}
                title={t(sound ? "Gift sounds on" : "Gift sounds off")}
                aria-label={t(sound ? "Gift sounds on" : "Gift sounds off")}
                onClick={toggleSound}
              >
                {sound ? <Volume2 size={13} /> : <VolumeX size={13} />}
              </button>
              {p.is_host && (
                <button
                  type="button"
                  className="kt-room-chip"
                  title={t("LIVE admins")}
                  aria-label={t("LIVE admins")}
                  onClick={() => setSheet("admins")}
                >
                  <ShieldCheck size={13} /> {p.admins.length}
                </button>
              )}
              {p.can_moderate && (
                <button
                  type="button"
                  className="kt-room-chip"
                  title={t("Room controls")}
                  aria-label={t("Room controls")}
                  onClick={() => setSheet("settings")}
                >
                  <Settings size={13} />
                </button>
              )}
            </div>

            {!battle && p.team && (
              <TeamMatchBar team={p.team} now={now + offset} onProfile={openProfile} />
            )}
            {!battle && p.team && <TeamWinCelebration team={p.team} />}
            <div className="kt-gift-banners" aria-live="polite">
              {banners
                .filter((b) => !sameAsVideo(b))
                .map((b) => {
                  const heat = giftHeat((priceOf.get(b.art) ?? 0) * b.count);
                  return (
                    <div key={b.key} className="kt-gift-banner" data-heat={heat || undefined}>
                      <button type="button" onClick={() => setProfile(b.senderId)}>
                        <Avatar src={b.avatar} name={b.sender} size={26} />
                      </button>
                      {/* Name and "sent <gift>" shrink together to stay inside the pill. */}
                      <FitLine
                        className="kt-gift-banner-text"
                        watch={`${b.sender}|${b.name}|${b.to ?? ""}`}
                      >
                        <strong>
                          <DisplayName name={b.sender} />
                        </strong>
                        <small>
                          {t("sent")} {b.name}
                          {b.to && <GiftTo name={b.to} />}
                        </small>
                      </FitLine>
                      <span className="kt-gift-banner-art">
                        <GiftArt artKey={b.art} rarity="legendary" animate />
                      </span>
                      <b key={b.count} className="kt-gift-combo">
                        <i>x</i>
                        {b.count}
                      </b>
                      {heat > 0 && <i key={heat} className="kt-heat-flash" aria-hidden="true" />}
                    </div>
                  );
                })}
              {/* A playing video gift names its sender here, where entrances appear. */}
              {videoScene && <VideoGiftSender key={videoScene.id} gift={videoScene} />}
              {/* High-level entrances sit right above the chat, like the newest line of it. */}
              {entrance && <EntranceBanner key={entrance.id} entrance={entrance} />}
            </div>

            {scene &&
              (scene.type === "face" ? (
                <FaceGiftScene
                  key={scene.id}
                  gift={scene}
                  target={scene.target ?? null}
                  onDone={nextScene}
                />
              ) : scene.type === "video" && videoGift(scene.art) ? (
                <VideoGiftScene key={scene.id} video={videoGift(scene.art)!} onDone={nextScene} />
              ) : (
                <GiftScene key={scene.id} gift={scene} />
              ))}
            {levelUp && <LevelUpBanner key={levelUp.id} up={levelUp} />}

            <LikeHearts ref={heartsRef} />

            {giftCombo && <GiftComboButton combo={giftCombo} onTap={comboTap} />}

            {dice && (
              <DiceLayer
                key={dice.id}
                round={dice}
                hostId={hostMember.id}
                canRoll={canDice}
                selfId={selfId}
                busy={diceBusy}
                onRoll={rollDice}
                onResult={onDiceResult}
                onDone={onDiceDone}
              />
            )}

            <KonkanCrowns roomId={roomId} hostId={hostMember.id} />
            <KonkanLayer roomId={roomId} selfId={selfId} canPlay={canDice} onWin={onKonkanWin} />

            <section
              ref={chatBox}
              className={`kt-room-chat ${typing ? "is-open" : ""}`}
              aria-label={t("Comments")}
              onScroll={onChatScroll}
              onTouchStart={onChatHand}
              onTouchMove={onChatHand}
              onWheel={onChatHand}
              onPointerDown={onChatHand}
              onKeyDown={onChatHand}
              onClick={onChatTap}
            >
              {/* A pinned comment sits right above the chat and stays there while it scrolls. */}
              {pinned && (
                <div key={pinned.id + pinned.until} className="kt-room-pin" role="status">
                  <Avatar src={pinned.avatar} name={pinned.name} size={30} />
                  <div>
                    <span className="kt-room-pin-head">
                      <Pin size={12} /> {t("Pinned")} ·{" "}
                      <LevelBadge level={pinned.level} userId={pinned.userId} />
                      {pinned.name}
                    </span>
                    <p>{pinned.body}</p>
                  </div>
                  {p.can_moderate && (
                    <button
                      type="button"
                      aria-label={t("Unpin")}
                      title={t("Unpin")}
                      onClick={() => void control("unpin")}
                    >
                      <X size={14} />
                    </button>
                  )}
                  <i
                    className="kt-room-pin-time"
                    style={{ animationDuration: `${Math.max(0, pinnedLeft)}ms` }}
                  />
                </div>
              )}
              <div className="kt-room-chat-welcome">
                {t("Welcome to Kurd Tik LIVE! Be kind and respect the community guidelines.")}
              </div>
              {chatItems.map((item) =>
                item.type === "msg" ? (
                  <div
                    key={item.key}
                    className={`kt-room-msg ${p.can_moderate ? "is-tappable" : ""} ${
                      item.m.user_id !== selfId && mentions(item.m.body, myHandle)
                        ? "is-mention"
                        : ""
                    }`}
                  >
                    <button type="button" onClick={() => openProfile(item.m.user_id)}>
                      <Avatar src={item.m.avatar_url ?? null} name={item.m.name} size={32} />
                    </button>
                    <div>
                      <button
                        type="button"
                        className="kt-room-msg-name"
                        data-fit-row
                        onClick={() => openMessage(item.m)}
                      >
                        <LevelBadge level={item.m.level} userId={item.m.user_id} />
                        {item.m.user_id === data.room.host_id && (
                          <span className="kt-room-tag">{t("Host")}</span>
                        )}
                        <FitName
                          name={item.m.name}
                          className={`kt-room-msg-who ${nameTier(hiddenLevels?.has(item.m.user_id) ? null : item.m.level) ?? ""}`}
                        />
                        <VerifiedTick id={item.m.user_id} size={13} />
                        {item.m.user_id !== data.room.host_id && admins.has(item.m.user_id) && (
                          <ModIcon />
                        )}
                        {topRank.get(item.m.user_id) ? (
                          <span
                            className={`kt-gifter-rank is-${topRank.get(item.m.user_id)}`}
                            title={t("Top gifter")}
                          >
                            <Crown size={9} strokeWidth={2.8} />
                            Top {topRank.get(item.m.user_id)}
                          </span>
                        ) : (
                          (giftCounts[item.m.user_id] ?? 0) > 0 && (
                            <span
                              className="kt-room-gifts"
                              title={`${giftCounts[item.m.user_id]} ${t("gifts")}`}
                            >
                              <Gift size={10} strokeWidth={2.6} />
                              {compactNumber(giftCounts[item.m.user_id] ?? 0, locale)}
                            </span>
                          )
                        )}
                      </button>
                      <p
                        onClick={() => {
                          // A comment still on its way has no server id to reply to or report.
                          if (!item.m.id.startsWith("local-")) setMenuFor(item.m);
                        }}
                      >
                        <ChatBody
                          body={(() => {
                            const tr = translations[item.m.id];
                            return tr && typeof tr === "object" && !tr.same ? tr.text : item.m.body;
                          })()}
                          me={myHandle}
                        />
                      </p>
                      {(() => {
                        const tr = translations[item.m.id];
                        if (!tr) return null;
                        if (tr === "loading")
                          return (
                            <small className="kt-room-tr">
                              <LoaderCircle className="spinner" size={11} /> {t("Translating…")}
                            </small>
                          );
                        if (tr === "error")
                          return (
                            <small className="kt-room-tr is-error">
                              {t("Translation is unavailable right now.")}
                            </small>
                          );
                        return (
                          <button
                            type="button"
                            className="kt-room-tr"
                            onClick={() => void translateMessage(item.m)}
                          >
                            <Languages size={11} strokeWidth={2.4} />
                            {t(tr.same ? "Already in your language" : "Translated · Show original")}
                          </button>
                        );
                      })()}
                      {item.m.user_id !== selfId && mentions(item.m.body, myHandle) && (
                        <small className="kt-room-to-you">
                          <Reply size={11} strokeWidth={2.6} /> {t("Replied to you")}
                        </small>
                      )}
                    </div>
                  </div>
                ) : (
                  <FeedRow
                    key={item.key}
                    line={item.l}
                    mod={admins.has(item.l.userId)}
                    onProfile={openProfile}
                  />
                ),
              )}
            </section>
            {unread > 0 && (
              <button type="button" className="kt-room-newmsg" onClick={toLatest}>
                <ChevronDown size={14} />
                {t("New comments")}
              </button>
            )}

            {mySeat?.status === "invited" && (
              <SeatInvitePrompt key={mySeat.id} roomId={roomId} seat={mySeat} />
            )}
            {p.is_host && !search.searching && incoming[0] && (
              <PkIncoming
                key={incoming[0].id}
                battle={incoming[0]}
                selfId={selfId}
                skew={skew}
                onProfile={setProfile}
              />
            )}
            {battle && matchPending && !incoming[0] && sheet !== "match" && (
              <PkMatchIncoming
                key={`${battle.id}-${battle.match_requested_at}`}
                battle={battle}
                selfId={selfId}
                at={(now || Date.now()) + offset}
                onProfile={setProfile}
                onChange={openMatchSetup}
              />
            )}
            {joinAsk && !incoming[0] && !matchPending && (
              <PkJoinIncoming
                key={joinAsk.id}
                invite={joinAsk}
                skew={skew}
                onProfile={setProfile}
              />
            )}
            {joinInvite &&
              !incoming[0] &&
              !(
                battle && ["connected", "countdown", "active", "victory_lap"].includes(battle.phase)
              ) && (
                <PkJoinIncoming
                  key={joinInvite.id}
                  invite={joinInvite}
                  skew={skew}
                  onProfile={setProfile}
                />
              )}

            <footer className={`kt-room-bar ${typing ? "is-typing" : ""}`}>
              <form onSubmit={send} className="kt-room-input">
                <input
                  ref={input}
                  value={message}
                  maxLength={500}
                  disabled={!p.comments_enabled}
                  aria-label={t("Comment")}
                  placeholder={t(
                    p.comments_enabled ? "Type…" : "Comments are off · tap the screen to like",
                  )}
                  onFocus={() => setTyping(true)}
                  onBlur={() => setTyping(false)}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    messageKey.current = null;
                  }}
                />
                {message.trim() && (
                  <button
                    type="submit"
                    disabled={!p.comments_enabled}
                    title={t("Send")}
                    aria-label={t("Send")}
                    onMouseDown={(ev) => ev.preventDefault()}
                  >
                    <Send size={16} />
                  </button>
                )}
              </form>
              {!typing && (
                <>
                  <button
                    type="button"
                    className={`kt-room-round kt-room-guests ${mySeat?.status === "active" ? "is-on" : ""}`}
                    title={t("Guests")}
                    aria-label={t("Guests")}
                    onClick={() => {
                      // A LIVE admin with mic requests waiting opens straight on them.
                      if (!p.is_host && p.can_moderate && pendingRequests > 0)
                        setSeatView("manage");
                      setSheet("seats");
                    }}
                  >
                    <GuestsIcon size={24} />
                    {manager && pendingRequests > 0 && <em>{pendingRequests}</em>}
                  </button>
                  {p.is_host && !inbox.isError ? (
                    <button
                      type="button"
                      className={`kt-room-round kt-room-pk ${search.searching ? "is-on" : ""}`}
                      title={t("PK Battles")}
                      aria-label={t("PK Battles")}
                      onClick={() => setSheet(battle?.phase === "connected" ? "pkadd" : "pk")}
                    >
                      <MatchIcon size={24} />
                      {incoming.length > 0 && <em>{incoming.length}</em>}
                    </button>
                  ) : (
                    !p.is_host && (
                      <button
                        type="button"
                        className="kt-room-round kt-room-gift"
                        title={t("Gift")}
                        aria-label={t("Gift")}
                        onClick={() => setSheet("gift")}
                      >
                        <GiftBoxIcon size={25} />
                      </button>
                    )
                  )}
                  {p.is_host && guestMembers.some((m) => m.id !== selfId) && (
                    <button
                      type="button"
                      className="kt-room-round kt-room-gift"
                      title={t("Gift your guests")}
                      aria-label={t("Gift your guests")}
                      onClick={() => setSheet("gift")}
                    >
                      <GiftBoxIcon size={25} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="kt-room-round kt-room-share"
                    aria-label={`${t("Share")} · ${shares}`}
                    title={t("Share")}
                    onClick={() => void share()}
                  >
                    <ShareArrowIcon size={22} />
                    {shares > 0 && <small>{compactNumber(shares, locale)}</small>}
                  </button>
                </>
              )}
            </footer>
            {error && (
              <p role="alert" className="kt-room-error">
                {error}
              </p>
            )}
          </div>
        </div>
        <ProfilePreview
          id={profile}
          onClose={() => setProfile(null)}
          onMention={
            p.comments_enabled
              ? (handle) => {
                  setMessage((cur) =>
                    `@${handle} ${cur.replace(/^@[a-z0-9_]+\s*/i, "")}`.slice(0, 500),
                  );
                  messageKey.current = null;
                  // Let the card close before the keyboard opens on the chat input.
                  setTimeout(() => input.current?.focus(), 60);
                }
              : undefined
          }
          currentRoom={roomId}
          room={battle?.participants.find((x) => x.user_id === profile)?.room_id ?? null}
        />
        <GifterLevelSheet open={sheet === "level"} onClose={() => setSheet("gift")} me={me} />
        <GifterRulesSheet open={sheet === "rules"} onClose={() => setSheet("gift")} />
        <Sheet
          open={sheet === "gift"}
          onOpenChange={(o) => {
            setSheet(o ? "gift" : "");
            if (!o) setGiftTo(null);
          }}
          title={t("Send a gift")}
          className="kt-gift-sheet"
        >
          {/* Mounted with the drawer (it unmounts after closing), so the gifts stay in place while
            the drawer slides away instead of collapsing first. */}
          {
            <GiftPanel
              roomId={roomId}
              host={data.room.host_id}
              hostName={p.host_name || p.host_username || ""}
              hostAvatar={p.host_avatar}
              hosts={
                p.is_host
                  ? guestMembers
                      .filter((m) => m.id !== selfId)
                      .map((m) => ({
                        user_id: m.id,
                        room_id: roomId,
                        name: m.name,
                        avatar: m.avatar,
                        coins: extras.data?.received[m.id] ?? 0,
                      }))
                  : (battle?.participants.map((h) => ({ ...h, avatar: h.avatar_url ?? null })) ??
                    (guestMembers.length
                      ? [hostMember, ...guestMembers]
                          .filter((m) => m.id !== selfId)
                          .map((m) => ({
                            user_id: m.id,
                            room_id: roomId,
                            name: m.name,
                            avatar: m.avatar,
                            coins: extras.data?.received[m.id] ?? 0,
                          }))
                      : []))
              }
              initialRecipient={giftTo ?? undefined}
              onSent={() => {
                pullBattle.current();
                void query.refetch({ cancelRefetch: false });
                if (levelRefresh.current) clearTimeout(levelRefresh.current);
                levelRefresh.current = setTimeout(
                  () => void cache.invalidateQueries({ queryKey: directoryQuery().queryKey }),
                  5000,
                );
              }}
              me={me}
              onLevel={() => setSheet("level")}
              onRules={() => setSheet("rules")}
              onTap={giftTapped}
              onFail={(art, message) => {
                forgetOwnGift(art);
                setOwnPoints([]);
                // The drawer may already be closed (its combo moved to the LIVE): say why here.
                setGiftCombo((c) => {
                  if (!c || c.gift.art_key !== art) return c;
                  if (!comboFailed.current) setError(t(message));
                  comboFailed.current = true;
                  return null;
                });
              }}
              onClose={() => {
                setSheet("");
                setGiftTo(null);
              }}
              onCombo={(c) => {
                // TikTok style: the drawer closes at once and the round Combo button waits in
                // the LIVE's corner for more taps.
                comboFailed.current = false;
                setGiftCombo(c);
                setSheet("");
                setGiftTo(null);
              }}
            />
          }
        </Sheet>
        <Sheet
          open={sheet === "seats"}
          onOpenChange={(o) => setSheet(o ? "seats" : "")}
          title={t(managing ? "Guests" : "Request to join as a guest")}
          className={managing ? "" : "kt-join-sheet"}
        >
          {sheet === "seats" && !p.is_host && p.can_moderate && (
            <div className="kt-seat-switch" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={seatView === "join"}
                className={seatView === "join" ? "is-active" : ""}
                onClick={() => setSeatView("join")}
              >
                {t("Join the mic")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={seatView === "manage"}
                className={seatView === "manage" ? "is-active" : ""}
                onClick={() => setSeatView("manage")}
              >
                {t("Manage guests")}
                {pendingRequests > 0 && <em>{pendingRequests}</em>}
              </button>
            </div>
          )}
          {sheet === "seats" &&
            (managing ? (
              <>
                <button
                  type="button"
                  className={`kt-team-entry ${p.team?.phase === "active" ? "is-live" : ""}`}
                  onClick={() => setSheet("team")}
                >
                  <MatchIcon size={22} />
                  <span>
                    <strong>{t("Team match")}</strong>
                    <small>
                      {t(
                        p.team?.phase === "active"
                          ? "A team match is running."
                          : "Split the mic into two teams and play",
                      )}
                    </small>
                  </span>
                  <ChevronRight size={16} className="kt-team-entry-go" />
                </button>
                <HostSeatPanel
                  roomId={roomId}
                  seats={seats}
                  layout={p.stage_layout}
                  onLayout={p.is_host ? (l) => void setLayout(l) : undefined}
                  featured={p.featured_user_id}
                  onFeature={p.is_host ? (id) => void setFeatured(id) : undefined}
                  onProfile={(id) => {
                    setSheet("");
                    setProfile(id);
                  }}
                  onDone={() => setSheet("")}
                />
              </>
            ) : (
              <ViewerSeatPanel
                roomId={roomId}
                mine={mySeat}
                active={activeSeats}
                host={{ name: p.host_name || p.host_username || "", avatar: p.host_avatar }}
                self={{
                  name: directory.self.display_name || directory.self.username || "",
                  avatar: directory.self.avatar_url,
                }}
                onDone={() => setSheet("")}
              />
            ))}
        </Sheet>
        {manager && (
          <Sheet
            open={sheet === "team"}
            onOpenChange={(o) => setSheet(o ? "team" : "")}
            title={t("Team match")}
          >
            {sheet === "team" && (
              <TeamMatchPanel
                roomId={roomId}
                host={hostMember}
                guests={guestMembers}
                team={p.team ?? null}
                onDone={() => setSheet("")}
              />
            )}
          </Sheet>
        )}
        {p.is_host && (
          <Sheet
            open={sheet === "pk"}
            onOpenChange={(o) => setSheet(o ? "pk" : "")}
            title={t("PK Battles")}
          >
            {sheet === "pk" && (
              <PkPanel
                roomId={roomId}
                selfId={selfId}
                inbox={inbox.data}
                search={search}
                onProfile={(id) => {
                  setSheet("");
                  setProfile(id);
                }}
              />
            )}
          </Sheet>
        )}
        {p.is_host && battle?.phase === "connected" && (
          <Sheet
            open={sheet === "match"}
            onOpenChange={(o) => setSheet(o ? "match" : "")}
            title={t("Start a match")}
          >
            {sheet === "match" && (
              <PkMatchSetup
                battle={battle}
                selfId={selfId}
                initial={matchDraft}
                onSent={() => setSheet("")}
              />
            )}
          </Sheet>
        )}
        {p.is_host && battle && (
          <Sheet
            open={sheet === "pkadd"}
            onOpenChange={(o) => setSheet(o ? "pkadd" : "")}
            title={t("Add host")}
          >
            {sheet === "pkadd" && (
              <PkPanel
                roomId={roomId}
                selfId={selfId}
                inbox={inbox.data}
                search={search}
                addTo={battle}
                onProfile={(id) => {
                  setSheet("");
                  setProfile(id);
                }}
              />
            )}
          </Sheet>
        )}
        <Sheet
          open={sheet === "settings"}
          onOpenChange={(o) => setSheet(o ? "settings" : "")}
          title={t("Room controls")}
        >
          {sheet === "settings" && (
            <RoomSettings
              roomId={roomId}
              isHost={p.is_host}
              onAir={Boolean(publishing)}
              opponent={
                battle
                  ? (battle.participants.find((x) => x.room_id !== roomId)?.name ?? null)
                  : null
              }
              opponentMuted={p.opponent_muted}
              keywords={p.keyword_filters}
              enabled={p.comments_enabled}
              selfId={selfId}
              background={p.background_url}
              onDone={() => void query.refetch()}
              onViewers={() => setSheet("viewers")}
              onReact={
                publishing
                  ? (emoji) => {
                      setSheet("");
                      sendReaction(emoji);
                    }
                  : undefined
              }
              {...(p.is_host
                ? {
                    onDice: () => {
                      setSheet("");
                      rollDice();
                    },
                    onKonkan: () => {
                      setSheet("");
                      window.dispatchEvent(new Event(KONKAN_OPEN));
                    },
                  }
                : {})}
              onLeavePk={
                p.is_host &&
                battle &&
                (["connected", "victory_lap"].includes(battle.phase) ||
                  (battle.participants.length > 2 &&
                    ["countdown", "active"].includes(battle.phase)))
                  ? async () => {
                      await authenticatedApi("pk-battles", {
                        action: "disconnect",
                        battleId: battle.id,
                      });
                      setSheet("");
                      await Promise.all([
                        cache.invalidateQueries({ queryKey: ["community-room"] }),
                        cache.invalidateQueries({ queryKey: ["community-inbox"] }),
                      ]);
                    }
                  : undefined
              }
            />
          )}
        </Sheet>
        <Sheet
          open={sheet === "seat"}
          onOpenChange={(o) => setSheet(o ? "seat" : "")}
          title={t("My seat")}
        >
          {sheet === "seat" && (
            <RoomSettings
              roomId={roomId}
              isHost={false}
              onAir={Boolean(publishing)}
              opponent={null}
              opponentMuted={false}
              keywords={[]}
              enabled={p.comments_enabled}
              selfId={selfId}
              background={mySeat?.background ?? null}
              onDone={() => {
                void query.refetch();
                void extras.refetch();
              }}
              onViewers={() => setSheet("viewers")}
              onReact={
                mySeat?.status === "active"
                  ? (emoji) => {
                      setSheet("");
                      sendReaction(emoji);
                    }
                  : undefined
              }
              onDice={() => {
                setSheet("");
                rollDice();
              }}
              onKonkan={() => {
                setSheet("");
                window.dispatchEvent(new Event(KONKAN_OPEN));
              }}
              seatOnly
              onLeaveSeat={
                mySeat?.status === "active"
                  ? async () => {
                      await seatAction(roomId, "leave");
                      setSheet("");
                      await cache.invalidateQueries({ queryKey: ["community-room", roomId] });
                      void extras.refetch();
                    }
                  : undefined
              }
            />
          )}
        </Sheet>
        <Sheet
          open={sheet === "viewers"}
          onOpenChange={(o) => setSheet(o ? "viewers" : "")}
          title={`${t("Viewer ranking")} · ${compactNumber(data.viewerCount, locale)}`}
        >
          {sheet === "viewers" && (
            <ViewerList
              roomId={roomId}
              selfId={selfId}
              onSelect={(id) => {
                setSheet("");
                openProfile(id);
              }}
            />
          )}
        </Sheet>
        <Sheet
          open={Boolean(pointsFor)}
          onOpenChange={(o) => !o && setPointsFor(null)}
          title={t("Gifts to {name}").replace(
            "{name}",
            guestMembers.find((g) => g.id === pointsFor)?.name ?? hostMember.name,
          )}
        >
          {pointsFor && (
            <GifterList
              roomId={roomId}
              userId={pointsFor}
              selfId={selfId}
              onSelect={(id) => {
                setPointsFor(null);
                openProfile(id);
              }}
            />
          )}
        </Sheet>
        <Sheet
          open={Boolean(teamFor && battle)}
          onOpenChange={(o) => !o && setTeamFor(null)}
          title={
            !battle || !teamFor
              ? t("Team contributors")
              : battle.participants.some((x) => x.room_id === roomId && teamFor.includes(x.user_id))
                ? t("Your team's contributors")
                : t("Opponent team's contributors")
          }
          className="kt-contrib-sheet"
        >
          {teamFor && battle && (
            <TeamContributors
              key={teamFor.join()}
              battle={battle}
              hosts={teamFor}
              roomId={roomId}
              ownGuests={guestMembers}
              selfId={selfId}
              onSelect={(id) => {
                setTeamFor(null);
                openProfile(id);
              }}
            />
          )}
        </Sheet>
        <Sheet
          open={Boolean(menuFor)}
          onOpenChange={(o) => !o && setMenuFor(null)}
          title={t("Comment")}
          className="kt-cmenu-sheet"
        >
          {menuFor && (
            <CommentMenu
              key={menuFor.id}
              message={menuFor}
              roomId={roomId}
              own={menuFor.user_id === selfId}
              canReply={
                p.comments_enabled && menuFor.user_id !== selfId && Boolean(menuFor.username)
              }
              canSend={p.comments_enabled}
              canManage={p.can_moderate}
              translated={(() => {
                const tr = translations[menuFor.id];
                return Boolean(tr && typeof tr === "object");
              })()}
              onReply={() => {
                const m = menuFor;
                setMenuFor(null);
                // Let the sheet close before the keyboard opens on the chat input.
                setTimeout(() => replyTo(m), 60);
              }}
              onTranslate={() => {
                void translateMessage(menuFor);
                setMenuFor(null);
              }}
              onSendCopy={() => {
                const m = menuFor;
                setMenuFor(null);
                // Let the sheet close before the keyboard opens on the chat input.
                setTimeout(() => copyToBox(m), 60);
              }}
              onManage={() => {
                const m = menuFor;
                setMenuFor(null);
                openMessage(m);
              }}
              onClose={() => setMenuFor(null)}
            />
          )}
        </Sheet>
        <Sheet
          open={Boolean(actionsFor)}
          onOpenChange={(o) => !o && setActionsFor(null)}
          title={t(actionsFor?.message ? "Comment" : "Manage viewer")}
        >
          {actionsFor && (
            <UserActions
              roomId={roomId}
              userId={actionsFor.userId}
              isHost={p.is_host}
              isAdmin={admins.has(actionsFor.userId)}
              seat={seats.find((s) => s.user_id === actionsFor.userId)}
              featured={p.featured_user_id === actionsFor.userId}
              message={actionsFor.message}
              limited={Boolean(actionsFor.limited)}
              onProfile={() => {
                setProfile(actionsFor.userId);
                setActionsFor(null);
              }}
              onDone={(note) => {
                setActionsFor(null);
                if (note) setError(note);
                void query.refetch();
                void cache.invalidateQueries({ queryKey: ["community-room", roomId] });
              }}
            />
          )}
        </Sheet>
        {p.is_host && (
          <Sheet
            open={sheet === "admins"}
            onOpenChange={(o) => setSheet(o ? "admins" : "")}
            title={t("LIVE admins")}
          >
            {sheet === "admins" && (
              <AdminsPanel
                roomId={roomId}
                selfId={selfId}
                onProfile={(id) => {
                  setSheet("");
                  setProfile(id);
                }}
              />
            )}
          </Sheet>
        )}
        {blocked && !dismissOnly.current && (
          <div
            className="kt-leave"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="kt-leave-title"
          >
            <div className="kt-leave-card">
              <h3 id="kt-leave-title">{t(p.is_host ? "Leave your LIVE?" : "Leave the stage?")}</h3>
              <p>
                {t(
                  p.is_host
                    ? "Your LIVE is still on. If you leave, it ends for everyone watching."
                    : "You are on the mic. If you leave, you also leave your seat.",
                )}
              </p>
              <button
                type="button"
                className="is-stay"
                autoFocus
                disabled={leaving}
                onClick={() => leave.reset()}
              >
                {t("Stay in LIVE")}
              </button>
              <button
                type="button"
                className="is-leave"
                disabled={leaving}
                aria-busy={leaving}
                onClick={() => {
                  if (p.is_host) {
                    // The host lands on this LIVE's report once the LIVE has ended (at most 4s:
                    // the server ends it anyway when the host is gone).
                    setLeaving(true);
                    const ended = authenticatedApi("live/interactions", {
                      op: "end_room",
                      roomId,
                    }).catch(() => {});
                    void Promise.race([ended, new Promise((r) => setTimeout(r, 4000))]).finally(
                      () => {
                        ending.current = true;
                        leave.reset();
                        void navigate({ to: "/live-report/$roomId", params: { roomId } });
                      },
                    );
                  } else {
                    // A guest leaves at once; the seat is given back in the background.
                    ending.current = true;
                    void seatAction(roomId, "leave").catch(() => {});
                    leave.proceed();
                  }
                }}
              >
                {leaving ? (
                  <span className="kt-leave-spin" aria-hidden="true" />
                ) : (
                  t(p.is_host ? "End LIVE and leave" : "Leave")
                )}
              </button>
            </div>
          </div>
        )}
        <RoomLayer stack={layer} onBack={() => setLayer((cur) => cur.slice(0, -1))} />
      </UserShell>
    </RoomLayerContext.Provider>
  );
}

/** High-level members' names are drawn in their tier's colours so everyone notices them. */
function nameTier(level: number | null) {
  return (level ?? 1) >= ENTRANCE_LEVEL
    ? `kt-name-tier is-${badgeForLevel(level ?? 1)}`
    : undefined;
}

const MENTION = /(@[a-z0-9_]{3,34})/i;
/** True when the comment names this user with an @mention. */
function mentions(body: string, handle: string | null) {
  if (!handle) return false;
  return body
    .toLowerCase()
    .split(/[^a-z0-9_@]+/)
    .includes(`@${handle}`);
}
/** A comment with its @mentions highlighted (your own name stands out more). */
function ChatBody({ body, me }: { body: string; me: string | null }) {
  const parts = body.split(new RegExp(MENTION.source, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <b
            key={i}
            dir="ltr"
            className={`kt-mention ${me && part.slice(1).toLowerCase() === me ? "is-me" : ""}`}
          >
            {part}
          </b>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** Joined / liked / shared / gift / match lines, styled apart from comments. */
/** TikTok's small moderator mark after a name: quiet, no text pill. */
function ModIcon() {
  const { t } = useI18n();
  return (
    <span className="kt-mod-icon" title={t("Moderator")} aria-label={t("Moderator")}>
      <ShieldUser size={13} strokeWidth={2.2} />
    </span>
  );
}

/** Quiet activity lines (joined, liked, shared) behind a round icon, like TikTok. */
const QUIET_LINES = { join: "joined", like: "liked the LIVE", share: "shared the LIVE" } as const;

function FeedRow({
  line,
  mod,
  onProfile,
}: {
  line: FeedLine;
  mod: boolean;
  onProfile: (id: string) => void;
}) {
  const { t } = useI18n();
  const hidden = useHiddenLevels();
  if (line.kind === "match")
    return (
      <div className="kt-room-line is-match">
        <Swords size={14} />
        <span>{t("LIVE Match has started! Like the match and send gifts.")}</span>
      </div>
    );
  if (line.kind === "result")
    return (
      <div className="kt-room-line is-match is-result">
        <Crown size={14} />
        <span>
          {line.name
            ? t("{name} won the match").replace("{name}", line.name)
            : t("The match ended in a draw")}
          {line.mvp && <b className="kt-room-line-mvp"> · MVP {line.mvp}</b>}
          {line.place && line.placeName && (
            <em className="kt-room-line-place">
              {" "}
              ·{" "}
              {t("{name} placed {place}")
                .replace("{name}", line.placeName)
                .replace("{place}", t(placeLabel(line.place)))}
            </em>
          )}
        </span>
      </div>
    );
  if (line.kind === "mod" && line.mod) return <ModChatLine notice={line.mod} />;
  if (line.kind === "konkanlevel")
    return (
      <div className="kt-room-line is-match is-result is-dice">
        <Spade size={14} />
        <span>
          {t("{name} reached Konkan level {n}")
            .replace("{name}", line.name)
            .replace("{n}", String(line.to ?? ""))}
        </span>
      </div>
    );
  if (line.kind === "konkanwin")
    return (
      <div className="kt-room-line is-match is-result is-dice is-konkan">
        <Crown size={14} />
        <span>
          {t("{name} won Konkan").replace("{name}", line.name)}
          {line.xp ? <b className="kt-room-line-mvp"> · +{line.xp} XP</b> : null}
          {line.lost && (
            <em className="kt-room-line-lost">
              {" "}
              · {t("{names} lost").replace("{names}", line.lost)}
            </em>
          )}
        </span>
      </div>
    );
  if (line.kind === "dicewin")
    return (
      <div className="kt-room-line is-match is-result is-dice">
        <Dices size={14} />
        <span>
          {line.diceDraw
            ? t("Dice game draw: {names}").replace("{names}", line.name)
            : t("{name} won the dice game").replace("{name}", line.name)}
          <b className="kt-room-line-mvp"> · {line.diceTop}</b>
        </span>
      </div>
    );
  if (line.kind === "join" || line.kind === "like" || line.kind === "share")
    return (
      <div className={`kt-room-line is-quiet is-${line.kind}`}>
        <span className="kt-room-line-ico" aria-hidden="true">
          {line.kind === "like" ? (
            <Heart size={15} strokeWidth={2.3} />
          ) : line.kind === "share" ? (
            <ShareArrowIcon size={15} />
          ) : (
            <WaveIcon size={15} />
          )}
        </span>
        <span className="kt-room-line-text">
          <button type="button" className="kt-room-line-who" onClick={() => onProfile(line.userId)}>
            {line.level !== null && <LevelBadge level={line.level} userId={line.userId} />}
            <b className={nameTier(hidden?.has(line.userId) ? null : line.level)}>
              <DisplayName name={line.name} />
            </b>
            <VerifiedTick id={line.userId} size={12} />
            {mod && <ModIcon />}
          </button>{" "}
          {t(QUIET_LINES[line.kind])}
        </span>
      </div>
    );
  return (
    <div className={`kt-room-line is-${line.kind}`}>
      <button type="button" className="kt-room-line-who" onClick={() => onProfile(line.userId)}>
        {line.level !== null && <LevelBadge level={line.level} userId={line.userId} />}
        <b className={nameTier(hidden?.has(line.userId) ? null : line.level)}>
          <DisplayName name={line.name} />
        </b>
        <VerifiedTick id={line.userId} size={13} />
      </button>
      {line.kind === "dice" && line.dice && (
        <span className="kt-room-line-dice">
          {t("rolled")} <Die value={line.dice.d1} rolling={false} size={14} />
          <Die value={line.dice.d2} rolling={false} size={14} />
          <b>{line.dice.d1 + line.dice.d2}</b>
        </span>
      )}
      {line.kind === "level" && line.to !== undefined && (
        <span className="kt-room-line-level">
          {t("reached")} <LevelBadge level={line.to} />
          <Sparkles size={13} />
        </span>
      )}
      {line.kind === "gift" && line.gift && (
        <>
          <span>
            {t("sent")} {line.gift.name} ×{line.gift.quantity}
            {line.gift.to && <GiftTo name={line.gift.to} />}
          </span>
          <span className="kt-room-line-art">
            <GiftArt artKey={line.gift.art} rarity="legendary" />
          </span>
        </>
      )}
    </div>
  );
}

/** High-level members enter with a banner in their tier's colours; royals get a grand entrance. */
function EntranceBanner({ entrance }: { entrance: Entrance }) {
  const { t } = useI18n();
  const tier = badgeForLevel(entrance.level);
  // Legend (honorary, above 50) keeps the big golden entrance; everyone else gets TikTok's
  // slim pill, coloured by their level group.
  const royal = tier === "legend";
  if (!royal)
    return (
      <div className={`kt-entrance is-slim is-${tier}`} role="status" data-fit-row>
        <LevelBadge level={entrance.level} userId={entrance.userId} />
        <strong>
          <FitName name={entrance.name} />
        </strong>
        <VerifiedTick id={entrance.userId} size={12} />
        <span className="kt-entrance-joined">{t("joined")}</span>
      </div>
    );
  return (
    <div className={`kt-entrance is-${tier} ${royal ? "is-royal-grand" : ""}`} role="status">
      {royal && <span className="kt-entrance-glow" aria-hidden="true" />}
      <span className="kt-entrance-avatar">
        <Avatar src={entrance.avatar} name={entrance.name} size={royal ? 34 : 32} />
        {royal && <Crown size={16} className="kt-entrance-crown" />}
      </span>
      <span className="kt-entrance-text">
        <span className="kt-entrance-who" data-fit-row>
          <LevelBadge level={entrance.level} userId={entrance.userId} />
          <strong>
            <FitName name={entrance.name} min={10} />
          </strong>
          <VerifiedTick id={entrance.userId} size={14} />
        </span>
        {royal && (
          <small className="kt-entrance-joined">
            <Sparkles size={11} strokeWidth={2.4} /> {t("joined the LIVE")}
          </small>
        )}
      </span>
      {royal && (
        <span className="kt-entrance-stars" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i} />
          ))}
        </span>
      )}
      <ChevronRight size={16} className="kt-entrance-trail" aria-hidden="true" />
    </div>
  );
}

/** "to <name>": who a gift went to, small after the gift's name. */
function GiftTo({ name }: { name: string }) {
  const { t } = useI18n();
  return (
    <span className="kt-gift-to">
      {" "}
      {t("to")} <DisplayName name={name} />
    </span>
  );
}

/** Who sent the playing video gift: an entrance-style pill above the chat for the whole clip. */
function VideoGiftSender({ gift }: { gift: SceneGift }) {
  const { t } = useI18n();
  return (
    <div className="kt-entrance is-gift" role="status">
      <span className="kt-entrance-avatar">
        <Avatar src={gift.avatar ?? null} name={gift.sender} size={30} />
      </span>
      <span className="kt-entrance-text">
        <span className="kt-entrance-who">
          {gift.level != null && <LevelBadge level={gift.level} />}
          <strong>
            <DisplayName name={gift.sender} />
          </strong>
        </span>
        <small>
          {t("sent")} {gift.name}
          {gift.to && <GiftTo name={gift.to} />}
        </small>
      </span>
      <span className="kt-vgift-sender-art">
        <GiftArt artKey={gift.art} rarity="legendary" />
      </span>
      {gift.quantity > 1 && <b className="kt-vgift-sender-qty">×{gift.quantity}</b>}
    </div>
  );
}

/** "LEVEL UP": the old badge turns into the new one; a new badge colour gets a bigger glow. */
function LevelUpBanner({ up }: { up: LevelUp }) {
  const { t } = useI18n();
  const tier = badgeForLevel(up.to);
  const tierUp = tier !== badgeForLevel(up.from);
  return (
    <div className={`kt-levelup is-${tier} ${tierUp ? "is-tier-up" : ""}`} role="status">
      <span className="kt-levelup-rays" aria-hidden="true" />
      <span className="kt-levelup-face">
        <Avatar src={up.avatar} name={up.name} size={44} />
      </span>
      <span className="kt-levelup-text">
        <small>{t(tierUp ? "New badge!" : "Level up!")}</small>
        <strong>
          <DisplayName name={up.name} />
        </strong>
        <span className="kt-levelup-badges">
          <span className="is-old">
            <LevelBadge level={up.from} />
          </span>
          <ChevronRight size={14} aria-hidden="true" />
          <span className="is-new">
            <LevelBadge level={up.to} />
          </span>
        </span>
      </span>
    </div>
  );
}

type BattleSnapshot = NonNullable<LiveSnapshot["battle"]>;
type Side = BattleSnapshot["participants"][number];

/** What this room's own side publishes inside the PK view: the host and their mic guests. */
type OwnStage = {
  guests: StageMember[];
  publishing: boolean;
  startCamera: boolean;
  hostMuted: boolean;
  /** The app is away (background past its grace): both sides drop their media connections. */
  away: boolean;
};

/** Place colours for 3–4 hosts each playing for themselves (1st blue, 2nd purple, 3rd pink, 4th orange). */
const PLACE_COLORS = ["#2f9bff", "#9a4dff", "#ff3d71", "#ffa31a"];

/**
 * PK view for two to four hosts. "connected": the hosts side by side with no score or timer —
 * they can start a match (everyone must agree), invite more hosts (up to four) or leave. A match
 * is 1 vs 1 with two hosts, everyone for themselves with three or four (1st–4th by points), or
 * 2 vs 2 with four; it shows the score bar, timer and top supporters, and after the victory lap
 * the hosts return to "connected" for a rematch.
 */
export function BattleView({
  battle,
  roomId,
  selfId,
  now,
  offset,
  hostAvatar,
  hostBackground,
  opponentMuted,
  mutedByOpponent,
  mutedRooms,
  mutedMe,
  canManage,
  own,
  onProfile,
  onSelectOwn,
  onPoints,
  onTeam,
  reactions = {},
  onGiftOwn,
  onAddHost,
  onMatchSetup,
}: {
  battle: BattleSnapshot;
  roomId: string;
  selfId: string;
  now: number;
  offset: number;
  hostAvatar: string | null;
  /** This room's LIVE background picture (the other sides' come with the snapshot). */
  hostBackground: string | null;
  /** This room's switch: the other hosts are muted here (and this host there). */
  opponentMuted: boolean;
  /** Another host flipped their switch: the rooms do not hear each other either way. */
  mutedByOpponent: boolean;
  /** Hosts this room silenced one by one (no sound between their LIVE and this one). */
  mutedRooms: string[];
  /** Hosts that silenced this room, so they are not heard here either. */
  mutedMe: string[];
  /** Host or LIVE admin of this room. */
  canManage: boolean;
  own: OwnStage;
  onProfile: (id: string) => void;
  /** A tap on someone on this room's side: their profile, or "My seat" for your own tile. */
  onSelectOwn: (id: string) => void;
  /** Tapping a guest's coin count on your own side: who sent them those coins. */
  onPoints: (id: string) => void;
  /** Tapping a row of supporters: the contributors of those hosts (a side, team or column). */
  onTeam: (hosts: string[]) => void;
  /** Emoji reactions showing now: on the other hosts' and their guests' name labels (this
   *  room's guests carry theirs in `own.guests`, this room's host shows in the header). */
  reactions?: ShownReactions;
  /** Tapping a name on your own side: the gift panel for that person (TikTok style). */
  onGiftOwn: (id: string) => void;
  /** Host: invite one more host into the connection (the PK sheet in "add" mode). */
  onAddHost?: (() => void) | undefined;
  /** Host of a 3–4 host connection: the match setup (solo or 2 vs 2 with chosen teams). */
  onMatchSetup?: (() => void) | undefined;
}) {
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const [busy, setBusy] = useState("");
  const [failed, setFailed] = useState("");
  // A running match can be given up (it counts as a loss); the question closes when it ends.
  const running = battle.phase === "countdown" || battle.phase === "active";
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  useEffect(() => {
    if (!running) setConfirmForfeit(false);
  }, [running]);
  const connected = battle.phase === "connected";
  const n = battle.participants.length;
  const multi = n > 2;
  // 2 vs 2 keeps its teams when a host leaves mid-match (2 vs 1, or one team left in the lap).
  const teams = battle.format === "teams" && n >= 2 && (running || battle.phase === "victory_lap");
  const bySeat = [...battle.participants].sort(
    (a, b) =>
      (a.seat ?? 9) - (b.seat ?? 9) ||
      (a.created_at ?? "").localeCompare(b.created_at ?? "") ||
      a.user_id.localeCompare(b.user_id),
  );
  const mineFirst = (a: Side, b: Side) =>
    a.room_id === roomId ? -1 : b.room_id === roomId ? 1 : 0;
  const ownSide = battle.participants.find((x) => x.room_id === roomId);
  const myTeam = ownSide?.team ?? bySeat[0]?.team ?? 1;
  // This room's host sits first (top start, the pink side); in 2 vs 2 their team is the left column.
  const sides: Side[] = teams
    ? (() => {
        const a = bySeat.filter((x) => x.team === myTeam).sort(mineFirst);
        const b = bySeat.filter((x) => x.team !== myTeam);
        return [a[0], b[0], a[1], b[1]].filter((x): x is Side => Boolean(x));
      })()
    : [...bySeat].sort(mineFirst);
  const [left, right] = sides;
  // Hooks stay above the early return below (a PK missing a side for a moment must not change
  // the hook order and crash the room).
  const [soundWish, setSoundWish] = useState<Record<string, boolean>>({});
  if (!left || !right) return null;
  const places = battlePlaces(battle);
  const iAmHost = battle.participants.some((x) => x.user_id === selfId);
  const other = battle.participants.find((x) => x.user_id !== selfId);
  const requestFresh =
    Boolean(battle.match_requested_by) &&
    Boolean(battle.match_requested_at) &&
    Date.parse(battle.match_requested_at ?? "") > now + offset - 60_000;
  const ready = new Set(
    requestFresh ? [...battle.match_ready, battle.match_requested_by ?? ""] : [],
  );
  const meReady = ready.has(selfId);
  const requester = battle.participants.find((x) => x.user_id === battle.match_requested_by);
  const partner = battle.participants.find((x) => x.user_id === battle.match_partner);
  const requestFormat =
    battle.match_format === "teams"
      ? `${t("2 vs 2")}${requester && partner ? ` · ${requester.name} & ${partner.name}` : ""}`
      : multi
        ? t("Everyone for themselves")
        : "";
  const openInvites = battle.invites.filter((i) => Date.parse(i.expires_at) > now + offset);
  const canAdd = Boolean(onAddHost) && n + openInvites.length < PK_MAX_HOSTS;
  const deadline =
    battle.phase === "countdown"
      ? battle.starts_at
      : battle.phase === "victory_lap"
        ? battle.victory_ends_at
        : battle.ends_at;
  const seconds = deadline
    ? Math.max(0, Math.ceil((Date.parse(deadline) - (now + offset)) / 1000))
    : 0;
  const teamTotal = (team: number | null) =>
    battle.participants.filter((x) => x.team === team).reduce((sum, x) => sum + x.score, 0);
  // Two-colour bar: 1 vs 1, or the two team totals in 2 vs 2 (this room's team on the left).
  const leftScore = teams ? teamTotal(myTeam) : left.score;
  const rightScore = teams ? teamTotal(myTeam === 1 ? 2 : 1) : right.score;
  const total = leftScore + rightScore;
  const share = total > 0 ? Math.min(88, Math.max(12, (leftScore / total) * 100)) : 50;
  const lap = battle.phase === "victory_lap";
  const outcome = (side: Side) =>
    !lap
      ? null
      : battle.result === "draw" || !battle.winner_id
        ? "draw"
        : teams
          ? side.team === battle.winning_team
            ? "win"
            : "lose"
          : battle.winner_id === side.user_id
            ? "win"
            : "lose";
  // Pink for this room's side (and team), blue for the other side; 3–4 solo hosts use place colours.
  const tone = (side: Side) =>
    teams ? (side.team === myTeam ? "is-pink" : "is-blue") : side === left ? "is-pink" : "is-blue";

  const notice = pkNotice(battle, now + offset);
  // This room's own result, revealed in the middle for the first seconds of the victory lap
  // (WIN with a horn-blowing face, LOSE with a sobbing one), and a clash at the match start.
  const clock = now + offset;
  const mySide = sides.find((x) => x.room_id === roomId) ?? left;
  const myResult = !lap
    ? null
    : multi && !teams
      ? battle.result === "draw" || !battle.winner_id
        ? "draw"
        : (places.get(mySide.user_id) ?? 1) === 1
          ? "win"
          : "lose"
      : outcome(mySide);
  const lapAge = lap && battle.ends_at ? clock - Date.parse(battle.ends_at) : Infinity;
  const showReveal = Boolean(myResult) && lapAge >= -1000 && lapAge < 6500;
  const showClash =
    battle.phase === "countdown" ||
    (battle.phase === "active" &&
      Boolean(battle.starts_at) &&
      clock - Date.parse(battle.starts_at ?? "") < 2200);
  // The small mic by another host's name closes the sound between this LIVE and theirs, both ways
  // (src/lib/pk-sound.ts); switches reset with every new connection. (mutedByOpponent stays in the
  // API for older clients; muted_me already counts it.)
  void mutedByOpponent;
  const sound = (room: string) =>
    pkSound({ roomId, wish: soundWish, opponentMuted, mutedRooms, mutedMe }, room);
  const silent = (room: string) => sound(room).silent;
  async function toggleSound(room: string) {
    const mute = !sound(room).here;
    setSoundWish((w) => ({ ...w, [room]: mute }));
    try {
      await authenticatedApi("live/interactions", {
        op: "control",
        roomId,
        action: "opponent_mute",
        targetId: room,
        enabled: mute,
      });
      await cache.invalidateQueries({ queryKey: ["community-room", roomId] });
    } catch {
      setFailed(t("Try again"));
    } finally {
      setSoundWish(({ [room]: _done, ...rest }) => rest);
    }
  }
  async function guestMic(id: string, mute: boolean) {
    try {
      await seatAction(roomId, mute ? "mute" : "unmute", { targetId: id });
      await cache.invalidateQueries({ queryKey: ["community-room", roomId] });
    } catch {
      setFailed(t("Try again"));
    }
  }

  async function act(
    action: "match_request" | "match_decline" | "disconnect" | "forfeit",
    extra: Record<string, string> = {},
  ) {
    setBusy(action);
    setFailed("");
    try {
      await authenticatedApi("pk-battles", { action, battleId: battle.id, ...extra });
      refreshPk(cache);
    } catch {
      setFailed(t("Try again"));
    } finally {
      setBusy("");
    }
  }

  // A row of the top three gifters (MVP only once the match is over: the top gifter of a
  // winning side, both on a draw). Tapping it opens those hosts' contributors (ranks 1–10).
  const supporterRow = (
    key: string,
    list: Side["top_supporters"],
    toneClass: string,
    hosts: string[],
    mvp: boolean,
    head?: Side,
  ) => (
    <div key={key} className={toneClass}>
      {head && (
        // 3 hosts for themselves: whose gifters these are, by that host's small picture.
        <span className="kt-battle-sup-host" title={head.name}>
          <Avatar src={head.avatar_url} name={head.name} size={18} />
        </span>
      )}
      {[0, 1, 2].map((rank) => {
        const s = list[rank];
        return s ? (
          <button
            key={rank}
            type="button"
            className={`is-r${rank + 1}`}
            title={`${s.name} · ${s.points.toLocaleString()}`}
            onClick={() => onTeam(hosts)}
          >
            <Avatar src={s.avatar_url} name={s.name} size={26} />
            {rank === 0 && mvp ? <b className="kt-battle-mvp">MVP</b> : <em>{rank + 1}</em>}
          </button>
        ) : (
          <button
            key={rank}
            type="button"
            className={`kt-battle-empty is-r${rank + 1}`}
            aria-label={t("Team contributors")}
            onClick={() => onTeam(hosts)}
          >
            <em>{rank + 1}</em>
          </button>
        );
      })}
    </div>
  );
  const won = (side: Side) => {
    const result = outcome(side);
    return result === "win" || result === "draw";
  };
  // 3 hosts for themselves: one small group per host (three tall columns).
  const groups = multi && !teams && n === 3;
  // Otherwise one row per column, TikTok style (3 balls each): 1 vs 1 one per host, 2 vs 2 one
  // per team, 4 hosts for themselves one per column of the 2×2 grid; a column's hosts merged.
  const supporterRows = () => {
    if (groups)
      return sides.map((side) =>
        supporterRow(side.id, side.top_supporters, "is-solo", [side.user_id], won(side), side),
      );
    const columns = [0, 1].map((c) => sides.filter((_, i) => i % 2 === c));
    return columns
      .filter((col) => col.length > 0)
      .map((col, i) => {
        const list = teamSupporters(col.map((x) => x.top_supporters));
        const top = list[0]?.user_id;
        const mvp = teams
          ? col.some(won)
          : col.some((x) => won(x) && Boolean(top) && x.top_supporters[0]?.user_id === top);
        return supporterRow(
          `col-${i}`,
          list,
          i ? "is-blue" : "is-pink",
          col.map((x) => x.user_id),
          mvp,
        );
      });
  };

  return (
    <div
      className={`kt-battle ${connected ? "is-connected" : ""} ${multi ? `is-multi is-n${n}` : ""} ${teams ? "is-teams" : ""}`}
    >
      {connected ? (
        <div className="kt-battle-linkbar">
          {multi ? (
            <span className="kt-battle-linknames">
              <MatchIcon size={14} />
              <b>{sides.map((x) => x.name).join(" · ")}</b>
            </span>
          ) : (
            <>
              <span>{left.name}</span>
              <i aria-hidden="true">
                <MatchIcon size={16} />
              </i>
              <span>{right.name}</span>
            </>
          )}
        </div>
      ) : multi && !teams ? (
        // Everyone for themselves: one segment per host, as wide as their share of the points.
        <div className="kt-pk-multibar">
          {sides.map((side) => {
            const all = battle.participants.reduce((sum, x) => sum + x.score, 0);
            const place = places.get(side.user_id) ?? 1;
            return (
              <span
                key={side.id}
                style={{
                  flexGrow: all > 0 ? Math.max(0.06, side.score / all) : 1,
                  background: PLACE_COLORS[place - 1],
                }}
              >
                {side.score > 0 ? compactNumber(side.score, locale) : ""}
              </span>
            );
          })}
        </div>
      ) : (
        <div className="kt-battle-bar">
          <span className="kt-battle-pink" style={{ width: `${share}%` }}>
            {pkScore(leftScore)}
          </span>
          <span className="kt-battle-blue">{pkScore(rightScore)}</span>
          {myResult === "win" || myResult === "lose" ? (
            <i className="kt-battle-spark is-emoji" style={{ left: `${share}%` }}>
              <PkEmoji kind={myResult === "win" ? "cool" : "cry"} />
            </i>
          ) : (
            <i className="kt-battle-spark" style={{ left: `${share}%` }} />
          )}
        </div>
      )}
      <div className="kt-battle-videos" data-n={n}>
        {sides.map((side) => {
          const result = outcome(side);
          // 1 vs 1 and 2 vs 2: the corner pill turns into WIN ×streak / LOSE / DRAW in the lap.
          const corner = multi && !teams ? null : result;
          const mine = side.room_id === roomId;
          const place = places.get(side.user_id) ?? 1;
          return (
            <div
              key={side.room_id}
              className={`kt-battle-side ${tone(side)}`}
              data-opponent={mine ? undefined : side.user_id}
            >
              <span
                className={`kt-battle-wins ${corner ? `is-${corner}` : ""}`}
                title={`${side.name} · ${side.wins.toLocaleString()} ${t("Win")}`}
              >
                {corner === "lose" ? (
                  <b>LOSE</b>
                ) : corner === "draw" ? (
                  <b>DRAW</b>
                ) : (
                  <>
                    <b>WIN</b> ×{side.streak.toLocaleString()}
                  </>
                )}
              </span>
              <LiveStage
                roomId={side.room_id}
                host={{
                  id: side.user_id,
                  name: side.name,
                  avatar: mine ? hostAvatar : side.avatar_url,
                  background: mine ? hostBackground : side.background_url,
                  react: mine ? undefined : reactions[side.user_id],
                }}
                guests={
                  mine
                    ? own.guests
                    : side.guests.map((g) => ({
                        id: g.user_id,
                        name: g.name,
                        avatar: g.avatar_url,
                        muted: g.host_muted,
                        coins: g.coins ?? 0,
                        react: reactions[g.user_id],
                      }))
                }
                selfId={selfId}
                publishing={mine ? own.publishing : side.user_id === selfId}
                startCamera={mine ? own.startCamera : false}
                hostMuted={mine ? own.hostMuted : false}
                silent={silent(side.room_id)}
                away={own.away}
                compact
                labelHost={!mine || multi}
                hostSound={
                  mine
                    ? undefined
                    : {
                        muted: silent(side.room_id),
                        onToggle:
                          canManage && sound(side.room_id).canToggle
                            ? () => void toggleSound(side.room_id)
                            : undefined,
                      }
                }
                onSelect={mine ? onSelectOwn : onProfile}
                onGift={mine ? onGiftOwn : undefined}
                onPoints={mine ? onPoints : undefined}
                onGuestMic={mine && canManage ? (id, mute) => void guestMic(id, mute) : undefined}
              />
              {/* Your side is a like area; another host's side opens their profile (onStageTap). */}
              {multi && !connected && (
                // 3–4 hosts: each side's own place and points, in the place (or team) colour.
                <span className={`kt-pk-place ${teams ? tone(side) : ""}`}>
                  {!teams && (
                    <b style={{ background: PLACE_COLORS[place - 1] }}>{t(placeLabel(place))}</b>
                  )}
                  {compactNumber(side.score, locale)}
                </span>
              )}
              {running && side.user_id === selfId && (
                <button
                  type="button"
                  className="kt-battle-forfeit"
                  title={t(multi ? "Leave PK" : "Give up the match")}
                  aria-label={t(multi ? "Leave PK" : "Give up the match")}
                  disabled={Boolean(busy)}
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmForfeit(true);
                  }}
                >
                  {multi ? <LogOut size={14} /> : <Flag size={14} />}
                </button>
              )}
              {lap && side.user_id === selfId && (
                // After the match the host can go back to their own LIVE at once (TikTok's
                // "Leave"), instead of waiting for the victory lap or ending the LIVE.
                <button
                  type="button"
                  className="kt-battle-forfeit is-leave"
                  title={t("Leave PK · back to my LIVE")}
                  disabled={Boolean(busy)}
                  onClick={(e) => {
                    e.stopPropagation();
                    void act("disconnect");
                  }}
                >
                  {busy === "disconnect" ? (
                    <LoaderCircle className="spinner" size={14} />
                  ) : (
                    <LogOut size={14} />
                  )}
                  {t("Leave PK")}
                </button>
              )}
              {result &&
                (multi && !teams ? (
                  <span
                    className={`kt-battle-result kt-pk-final ${place === 1 && result !== "draw" ? "is-win" : ""}`}
                    style={{ color: PLACE_COLORS[place - 1] }}
                  >
                    {place === 1 && <Crown size={14} />} {t(placeLabel(place))}
                  </span>
                ) : null)}
            </div>
          );
        })}
        {!connected && (
          <div className="kt-battle-timer">
            <Swords size={14} />
            {battle.phase === "countdown" ? (
              <span>
                {t("Starting")} {seconds}
              </span>
            ) : (
              <span>
                {lap ? `${t("Victory lap")} ` : ""}
                {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
              </span>
            )}
          </div>
        )}
        {confirmForfeit && running && (
          <div className="kt-battle-confirm" onClick={(e) => e.stopPropagation()}>
            <p>
              {t(
                multi
                  ? "Leave the match? You finish last and the others keep playing."
                  : "Give up? It counts as a loss and the other host wins.",
              )}
            </p>
            <div>
              <button
                type="button"
                className="is-quiet"
                disabled={Boolean(busy)}
                onClick={() => setConfirmForfeit(false)}
              >
                {t("Keep playing")}
              </button>
              <button
                type="button"
                className="is-danger"
                disabled={Boolean(busy)}
                onClick={() => {
                  setConfirmForfeit(false);
                  void act("forfeit");
                }}
              >
                {busy === "forfeit" ? (
                  <LoaderCircle className="spinner" size={14} />
                ) : multi ? (
                  <LogOut size={14} />
                ) : (
                  <Flag size={14} />
                )}
                {t(multi ? "Leave PK" : "Give up")}
              </button>
            </div>
          </div>
        )}
        {failed && !connected && <span className="kt-battle-failed is-floating">{failed}</span>}
        {showClash && (
          <div className="kt-pk-clash" key={`clash-${battle.id}`} aria-hidden="true">
            <span className="kt-pk-clash-flash" />
            <PkEmoji kind="clash" glove="#ff3d6e" className="kt-clash-l" />
            <PkEmoji kind="clash" glove="#2fb4ff" className="kt-clash-r" mirror />
          </div>
        )}
        {battle.phase === "countdown" && seconds > 0 && (
          <span key={seconds} className="kt-battle-count">
            {seconds}
          </span>
        )}
        {showReveal && myResult && (
          <div className={`kt-pk-reveal is-${myResult}`} key={`reveal-${battle.id}`} role="status">
            {myResult === "win" && <WinBuzz />}
            <span className="kt-pk-reveal-beam" aria-hidden="true" />
            <b className="kt-pk-reveal-word">
              {t(myResult === "win" ? "WIN" : myResult === "lose" ? "LOSE" : "DRAW")}
            </b>
            <PkEmoji kind={myResult === "win" ? "win" : myResult === "lose" ? "cry" : "cool"} />
          </div>
        )}
      </div>
      {connected ? (
        iAmHost && (
          <div className="kt-battle-host" onClick={(e) => e.stopPropagation()}>
            {requestFresh && !meReady ? (
              // A match request: who asks, then the answer (three or four hosts answer in the
              // match request pop-up with teams, Accept and Change, so only the line shows).
              <div className="kt-pk-req" role="status">
                <Avatar
                  src={requester?.avatar_url ?? null}
                  name={requester?.name ?? null}
                  size={30}
                />
                <span className="kt-pk-req-text">
                  <b>{requester?.name}</b>
                  <small>
                    {t("wants to start a match")}
                    {requestFormat ? ` · ${requestFormat}` : ""}
                  </small>
                </span>
                {!multi && (
                  <>
                    <button
                      type="button"
                      className="is-quiet is-icon"
                      disabled={Boolean(busy)}
                      title={t("Not now")}
                      aria-label={t("Not now")}
                      onClick={() => void act("match_decline")}
                    >
                      <X size={17} />
                    </button>
                    <button
                      type="button"
                      className="is-go"
                      disabled={Boolean(busy)}
                      onClick={() => void act("match_request")}
                    >
                      {busy === "match_request" ? (
                        <LoaderCircle className="spinner" size={15} />
                      ) : (
                        <MatchIcon size={16} />
                      )}
                      {t("Start match")}
                    </button>
                  </>
                )}
              </div>
            ) : requestFresh && meReady ? (
              <div className="kt-pk-req is-wait" role="status">
                <LoaderCircle className="spinner" size={16} />
                <span className="kt-pk-req-text">
                  <small>
                    {multi
                      ? `${t("Waiting for the other hosts")} · ${ready.size}/${n}`
                      : `${t("Waiting for")} ${other?.name}…`}
                  </small>
                </span>
                {multi && (
                  <span className="kt-pk-ready">
                    {sides.map((x) => (
                      <i key={x.user_id} className={ready.has(x.user_id) ? "is-ok" : ""}>
                        <Avatar src={x.avatar_url} name={x.name} size={22} />
                      </i>
                    ))}
                  </span>
                )}
                {multi && onMatchSetup && (
                  <button
                    type="button"
                    className="is-quiet is-icon"
                    disabled={Boolean(busy)}
                    title={t("Change")}
                    aria-label={t("Change")}
                    onClick={onMatchSetup}
                  >
                    <ArrowLeftRight size={15} />
                  </button>
                )}
                <button
                  type="button"
                  className="is-quiet"
                  disabled={Boolean(busy)}
                  onClick={() => void act("match_decline")}
                >
                  {t("Cancel")}
                </button>
              </div>
            ) : (
              <div className="kt-pk-ctl">
                <button
                  type="button"
                  className="is-go"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    multi && onMatchSetup ? onMatchSetup() : void act("match_request")
                  }
                >
                  <MatchIcon size={17} />
                  <span>{t(battle.result ? "Rematch" : "Start match")}</span>
                </button>
                {canAdd && (
                  <button
                    type="button"
                    className="is-quiet is-add"
                    disabled={Boolean(busy)}
                    title={t("Add host")}
                    onClick={onAddHost}
                  >
                    <UserPlus size={16} />
                    <span>
                      {openInvites.length > 0 ? `${n + openInvites.length}/4` : t("Add host")}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className="is-quiet is-leave"
                  disabled={Boolean(busy)}
                  title={t("Leave PK · back to my LIVE")}
                  aria-label={t("Leave PK")}
                  onClick={() => void act("disconnect")}
                >
                  {busy === "disconnect" ? (
                    <LoaderCircle className="spinner" size={16} />
                  ) : (
                    <LogOut size={16} />
                  )}
                  <span>{t("Leave")}</span>
                </button>
              </div>
            )}
            {failed && <span className="kt-battle-failed">{failed}</span>}
          </div>
        )
      ) : notice?.kind === "boost-intro" ? (
        <div className="kt-pk-strip is-boost" role="status">
          <span className="kt-pk-strip-run">
            {t("Send the first gift within 30s · the host unlocks ×3 points")}
          </span>
        </div>
      ) : notice?.kind === "mid-intro" ? (
        <div className="kt-pk-strip is-boost is-mid" role="status">
          <span className="kt-pk-strip-run">
            {notice.multiplier
              ? t("Boost time! Every gift counts ×{n} points for 30s").replace(
                  "{n}",
                  String(notice.multiplier),
                )
              : t("Boost time!")}
          </span>
        </div>
      ) : notice?.kind === "result" ? (
        <button
          type="button"
          className="kt-pk-strip is-result"
          disabled={!notice.mvp}
          onClick={() => notice.mvp && onProfile(notice.mvp.user_id)}
        >
          {notice.mvp && (
            <span className="kt-pk-strip-mvp">
              <Avatar src={notice.mvp.avatar_url} name={notice.mvp.name} size={30} />
              <b>MVP</b>
            </span>
          )}
          <span className="kt-pk-strip-text">
            {notice.names
              ? t("{name} won the match").replace("{name}", notice.names)
              : t("The match ended in a draw")}
            {notice.mvp && <em> · MVP {notice.mvp.name}</em>}
          </span>
          {notice.mvp && <ChevronRight size={16} />}
        </button>
      ) : (
        <div className={`kt-battle-supporters ${groups ? `is-groups is-g${n}` : ""}`}>
          {groups ? <div className="kt-battle-groups">{supporterRows()}</div> : supporterRows()}
          {notice?.kind === "boost" && (
            <span className="kt-pk-boost" role="status">
              <b>{t("First gift ×3 points")}</b>
              <i aria-hidden="true" />
              <span>{notice.seconds}s</span>
            </span>
          )}
          {notice?.kind === "mid-soon" && (
            <span className="kt-pk-boost is-soon" role="status">
              <b>{t("Boost in {n}s").replace("{n}", String(notice.seconds))}</b>
            </span>
          )}
          {notice?.kind === "mid" && (
            <span className="kt-pk-boost is-mid" role="status">
              <b>
                {notice.multiplier
                  ? t("×{n} points").replace("{n}", String(notice.multiplier))
                  : t("Boost time!")}
              </b>
              <i aria-hidden="true" />
              <span>{notice.seconds}s</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * TikTok's round Combo button in the corner of the LIVE after a cheap gift: each tap sends one
 * more, its ring counts COMBO_MS down, and it goes away by itself when the taps stop.
 */
/** A short double buzz on the phone when this room's side wins (once, as the result shows). */
function WinBuzz() {
  useEffect(() => {
    haptic("success");
  }, []);
  return null;
}

function GiftComboButton({ combo, onTap }: { combo: GiftCombo; onTap: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      className="kt-room-combo"
      data-no-swipe
      aria-label={`${t("Combo")} ${combo.gift.name} ×${combo.count}`}
      onClick={(e) => {
        e.stopPropagation();
        onTap();
      }}
    >
      <svg key={combo.at} viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="29" />
        <circle
          className="kt-gift-combo-ring"
          cx="32"
          cy="32"
          r="29"
          pathLength="100"
          style={{ animationDuration: `${COMBO_MS}ms` }}
        />
      </svg>
      <span key={`a${combo.at}`} className="kt-room-combo-art">
        <GiftArt artKey={combo.gift.art_key} rarity={combo.gift.rarity} />
      </span>
      <b key={`n${combo.at}`} dir="ltr">
        <i>x</i>
        {combo.count}
      </b>
    </button>
  );
}

const QUANTITIES = [1, 10, 99];
type CatalogGift = z.infer<typeof catalogSchema>["gifts"][number];
/** A combo that left the gift drawer: the round button in the LIVE keeps sending this gift. */
export type GiftCombo = {
  gift: CatalogGift;
  quantity: number;
  recipient: string;
  roomId: string;
  count: number;
  at: number;
};
/**
 * Sends one gift tap. A busy moment (a PK's last seconds) or a dropped network is tried again
 * with the same key, so the gift is sent once and only once; refusals (no coins, match over)
 * are not.
 */
function postGift(body: {
  giftId: string;
  roomId: string;
  recipientId: string;
  quantity: number;
  idempotencyKey: string;
}) {
  const send = (attempt: number): Promise<unknown> =>
    authenticatedApi("gifts/send", body).catch((e: unknown) => {
      const passing =
        e instanceof Error && (e.message === BUSY_MESSAGE || e.message === OFFLINE_MESSAGE);
      if (attempt >= 2 || !passing) throw e;
      return new Promise((done) => setTimeout(done, attempt ? 1500 : 600)).then(() =>
        send(attempt + 1),
      );
    });
  return send(0);
}
/**
 * After gift answers the wallet, history, profile, room and PK are refreshed once, 600ms after
 * the last answer (at most every 2.5s during a long combo), never once per tap: a fast combo
 * used to fire five heavy reads per gift, which slowed the phone and the server the gifts go to.
 */
let giftSettle: ReturnType<typeof setTimeout> | undefined;
let giftSettleFirst = 0;
const giftSettleDone: Array<() => void> = [];
let giftSettleRefresh: (() => void) | null = null;
function afterGifts(
  cache: { invalidateQueries: (f: { queryKey: QueryKey }) => Promise<void> },
  opts: { done?: () => void; refresh?: () => void } = {},
) {
  if (opts.done) giftSettleDone.push(opts.done);
  if (opts.refresh) giftSettleRefresh = opts.refresh;
  const now = Date.now();
  if (!giftSettle) giftSettleFirst = now;
  clearTimeout(giftSettle);
  giftSettle = setTimeout(
    () => {
      giftSettle = undefined;
      const done = giftSettleDone.splice(0);
      const refresh = giftSettleRefresh;
      giftSettleRefresh = null;
      refresh?.();
      void cache
        .invalidateQueries({ queryKey: ["community-wallet"] })
        .finally(() => done.forEach((d) => d()));
      void cache.invalidateQueries({ queryKey: ["community-history"] });
      void cache.invalidateQueries({ queryKey: ["community-directory"] });
    },
    Math.max(0, Math.min(600, giftSettleFirst + 2500 - now)),
  );
}
/** How long the Combo button waits for the next tap (its ring counts this down). */
export const COMBO_MS = 3000;
/** Gifts from this price up (and video gifts) are sent once per Send, with no Combo button. */
export const COMBO_MAX_COINS = 1000;

/**
 * Gift drawer, as on TikTok: tapping a gift selects it and gives it a Send button; Send sends
 * it at once (shown in the room before the server answers). Cheaper gifts then turn Send into
 * a round Combo button whose ring counts down: each tap sends one more and restarts the ring.
 * When the ring runs out (or after an expensive gift) the drawer closes.
 */
export function GiftPanel({
  roomId,
  host,
  hostName,
  hostAvatar,
  hosts,
  initialRecipient,
  onSent,
  onTap,
  onFail,
  onClose,
  onCombo,
  me,
  onLevel,
  onRules,
}: {
  roomId: string;
  host: string;
  hostName: string;
  /** The host's picture, for the chip when nobody else is on the stage. */
  hostAvatar?: string | null;
  hosts: {
    user_id: string;
    room_id: string;
    name: string;
    avatar?: string | null;
    /** Coins they have received in this LIVE (shown in the "send to" grid). */
    coins?: number;
  }[];
  /** Preselected person (tapping a guest's tile opens the panel for them). */
  initialRecipient?: string | undefined;
  onSent: () => void;
  /** Shows the gift in the room at once, before the server has answered. */
  onTap?: (g: {
    name: string;
    art: string;
    type: string;
    quantity: number;
    /** Coins of this tap and who gets them (PK points show at once). */
    coins: number;
    recipient: string;
  }) => void;
  /** A tap the server refused (its room copy will never arrive), with the reason. */
  onFail?: (art: string, message: string) => void;
  /** Called a moment after the last gift of a combo, so the panel gets out of the way. */
  onClose?: () => void;
  /**
   * TikTok style: a cheap gift's Send hands its combo to the LIVE (a round button in the
   * corner keeps sending), so the drawer closes at once. Without it, the combo stays here.
   */
  onCombo?: (combo: GiftCombo) => void;
  /** Your gifter level and coins sent, for TikTok's level line at the top of the drawer. */
  me?: GifterMe;
  /** Opens the gifter level programme (a sibling sheet, never nested in this drawer). */
  onLevel?: () => void;
  onRules?: () => void;
}) {
  const { t, locale } = useI18n();
  const play = usePlayApp();
  const cache = useQueryClient();
  const { data } = useQuery({
    queryKey: ["community-catalog"],
    queryFn: async () => catalogSchema.parse(await authenticatedApi("gifts")),
  });
  const { data: wallet } = useQuery({
    queryKey: ["community-wallet"],
    queryFn: async () =>
      z
        .object({
          wallet: z.object({ balance: z.number(), unlimited: z.boolean().default(false) }),
        })
        .parse(await authenticatedApi("wallet")),
  });
  const [selected, setSelected] = useState("");
  // Default to the host, or to the first guest when the host is the one sending.
  const [recipient, setRecipient] = useState(() =>
    initialRecipient && hosts.some((h) => h.user_id === initialRecipient)
      ? initialRecipient
      : hosts.length && !hosts.some((h) => h.user_id === host)
        ? (hosts[0]?.user_id ?? host)
        : host,
  );
  const [picking, setPicking] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const [combo, setCombo] = useState<{ gift: string; count: number; at: number } | null>(null);
  // Coins of taps still on their way to the server, so fast taps cannot overspend the balance.
  const [spent, setSpent] = useState(0);
  const inFlight = useRef(0);
  const gift = data?.gifts.find((g) => g.id === selected);
  const target = hosts.find((h) => h.user_id === recipient);
  const balance = wallet?.wallet.balance ?? 0;
  const unlimited = wallet?.wallet.unlimited ?? false;
  const recipients: typeof hosts = hosts.length
    ? hosts
    : [{ user_id: host, room_id: roomId, name: hostName, avatar: hostAvatar ?? null }];
  const chosen = recipients.find((h) => h.user_id === recipient);
  // When you stop tapping Send for a moment (and every tap has gone through), the combo ends and
  // the panel closes itself.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const comboable = (g: { coin_cost: number; art_key: string }) =>
    g.coin_cost < COMBO_MAX_COINS && !videoGift(g.art_key);
  const comboGift = data?.gifts.find((g) => g.id === combo?.gift);
  const comboOn = Boolean(comboGift && comboable(comboGift));
  useEffect(() => {
    if (!combo) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (inFlight.current > 0) {
        timer = setTimeout(tick, 250);
        return;
      }
      setCombo(null);
      closeRef.current?.();
    };
    // The Combo button waits for another tap; an expensive gift closes the drawer at once.
    timer = setTimeout(tick, comboOn ? COMBO_MS : 700);
    return () => clearTimeout(timer);
  }, [combo, comboOn]);

  /**
   * One tap on a gift sends it: the tap is counted and shown in the room at once and sent in
   * the background, so there is no waiting between taps.
   */
  function sendGift(gift: CatalogGift) {
    const price = gift.coin_cost * quantity;
    // Before the balance has loaded the server decides, so the first tap is never refused here.
    if (wallet && !unlimited && balance - spent < price) {
      setError("Not enough coins");
      return;
    }
    setError("");
    haptic("send");
    const sent = { id: gift.id, quantity, price };
    onTap?.({
      name: gift.name,
      art: gift.art_key,
      type: gift.animation_type,
      quantity,
      coins: price,
      recipient,
    });
    const toRoom = target?.room_id ?? roomId;
    const handOff = Boolean(onCombo && comboable(gift));
    if (!handOff)
      setCombo((c) =>
        c && c.gift === sent.id
          ? { gift: sent.id, count: c.count + sent.quantity, at: Date.now() }
          : { gift: sent.id, count: sent.quantity, at: Date.now() },
      );
    setSpent((x) => x + sent.price);
    inFlight.current += 1;
    postGift({
      giftId: sent.id,
      roomId: toRoom,
      recipientId: recipient,
      quantity: sent.quantity,
      idempotencyKey: crypto.randomUUID(),
    })
      .then(() => afterGifts(cache, { refresh: onSent }))
      .catch((e: unknown) => {
        // Keep the panel open and say why; this tap is taken off the combo.
        const message = e instanceof Error ? e.message : "Try again";
        onFail?.(gift.art_key, message);
        setError(message);
        setCombo(null);
      })
      .finally(() => {
        inFlight.current -= 1;
        afterGifts(cache, { done: () => setSpent((x) => x - sent.price) });
      });
    // The drawer gets out of the way; the round Combo button in the LIVE takes over.
    if (handOff)
      onCombo?.({ gift, quantity, recipient, roomId: toRoom, count: quantity, at: Date.now() });
  }

  return (
    <div className="kt-gift-panel">
      {me && onLevel && <GiftLevelStrip me={me} onOpen={onLevel} onRules={onRules} />}
      {/* TikTok style: one chip with the person the gift goes to (the host unless you
          picked someone); ⇄ opens everyone on the stage to choose from. */}
      <div className="kt-gift-to">
        <button
          type="button"
          className="kt-gift-to-chip"
          aria-label={`${t("Send to")} ${chosen?.name ?? hostName}`}
          aria-expanded={recipients.length > 1 ? picking : undefined}
          disabled={recipients.length < 2}
          onClick={() => setPicking((v) => !v)}
        >
          <Avatar src={chosen?.avatar ?? null} name={chosen?.name ?? hostName} size={24} />
          <span>{chosen?.name ?? hostName}</span>
          {recipients.length > 1 && <ArrowLeftRight size={15} strokeWidth={2.4} />}
        </button>
      </div>
      {picking && (
        <div className="kt-gift-who" data-vaul-no-drag role="radiogroup" aria-label={t("Send to")}>
          {recipients.map((h) => (
            <button
              key={h.user_id}
              type="button"
              role="radio"
              aria-checked={recipient === h.user_id}
              className={recipient === h.user_id ? "is-active" : ""}
              onClick={() => {
                setRecipient(h.user_id);
                setPicking(false);
              }}
            >
              <Avatar src={h.avatar ?? null} name={h.name} size={46} />
              <span>{h.name}</span>
              {h.coins !== undefined && (
                <small>
                  <Coins size={11} strokeWidth={2.6} />
                  {compactNumber(h.coins, locale)}
                </small>
              )}
            </button>
          ))}
        </div>
      )}
      {/* Scrolling the gifts never drags the drawer (it used to wobble under the finger). */}
      <div className="kt-gift-grid" data-vaul-no-drag>
        {!data && <p className="kt-muted kt-center">{t("Loading…")}</p>}
        {data?.gifts.map((g) => {
          const active = selected === g.id;
          return (
            <div
              key={g.id}
              className={`kt-gift-item rarity-${g.rarity} ${active ? "is-active" : ""}`}
            >
              <button
                type="button"
                className="kt-gift-pick"
                aria-pressed={active}
                aria-label={g.name}
                onClick={(e) => {
                  if (selected !== g.id) {
                    setSelected(g.id);
                    setError("");
                    // Keep the chosen gift (and its Send button) fully in view.
                    const item = e.currentTarget.parentElement;
                    requestAnimationFrame(() =>
                      item?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }),
                    );
                  }
                }}
              >
                <GiftArt artKey={g.art_key} rarity={g.rarity} animate={active} />
                {/* TikTok: a chosen gift shows its price above Send instead of its name. */}
                {!active && <span>{g.name}</span>}
                <small>
                  <Coins size={11} /> {g.coin_cost.toLocaleString()}
                </small>
              </button>
              {active &&
                (combo?.gift === g.id && comboable(g) ? (
                  <button
                    type="button"
                    className="kt-gift-combo-btn"
                    aria-label={`${t("Combo")} ${g.name} ×${combo.count}`}
                    onClick={() => sendGift(g)}
                  >
                    <svg key={combo.at} viewBox="0 0 64 64" aria-hidden="true">
                      <circle cx="32" cy="32" r="29" />
                      <circle
                        className="kt-gift-combo-ring"
                        cx="32"
                        cy="32"
                        r="29"
                        pathLength="100"
                        style={{ animationDuration: `${COMBO_MS}ms` }}
                      />
                    </svg>
                    <small>{t("Combo")}</small>
                    <b key={`n${combo.at}`} dir="ltr">
                      ×{combo.count}
                    </b>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="kt-gift-send"
                    aria-label={`${t("Send")} ${g.name}`}
                    onClick={() => sendGift(g)}
                  >
                    {t("Send")}
                  </button>
                ))}
            </div>
          );
        })}
      </div>
      <div className="kt-gift-foot">
        <span className="kt-gift-balance">
          <Coins size={16} />
          {unlimited ? "∞" : compactNumber(Math.max(0, balance - spent), locale)}
        </span>
        {!play && (
          <Link to="/wallet" className="kt-gift-recharge">
            {t("Recharge")} <ChevronRight size={14} />
          </Link>
        )}
        <div className="kt-gift-qty" role="radiogroup" aria-label={t("Quantity")}>
          {QUANTITIES.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={quantity === n}
              className={quantity === n ? "is-active" : ""}
              onClick={() => setQuantity(n)}
            >
              ×{n}
            </button>
          ))}
        </div>
      </div>
      {error && (
        <p className="kt-error" role="alert">
          {t(error)}
          {error === "Not enough coins" && !play && (
            <>
              {" · "}
              <Link to="/wallet">{t("Recharge")}</Link>
            </>
          )}
        </p>
      )}
    </div>
  );
}
const rankingSchema = z.object({
  viewers: z.array(
    z.object({
      user_id: z.string(),
      name: z.string().nullable(),
      username: z.string().nullable(),
      avatar_url: z.string().nullable(),
      level: z.number().nullable(),
      coins: z.coerce.number(),
      likes: z.coerce.number().default(0),
      watch_seconds: z.coerce.number().default(0),
    }),
  ),
});
/** Watch time as "45s", "12m" or "1h 5m". */
function watchLabel(seconds: number) {
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))}s`;
  const m = Math.floor(seconds / 60);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}
/** What a viewer's rank stands on: coins sent, else likes, else time watched (TikTok order). */
function rankValue(v: { coins: number; likes: number; watch_seconds: number }, locale: string) {
  if (v.coins > 0)
    return (
      <>
        <Coins size={13} /> {compactNumber(v.coins, locale)}
      </>
    );
  if (v.likes > 0)
    return (
      <>
        <Heart size={12} fill="currentColor" /> {compactNumber(v.likes, locale)}
      </>
    );
  return (
    <>
      <Clock size={12} /> {watchLabel(v.watch_seconds)}
    </>
  );
}
/**
 * Viewers still watching, ranked by the coins they sent in this LIVE, then their likes, then
 * how long they watched (top 100); the top three get No. 1–3 tags.
 */
function ViewerList({
  roomId,
  selfId,
  onSelect,
}: {
  roomId: string;
  selfId: string;
  onSelect: (id: string) => void;
}) {
  const { t, locale } = useI18n();
  const { data, isPending } = useQuery({
    queryKey: ["community-room", roomId, "ranking"],
    queryFn: async () =>
      rankingSchema.parse(
        await authenticatedApi("live/interactions", { op: "viewer_ranking", roomId }),
      ),
    refetchInterval: 15000,
  });
  const me = data?.viewers.findIndex((v) => v.user_id === selfId) ?? -1;
  return (
    <div className="kt-rank-list">
      {isPending && <p className="kt-muted kt-center">{t("Loading…")}</p>}
      {data?.viewers.map((v, i) => {
        const top = i < 3 && (v.coins > 0 || v.likes > 0) ? i + 1 : 0;
        return (
          <button
            key={v.user_id}
            type="button"
            className={`kt-rank-row ${v.user_id === selfId ? "is-me" : ""}`}
            onClick={() => onSelect(v.user_id)}
          >
            <span className={`kt-rank-no ${top ? `is-${top}` : ""}`}>{i + 1}</span>
            <Avatar src={v.avatar_url} name={v.name || v.username} size={40} />
            <span className="kt-rank-who">
              <strong>
                <DisplayName name={v.name || v.username || ""} />
                <VerifiedTick id={v.user_id} size={13} />
              </strong>
              <span className="kt-rank-tags">
                <LevelBadge level={v.level} userId={v.user_id} />
                {top > 0 && <em className={`kt-rank-tag is-${top}`}>No. {top}</em>}
              </span>
            </span>
            <span className="kt-rank-coins">{rankValue(v, locale)}</span>
          </button>
        );
      })}
      {data?.viewers.length === 0 && <p className="kt-muted kt-center">{t("No results")}</p>}
      {data && me < 0 && (
        <p className="kt-rank-hint">{t("Send a gift to appear in the ranking.")}</p>
      )}
    </div>
  );
}

const giftersSchema = z.object({
  gifters: z.array(
    z.object({
      user_id: z.string(),
      name: z.string().nullable(),
      username: z.string().nullable(),
      avatar_url: z.string().nullable(),
      level: z.number().nullable(),
      coins: z.coerce.number(),
      gifts: z.coerce.number(),
    }),
  ),
});
const supportersSchema = z.object({
  supporters: z.array(
    z.object({
      user_id: z.string(),
      name: z.string().nullable(),
      username: z.string().nullable(),
      avatar_url: z.string().nullable(),
      level: z.number().nullable(),
      points: z.coerce.number(),
      gifts: z.coerce.number(),
    }),
  ),
});

/**
 * PK contributors, TikTok style: a "Team" tab (everyone who scored for these hosts in this
 * match, ranks 1–10, merged across a column's or team's hosts) and one tab per person: with
 * one host, the host and their mic guests (who sent them coins in their LIVE); with two hosts,
 * each host's own match contributors. Ranks are pink on this room's side, blue on the other.
 */
export function TeamContributors({
  battle,
  hosts,
  roomId,
  ownGuests,
  selfId,
  onSelect,
}: {
  battle: BattleSnapshot;
  hosts: string[];
  roomId: string;
  ownGuests: StageMember[];
  selfId: string;
  onSelect: (id: string) => void;
}) {
  const { t, locale } = useI18n();
  const [tab, setTab] = useState("team");
  const sides = hosts
    .map((id) => battle.participants.find((x) => x.user_id === id))
    .filter((x): x is BattleSnapshot["participants"][number] => Boolean(x));
  const host = sides[0];
  if (!host) return null;
  const single = sides.length === 1;
  const people = single
    ? [
        { id: host.user_id, name: host.name },
        ...(host.room_id === roomId
          ? ownGuests.map((g) => ({ id: g.id, name: g.name }))
          : host.guests.map((g) => ({ id: g.user_id, name: g.name }))),
      ]
    : sides.map((x) => ({ id: x.user_id, name: x.name }));
  const current = tab === "team" || people.some((x) => x.id === tab) ? tab : "team";
  const tone = sides.some((x) => x.room_id === roomId) ? "is-pink" : "is-blue";
  const picked = sides.find((x) => x.user_id === current);
  // With one host only the Team tab counts match points; per-host tabs of a column do too.
  const battleTab = current === "team" || !single;
  const points =
    current === "team" ? sides.reduce((sum, x) => sum + x.score, 0) : (picked?.score ?? 0);
  return (
    <div className={`kt-team-contrib ${tone}`}>
      <div className="kt-team-tabs" role="tablist">
        {[{ id: "team", name: t("Team") }, ...people].map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={current === x.id}
            className={current === x.id ? "is-active" : ""}
            onClick={() => setTab(x.id)}
          >
            <DisplayName name={x.name} />
          </button>
        ))}
      </div>
      {battleTab && (
        <p className="kt-team-points">
          {t("Current points")}: <b>{compactNumber(points, locale)}</b>
        </p>
      )}
      <GifterList
        key={current}
        roomId={(picked ?? host).room_id}
        userId={current === "team" ? host.user_id : current}
        battleId={battleTab ? battle.id : undefined}
        battleUsers={current === "team" ? sides.map((x) => x.user_id) : undefined}
        tone={tone}
        selfId={selfId}
        onSelect={onSelect}
      />
    </div>
  );
}

/** Everyone who sent coins to one person on the stage in this LIVE, most first, with totals. */
function GifterList({
  roomId,
  userId,
  selfId,
  onSelect,
  battleId,
  battleUsers,
  tone,
}: {
  roomId: string;
  userId: string;
  selfId: string;
  onSelect: (id: string) => void;
  /** List a PK side's contributors by match points (top 10) instead of this LIVE's coins. */
  battleId?: string | undefined;
  /** With battleId: merge these hosts' contributors (a team or a column of the 2×2 grid). */
  battleUsers?: string[] | undefined;
  /** PK side colour for the rank numbers. */
  tone?: string | undefined;
}) {
  const { t, locale } = useI18n();
  const users = battleUsers?.length ? battleUsers : [userId];
  const { data, isPending, isError } = useQuery({
    queryKey: ["community-room", roomId, "gifters", users.join(), battleId ?? ""],
    queryFn: async () =>
      battleId
        ? {
            gifters: teamSupporters(
              (
                await Promise.all(
                  users.map(
                    async (id) =>
                      supportersSchema.parse(
                        await authenticatedApi("live/interactions", {
                          op: "battle_supporters",
                          battleId,
                          userId: id,
                        }),
                      ).supporters,
                  ),
                )
              ).map((list) => list.map((x) => ({ ...x, name: x.name ?? x.username ?? "" }))),
              10,
            ).map(({ points, ...x }) => ({ ...x, coins: points })),
          }
        : giftersSchema.parse(
            await authenticatedApi("live/interactions", {
              op: "recipient_gifters",
              roomId,
              userId,
            }),
          ),
    refetchInterval: battleId ? 5000 : 10000,
  });
  const total = data?.gifters.reduce((sum, g) => sum + g.coins, 0) ?? 0;
  return (
    <div className={`kt-rank-list ${battleId ? `is-pk ${tone ?? ""}` : ""}`}>
      {isPending && <p className="kt-muted kt-center">{t("Loading…")}</p>}
      {isError && <p className="kt-muted kt-center">{t("Try again")}</p>}
      {!battleId && data && data.gifters.length > 0 && (
        <p className="kt-gifters-total">
          <Coins size={14} /> {compactNumber(total, locale)} · {data.gifters.length} {t("gifters")}
        </p>
      )}
      {data?.gifters.map((g, i) => {
        const top = i < 3 ? i + 1 : 0;
        return (
          <button
            key={g.user_id}
            type="button"
            className={`kt-rank-row ${g.user_id === selfId ? "is-me" : ""}`}
            onClick={() => onSelect(g.user_id)}
          >
            <span className={`kt-rank-no ${top ? `is-${top}` : ""}`}>{i + 1}</span>
            <Avatar src={g.avatar_url} name={g.name || g.username} size={40} />
            <span className="kt-rank-who">
              <strong>
                <DisplayName name={g.name || g.username || ""} />
                <VerifiedTick id={g.user_id} size={13} />
              </strong>
              <span className="kt-rank-tags">
                <LevelBadge level={g.level} userId={g.user_id} />
                {g.username && <span className="kt-gifters-handle">@{g.username}</span>}
                <span className="kt-gifters-count">
                  <Gift size={11} /> {compactNumber(g.gifts, locale)}
                </span>
              </span>
            </span>
            <span className="kt-rank-coins">
              {!battleId && <Coins size={13} />} {compactNumber(g.coins, locale)}
            </span>
          </button>
        );
      })}
      {data?.gifters.length === 0 && (
        <p className="kt-muted kt-center">
          {t(battleId ? "No points yet in this match" : "No gifts yet in this LIVE")}
        </p>
      )}
    </div>
  );
}

/** Moderator actions for one member: view profile, invite to stage, mute, block, moderator. */
/** What a host or LIVE admin can do with a member (and the comment they tapped, if any). */
function UserActions({
  roomId,
  userId,
  isHost,
  isAdmin,
  seat,
  featured,
  message,
  limited,
  onProfile,
  onDone,
}: {
  roomId: string;
  userId: string;
  isHost: boolean;
  isAdmin: boolean;
  seat: Seat | undefined;
  /** This guest is the one the host made big. */
  featured: boolean;
  message: RoomMessage | undefined;
  limited: boolean;
  onProfile: () => void;
  onDone: (note?: string) => void;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function run(key: string, call: () => Promise<unknown>, note: string) {
    setBusy(key);
    setError("");
    try {
      await call();
      onDone(t(note));
    } catch {
      setError(t(key === "mod" ? "Only your followers can become LIVE admins" : "Try again"));
    } finally {
      setBusy("");
    }
  }
  const control =
    (action: string, extra: Record<string, unknown> = {}) =>
    () =>
      authenticatedApi("live/interactions", {
        op: "control",
        roomId,
        action,
        targetId: userId,
        ...extra,
      });
  const seated = seat && ["requested", "invited", "active"].includes(seat.status);
  const items: {
    key: string;
    icon: React.ReactNode;
    label: string;
    run: () => void;
    danger?: boolean;
    active?: boolean;
  }[] = [];
  if (message)
    items.push(
      {
        key: "pin",
        icon: <Pin size={19} />,
        label: t("Pin"),
        run: () =>
          void run(
            "pin",
            () =>
              authenticatedApi("live/interactions", {
                op: "control",
                roomId,
                action: "pin_message",
                messageId: message.id,
              }),
            "Pinned",
          ),
      },
      {
        key: "hide",
        icon: <Trash2 size={19} />,
        label: t("Delete"),
        danger: true,
        run: () =>
          void run(
            "hide",
            () =>
              authenticatedApi("live/interactions", {
                op: "control",
                roomId,
                action: "hide_message",
                messageId: message.id,
              }),
            "Comment deleted",
          ),
      },
    );
  items.push({
    key: "profile",
    icon: <UserRound size={19} />,
    label: t("Profile"),
    run: onProfile,
  });
  if (limited) {
    // Own or host comments: pin / delete / profile only.
  } else if (seat?.status === "requested")
    items.push({
      key: "approve",
      icon: <Mic size={19} />,
      label: t("Accept"),
      run: () =>
        void run("approve", () => seatAction(roomId, "approve", { targetId: userId }), "Done"),
    });
  else if (!seated)
    items.push({
      key: "invite",
      icon: <UserPlus size={19} />,
      label: t("Invite"),
      run: () =>
        void run(
          "invite",
          () => seatAction(roomId, "invite", { targetId: userId }),
          "Invitation sent",
        ),
    });
  if (isHost && !limited && seat?.status === "active")
    items.push({
      // Puts this guest in the host's big place (the host takes theirs), or back.
      key: "feature",
      icon: featured ? <Minimize2 size={19} /> : <Maximize2 size={19} />,
      label: t(featured ? "Back to normal" : "Make big"),
      active: featured,
      run: () =>
        void run(
          "feature",
          () =>
            authenticatedApi("live/interactions", {
              op: "engage",
              roomId,
              kind: "feature",
              target: featured ? null : userId,
            }),
          "Done",
        ),
    });
  if (!limited && seat?.status === "active")
    items.push(
      {
        // Takes the guest's microphone away (or gives it back); they cannot turn it on meanwhile.
        key: "mic",
        icon: seat.host_muted ? <MicOff size={19} /> : <Mic size={19} />,
        label: t(seat.host_muted ? "Unmute mic" : "Mute mic"),
        active: seat.host_muted,
        run: () =>
          void run(
            "mic",
            () => seatAction(roomId, seat.host_muted ? "unmute" : "mute", { targetId: userId }),
            "Done",
          ),
      },
      {
        key: "kick",
        icon: <ChevronDown size={19} />,
        label: t("Remove"),
        run: () => void run("kick", () => seatAction(roomId, "kick", { targetId: userId }), "Done"),
      },
    );
  if (!limited && (!isAdmin || isHost))
    items.push(
      {
        key: "mute",
        icon: <MessageSquareOff size={19} />,
        label: t("Mute chat"),
        run: () => void run("mute", control("mute", { minutes: 10 }), "Muted"),
      },
      {
        key: "unmute",
        icon: <MessageSquare size={19} />,
        label: t("Unmute chat"),
        run: () => void run("unmute", control("unmute"), "Done"),
      },
      {
        key: "block",
        icon: <Ban size={19} />,
        label: t("Ban"),
        danger: true,
        run: () => {
          if (window.confirm(t("Ban this person from your LIVE?")))
            void run("block", control("block"), "Banned");
        },
      },
    );
  if (isHost && !limited)
    items.push(
      isAdmin
        ? {
            key: "unmod",
            icon: <ShieldOff size={19} />,
            label: t("Remove admin"),
            run: () => void run("unmod", control("moderator_remove"), "Done"),
          }
        : {
            key: "mod",
            icon: <ShieldCheck size={19} />,
            label: t("Make admin"),
            run: () => void run("mod", control("moderator_add"), "Now a LIVE admin"),
          },
    );
  return (
    <div className="kt-action-list">
      {message && (
        <div className="kt-msg-preview">
          <Avatar src={message.avatar_url ?? null} name={message.name} size={32} />
          <div>
            <strong>
              <LevelBadge level={message.level} userId={message.user_id} /> {message.name}
            </strong>
            <p>{message.body}</p>
          </div>
        </div>
      )}
      <div className="kt-action-grid">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`${item.danger ? "is-danger" : ""} ${item.active ? "is-active" : ""}`}
            aria-pressed={item.active === undefined ? undefined : item.active}
            disabled={Boolean(busy)}
            onClick={item.run}
          >
            <i>{busy === item.key ? <LoaderCircle className="spinner" size={19} /> : item.icon}</i>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      {error && (
        <p className="kt-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Host's LIVE admins: followers they trust to moderate every LIVE they run. */
function AdminsPanel({
  roomId,
  selfId,
  onProfile,
}: {
  roomId: string;
  selfId: string;
  onProfile: (id: string) => void;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const admins = useQuery({
    queryKey: ["community-room", "admins", selfId],
    queryFn: async () =>
      z
        .object({
          admins: z.array(
            z.object({
              user_id: z.string(),
              name: z.string(),
              username: z.string().nullable(),
              avatar_url: z.string().nullable(),
              level: z.number().nullable(),
            }),
          ),
        })
        .parse(await authenticatedApi("live/interactions", { op: "moderators" })).admins,
  });
  const followers = useQuery(directoryQuery("", "followers", 0, selfId));
  const ids = new Set(admins.data?.map((a) => a.user_id));
  const candidates = (followers.data?.profiles ?? []).filter((p) => !ids.has(p.id));
  async function act(action: "moderator_add" | "moderator_remove", target: string) {
    setBusy(target);
    setError("");
    try {
      await authenticatedApi("live/interactions", {
        op: "control",
        roomId,
        action,
        targetId: target,
      });
      await admins.refetch();
      void cache.invalidateQueries({ queryKey: ["community-room", roomId] });
    } catch {
      setError(
        t(action === "moderator_add" ? "Only your followers can become LIVE admins" : "Try again"),
      );
    } finally {
      setBusy("");
    }
  }
  return (
    <div className="kt-admins">
      <p className="kt-admins-note">
        {t(
          "LIVE admins can delete comments, pin a comment, mute or ban viewers and accept mic requests in all your LIVEs.",
        )}
      </p>
      <h4>{t("LIVE admins")}</h4>
      {admins.isPending && <p className="kt-muted">{t("Loading…")}</p>}
      {admins.data?.length === 0 && <p className="kt-muted">{t("No admins yet")}</p>}
      {admins.data?.map((a) => (
        <div key={a.user_id} className="kt-admin-row">
          <button type="button" onClick={() => onProfile(a.user_id)}>
            <Avatar src={a.avatar_url} name={a.name} size={38} />
          </button>
          <span>
            <strong>
              {a.name} <LevelBadge level={a.level} userId={a.user_id} />
            </strong>
            <small dir="ltr">@{a.username}</small>
          </span>
          <button
            type="button"
            className="is-quiet"
            disabled={busy === a.user_id}
            onClick={() => void act("moderator_remove", a.user_id)}
          >
            {busy === a.user_id ? <LoaderCircle className="spinner" size={14} /> : t("Remove")}
          </button>
        </div>
      ))}
      <h4>{t("Your followers")}</h4>
      {followers.isPending && <p className="kt-muted">{t("Loading…")}</p>}
      {followers.data && candidates.length === 0 && (
        <p className="kt-muted">{t("Followers you can make admin appear here.")}</p>
      )}
      {candidates.map((p) => (
        <div key={p.id} className="kt-admin-row">
          <button type="button" onClick={() => onProfile(p.id)}>
            <Avatar src={p.avatar_url} name={p.display_name} size={38} />
          </button>
          <span>
            <strong>
              {p.display_name || p.username} <LevelBadge level={p.level} userId={p.id} />
            </strong>
            <small dir="ltr">@{p.username}</small>
          </span>
          <button
            type="button"
            disabled={busy === p.id}
            onClick={() => void act("moderator_add", p.id)}
          >
            {busy === p.id ? <LoaderCircle className="spinner" size={14} /> : t("Make admin")}
          </button>
        </div>
      ))}
      {error && (
        <p className="kt-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Room controls (host and LIVE admins) and My seat (a guest on the mic), in one sheet body. */
export function RoomSettings({
  roomId,
  isHost,
  onAir,
  opponent,
  opponentMuted,
  keywords,
  enabled,
  selfId,
  background,
  onDone,
  onViewers,
  onLeavePk,
  onLeaveSeat,
  onDice,
  onKonkan,
  onReact,
  seatOnly = false,
}: {
  roomId: string;
  isHost: boolean;
  selfId: string;
  /** A guest on the mic: only their picture, camera and microphone. */
  seatOnly?: boolean;
  /** Host: the picture behind them while the camera is off. */
  background: string | null;
  /** The current user is publishing (host or a guest on the mic). */
  onAir: boolean;
  /** Name of the other host while a PK connection is on. */
  opponent: string | null;
  opponentMuted: boolean;
  keywords: string[];
  enabled: boolean;
  onDone: () => void;
  onViewers: () => void;
  /** Host in a PK connection (or its victory lap): leave it and go back to their own LIVE. */
  onLeavePk?: (() => Promise<void>) | undefined;
  /** A guest on the mic: give the seat back and stay in the LIVE as a viewer. */
  onLeaveSeat?: (() => Promise<void>) | undefined;
  /** Host or mic guest: roll the stage dice game's two dice. */
  onDice?: (() => void) | undefined;
  /** Host or mic guest: start (or join) the stage Konkan card game. */
  onKonkan?: (() => void) | undefined;
  /** Host or mic guest: answer with an emoji, shown small by their name. */
  onReact?: ((emoji: StageReaction) => void) | undefined;
}) {
  const { t } = useI18n();
  const media = useStageState(roomId);
  const [leaving, setLeaving] = useState(false);
  /** Front or back is asked before the camera opens (phones, or two cameras). */
  const chooseSide = useCameraChoice();
  const facing = useFacing();
  const [sidePick, setSidePick] = useState(false);
  void opponentMuted;
  void opponent;
  /** The one small panel open under the tools: blocked words, or who is blocked/muted. */
  const [panel, setPanel] = useState<"" | "words" | "unblock">("");
  const [filters, setFilters] = useState(keywords.join(", "));
  const [comments, setComments] = useState(enabled);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  async function run(action: string, extra: Record<string, unknown>) {
    setError("");
    setNote("");
    try {
      await authenticatedApi("live/interactions", { op: "control", roomId, action, ...extra });
      setNote(t("Saved"));
      onDone();
    } catch {
      setError(t("Try again"));
    }
  }
  const leave = (go: () => Promise<void>) => {
    setLeaving(true);
    setError("");
    void go()
      .catch(() => setError(t("Try again")))
      .finally(() => setLeaving(false));
  };
  const toggle = (which: "words" | "unblock") => {
    setNote("");
    setPanel((cur) => (cur === which ? "" : which));
  };
  const leaveIcon = leaving ? <LoaderCircle className="spinner" size={20} /> : <LogOut size={20} />;
  // Simple on purpose (owner request): emoji reactions on top, then round tools with one word
  // each; the rarer settings open a small panel under the tools.
  return (
    <div className="kt-settings-list is-simple">
      {onAir && onReact && <ReactionPicker onPick={onReact} />}
      {onAir && media.ready && (
        <div className="kt-tools">
          <ToolButton
            on={media.camera}
            label={t("Camera")}
            icon={media.camera ? <Video size={20} /> : <VideoOff size={20} />}
            onClick={() => {
              if (!media.camera && chooseSide) setSidePick((v) => !v);
              else {
                setSidePick(false);
                void setStageCamera(roomId, !media.camera);
              }
            }}
          />
          <ToolButton
            label={t("Flip")}
            icon={<SwitchCamera size={20} />}
            disabled={!media.camera}
            onClick={() => void flipStageCamera(roomId)}
          />
          <ToolButton
            on={media.mic}
            label={t(media.micLocked ? "Muted by host" : "Mic")}
            icon={media.mic ? <Mic size={20} /> : <MicOff size={20} />}
            disabled={media.micLocked}
            onClick={() => void setStageMic(roomId, !media.mic)}
          />
          {beautySupported() && <BeautyTool disabled={!media.camera} />}
          {sidePick && !media.camera && (
            <CameraSidePick
              className="is-tools"
              value={facing}
              onPick={(f) => {
                setFacing(f);
                setSidePick(false);
                void setStageCamera(roomId, true);
              }}
            />
          )}
        </div>
      )}
      <div className="kt-tools">
        {(isHost || (seatOnly && onAir)) && (
          <BackgroundTool
            userId={selfId}
            value={background}
            onError={setError}
            onChange={async (url) => {
              await setRoomBackground(roomId, url);
              if (isHost) rememberLiveBackground(url);
              // The picture shows while the camera is off, so choosing one turns the camera off.
              if (url && media.camera) await setStageCamera(roomId, false).catch(() => {});
              onDone();
              // Keep only the picture now on air, however often the host changes it.
              void cleanupLiveBackgrounds(selfId, [url]);
            }}
          />
        )}
        {onDice && (
          <ToolButton tone="dice" label={t("Dice")} icon={<Dices size={21} />} onClick={onDice} />
        )}
        {onKonkan && (
          <ToolButton
            tone="konkan"
            label={t("Konkan")}
            icon={<Spade size={20} />}
            onClick={onKonkan}
          />
        )}
        {!seatOnly && (
          <>
            <ToolButton
              on={comments}
              label={t("Comments")}
              icon={comments ? <MessageCircle size={20} /> : <MessageCircleOff size={20} />}
              onClick={() => {
                const on = !comments;
                setComments(on);
                void run("comments", { enabled: on });
              }}
            />
            <ToolButton label={t("Viewers")} icon={<Users size={20} />} onClick={onViewers} />
            {isHost && (
              <ToolButton
                on={panel === "words"}
                extra
                label={t("Keyword filters")}
                icon={<MessageSquareOff size={20} />}
                onClick={() => toggle("words")}
              />
            )}
            <ToolButton
              on={panel === "unblock"}
              extra
              label={t("Unblock")}
              icon={<ShieldOff size={20} />}
              onClick={() => toggle("unblock")}
            />
            {onLeavePk && (
              <ToolButton
                tone="danger"
                label={t("Leave PK")}
                icon={leaveIcon}
                disabled={leaving}
                onClick={() => leave(onLeavePk)}
              />
            )}
          </>
        )}
        {seatOnly && onLeaveSeat && (
          <ToolButton
            tone="danger"
            label={t("Leave seat")}
            icon={leaveIcon}
            disabled={leaving}
            onClick={() => leave(onLeaveSeat)}
          />
        )}
        {panel === "words" && isHost && !seatOnly && (
          <div className="kt-tools-panel">
            <input
              value={filters}
              aria-label={t("Keyword filters")}
              placeholder={t("Words separated by commas")}
              onChange={(e) => setFilters(e.target.value)}
            />
            <button
              type="button"
              className="kt-btn kt-btn-grad kt-btn-sm"
              onClick={() =>
                void run("settings", {
                  keywords: filters
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                  enabled: comments,
                })
              }
            >
              {t("Save")}
            </button>
          </div>
        )}
        {panel === "unblock" && !seatOnly && (
          <div className="kt-tools-panel">
            <RoomBlockedPanel roomId={roomId} onDone={onDone} />
          </div>
        )}
      </div>
      {note && <p className="kt-muted kt-center">{note}</p>}
      {error && (
        <p role="alert" className="kt-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** Everyone blocked or muted in this LIVE, each let back with one tap (owner: a blocked
 * viewer showed in no list, and the only way back was typing their user ID). */
function RoomBlockedPanel({ roomId, onDone }: { roomId: string; onDone: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const list = useQuery({
    queryKey: ["room-blocked", roomId],
    queryFn: async () => {
      const r = await authenticatedApi("live/interactions", { op: "room_blocked", roomId });
      return roomBlockedListSchema.parse((r as { people?: unknown }).people);
    },
  });
  const undo = async (id: string, action: "unblock" | "unmute") => {
    setBusy(`${id}:${action}`);
    setError("");
    try {
      await authenticatedApi("live/interactions", {
        op: "control",
        roomId,
        action,
        targetId: id,
      });
      await list.refetch();
      onDone();
    } catch {
      setError(t("Try again"));
    } finally {
      setBusy("");
    }
  };
  if (list.isPending) return <LoaderCircle className="spinner" size={20} />;
  if (list.isError) return <p className="kt-error">{t("Try again")}</p>;
  return (
    <>
      <BlockedPeople
        busy={busy}
        onUndo={(id, a) => void undo(id, a)}
        people={list.data.map((p) => ({
          id: p.id,
          name: p.name,
          username: p.username,
          avatar: p.avatar,
          blocked: p.blocked,
          muted: Boolean(p.muted_until),
        }))}
      />
      {error && (
        <p role="alert" className="kt-error">
          {error}
        </p>
      )}
    </>
  );
}

/** A round icon tool with a tiny caption (Room controls / My seat). */
function ToolButton({
  icon,
  label,
  on,
  extra = false,
  tone,
  disabled = false,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  /** Switches show their state; plain actions (flip) leave it out. */
  on?: boolean;
  /** An extra (beauty): off is plain and on is pink, instead of off showing as a warning. */
  extra?: boolean;
  /** A coloured circle: the games, or red for leaving. */
  tone?: "dice" | "konkan" | "danger" | undefined;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`kt-tool ${on === false && !extra ? "is-off" : ""} ${on ? (extra ? "is-accent" : "is-on") : ""} ${tone ? `is-${tone}` : ""}`}
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
    >
      <i>{icon}</i>
      <span>{label}</span>
    </button>
  );
}

/** Camera filters (beauty looks and fun masks), remembered on this device. */
function BeautyTool({ disabled }: { disabled: boolean }) {
  const { t } = useI18n();
  const on = useBeauty();
  const [open, setOpen] = useState(false);
  return (
    <>
      <ToolButton
        on={on}
        label={t("Filters")}
        extra
        icon={<Sparkles size={20} />}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
      />
      {open && !disabled && <CameraFilters disabled={disabled} />}
    </>
  );
}
