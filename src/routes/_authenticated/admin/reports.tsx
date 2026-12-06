import { createFileRoute } from '@tanstack/react-router';
import { EmptySection } from '@/components/empty-section';
import { pageHead } from '@/lib/validation';
export const Route = createFileRoute('/_authenticated/admin/reports')({ head:()=>pageHead('Reports', 'Manage reports in the secured Kurd Tik admin workspace.'), component:()=> <EmptySection section="reports"/> });
