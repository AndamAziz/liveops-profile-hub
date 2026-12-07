import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const getTestAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [profile, wallet, role, gifts] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("id,display_name,avatar_url,bio,level,total_coins_sent")
        .eq("id", context.userId)
        .single(),
      context.supabase
        .from("wallets")
        .select("balance,test_coins_claimed")
        .eq("user_id", context.userId)
        .single(),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      context.supabase
        .from("gifts")
        .select("id,name,coin_cost,rarity,art_key")
        .eq("active", true)
        .order("coin_cost")
        .order("id")
        .limit(100),
    ]);
    if (profile.error || wallet.error || role.error || gifts.error)
      throw new Error("Unable to load your account.");
    if (role.data) return { admin: true as const };
    // The test room is a deliberately seeded fixture, not an arbitrary live-room directory.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const room = await supabaseAdmin
      .from("live_rooms")
      .select("id,title,host_id,profiles!live_rooms_host_id_fkey(display_name)")
      .eq("title", "Kurd Tik Test Room")
      .eq("status", "live")
      .neq("host_id", context.userId)
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (room.error) throw new Error("Unable to load the test room.");
    return {
      admin: false as const,
      profile: profile.data,
      wallet: wallet.data,
      gifts: gifts.data,
      room: room.data,
    };
  });

export const claimTestCoins = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.rpc("claim_test_coins", { _actor: context.userId });
    if (result.error)
      throw new Error("Unable to claim test coins. A confirmed normal-user account is required.");
    return { balance: result.data };
  });

export const sendTestGift = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({ giftId: z.uuid(), roomId: z.uuid(), idempotencyKey: z.uuid() }).strict(),
  )
  .handler(async ({ context, data }) => {
    const role = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (role.error || role.data) throw new Error("Normal-user account required.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const room = await supabaseAdmin
      .from("live_rooms")
      .select("host_id")
      .eq("id", data.roomId)
      .eq("title", "Kurd Tik Test Room")
      .eq("status", "live")
      .single();
    if (room.error) throw new Error("The test room is unavailable.");
    const result = await supabaseAdmin.rpc("process_gift", {
      _sender_id: context.userId,
      _recipient_id: room.data.host_id,
      _room_id: data.roomId,
      _gift_id: data.giftId,
      _quantity: 1,
      _idempotency_key: data.idempotencyKey,
    });
    if (result.error) throw new Error("Gift not sent. Check your balance and room access.");
    return { transactionId: result.data };
  });
