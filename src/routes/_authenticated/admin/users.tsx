import { createFileRoute } from '@tanstack/react-router';
import { UsersPage } from '@/components/users-page';
import { usersQuery } from '@/lib/admin-queries';
import { listSearch } from '@/lib/phase2-schemas';
import { pageHead } from '@/lib/validation';
export const Route = createFileRoute('/_authenticated/admin/users')({ validateSearch: listSearch, loaderDeps: ({ search }) => search, loader: ({ context, deps }) => context.queryClient.ensureQueryData(usersQuery(deps)), head: () => pageHead('Users', 'View Kurd Tik users, gift levels and level-up history.'), component: Users });
function Users() { const input = Route.useSearch(); const navigate = Route.useNavigate(); return <UsersPage input={input} onSearch={search => { void navigate({ search }); }} />; }
