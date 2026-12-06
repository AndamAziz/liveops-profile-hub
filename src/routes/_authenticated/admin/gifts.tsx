import { createFileRoute } from '@tanstack/react-router';
import { GiftsPage } from '@/components/gifts-page';
import { giftsQuery } from '@/lib/admin-queries';
import { listSearch } from '@/lib/phase2-schemas';
import { pageHead } from '@/lib/validation';
export const Route = createFileRoute('/_authenticated/admin/gifts')({ validateSearch: listSearch, loaderDeps: ({ search }) => search, loader: ({ context, deps }) => context.queryClient.ensureQueryData(giftsQuery(deps)), head: () => pageHead('Gift catalog', 'Manage the original Kurdish-themed gift catalog in Kurd Tik.'), component: Gifts });
function Gifts() { const input = Route.useSearch(); const navigate = Route.useNavigate(); return <GiftsPage input={input} onSearch={search => { void navigate({ search }); }} />; }
