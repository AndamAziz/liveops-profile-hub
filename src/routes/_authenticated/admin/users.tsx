import { createFileRoute } from '@tanstack/react-router';
import { EmptySection } from '@/components/empty-section';
import { pageHead } from '@/lib/validation';
export const Route = createFileRoute('/_authenticated/admin/users')({ head:()=>pageHead('Users', 'Manage users in the secured LiveOps admin workspace.'), component:()=> <EmptySection section="users"/> });
