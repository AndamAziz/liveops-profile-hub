/**
 * Every member gets 100 free coins once, so they can send their first gifts. The grant is the
 * existing one-time, row-locked claim_test_coins RPC (ledger + audit in one transaction); it
 * skips administrators and unconfirmed accounts and is safe to call on every wallet read.
 */
export async function grantWelcomeCoins(userId: string) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.rpc("claim_test_coins", { _actor: userId });
  } catch {
    /* the wallet still loads without the bonus */
  }
}
