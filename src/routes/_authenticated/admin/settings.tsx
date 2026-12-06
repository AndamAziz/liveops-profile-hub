import { createFileRoute } from '@tanstack/react-router';
import { EmptySection } from '@/components/empty-section';
import { pageHead } from '@/lib/validation';
export const Route = createFileRoute('/_authenticated/admin/settings')({ head:()=>pageHead('Settings', 'Manage settings in the secured Kurd Tik admin workspace.'), component:()=> <EmptySection section="settings"/> });
