import { createFileRoute } from '@tanstack/react-router';
import { EmptySection } from '@/components/empty-section';
import { pageHead } from '@/lib/validation';
export const Route = createFileRoute('/_authenticated/admin/pk-battles')({ head:()=>pageHead('PK Battles', 'Manage pk battles in the secured Kurd Tik admin workspace.'), component:()=> <EmptySection section="pk-battles"/> });
