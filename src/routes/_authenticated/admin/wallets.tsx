import { createFileRoute } from '@tanstack/react-router';
import { WalletsPage } from '@/components/wallets-page';
import { walletsQuery } from '@/lib/admin-queries';
import { listSearch } from '@/lib/phase2-schemas';
import { pageHead } from '@/lib/validation';
export const Route = createFileRoute('/_authenticated/admin/wallets')({ validateSearch: listSearch, loaderDeps: ({ search }) => search, loader: ({ context, deps }) => context.queryClient.ensureQueryData(walletsQuery(deps)), head: () => pageHead('Wallets', 'Read-only coin balances for the Kurd Tik community.'), component: Wallets });
function Wallets() { const input = Route.useSearch(); const navigate = Route.useNavigate(); return <WalletsPage input={input} onSearch={search => { void navigate({ search }); }} />; }
