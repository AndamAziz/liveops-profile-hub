import { canShareNatively, copyText, shareLink } from "@/lib/share";
import { AppBadges } from "./kt/app-badges";
import { CoinsPolicyLink, LegalLinks } from "./coins-policy-page";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link, useNavigate } from "@tanstack/react-router";
import { verifyAdmin } from "@/lib/admin.functions";
import {
  Save,
  Camera,
  LoaderCircle,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Bell,
  Pencil,
  Share2,
  Check,
  UserPlus,
  MoreHorizontal,
  Grid3x3,
  Heart,
  CirclePlus,
  Bookmark,
  Plus,
  Settings as SettingsIcon,
  Coins,
  Gift,
  ArrowDownLeft,
  ArrowUpRight,
  MessageCircle,
  Radio,
  Users,
  CheckCheck,
  Languages,
  ShieldBan,
  LogOut,
  Lock,
  ShieldCheck,
  ChevronDown,
  History,
  Swords,
  Link2,
  BadgeCheck,
  Banknote,
  Play,
  TriangleAlert,
} from "lucide-react";
import { community } from "@/lib/community.functions";
import {
  authenticatedApi,
  directoryQuery,
  historyQuery,
  notificationsQuery,
  profileLinksQuery,
  profileQuery,
} from "@/lib/community-queries";
import { cleanLinks, SOCIALS, type ProfileLinks, type Social } from "@/lib/profile-links";
import { ProfileLinksRow, SOCIAL_NAMES, SocialMark } from "./kt/profile-links";
import { ProfileCover } from "./kt/profile-cover";
import { KonkanSocial } from "./kt/konkan-level";
import { FollowAlertsButton } from "./kt/follow-alerts";
import { compactNumber, creatorStatsQuery, timeAgo, videoFeedQuery } from "@/lib/video-queries";
import { pkPoints } from "@/lib/pk-notice";
import { giftFailCount } from "@/lib/gift-failures";
import { useI18n } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { avatarErrorKey, uploadAvatar } from "@/lib/avatar-upload";
import { REFUSED_MESSAGE } from "@/lib/media-check";
import { UserShell } from "./user-shell";
import { ProfilePreview } from "./profile-preview";
import { useRoomLayer } from "@/lib/room-layer";
import { LevelBadge } from "./level-badge";
import { LanguagePicker } from "./language-picker";
import { useLiveHosts } from "@/lib/live-hosts";
import { Avatar } from "./kt/avatar";
import { BlockedPeople } from "./kt/blocked-people";
import { VideoGrid } from "./kt/video-grid";
import { StoriesBar, StoryRingAvatar } from "./kt/stories";
import { LevelProgram } from "./kt/level-program";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Switch } from "./ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { FounderBadge, VerifiedTick, setOwnLevelHidden } from "./kt/verified";
import { FitName } from "./kt/fit-name";
import { ProfileBio } from "./kt/profile-bio";
import { LiveReportsCard } from "./kt/live-report";
import { PasswordCard } from "./kt/password-card";
import { BlueTickCard } from "./kt/blue-tick-card";
import { PushAsk, PushToggle } from "./kt/push-toggle";
import { forgetPushDevice } from "@/lib/push";
import { CopyUsername } from "./kt/copy-username";
import { ResellerCorner } from "./kt/reseller";
import { WalletCashCard, cashoutQuery } from "./kt/cashout";
import { CoinResetNotice } from "./kt/coin-reset-notice";
import { coinResetDay } from "@/lib/coin-reset";
import { cashoutAccess } from "@/lib/cashout";

export function ProfilePage({ id }: { id: string }) {
  return (
    <UserShell>
      <ProfileBody id={id} />
    </UserShell>
  );
}

/**
 * The profile itself, without the app frame: the profile page, and inside a LIVE the in-LIVE
 * profile layer (kt/room-layer.tsx), where following lists and videos open in the same layer so
 * the LIVE, its sound and a mic seat keep running underneath.
 */
export function ProfileBody({ id }: { id: string }) {
  const layer = useRoomLayer();
  const { data } = useSuspenseQuery(directoryQuery());
  const person = useQuery(profileQuery(id));
  const links = useQuery(profileLinksQuery(id));
  const stats = useQuery(creatorStatsQuery(id));
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const [edit, setEdit] = useState(false);
  const [more, setMore] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<"videos" | "liked" | "saved">("videos");
  const liveHosts = useLiveHosts();
  const goTo = useNavigate();
  const openList = (list: "followed" | "followers") =>
    layer
      ? layer.open({ kind: "follows", id, tab: list })
      : void goTo({ to: "/follows/$userId", params: { userId: id }, search: { tab: list } });
  const self = data.self.id === id;
  const p = person.data?.profiles.find((v) => v.id === id);
  const [following, setFollowing] = useState<boolean | null>(null);
  const isFollowing = following ?? p?.following ?? false;
  const liveRoomId = liveHosts.get(id) ?? data.rooms.find((r) => r.host_id === id)?.id;
  const live = liveRoomId ? { id: liveRoomId } : undefined;
  const grid = useInfiniteQuery(
    videoFeedQuery({
      mode: tab === "videos" ? "user" : tab,
      ...(tab === "videos" ? { target: id } : {}),
    }),
  );
  const items = grid.data?.pages.flatMap((pg) => pg.videos) ?? [];
  const name = self
    ? data.self.display_name || data.self.username || ""
    : p?.display_name || p?.username || "";
  const username = self ? data.self.username : p?.username;
  const avatar = self ? data.self.avatar_url : (p?.avatar_url ?? null);
  const bio = self ? data.self.bio : (p?.bio ?? "");
  async function share() {
    const url = `${window.location.origin}/profile/${id}`;
    try {
      if (canShareNatively()) await shareLink({ title: name, url });
      else {
        await copyText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }
    } catch {
      /* dismissed */
    }
  }
  if (!self && person.isPending)
    return <p className="kt-muted kt-center kt-pad">{t("Loading…")}</p>;
  if (!self && !p)
    return (
      <div className="kt-empty">
        <h2>{t("No results")}</h2>
      </div>
    );
  return (
    <>
      <div className="kt-page kt-profile">
        <ProfileCover userId={id} self={self} />
        <header className="kt-profile-head is-split">
          <div className="kt-profile-main">
            <div className="kt-profile-id">
              <h1 className={[...name].length > 14 ? "is-long" : ""} data-fit-row>
                <FitName name={name} min={13} />
                <VerifiedTick id={id} size={20} />
              </h1>
              <CopyUsername username={username} className="kt-profile-user" />
              <FounderBadge id={id} />
            </div>
          </div>
          {/* Under the picture: the numbers, bio and links use the whole width. */}
          <div className="kt-profile-about">
            <div className="kt-stats">
              <button type="button" onClick={() => openList("followed")}>
                <strong>{compactNumber(stats.data?.following ?? 0, locale)}</strong>
                <span>{t("Following")}</span>
              </button>
              <button type="button" onClick={() => openList("followers")}>
                <strong>
                  {compactNumber(stats.data?.followers ?? p?.followers_count ?? 0, locale)}
                </strong>
                <span>{t("Followers")}</span>
              </button>
              <span>
                <strong>{compactNumber(stats.data?.likes ?? 0, locale)}</strong>
                <span>{t("Likes")}</span>
              </span>
            </div>
            {bio && <ProfileBio text={bio} />}
            <ProfileLinksRow links={links.data} lead={<KonkanSocial userId={id} self={self} />} />
          </div>
          {live ? (
            <Link
              to="/room/$roomId"
              params={{ roomId: live.id }}
              className="kt-profile-avatar"
              onClick={(e) => {
                // Inside that same LIVE the picture just goes back to it.
                if (layer && layer.roomId === live.id) {
                  e.preventDefault();
                  layer.close();
                }
              }}
            >
              <Avatar src={avatar} name={name} size={88} live />
              <span className="kt-live-badge">LIVE</span>
            </Link>
          ) : (
            <span className="kt-profile-avatar">
              <StoryRingAvatar
                userId={id}
                selfId={data.self.id}
                name={name}
                avatar={avatar}
                size={88}
              />
              {self && !avatar && (
                <button
                  type="button"
                  className="kt-avatar-add"
                  aria-label={t("Add a profile photo")}
                  title={t("Add a profile photo")}
                  onClick={() => setEdit(true)}
                >
                  <Camera size={15} />
                </button>
              )}
            </span>
          )}
          <div className="kt-profile-actions">
            {self ? (
              <>
                <button type="button" className="kt-btn kt-btn-ghost" onClick={() => setEdit(true)}>
                  <Pencil size={16} />
                  {t("Edit profile")}
                </button>
                <button type="button" className="kt-btn kt-btn-ghost" onClick={share}>
                  {copied ? <Check size={16} /> : <Share2 size={16} />}
                  {t(copied ? "Copied" : "Share profile")}
                </button>
                <Link
                  to="/account"
                  className="kt-btn kt-btn-ghost kt-btn-icon"
                  aria-label={t("Settings")}
                >
                  <SettingsIcon size={17} />
                </Link>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className={`kt-btn ${isFollowing ? "kt-btn-ghost" : "kt-btn-grad"} kt-btn-wide is-follow`}
                  onClick={async () => {
                    const next = !isFollowing;
                    setFollowing(next);
                    try {
                      await community({
                        data: { op: "social", action: next ? "follow" : "unfollow", target: id },
                      });
                      await cache.invalidateQueries({ queryKey: ["community-profile"] });
                      await cache.invalidateQueries({ queryKey: ["video-creator-stats", id] });
                      // A private account's posts appear (or go) with the follow.
                      await cache.invalidateQueries({ queryKey: ["video-feed"] });
                    } catch {
                      setFollowing(!next);
                    }
                  }}
                >
                  {isFollowing ? <Check size={16} /> : <UserPlus size={16} />}
                  {t(
                    isFollowing
                      ? p?.follows_you
                        ? "Friends"
                        : "Following"
                      : p?.follows_you
                        ? "Follow back"
                        : "Follow",
                  )}
                </button>
                {isFollowing && <FollowAlertsButton userId={id} name={name} />}
                <button
                  type="button"
                  className="kt-btn kt-btn-ghost kt-btn-icon"
                  aria-label={t("Share")}
                  onClick={share}
                >
                  {copied ? <Check size={17} /> : <Share2 size={17} />}
                </button>
                <button
                  type="button"
                  className="kt-btn kt-btn-ghost kt-btn-icon"
                  aria-label={t("More")}
                  onClick={() => setMore(id)}
                >
                  <MoreHorizontal size={17} />
                </button>
              </>
            )}
          </div>
        </header>
        <div className="kt-tabs kt-tabs-icons" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "videos"}
            className={tab === "videos" ? "is-active" : ""}
            onClick={() => setTab("videos")}
          >
            <Grid3x3 size={18} />
            {t("Videos")}
            {stats.data?.ready ? <em>{stats.data.videos}</em> : null}
          </button>
          {self && (
            <>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "liked"}
                className={tab === "liked" ? "is-active" : ""}
                onClick={() => setTab("liked")}
              >
                <Heart size={18} />
                {t("Liked")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "saved"}
                className={tab === "saved" ? "is-active" : ""}
                onClick={() => setTab("saved")}
              >
                <Bookmark size={18} />
                {t("Saved")}
              </button>
            </>
          )}
        </div>
        {grid.data?.pages[0]?.private ? (
          <div className="kt-private-note">
            <Lock size={28} />
            <strong>{t("This account is private")}</strong>
            <small>{t("Follow this account to see their videos.")}</small>
          </div>
        ) : grid.isPending ? (
          <div className="kt-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} className="kt-grid-item kt-skeleton" />
            ))}
          </div>
        ) : (
          <VideoGrid
            items={items}
            list={tab === "videos" ? { list: "user", target: id } : { list: tab }}
            empty={
              grid.data?.pages[0]?.ready === false
                ? t("Short videos are not set up yet")
                : self && tab === "videos"
                  ? t("Upload your first video")
                  : undefined
            }
          />
        )}
        {self && tab === "videos" && items.length === 0 && !grid.isPending && (
          <div className="kt-center kt-pad">
            <Link to="/create" className="kt-btn kt-btn-grad">
              <Plus size={18} /> {t("Upload")}
            </Link>
          </div>
        )}
        {grid.hasNextPage && (
          <button type="button" className="kt-link-btn" onClick={() => grid.fetchNextPage()}>
            {t("Show more")}
          </button>
        )}
      </div>
      <ProfilePreview id={more} onClose={() => setMore(null)} />
      <Dialog open={edit} onOpenChange={setEdit}>
        <DialogContent className="kt-dialog kt-edit-dialog">
          <DialogHeader>
            <DialogTitle>{t("Edit profile")}</DialogTitle>
            <DialogDescription>Kurd Tik</DialogDescription>
          </DialogHeader>
          <ProfileEditor onDone={() => setEdit(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
/** Bios hold up to 200 characters (counted like the database: an emoji is one), TikTok's 160 + more. */
const BIO_MAX = 200;
function fitBio(next: string, prev: string) {
  const chars = Array.from(next);
  if (chars.length <= BIO_MAX) return next;
  // An older, longer bio may still be shortened, never grown.
  const before = Array.from(prev).length;
  return before > BIO_MAX && chars.length <= before
    ? next
    : chars.slice(0, Math.max(BIO_MAX, Math.min(before, chars.length))).join("");
}
function LinkField({
  icon,
  label,
  placeholder,
  value,
  bad,
  inputMode,
  onChange,
}: {
  icon: ReactNode;
  label: string;
  placeholder: string;
  value: string;
  bad: boolean;
  inputMode?: "url" | "tel" | undefined;
  onChange: (v: string) => void;
}) {
  const { t } = useI18n();
  return (
    <label className={`kt-link-field ${bad ? "is-bad" : ""}`}>
      <span className="kt-link-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="kt-link-body">
        <span className="kt-link-name">{label}</span>
        <input
          dir="ltr"
          value={value}
          placeholder={placeholder}
          inputMode={inputMode}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={240}
          aria-invalid={bad || undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        {bad && <small role="alert">{t("Check this link")}</small>}
      </span>
    </label>
  );
}
function ProfileEditor({ onDone }: { onDone: () => void }) {
  const { data } = useSuspenseQuery(directoryQuery());
  const { t } = useI18n();
  const run = useServerFn(community);
  const cache = useQueryClient();
  const [p, setP] = useState({
    display_name: data.self.display_name,
    bio: data.self.bio,
    username: data.self.username ?? "",
    avatar_url: data.self.avatar_url,
  });
  const saved = useQuery(profileLinksQuery(data.self.id));
  const [links, setLinks] = useState<Record<keyof ProfileLinks, string> | null>(null);
  const [badLink, setBadLink] = useState<keyof ProfileLinks | null>(null);
  useEffect(() => {
    if (links || !saved.data) return;
    const d = saved.data;
    setLinks({
      website: d.website ?? "",
      instagram: d.instagram ?? "",
      snapchat: d.snapchat ?? "",
      facebook: d.facebook ?? "",
      tiktok: d.tiktok ?? "",
      youtube: d.youtube ?? "",
      whatsapp: d.whatsapp ?? "",
      telegram: d.telegram ?? "",
    });
  }, [saved.data, links]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoNote, setPhotoNote] = useState<{ ok: boolean; text: string } | null>(null);
  /** Saves the photo at once, so a new photo is never lost by closing the editor. */
  async function savePhoto(url: string | null) {
    const before = p.avatar_url;
    setP((v) => ({ ...v, avatar_url: url }));
    setPhotoBusy(true);
    setPhotoNote(null);
    try {
      await run({
        data: {
          op: "save_profile",
          profile: {
            display_name: data.self.display_name,
            bio: data.self.bio,
            username: data.self.username ?? p.username,
            avatar_url: url,
          },
        },
      });
      await cache.invalidateQueries({ queryKey: ["community-directory"] });
      await cache.invalidateQueries({ queryKey: ["community-profile"] });
      setPhotoNote({ ok: true, text: url ? "Photo saved" : "Photo removed" });
    } catch (e) {
      // A refused photo was deleted on the server: the one before comes back.
      if (e instanceof Error && e.message === REFUSED_MESSAGE) {
        setP((v) => ({ ...v, avatar_url: before }));
        setPhotoNote({ ok: false, text: REFUSED_MESSAGE });
        return;
      }
      // The photo stays chosen; the Save button below tries again with everything else.
      if (!url) setP((v) => ({ ...v, avatar_url: before }));
      setPhotoNote({ ok: false, text: "Could not save the photo. Tap Save." });
    } finally {
      setPhotoBusy(false);
    }
  }
  async function pickPhoto(file: File) {
    setPhotoBusy(true);
    setPhotoNote(null);
    let url: string;
    try {
      url = await uploadAvatar(data.self.id, file);
    } catch (err) {
      setPhotoNote({ ok: false, text: avatarErrorKey(err) });
      setPhotoBusy(false);
      return;
    }
    await savePhoto(url);
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBadLink(null);
    const cleaned = links ? cleanLinks(links) : null;
    if (cleaned && !cleaned.ok) {
      setBadLink(cleaned.field);
      return;
    }
    setBusy(true);
    try {
      await run({ data: { op: "save_profile", profile: p } });
      if (cleaned?.ok) {
        await run({ data: { op: "save_links", links: cleaned.links } });
        await cache.invalidateQueries({ queryKey: ["profile-links"] });
      }
      await cache.invalidateQueries({ queryKey: ["community-directory"] });
      await cache.invalidateQueries({ queryKey: ["community-profile"] });
      onDone();
    } catch (e) {
      if (e instanceof Error && e.message === REFUSED_MESSAGE)
        setP((v) => ({ ...v, avatar_url: data.self.avatar_url }));
      setError(e instanceof Error ? t(e.message) : t("Try again"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} className="space-y-4">
      <div className="kt-avatar-edit">
        <label className={`kt-avatar-pick ${photoBusy ? "is-busy" : ""}`}>
          <Avatar src={p.avatar_url} name={p.display_name || p.username} size={96} />
          <span className="kt-avatar-cam" aria-hidden="true">
            {photoBusy ? <LoaderCircle className="spinner" size={18} /> : <Camera size={18} />}
          </span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={photoBusy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void pickPhoto(file);
            }}
          />
        </label>
        <div className="kt-avatar-edit-text">
          <b>{t(p.avatar_url ? "Change photo" : "Add a profile photo")}</b>
          <small>{t("Tap the picture to choose a photo")}</small>
          {p.avatar_url && (
            <button
              type="button"
              className="kt-avatar-remove"
              disabled={photoBusy}
              onClick={() => void savePhoto(null)}
            >
              <Trash2 size={14} />
              {t("Remove photo")}
            </button>
          )}
          {photoNote && (
            <span className={`kt-avatar-note ${photoNote.ok ? "is-ok" : "is-bad"}`} role="status">
              {t(photoNote.text)}
            </span>
          )}
        </div>
      </div>
      <label className="block text-sm">
        {t("Display name")}
        <Input
          value={p.display_name}
          maxLength={80}
          onChange={(e) => setP({ ...p, display_name: e.target.value })}
        />
      </label>
      <label className="block text-sm">
        {t("Username")}
        <Input
          dir="ltr"
          required
          pattern="[a-z0-9_]{3,34}"
          maxLength={34}
          value={p.username}
          onChange={(e) => setP({ ...p, username: e.target.value.toLowerCase() })}
        />
      </label>
      <label className="kt-bio-field block text-sm">
        <span className="kt-bio-head">
          {t("Biography")}
          <small>{t("You can edit your bio any time.")}</small>
        </span>
        <textarea
          className="kt-bio-input"
          dir="auto"
          rows={4}
          value={p.bio}
          placeholder={t(
            "Write a short description about who you are or what your account is about",
          )}
          onChange={(e) => setP({ ...p, bio: fitBio(e.target.value, p.bio) })}
        />
        <span
          className={`kt-bio-count ${Array.from(p.bio).length > BIO_MAX ? "is-over" : ""}`}
          aria-live="polite"
        >
          {Array.from(p.bio).length}/{BIO_MAX}
        </span>
      </label>
      <fieldset className="kt-links-edit" disabled={!links}>
        <legend>{t("Links")}</legend>
        <LinkField
          icon={<Link2 size={17} />}
          label={t("Website")}
          placeholder="example.com"
          value={links?.website ?? ""}
          bad={badLink === "website"}
          inputMode="url"
          onChange={(v) => setLinks((l) => (l ? { ...l, website: v } : l))}
        />
        {SOCIALS.map((s: Social) => (
          <LinkField
            key={s}
            icon={<SocialMark social={s} size={17} />}
            label={SOCIAL_NAMES[s]}
            placeholder={s === "whatsapp" ? "+964 750 123 4567" : "@username"}
            inputMode={s === "whatsapp" ? "tel" : undefined}
            value={links?.[s] ?? ""}
            bad={badLink === s}
            onChange={(v) => setLinks((l) => (l ? { ...l, [s]: v } : l))}
          />
        ))}
      </fieldset>
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
      <Button disabled={busy} type="submit">
        <Save />
        {t("Save")}
      </Button>
    </form>
  );
}
export function WalletPage() {
  const [page, setPage] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const { data } = useSuspenseQuery(historyQuery(page));
  const { data: me } = useSuspenseQuery(directoryQuery());
  const cashState = useQuery(cashoutQuery());
  const { t, locale } = useI18n();
  const reasonLabel = (r: string) =>
    t(
      r === "gift_sent"
        ? "Gift sent"
        : r === "gift_received"
          ? "Gift received"
          : r === "test_coins" || r === "adjustment"
            ? "Welcome coins"
            : r === "admin_grant"
              ? "Coins from Kurd Tik"
              : r === "reseller_purchase"
                ? "Bought from a reseller"
                : r === "reseller_sale"
                  ? "Sold to a customer"
                  : r === "owner_mint"
                    ? "Owner top-up"
                    : r === "host_share_received"
                      ? "15% from your mic guests"
                      : r === "host_share_paid"
                        ? "LIVE host share (15%)"
                        : r === "purchase"
                          ? "Recharge"
                          : r === "cashout"
                            ? "Cash out request"
                            : r === "cashout_refund"
                              ? "Cash out returned"
                              : r === "test_reset"
                                ? "Test coins ended"
                                : r,
    );
  return (
    <UserShell>
      <div className="kt-page kt-narrow">
        <header className="kt-page-head">
          <div>
            <h1>{t("Wallet")}</h1>
            <p>{t("Coins let you send gifts to creators during LIVE.")}</p>
          </div>
        </header>
        <CoinResetNotice />
        <WalletCashCard
          balance={data.wallet.balance}
          unlimited={data.wallet.unlimited}
          locale={locale}
        />
        <div className="kt-co-sec-row">
          <h2 className="kt-co-sec">
            <History size={18} /> {t("Recent transactions")}
          </h2>
          {(data.ledger.length > 4 || page > 0) && (
            <button
              type="button"
              className="kt-co-all"
              aria-expanded={showHistory}
              onClick={() => {
                setShowHistory((v) => !v);
                setPage(0);
              }}
            >
              {t(showHistory ? "Less" : "All")}
            </button>
          )}
        </div>
        <div className="kt-ledger kt-co-ledger">
          {(showHistory ? data.ledger : data.ledger.slice(0, 4)).map((l) => (
            <div key={l.id} className="kt-ledger-row">
              <span className={`kt-ledger-icon ${l.delta > 0 ? "is-in" : "is-out"}`}>
                {l.delta > 0 ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
              </span>
              <span className="kt-ledger-main">
                <strong>{reasonLabel(l.reason)}</strong>
                <small>{new Date(l.created_at).toLocaleString()}</small>
              </span>
              <span className="kt-ledger-amount">
                <strong className={l.delta > 0 ? "is-in" : ""} dir="ltr">
                  {l.delta > 0 ? "+" : ""}
                  {l.delta.toLocaleString()}
                </strong>
                <small>{l.balance_after.toLocaleString()}</small>
              </span>
            </div>
          ))}
          {data.ledger.length === 0 && (
            <p className="kt-muted kt-center kt-pad">{t("No transactions")}</p>
          )}
        </div>
        {showHistory && (
          <div className="kt-pager">
            <button
              type="button"
              className="kt-icon-btn"
              aria-label={t("Previous")}
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              <ArrowLeft size={18} className="rtl:rotate-180" />
            </button>
            <span>{page + 1}</span>
            <button
              type="button"
              className="kt-icon-btn"
              aria-label={t("Next")}
              disabled={data.ledger.length < 25}
              onClick={() => setPage(page + 1)}
            >
              <ArrowRight size={18} className="rtl:rotate-180" />
            </button>
          </div>
        )}
        <p className="kt-co-note">
          {t(
            cashoutAccess(cashState.data) === "open" || cashoutAccess(cashState.data) === "preview"
              ? "Only gift coins can become money."
              : "Buying coins and cash out are coming soon.",
          )}{" "}
          <CoinsPolicyLink className="is-inline" />
        </p>
        <ResellerCorner username={me.self.username} />
        <LevelProgram
          level={me.self.level}
          coins={me.self.level_coins ?? me.self.total_coins_sent}
        />
        {data.purchases.length > 0 && <h2 className="kt-h2">{t("Purchases")}</h2>}
        {data.purchases.length > 0 && (
          <div className="kt-ledger">
            {data.purchases.map((pu) => (
              <div key={pu.id} className="kt-ledger-row">
                <span className="kt-ledger-icon is-in">
                  <Coins size={18} />
                </span>
                <span className="kt-ledger-main">
                  <strong>
                    {pu.coins.toLocaleString()} {t("Coins")}
                  </strong>
                  <small>{t(pu.status)}</small>
                </span>
                <span className="kt-ledger-amount">
                  <strong>
                    {pu.currency} {(pu.amount_minor / 100).toFixed(2)}
                  </strong>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </UserShell>
  );
}
const NOTIFICATION_ICONS: Record<string, ReactNode> = {
  follow: <UserPlus size={18} />,
  video_like: <Heart size={18} />,
  video_comment: <MessageCircle size={18} />,
  live: <Radio size={18} />,
  live_started: <Radio size={18} />,
  video_posted: <Play size={18} />,
  story_liked: <Heart size={18} />,
  story_shared: <CirclePlus size={18} />,
  guest_invitation: <Users size={18} />,
  coins_received: <Coins size={18} />,
  host_share: <Coins size={18} />,
  pk_points: <Swords size={18} />,
  verify_request: <BadgeCheck size={18} />,
  verify_approved: <BadgeCheck size={18} />,
  verify_rejected: <BadgeCheck size={18} />,
  cashout_request: <Banknote size={18} />,
  cashout_paid: <Banknote size={18} />,
  cashout_rejected: <Banknote size={18} />,
  coin_reset_soon: <Coins size={18} />,
  coin_reset_done: <Coins size={18} />,
  gift_failing: <TriangleAlert size={18} />,
};
/** "26,100 IQD · 300,000 coins" (cashout_paid, written by the server) → dinars and coins. */
function cashPaid(body: string) {
  const m = /^([\d,]+) IQD\D+([\d,]+)/.exec(body);
  return m
    ? { iqd: Number(m[1]!.replace(/,/g, "")), coins: Number(m[2]!.replace(/,/g, "")) }
    : null;
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** "+1,000 coins · balance 5,000" (written by the server) → amount and new balance. */
function topUp(body: string) {
  const m = /^\+([\d,]+)\D+([\d,]+)/.exec(body);
  return m
    ? { amount: Number(m[1]!.replace(/,/g, "")), balance: Number(m[2]!.replace(/,/g, "")) }
    : null;
}
/** "-150 coins · 15% of 1,000 gift coins went to the LIVE host · balance 756,521" (server). */
function hostShare(body: string) {
  const m = /^-([\d,]+)\D.*balance ([\d,]+)$/.exec(body);
  return m
    ? { amount: Number(m[1]!.replace(/,/g, "")), balance: Number(m[2]!.replace(/,/g, "")) }
    : null;
}
export function NotificationsPage() {
  const { data } = useSuspenseQuery(notificationsQuery());
  const { data: me } = useSuspenseQuery(directoryQuery());
  const run = useServerFn(community);
  const cache = useQueryClient();
  const { t, locale } = useI18n();
  const [filter, setFilter] = useState<"all" | "likes" | "comments" | "follows" | "live">("all");
  const match = (kind: string) =>
    filter === "all" ||
    (filter === "likes" && (kind === "video_like" || kind === "story_liked")) ||
    (filter === "comments" && kind === "video_comment") ||
    (filter === "follows" && kind === "follow") ||
    (filter === "live" &&
      ![
        "video_like",
        "video_comment",
        "follow",
        "video_posted",
        "story_liked",
        "story_shared",
      ].includes(kind));
  const items = data.filter((n) => match(n.kind));
  const unread = data.filter((n) => !n.read_at);
  const liveHosts = useLiveHosts();
  const navigate = useNavigate();
  async function read(id: string) {
    await run({ data: { op: "notification_read", id } }).catch(() => {});
  }
  return (
    <UserShell>
      <div className="kt-page kt-narrow">
        <header className="kt-page-head">
          <div>
            <h1>{t("Inbox")}</h1>
            <p>{t("All activity")}</p>
          </div>
          {unread.length > 0 && (
            <button
              type="button"
              className="kt-btn kt-btn-ghost kt-btn-sm"
              onClick={async () => {
                await Promise.all(unread.map((n) => read(n.id)));
                await cache.invalidateQueries({ queryKey: ["community-notifications"] });
              }}
            >
              <CheckCheck size={16} /> {t("Mark all as read")}
            </button>
          )}
        </header>
        <PushAsk />
        <StoriesBar
          self={{
            id: me.self.id,
            name: me.self.display_name || me.self.username || "",
            avatar: me.self.avatar_url,
          }}
        />
        <div className="kt-chips">
          {(
            [
              ["all", "All"],
              ["likes", "Likes"],
              ["comments", "Comments"],
              ["follows", "Followers"],
              ["live", "LIVE"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={filter === key ? "is-active" : ""}
              onClick={() => setFilter(key)}
            >
              {key === "live" ? label : t(label)}
            </button>
          ))}
        </div>
        {items.length === 0 ? (
          <div className="kt-empty">
            <span className="kt-end-icon">
              <Bell />
            </span>
            <h2>{t("No notifications")}</h2>
            <p>{t("Likes, comments, new followers and LIVE alerts appear here.")}</p>
          </div>
        ) : (
          <div className="kt-notes">
            {items.map((n) => (
              <button
                key={n.id}
                type="button"
                className={`kt-note ${n.read_at ? "" : "is-unread"}`}
                onClick={async () => {
                  const room = n.actor ? liveHosts.get(n.actor.id) : undefined;
                  if (!n.read_at) {
                    await read(n.id);
                    void cache.invalidateQueries({ queryKey: ["community-notifications"] });
                  }
                  if (n.kind === "cashout_paid" || n.kind === "cashout_rejected") {
                    void cache.invalidateQueries({ queryKey: ["cashout"] });
                    void cache.invalidateQueries({ queryKey: ["community-history"] });
                    void navigate({ to: "/wallet/cashout" });
                  } else if (n.kind === "cashout_request") void navigate({ to: "/admin/cashouts" });
                  else if (
                    n.kind === "coins_received" ||
                    n.kind === "pk_points" ||
                    n.kind === "coin_reset_soon" ||
                    n.kind === "coin_reset_done"
                  ) {
                    void cache.invalidateQueries({ queryKey: ["community-history"] });
                    void navigate({ to: "/wallet" });
                  } else if (
                    (n.kind === "video_posted" || n.kind === "story_shared") &&
                    UUID_RE.test(n.body ?? "")
                  )
                    void navigate({ to: "/video/$videoId", params: { videoId: n.body! } });
                  else if (n.kind === "live_started" && room)
                    void navigate({ to: "/room/$roomId", params: { roomId: room } });
                  else if (n.actor)
                    void navigate({ to: "/profile/$userId", params: { userId: n.actor.id } });
                }}
              >
                {n.actor ? (
                  <span className="kt-note-face">
                    <Avatar
                      src={n.actor.avatar_url}
                      name={n.actor.name}
                      size={48}
                      live={liveHosts.has(n.actor.id)}
                    />
                    {/* A "went LIVE" badge only while that LIVE is still on air. */}
                    {(n.kind !== "live_started" || liveHosts.has(n.actor.id)) && (
                      <i className={`kt-note-badge kind-${n.kind}`}>
                        {NOTIFICATION_ICONS[n.kind] ?? <Bell size={11} />}
                      </i>
                    )}
                  </span>
                ) : (
                  <span className={`kt-note-icon kind-${n.kind}`}>
                    {NOTIFICATION_ICONS[n.kind] ?? <Bell size={18} />}
                  </span>
                )}
                {n.kind === "coins_received" && topUp(n.body ?? "") ? (
                  <span className="kt-note-main">
                    <strong className="kt-note-coins">
                      +{topUp(n.body ?? "")!.amount.toLocaleString("en")} {t("Coins")}
                    </strong>
                    <span>
                      {t(n.title)} · {t("Balance")}:{" "}
                      {topUp(n.body ?? "")!.balance.toLocaleString("en")}
                    </span>
                  </span>
                ) : n.kind === "coin_reset_done" && topUp(n.body ?? "") ? (
                  <span className="kt-note-main">
                    <strong className="kt-note-coins">
                      +{topUp(n.body ?? "")!.amount.toLocaleString("en")} {t("Coins")}
                    </strong>
                    <span className="is-wrap">
                      {t("The test period ended: your 10,000 coins are here")}
                    </span>
                  </span>
                ) : n.kind === "coin_reset_done" && n.body === "cleared" ? (
                  <span className="kt-note-main">
                    <strong>{t("Test coins ended")}</strong>
                    <span className="is-wrap">
                      {t("The test period ended: test coins were removed")}
                    </span>
                  </span>
                ) : n.kind === "coin_reset_soon" ? (
                  <span className="kt-note-main">
                    <strong>
                      {n.body === "last_day"
                        ? t("Test coins end tonight at 12 (Erbil time)")
                        : t("Test coins end on {date}").replace("{date}", coinResetDay(locale))}
                    </strong>
                    <span className="is-wrap">
                      {t(
                        "Test coins are removed from every wallet. Founders get {n} coins.",
                      ).replace("{n}", "10,000")}
                    </span>
                  </span>
                ) : n.kind === "cashout_paid" && cashPaid(n.body ?? "") ? (
                  <span className="kt-note-main">
                    <strong className="kt-note-coins">
                      {cashPaid(n.body ?? "")!.iqd.toLocaleString("en")} {t("dinars")}
                    </strong>
                    <span>
                      {t("Your cash out was paid")} ·{" "}
                      {cashPaid(n.body ?? "")!.coins.toLocaleString("en")} {t("coins")}
                    </span>
                  </span>
                ) : n.kind === "cashout_rejected" && topUp(n.body ?? "") ? (
                  <span className="kt-note-main">
                    <strong className="kt-note-coins">
                      +{topUp(n.body ?? "")!.amount.toLocaleString("en")} {t("Coins")}
                    </strong>
                    <span>
                      {t("Your cash out was declined and the coins came back")}
                      {(n.body ?? "").split(" · ").slice(2).join(" · ") &&
                        ` · ${(n.body ?? "").split(" · ").slice(2).join(" · ")}`}
                    </span>
                  </span>
                ) : n.kind === "pk_points" && pkPoints(n.body ?? "") ? (
                  <span className="kt-note-main">
                    <strong className="kt-note-coins">
                      +{pkPoints(n.body ?? "")!.coins.toLocaleString("en")} {t("Coins")}
                    </strong>
                    <span>
                      {t("PK match points")} · {t("Gifts to your wallet")}
                      <br />
                      {t("Boost")} +{pkPoints(n.body ?? "")!.boost.toLocaleString("en")} ·{" "}
                      {t("Likes")} +{pkPoints(n.body ?? "")!.likes.toLocaleString("en")} (
                      {t("score only")})
                    </span>
                  </span>
                ) : n.kind === "gift_failing" ? (
                  <span className="kt-note-main">
                    <strong>{t("Gift sending has a problem")}</strong>
                    <span className="is-wrap">
                      {t("{n} gifts failed in the last 10 minutes").replace(
                        "{n}",
                        String(giftFailCount(n.body) ?? 1),
                      )}
                    </span>
                  </span>
                ) : n.kind === "host_share" && hostShare(n.body ?? "") ? (
                  <span className="kt-note-main">
                    <strong className="kt-note-coins is-minus">
                      −{hostShare(n.body ?? "")!.amount.toLocaleString("en")} {t("Coins")}
                    </strong>
                    <span>
                      {t("15% of your LIVE gifts went to the host")} · {t("Balance")}:{" "}
                      {hostShare(n.body ?? "")!.balance.toLocaleString("en")}
                    </span>
                  </span>
                ) : (
                  <span className="kt-note-main">
                    <strong>
                      {n.actor?.name ||
                        (n.kind === "live_started" || n.kind === "video_posted"
                          ? "Kurd Tik"
                          : n.kind.startsWith("verify_")
                            ? t(n.body ?? "")
                            : n.body) ||
                        "Kurd Tik"}
                    </strong>
                    {n.actor?.username && <em>@{n.actor.username}</em>}
                    <span>
                      {t(
                        n.kind === "live_started" && !(n.actor && liveHosts.has(n.actor.id))
                          ? "LIVE has ended"
                          : n.title,
                      )}
                    </span>
                  </span>
                )}
                <small>{timeAgo(n.created_at, locale)}</small>
                {!n.read_at && <i className="kt-unread-dot" aria-label={t("New")} />}
              </button>
            ))}
          </div>
        )}
      </div>
    </UserShell>
  );
}
type ListVisibility = "everyone" | "followers" | "only_me";
/** Who can see my Following and Followers lists. Enforced by the server, not just hidden here. */
function FollowPrivacy({
  initial,
  userId,
}: {
  initial: {
    following_list_visibility: ListVisibility;
    followers_list_visibility: ListVisibility;
    private_account: boolean;
    hide_level?: boolean | undefined;
  };
  userId: string;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const [value, setValue] = useState({
    following: initial.following_list_visibility,
    followers: initial.followers_list_visibility,
  });
  const [state, setState] = useState<"" | "saving" | "saved" | "error">("");
  const [closed, setClosed] = useState(initial.private_account);
  const [showLevel, setShowLevel] = useState(!initial.hide_level);
  async function saveShowLevel(next: boolean) {
    setShowLevel(next);
    setState("saving");
    // Show the change on every badge of this device at once, before the server answers.
    setOwnLevelHidden(cache, userId, !next);
    try {
      await community({ data: { op: "hide_level", hide: !next } });
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["community-account"] }),
        // Everyone's badges read this list, so the change shows at once here too.
        cache.invalidateQueries({ queryKey: ["verified-accounts"] }),
      ]);
      setState("saved");
    } catch {
      setShowLevel(!next);
      setOwnLevelHidden(cache, userId, next);
      setState("error");
    }
  }
  async function savePrivate(next: boolean) {
    setClosed(next);
    setState("saving");
    try {
      await community({ data: { op: "private_account", private: next } });
      await cache.invalidateQueries({ queryKey: ["community-account"] });
      setState("saved");
    } catch {
      setClosed(!next);
      setState("error");
    }
  }
  async function save(next: typeof value) {
    const before = value;
    setValue(next);
    setState("saving");
    try {
      await community({ data: { op: "privacy", ...next } });
      await cache.invalidateQueries({ queryKey: ["community-account"] });
      setState("saved");
    } catch {
      setValue(before);
      setState("error");
    }
  }
  const options: [ListVisibility, string][] = [
    ["everyone", "Everyone"],
    ["followers", "Followers"],
    ["only_me", "Only me"],
  ];
  const row = (key: "following" | "followers", label: string) => (
    <div className="kt-privacy-row">
      <span>
        <strong>{t(label)}</strong>
        <small>{t("Who can see this list")}</small>
      </span>
      <Select
        value={value[key]}
        onValueChange={(v) => void save({ ...value, [key]: v as ListVisibility })}
      >
        <SelectTrigger className="w-36 h-10" aria-label={t(label)}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([v, l]) => (
            <SelectItem key={v} value={v}>
              {t(l)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
  return (
    <section className="kt-card">
      <h2 className="kt-card-title">
        <Lock size={18} /> {t("Privacy")}
      </h2>
      <div className="kt-privacy-row">
        <span>
          <strong>{t("Private account")}</strong>
          <small>
            {t("Only your followers can see your videos. Everyone can still find your profile.")}
          </small>
        </span>
        <Switch
          checked={closed}
          onCheckedChange={(v) => void savePrivate(v)}
          aria-label={t("Private account")}
        />
      </div>
      <div className="kt-privacy-row">
        <span>
          <strong>{t("Show my level")}</strong>
          <small>
            {t(
              "Your level badge in comments, LIVE rooms and your profile. When it is off, nobody sees it and your entrance and level-up effects are not shown.",
            )}
          </small>
        </span>
        <Switch
          checked={showLevel}
          onCheckedChange={(v) => void saveShowLevel(v)}
          aria-label={t("Show my level")}
        />
      </div>
      {row("following", "Following list")}
      {row("followers", "Followers list")}
      {state && (
        <p className={`text-sm mt-2 ${state === "error" ? "text-destructive" : "kt-muted"}`}>
          {t(state === "saving" ? "Saving…" : state === "saved" ? "Saved" : "Try again")}
        </p>
      )}
    </section>
  );
}

export function AccountPage() {
  const { t } = useI18n();
  const run = useServerFn(community);
  const navigate = useNavigate();
  const cache = useQueryClient();
  const { data: me } = useSuspenseQuery(directoryQuery());
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState(true);
  const [social, setSocial] = useState(true);
  const account = useQuery({
    queryKey: ["community-account"],
    queryFn: async () => {
      const r = await community({ data: { op: "account" } });
      if (!("account" in r)) throw new Error("Unavailable");
      return r.account;
    },
  });
  const { locale } = useI18n();
  const dateFmt = (iso: string | null | undefined) =>
    iso
      ? new Date(iso).toLocaleDateString(locale === "ckb" ? "en-GB" : locale, {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : "—";
  const blocked = useQuery({
    queryKey: ["community-blocked"],
    queryFn: async () => {
      const r = await community({ data: { op: "blocked" } });
      if (!("blocked" in r)) throw new Error("Unavailable");
      return { people: r.blocked, live: r.live ?? [] };
    },
  });
  const [liveBusy, setLiveBusy] = useState("");
  return (
    <UserShell>
      <div className="kt-page kt-narrow">
        <header className="kt-page-head">
          <div>
            <h1>{t("Settings")}</h1>
            <p>{t("Account, privacy and notifications")}</p>
          </div>
        </header>
        <section className="kt-card">
          <Link to="/profile/$userId" params={{ userId: me.self.id }} className="kt-user-row">
            <Avatar src={me.self.avatar_url} name={me.self.display_name} size={56} />
            <span>
              <strong>
                {me.self.display_name || me.self.username} <VerifiedTick id={me.self.id} />{" "}
                <LevelBadge level={me.self.level} />
              </strong>
              <small dir="ltr">@{me.self.username}</small>
            </span>
          </Link>
          <dl className="kt-account-facts">
            <div>
              <dt>{t("Signed in as")}</dt>
              <dd dir="ltr">{account.data?.email ?? "…"}</dd>
            </div>
            <div>
              <dt>{t("Sign-in method")}</dt>
              <dd>
                {account.data
                  ? account.data.provider === "google"
                    ? "Google"
                    : t("Email and password")
                  : "…"}
              </dd>
            </div>
            <div>
              <dt>{t("Account created")}</dt>
              <dd>{dateFmt(account.data?.created_at)}</dd>
            </div>
            <div>
              <dt>{t("Username")}</dt>
              <dd>
                <CopyUsername username={me.self.username} />
              </dd>
            </div>
          </dl>
        </section>
        <PasswordCard username={me.self.username} />
        <BlueTickCard coins={me.self.level_coins ?? me.self.total_coins_sent} />
        <BalanceCard />
        <LiveReportsCard />
        <section className="kt-card">
          <h2 className="kt-card-title">
            <Languages size={18} /> {t("Language")}
          </h2>
          <p className="kt-muted text-sm mb-2">
            {t("Choose the language of the app. English is the default.")}
          </p>
          <LanguagePicker wide />
        </section>
        <section className="kt-card kt-apps-card">
          <AppBadges />
        </section>
        <LegalLinks className="is-settings" />
        <AdminEntry />
        {account.data && <FollowPrivacy initial={account.data} userId={me.self.id} />}
        <section className="kt-card">
          <h2 className="kt-card-title">
            <Bell size={18} /> {t("Notifications")}
          </h2>
          <PushToggle />
          <div className="kt-toggle-row">
            <label htmlFor="notify-live">{t("Live notifications")}</label>
            <Switch id="notify-live" checked={live} onCheckedChange={setLive} />
          </div>
          <div className="kt-toggle-row">
            <label htmlFor="notify-social">{t("Social notifications")}</label>
            <Switch id="notify-social" checked={social} onCheckedChange={setSocial} />
          </div>
          <button
            type="button"
            className="kt-btn kt-btn-ghost kt-btn-sm"
            onClick={async () => {
              setNotice("");
              try {
                await authenticatedApi("live/interactions", { op: "preferences", live, social });
                setNotice(t("Saved"));
              } catch {
                setError(t("Try again"));
              }
            }}
          >
            <Save size={16} />
            {t("Save")}
          </button>
          {notice && (
            <p role="status" className="kt-ok">
              {notice}
            </p>
          )}
        </section>
        <section className="kt-card">
          <h2 className="kt-card-title">
            <ShieldBan size={18} /> {t("Blocked users")}
          </h2>
          {blocked.data?.people.map((b) => (
            <div key={b.blocked_id} className="kt-toggle-row">
              <span>{b.profiles?.display_name || b.profiles?.username}</span>
              <button
                type="button"
                className="kt-btn kt-btn-ghost kt-btn-sm"
                onClick={async () => {
                  await run({ data: { op: "social", action: "unblock", target: b.blocked_id } });
                  await blocked.refetch();
                  await cache.invalidateQueries({ queryKey: ["community-directory"] });
                }}
              >
                {t("Unblock")}
              </button>
            </div>
          ))}
          {blocked.data?.people.length === 0 && !blocked.data.live.length && (
            <p className="kt-muted">{t("No results")}</p>
          )}
          {Boolean(blocked.data?.live.length) && (
            <>
              <h3 className="kt-blocked-head">{t("Blocked from your LIVE")}</h3>
              <BlockedPeople
                busy={liveBusy}
                people={(blocked.data?.live ?? []).map((p) => ({
                  ...p,
                  blocked: true,
                  muted: false,
                }))}
                onUndo={(id) => {
                  setLiveBusy(`${id}:unblock`);
                  void run({ data: { op: "live_unblock", target: id } })
                    .then(() => blocked.refetch())
                    .catch(() => undefined)
                    .finally(() => setLiveBusy(""));
                }}
              />
            </>
          )}
        </section>
        <section className="kt-card">
          <button
            type="button"
            className="kt-btn kt-btn-ghost kt-btn-wide"
            onClick={async () => {
              await forgetPushDevice();
              await cache.cancelQueries();
              cache.clear();
              await supabase.auth.signOut({ scope: "local" });
              await navigate({ to: "/auth" });
            }}
          >
            <LogOut size={17} /> {t("Sign out")}
          </button>
        </section>
        <section className="kt-card kt-card-danger">
          <h2 className="kt-card-title">
            <Trash2 size={18} /> {t("Delete account")}
          </h2>
          <p className="kt-muted">
            {t("Financial and moderation history may be retained")}{" "}
            <Link to="/delete-account" className="kt-policy-link is-inline">
              {t("What is deleted and kept")}
            </Link>
          </p>
          <label className="kt-field">
            <span>{t("Type DELETE to confirm")}</span>
            <input
              dir="ltr"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="kt-btn kt-btn-danger"
            disabled={confirmation !== "DELETE" || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await run({ data: { op: "close_account", confirmation: "DELETE" } });
                await forgetPushDevice();
                await cache.cancelQueries();
                cache.clear();
                await supabase.auth.signOut();
                await navigate({ to: "/auth" });
              } catch {
                setError(t("Try again"));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Trash2 size={16} />
            {t("Delete account")}
          </button>
        </section>
        {error && (
          <p role="alert" className="kt-error">
            {error}
          </p>
        )}
      </div>
    </UserShell>
  );
}

/** Shortcut to the admin console, shown only after the server confirms the admin role. */
function AdminEntry() {
  const { t } = useI18n();
  const check = useServerFn(verifyAdmin);
  const admin = useQuery({
    queryKey: ["is-admin"],
    queryFn: () =>
      check().then(
        () => true,
        () => false,
      ),
    staleTime: 10 * 60_000,
    retry: false,
  });
  if (!admin.data) return null;
  return (
    <section className="kt-card kt-admin-entry">
      <h2 className="kt-card-title">
        <ShieldCheck size={18} /> {t("Admin console")}
      </h2>
      <p className="kt-muted text-sm mb-3">
        {t("Manage users, blue ticks, levels, reports and coin packages.")}
      </p>
      <Link to="/admin/users" search={{ page: 0, q: "" }} className="kt-btn kt-btn-grad w-full">
        <ShieldCheck size={16} /> {t("Open admin console")}
      </Link>
    </section>
  );
}

/** Settings: the member's total coin balance (∞ for unlimited wallets), opening the wallet. */
function BalanceCard() {
  const { t, locale } = useI18n();
  // Always fresh here, so a coin top-up shows as soon as Settings opens.
  const query = useQuery({ ...historyQuery(), refetchOnMount: "always", refetchInterval: 30000 });
  const wallet = query.data?.wallet;
  return (
    <Link to="/wallet" className="kt-balance-card">
      <span className="kt-balance-icon">
        <Coins size={22} />
      </span>
      <span className="kt-balance-text">
        <small>{t("Your balance")}</small>
        <strong>
          {!wallet
            ? "…"
            : wallet.unlimited
              ? "∞"
              : wallet.balance.toLocaleString(locale === "ckb" ? "en" : locale)}
        </strong>
      </span>
      <span className="kt-balance-unit">{t("Coins")}</span>
    </Link>
  );
}
