import { createFileRoute } from '@tanstack/react-router';
import { EmptySection } from '@/components/empty-section';
import { pageHead } from '@/lib/validation';
export const Route = createFileRoute('/_authenticated/admin/live-rooms')({ head:()=>pageHead('Live Rooms', 'Manage live rooms in the secured Kurd Tik admin workspace.'), component:()=> <EmptySection section="live-rooms"/> });
