import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "./validation";
import { giftEditSchema, listSchema } from "./phase2-schemas";
import { z } from "zod";

export const adminAccess = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ context, next }) => {
    const { data, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error) throw new Error("Unable to verify access.");
    assertAdmin(data);
    return next();
  });
const pageSize = 25;
const searchPattern = (q: string) => `%${q.replace(/[\\%_]/g, "")}%`;

export const listGifts = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(listSchema)
  .handler(async ({ context, data }) => {
    let query = context.supabase
      .from("gifts")
      .select("id,name,coin_cost,rarity,art_key,animation_type,active,created_at", {
        count: "exact",
      });
    if (data.q) query = query.ilike("name", searchPattern(data.q));
    const result = await query
      .order("coin_cost")
      .order("id")
      .range(data.page * pageSize, (data.page + 1) * pageSize - 1);
    if (result.error) throw new Error("Unable to load gifts.");
    return { rows: result.data ?? [], count: result.count ?? 0 };
  });
export const saveGift = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(giftEditSchema)
  .handler(async ({ context, data }) => {
    const { id, ...values } = data;
    const query = id
      ? context.supabase.from("gifts").update(values).eq("id", id)
      : context.supabase.from("gifts").insert(values);
    const result = await query.select("id").single();
    if (result.error) throw new Error("Unable to save gift.");
    return { id: result.data.id };
  });
export const setGiftVisibility = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(z.object({ id: z.uuid(), active: z.boolean() }).strict())
  .handler(async ({ context, data }) => {
    const result = await context.supabase
      .from("gifts")
      .update({ active: data.active })
      .eq("id", data.id)
      .select("id")
      .single();
    if (result.error) throw new Error("Unable to change gift visibility.");
    return { id: result.data.id };
  });
export const listUsers = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(listSchema)
  .handler(async ({ context, data }) => {
    let query = context.supabase
      .from("profiles")
      .select("id,display_name,avatar_url,bio,total_coins_sent,level,created_at", {
        count: "exact",
      });
    if (data.q) query = query.ilike("display_name", searchPattern(data.q));
    const result = await query
      .order("created_at", { ascending: false })
      .order("id")
      .range(data.page * pageSize, (data.page + 1) * pageSize - 1);
    if (result.error) throw new Error("Unable to load users.");
    return { rows: result.data ?? [], count: result.count ?? 0 };
  });
export const listWallets = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(listSchema)
  .handler(async ({ context, data }) => {
    let query = context.supabase
      .from("wallets")
      .select("id,balance,updated_at,user_id,profiles!inner(display_name,level)", {
        count: "exact",
      });
    if (data.q) query = query.ilike("profiles.display_name", searchPattern(data.q));
    const result = await query
      .order("updated_at", { ascending: false })
      .order("id")
      .range(data.page * pageSize, (data.page + 1) * pageSize - 1);
    if (result.error) throw new Error("Unable to load wallets.");
    return { rows: result.data ?? [], count: result.count ?? 0 };
  });
export const userActivity = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(z.object({ userId: z.uuid() }).strict())
  .handler(async ({ context, data }) => {
    const [chat, levels] = await Promise.all([
      context.supabase
        .from("chat_messages")
        .select("id,body,created_at,profiles(display_name,level)")
        .eq("user_id", data.userId)
        .order("created_at", { ascending: false })
        .limit(20),
      context.supabase
        .from("level_up_events")
        .select("id,event_type,previous_level,new_level,total_coins_sent,created_at")
        .eq("user_id", data.userId)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    if (chat.error || levels.error) throw new Error("Unable to load user activity.");
    return { chat: chat.data ?? [], levels: levels.data ?? [] };
  });
