import { createFileRoute } from '@tanstack/react-router';
import { EmptySection } from '@/components/empty-section';
import { pageHead } from '@/lib/validation';
export const Route = createFileRoute('/_authenticated/admin/gifts')({ head:()=>pageHead('Gifts', 'Manage gifts in the secured LiveOps admin workspace.'), component:()=> <EmptySection section="gifts"/> });
