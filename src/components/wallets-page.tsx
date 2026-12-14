import { useSuspenseQuery } from "@tanstack/react-query";
import { Coins } from "lucide-react";
import { walletsQuery } from "@/lib/admin-queries";
import type { ListInput } from "@/lib/phase2-schemas";
import { AdminHeading, ListToolbar, Pagination } from "./admin-list";
import { LevelBadge } from "./level-badge";
import { AdminCoinGrant } from "./admin-coin-grant";
import { AdminResellers } from "./admin-resellers";

export function WalletsPage({
  input,
  onSearch,
}: {
  input: ListInput;
  onSearch: (input: ListInput) => void;
}) {
  const { data } = useSuspenseQuery(walletsQuery(input));
  return (
    <main className="workspace operational-workspace">
      <AdminHeading title="Wallets" subtitle="Coin balances, and coins you add to members." />
      <AdminCoinGrant />
      <AdminResellers />
      <ListToolbar input={input} onSearch={onSearch} count={data.count} label="wallets" />
      <div className="data-table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Wallet ID</th>
              <th>Coin balance</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((wallet) => (
              <tr key={wallet.id}>
                <td>
                  <div className="user-name">
                    <strong>{wallet.profiles?.display_name || "Unnamed user"}</strong>
                    <LevelBadge level={wallet.profiles?.level ?? 1} />
                  </div>
                </td>
                <td>
                  <span className="record-id" title={wallet.id}>
                    {wallet.id.slice(0, 8)}…
                  </span>
                </td>
                <td>
                  <span className="coin-price">
                    <Coins size={14} />
                    {wallet.balance.toLocaleString()}
                  </span>
                </td>
                <td>{new Date(wallet.updated_at).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.rows.length === 0 && <div className="no-results">No wallets found.</div>}
      <Pagination input={input} count={data.count} onChange={onSearch} />
    </main>
  );
}
