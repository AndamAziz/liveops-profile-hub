import { createFileRoute } from '@tanstack/react-router';
import { EmptySection } from '@/components/empty-section';
import { pageHead } from '@/lib/validation';
export const Route = createFileRoute('/_authenticated/admin/wallets')({ head:()=>pageHead('Wallets', 'Manage wallets in the secured LiveOps admin workspace.'), component:()=> <EmptySection section="wallets"/> });
