import { z } from "zod";
import { searchSuggestSchema } from "./smart-search";
import { liveRankSchema } from "./live-rank";
import { verifyStatusSchema } from "./verify-request";
import { welcomeSchema } from "./welcome";
const visibility = z.enum(["everyone", "followers", "only_me"]).catch("everyone");
import type { SupabaseClient } from "@supabase/supabase-js";
import { liveBlocksSchema } from "@/lib/room-blocks";
import type { Database } from "@/integrations/supabase/types";
import type { CommunityRequest } from "./community-schemas";
import {
  directorySchema,
  followAlertsSchema,
  liveReportRowSchema,
  liveReportSchema,
} from "./community-schemas";
import { liveSnapshotSchema } from "./phase3-schemas";
import { cleanLinks, profileLinksSchema } from "./profile-links";
import {
  resellerCustomerSchema,
  resellerDashboardSchema,
  resellerListSchema,
  resellerSentSchema,
} from "./reseller";
import {
  cashoutReason,
  cashoutRequestSchema,
  cashoutStateSchema,
  coinPackageSchema,
} from "./cashout";

/**
 * Every community op used to read the caller's profile first (the busiest query on the
 * database). An open account is remembered for 30s per server process; closing an account
 * forgets it at once (and deletes the sign-in), and the community read RPCs check it too.
 */
const ACTIVE_MS = 30_000;
const activeActors = new Map<string, number>();
function isKnownActive(actor: string) {
  const until = activeActors.get(actor);
  if (until && until > Date.now()) return true;
  activeActors.delete(actor);
  return false;
}
function rememberActive(actor: string) {
  if (activeActors.size >= 5000) activeActors.clear();
  activeActors.set(actor, Date.now() + ACTIVE_MS);
}

export async function communityOperation(
  actor: string,
  client: SupabaseClient<Database>,
  data: CommunityRequest,
) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  if (!isKnownActive(actor)) {
    const active = await client.from("profiles").select("closed_at").eq("id", actor).single();
    if (active.error || active.data.closed_at) throw new Error("Account unavailable");
    rememberActive(actor);
  }
  if (data.op === "directory" || data.op === "profile") {
    const r = await db.rpc("community_snapshot", {
      _actor: actor,
      ...(data.op === "directory"
        ? {
            _q: data.q,
            _page: data.page,
            _feed: data.feed,
            ...(data.target ? { _target: data.target } : {}),
          }
        : { _target: data.target }),
    });
    if (r.error) throw new Error("Unable to load community");
    return directorySchema.parse(r.data);
  }
  if (data.op === "save_profile") {
    const p = data.profile;
    if (p.avatar_url) {
      const avatar = new URL(p.avatar_url);
      const base = new URL(import.meta.env["VITE_SUPABASE_URL"]);
      if (
        avatar.origin !== base.origin ||
        !avatar.pathname.startsWith(`/storage/v1/object/public/profile-avatars/${actor}/`) ||
        avatar.search ||
        avatar.hash
      )
        throw new Error("Use your own uploaded profile photo");
      // A new profile photo is looked at first (src/lib/media-check.ts); the same photo saved
      // again with a new name or bio is not checked twice.
      const now = await db.from("profiles").select("avatar_url").eq("id", actor).single();
      if (now.data?.avatar_url !== p.avatar_url) {
        const { avatarPath, checkOrRemove } = await import("./media-check.server");
        const path = avatarPath(p.avatar_url);
        await checkOrRemove(
          db as unknown as SupabaseClient,
          actor,
          [{ url: p.avatar_url, kind: "image", place: "avatar" }],
          { bucket: "profile-avatars", paths: path ? [path] : [] },
        );
      }
    }
    const r = await db.rpc("update_community_profile", {
      _actor: actor,
      _name: p.display_name,
      _bio: p.bio,
      _username: p.username,
      _avatar: p.avatar_url ?? "",
    });
    if (r.error)
      throw new Error(
        r.error.code === "23505" ? "Username already in use" : "Unable to save profile",
      );
    return { ok: true };
  }
  if (data.op === "history") {
    const { grantWelcomeCoins } = await import("./welcome-coins.server");
    await grantWelcomeCoins(actor);
    const [wallet, ledger, purchases, gifts] = await Promise.all([
      // `unlimited` is newer than the generated types (the owner's never-ending wallet).
      (client as unknown as SupabaseClient)
        .from("wallets")
        .select("balance,test_coins_claimed,unlimited")
        .eq("user_id", actor)
        .single(),
      client
        .from("wallet_ledger")
        .select("id,delta,balance_after,reason,created_at,gift_transaction_id")
        .eq("user_id", actor)
        .order("created_at", { ascending: false })
        .order("id")
        .range(data.page * 25, data.page * 25 + 24),
      client
        .from("purchases")
        .select("id,status,coins,amount_minor,currency,created_at")
        .eq("user_id", actor)
        .order("created_at", { ascending: false })
        .range(data.page * 25, data.page * 25 + 24),
      client
        .from("gift_transactions")
        .select("id,sender_id,recipient_id,quantity,total_coins,created_at,gifts(name)")
        .or(`sender_id.eq.${actor},recipient_id.eq.${actor}`)
        .order("created_at", { ascending: false })
        .range(data.page * 25, data.page * 25 + 24),
    ]);
    if (wallet.error || ledger.error || purchases.error || gifts.error)
      throw new Error("Unable to load wallet history");
    return {
      wallet: z
        .object({
          balance: z.number(),
          test_coins_claimed: z.boolean(),
          unlimited: z.boolean().default(false),
        })
        .parse(wallet.data),
      ledger: ledger.data,
      purchases: purchases.data,
      gifts: gifts.data,
    };
  }
  if (data.op === "account") {
    // own_account_info is newer than the generated types; it reads only the caller's own row.
    const r = await (db as unknown as SupabaseClient).rpc("own_account_info", { _actor: actor });
    if (r.error) throw new Error("Account unavailable");
    return {
      account: z
        .object({
          email: z.string().nullable(),
          created_at: z.string(),
          provider: z.string(),
          last_sign_in_at: z.string().nullable(),
          following_list_visibility: visibility,
          followers_list_visibility: visibility,
          private_account: z.boolean().default(false),
          hide_level: z.boolean().default(false),
        })
        .parse(r.data),
    };
  }
  if (data.op === "privacy") {
    const r = await (db as unknown as SupabaseClient).rpc("set_follow_privacy", {
      _actor: actor,
      _following: data.following,
      _followers: data.followers,
    });
    if (r.error) throw new Error("Unable to save privacy settings");
    return { privacy: { following: data.following, followers: data.followers } };
  }
  if (data.op === "private_account") {
    // set_private_account is newer than the generated types; it changes only the caller's row.
    const r = await (db as unknown as SupabaseClient).rpc("set_private_account", {
      _actor: actor,
      _private: data.private,
    });
    if (r.error) throw new Error("Unable to save privacy settings");
    return { private_account: data.private };
  }
  if (data.op === "live_rank") {
    // LIVEs most active first, with whether the viewer follows / is friends with each host.
    const r = await (db as unknown as SupabaseClient).rpc("live_rank", { _actor: actor });
    if (r.error) throw new Error("Unable to load LIVEs");
    return { rooms: liveRankSchema.parse(r.data ?? []) };
  }
  if (data.op === "search") {
    // Smart search: ranked people (exact, prefix, word, typo) and hashtags (service-only search_suggest).
    const r = await (db as unknown as SupabaseClient).rpc("search_suggest", {
      _actor: actor,
      _q: data.q,
      _limit: data.limit,
    });
    if (r.error) throw new Error("Unable to search");
    return searchSuggestSchema.parse(r.data);
  }
  if (data.op === "konkan_profile" || data.op === "konkan_top") {
    // Konkan levels (service-only konkan_stats): anyone signed in may read a card or the top 50.
    const { konkanProfileSchema, konkanTopSchema } = await import("@/lib/konkan-schemas");
    const sb = db as unknown as SupabaseClient;
    if (data.op === "konkan_top") {
      const r = await sb.rpc("konkan_leaderboard", { _actor: actor, _limit: 50 });
      if (r.error) throw new Error("Unable to load the list");
      return { konkanTop: konkanTopSchema.parse(r.data ?? []) };
    }
    const r = await sb.rpc("konkan_profile", { _user: data.target });
    if (r.error) throw new Error("Unable to load");
    return { konkan: r.data ? konkanProfileSchema.parse(r.data) : null };
  }
  if (data.op === "links") {
    // Website and social links under a bio (service-only profile_links; blocked people see none).
    const r = await (db as unknown as SupabaseClient).rpc("get_profile_links", {
      _actor: actor,
      _target: data.target,
    });
    if (r.error) throw new Error("Unable to load links");
    return { links: profileLinksSchema.parse(r.data ?? {}) };
  }
  if (data.op === "cover" || data.op === "save_cover") {
    // Profile cover photo (service-only get/set_profile_cover; blocked people see none).
    const sb = db as unknown as SupabaseClient;
    if (data.op === "cover") {
      const r = await sb.rpc("get_profile_cover", { _actor: actor, _target: data.target });
      if (r.error) throw new Error("Unable to load");
      return { cover: typeof r.data === "string" ? r.data : null };
    }
    if (data.url) {
      const pic = new URL(data.url);
      const base = new URL(import.meta.env["VITE_SUPABASE_URL"]);
      if (
        pic.origin !== base.origin ||
        !pic.pathname.startsWith(`/storage/v1/object/public/profile-avatars/${actor}/`) ||
        pic.search ||
        pic.hash
      )
        throw new Error("Use your own uploaded picture");
      const { avatarPath, checkOrRemove } = await import("./media-check.server");
      const path = avatarPath(data.url);
      await checkOrRemove(sb, actor, [{ url: data.url, kind: "image", place: "cover" }], {
        bucket: "profile-avatars",
        paths: path ? [path] : [],
      });
    }
    const r = await sb.rpc("set_profile_cover", { _actor: actor, _url: data.url ?? "" });
    if (r.error) throw new Error("Unable to save the cover photo");
    return { cover: typeof r.data === "string" ? r.data : null };
  }
  if (data.op === "welcome" || data.op === "welcome_done") {
    // One-time welcome steps (service-only account_welcome; deploy/account/welcome.sql).
    const sb = db as unknown as SupabaseClient;
    if (data.op === "welcome_done") {
      const r = await sb.rpc("welcome_done", { _actor: actor });
      if (r.error) throw new Error("Unable to save");
      return { ok: true };
    }
    const r = await sb.rpc("welcome_info", { _actor: actor, _limit: 6 });
    if (r.error) throw new Error("Unable to load");
    return { welcome: welcomeSchema.parse(r.data ?? {}) };
  }
  if (data.op === "friends_count") {
    const r = await (db as unknown as SupabaseClient).rpc("friends_count", {
      _actor: actor,
      _target: data.target,
    });
    if (r.error) throw new Error("Unable to load");
    return { friends: typeof r.data === "number" ? r.data : null };
  }
  if (data.op === "remove_follower") {
    const r = await (db as unknown as SupabaseClient).rpc("remove_follower", {
      _actor: actor,
      _follower: data.target,
    });
    if (r.error) throw new Error("Unable to remove this follower");
    return { ok: true, removed: Boolean(r.data) };
  }
  if (data.op === "follow_alerts" || data.op === "set_follow_alerts") {
    // Per-person alerts (service-only follow_alerts; only someone you follow can be set).
    const sb = db as unknown as SupabaseClient;
    const r =
      data.op === "follow_alerts"
        ? await sb.rpc("get_follow_alerts", { _actor: actor, _target: data.target })
        : await sb.rpc("set_follow_alerts", {
            _actor: actor,
            _target: data.target,
            _posts: data.posts ?? null,
            _lives: data.lives ?? null,
          });
    if (r.error) throw new Error("Unable to save notification settings");
    return { alerts: followAlertsSchema.parse(r.data) };
  }
  if (data.op === "save_links") {
    const c = cleanLinks(data.links);
    if (!c.ok) throw new Error(`invalid_link:${c.field}`);
    const r = await (db as unknown as SupabaseClient).rpc("set_profile_links", {
      _actor: actor,
      _website: c.links.website,
      _instagram: c.links.instagram,
      _snapchat: c.links.snapchat,
      _facebook: c.links.facebook,
      _tiktok: c.links.tiktok,
      _youtube: c.links.youtube,
      _whatsapp: c.links.whatsapp,
      _telegram: c.links.telegram,
    });
    if (r.error) throw new Error("Unable to save links");
    return { links: profileLinksSchema.parse(r.data ?? {}) };
  }
  if (
    data.op === "reseller_list" ||
    data.op === "reseller_dashboard" ||
    data.op === "reseller_lookup" ||
    data.op === "reseller_send"
  ) {
    // Coin resellers (service-only, caller-verified RPCs; a reseller only moves coins they own).
    const rpc = (db as unknown as SupabaseClient).rpc.bind(db as unknown as SupabaseClient);
    if (data.op === "reseller_list") {
      const r = await rpc("reseller_list", { _actor: actor });
      if (r.error) throw new Error("Unable to load resellers");
      return { resellers: resellerListSchema.parse(r.data ?? {}) };
    }
    if (data.op === "reseller_dashboard") {
      const r = await rpc("reseller_dashboard", { _actor: actor });
      if (r.error)
        throw new Error(r.error.code === "42501" ? "Reseller required" : "Unable to load");
      return { dashboard: resellerDashboardSchema.parse(r.data) };
    }
    if (data.op === "reseller_lookup") {
      const r = await rpc("reseller_customer", { _actor: actor, _username: data.username });
      if (r.error)
        throw new Error(r.error.code === "42501" ? "Reseller required" : "Unable to load");
      return { customer: resellerCustomerSchema.parse(r.data ?? null) };
    }
    const r = await rpc("reseller_transfer", {
      _actor: actor,
      _username: data.username,
      _amount: data.amount,
      _key: data.key,
      _note: data.note,
    });
    if (r.error) {
      const m = r.error.message ?? "";
      throw new Error(
        r.error.code === "P0002"
          ? "User not found"
          : r.error.code === "42501"
            ? "Reseller required"
            : /Not enough coins|yourself/.test(m)
              ? m
              : "Unable to send coins",
      );
    }
    return { sent: resellerSentSchema.parse(r.data) };
  }
  if (
    data.op === "cashout_status" ||
    data.op === "cashout_request" ||
    data.op === "cashout_cancel" ||
    data.op === "coin_packages"
  ) {
    // Cash out (service-only, caller-verified RPCs): gift coins after the hold, sold back for money.
    const sb = db as unknown as SupabaseClient;
    if (data.op === "coin_packages") {
      const r = await sb.rpc("coin_package_list");
      if (r.error) throw new Error("Unable to load coin packages");
      return { packages: z.array(coinPackageSchema).parse(r.data ?? []) };
    }
    if (data.op === "cashout_request" || data.op === "cashout_cancel") {
      const r =
        data.op === "cashout_request"
          ? await sb.rpc("cashout_request", {
              _actor: actor,
              _coins: data.coins,
              _full_name: data.full_name,
              _phone: data.phone,
              _city: data.city,
              _key: data.key,
            })
          : await sb.rpc("cashout_cancel", { _actor: actor, _id: data.id });
      if (r.error)
        throw new Error(cashoutReason(r.error.message ?? "", "Unable to send the request"));
      cashoutRequestSchema.parse(r.data);
    }
    const r = await sb.rpc("cashout_status", { _actor: actor });
    if (r.error) throw new Error("Unable to load cash out");
    return { cashout: cashoutStateSchema.parse(r.data) };
  }
  if (data.op === "live_place") {
    // The host's position becomes a country / Kurdish city here; the position itself is never
    // stored or logged (service-only set_live_place checks the host and the LIVE).
    const { placeFromPosition } = await import("./live-place.server");
    const place = placeFromPosition(data.lat, data.lon);
    if (!place) return { place: null };
    const r = await (db as unknown as SupabaseClient).rpc("set_live_place", {
      _actor: actor,
      _room: data.room,
      _country: place.country,
      _city: place.city ?? "",
    });
    if (r.error) throw new Error("Unable to save this setting");
    return { place };
  }
  if (data.op === "hide_level") {
    // Settings switch: hide my level badge everywhere (presentation only).
    const r = await (db as unknown as SupabaseClient).rpc("set_hide_level", {
      _actor: actor,
      _hide: data.hide,
    });
    if (r.error) throw new Error("Unable to save this setting");
    return { hide_level: data.hide };
  }
  if (data.op === "verify_status" || data.op === "verify_request") {
    // Blue tick requests (service-only, caller-verified): level 69 may ask, the owner decides.
    const sb = db as unknown as SupabaseClient;
    const r = await sb.rpc(
      data.op === "verify_request" ? "request_verification" : "my_verify_request",
      {
        _actor: actor,
      },
    );
    if (r.error) {
      const m = r.error.message ?? "";
      throw new Error(
        /Level 69 required|Already verified|Try again later/.test(m)
          ? m
          : "Unable to send the request",
      );
    }
    return verifyStatusSchema.parse(r.data);
  }
  if (data.op === "notifications") {
    // Service read scoped to the verified caller; the actor profile is a public projection.
    const r = await (db as unknown as SupabaseClient)
      .from("notifications")
      .select(
        "id,kind,title,body,read_at,created_at,actor:profiles!notifications_actor_id_fkey(id,display_name,username,avatar_url,closed_at)",
      )
      .eq("user_id", actor)
      .order("created_at", { ascending: false })
      .limit(50);
    if (r.error) throw new Error("Unable to load notifications");
    const person = z
      .object({
        id: z.string(),
        display_name: z.string(),
        username: z.string().nullable(),
        avatar_url: z.string().nullable(),
        closed_at: z.string().nullable(),
      })
      .nullable()
      .catch(null);
    return {
      notifications: z
        .array(
          z.object({
            id: z.string(),
            kind: z.string(),
            title: z.string(),
            body: z.string().nullable(),
            read_at: z.string().nullable(),
            created_at: z.string(),
            actor: person,
          }),
        )
        .parse(r.data)
        .map(({ actor: a, ...n }) => ({
          ...n,
          actor:
            a && !a.closed_at
              ? { id: a.id, name: a.display_name, username: a.username, avatar_url: a.avatar_url }
              : null,
        })),
    };
  }
  if (data.op === "live_unblock") {
    // LIVE blocks follow the host to every LIVE (host_live_blocks); this lifts one everywhere.
    const r = await (db as unknown as SupabaseClient).rpc("host_live_unblock", {
      _actor: actor,
      _target: data.target,
    });
    if (r.error) throw new Error("Unable to unblock");
    return { ok: true as const };
  }
  if (data.op === "blocked") {
    // Also the people blocked from your LIVEs (additive `live`, host_live_blocks): a block made
    // in a LIVE once showed in no list at all.
    const [r, live] = await Promise.all([
      db
        .from("user_blocks")
        .select("blocked_id,profiles!user_blocks_blocked_id_fkey(display_name,username)")
        .eq("blocker_id", actor)
        .order("created_at", { ascending: false })
        .limit(100),
      (db as unknown as SupabaseClient).rpc("my_live_blocks", { _actor: actor }),
    ]);
    if (r.error) throw new Error("Unable to load blocked users");
    return { blocked: r.data, live: liveBlocksSchema.parse(live.error ? [] : (live.data ?? [])) };
  }
  if (data.op === "room") {
    // The three reads run together: opening a LIVE waits for the slowest, not for all three.
    const [r, blocks, media] = await Promise.all([
      db.rpc("room_presentation", { _actor: actor, _room: data.room }),
      db
        .from("user_blocks")
        .select("blocker_id,blocked_id")
        .or(`blocker_id.eq.${actor},blocked_id.eq.${actor}`),
      db
        .from("live_rooms")
        .select("media_state,test_only,status")
        .eq("id", data.room)
        .maybeSingle(),
    ]);
    if (r.error) {
      // Tell an ended LIVE apart from a refused one, so viewers still inside can leave cleanly.
      throw new Error(media.data?.status === "ended" ? "LIVE ended" : "Room access denied");
    }
    const snapshot = liveSnapshotSchema.parse(r.data);
    if (blocks.error) throw new Error("Unable to verify room access");
    const hidden = new Set(
      (blocks.data ?? []).map((b) => (b.blocker_id === actor ? b.blocked_id : b.blocker_id)),
    );
    if (media.error || !media.data) throw new Error("Unable to load media state");
    const presentation =
      r.data && typeof r.data === "object" && !Array.isArray(r.data)
        ? r.data["presentation"]
        : null;
    return {
      ...snapshot,
      media: { media_state: media.data.media_state, test_only: media.data.test_only },
      presentation,
      messages: snapshot.messages.filter((m) => !hidden.has(m.user_id)),
    };
  }
  if (data.op === "verified") {
    // Ids of verified (blue tick) accounts only — public, like the tick itself.
    // Also the accounts that hide their level badge (additive): both are public presentation.
    // Founders (additive): accounts that were here during the free test period, also public.
    const [r, hidden, founders] = await Promise.all([
      (db as unknown as SupabaseClient).rpc("verified_accounts"),
      (db as unknown as SupabaseClient).rpc("hidden_level_accounts"),
      (db as unknown as SupabaseClient).rpc("founder_accounts"),
    ]);
    if (r.error) throw new Error("Unable to load verified accounts");
    return {
      verified: z.array(z.string()).parse(r.data ?? []),
      hiddenLevels: hidden.error ? [] : z.array(z.string()).parse(hidden.data ?? []),
      founders: founders.error ? [] : z.array(z.string()).parse(founders.data ?? []),
    };
  }
  if (data.op === "live_report") {
    // Host-only analytics for one LIVE (the RPC checks the caller hosts it or is an admin).
    const r = await (db as unknown as SupabaseClient).rpc("live_room_report", {
      _actor: actor,
      _room: data.room,
    });
    if (r.error) throw new Error("Report unavailable");
    return { report: liveReportSchema.parse(r.data) };
  }
  if (data.op === "live_reports") {
    const r = await (db as unknown as SupabaseClient).rpc("my_live_reports", { _actor: actor });
    if (r.error) throw new Error("Reports unavailable");
    return { reports: z.array(liveReportRowSchema).parse(r.data ?? []) };
  }
  if (data.op === "close_account") {
    activeActors.delete(actor);
    // Collect the person's video and story files first: closing deletes their rows.
    const media = await accountMediaPaths(db, actor);
    const r = await db.rpc("close_community_account", { _actor: actor });
    if (r.error)
      throw new Error("Unable to close account. Administrator accounts cannot be deleted here.");
    const auth = await db.auth.admin.deleteUser(actor, true);
    if (!auth.error)
      await db
        .from("account_deletions")
        .update({ auth_deleted_at: new Date().toISOString() })
        .eq("user_id", actor);
    await cleanupAvatarFiles(actor);
    await removeVideoFiles(db, media);
    return { closed: true, authCleanupPending: Boolean(auth.error) };
  }
  const action =
    data.op === "social" ? data.action : data.op === "report" ? "report" : "notification_read";
  const r = await db.rpc("community_action", {
    _actor: actor,
    _action: action,
    ...(data.op === "social"
      ? { _target: data.target }
      : data.op === "report"
        ? {
            ...(data.target ? { _target: data.target } : {}),
            ...(data.room ? { _room: data.room } : {}),
            _reason: data.reason,
            _details: data.details,
          }
        : { _entity: data.id }),
  });
  if (r.error) throw new Error("Action not permitted");
  return { id: r.data };
}

/** Every stored video, thumbnail and story file of one account (in the "videos" bucket). */
async function accountMediaPaths(admin: unknown, actor: string): Promise<string[]> {
  const db = admin as SupabaseClient;
  const [videos, stories] = await Promise.all([
    db.from("videos").select("video_path,thumb_path").eq("author_id", actor).limit(5000),
    db.from("stories").select("media_path").eq("user_id", actor).limit(5000),
  ]);
  const paths = new Set<string>();
  for (const v of (videos.data ?? []) as {
    video_path: string | null;
    thumb_path: string | null;
  }[]) {
    if (v.video_path) paths.add(v.video_path);
    if (v.thumb_path) paths.add(v.thumb_path);
  }
  for (const st of (stories.data ?? []) as { media_path: string | null }[])
    if (st.media_path) paths.add(st.media_path);
  // Uploads that never became a video or story live in the same folders.
  for (const folder of [actor, `${actor}/stories`]) {
    const list = await db.storage.from("videos").list(folder, { limit: 1000 });
    for (const f of list.data ?? []) if (f.id) paths.add(`${folder}/${f.name}`);
  }
  // Their own sounds (a post's sound, songs added from the phone) go with the account.
  const sounds = await db
    .from("sounds")
    .select("audio_path")
    .eq("owner_id", actor)
    .in("kind", ["original", "upload"])
    .limit(5000);
  const own = ((sounds.data ?? []) as { audio_path: string | null }[])
    .map((x) => x.audio_path)
    .filter((p): p is string => Boolean(p && /^sounds\/[0-9a-f-]{36}\.m4a$/.test(p)));
  return [...[...paths].filter((p) => p.startsWith(`${actor}/`)), ...own];
}

async function removeVideoFiles(admin: unknown, paths: string[]) {
  const db = admin as SupabaseClient;
  for (let i = 0; i < paths.length; i += 100)
    await db.storage.from("videos").remove(paths.slice(i, i + 100));
}

export async function cleanupAvatarFiles(actor: string) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  // Bounded batch; unfinished storage cleanup remains in the durable admin queue.
  const files = await db.storage.from("profile-avatars").list(actor, { limit: 1000 });
  if (files.error) return;
  const paths = files.data.map((f) => `${actor}/${f.name}`);
  if (paths.length && (await db.storage.from("profile-avatars").remove(paths)).error) return;
  if (files.data.length < 1000)
    await db
      .from("account_deletions")
      .update({ storage_deleted_at: new Date().toISOString() })
      .eq("user_id", actor);
}
