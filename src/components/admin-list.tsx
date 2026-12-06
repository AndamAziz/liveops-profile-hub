import { useState, type FormEvent, type ReactNode } from 'react';
import { Search, ChevronLeft, ChevronRight, LockKeyhole } from 'lucide-react';
import { Button } from './ui/button';
import type { ListInput } from '@/lib/phase2-schemas';

export function AdminHeading({ title, subtitle, action, readOnly = false }: { title: string; subtitle: string; action?: ReactNode; readOnly?: boolean }) {
  return <div className="page-heading"><div><div className="eyebrow">KURD TIK / WORKSPACE</div><h1>{title}</h1><p>{subtitle}</p></div>{readOnly ? <span className="read-only"><LockKeyhole size={13} />Read only</span> : action}</div>;
}
export function ListToolbar({ input, onSearch, count, label }: { input: ListInput; onSearch: (input: ListInput) => void; count: number; label: string }) {
  const [q, setQ] = useState(input.q);
  function submit(event: FormEvent) { event.preventDefault(); onSearch({ page: 0, q }); }
  return <div className="list-toolbar"><span className="list-count">{count.toLocaleString()} {label}</span><form onSubmit={submit} className="list-search"><Search size={16} /><input aria-label={`Search ${label}`} placeholder={`Search ${label}…`} value={q} maxLength={80} onChange={e => setQ(e.target.value)} /><Button type="submit" variant="ghost" size="icon" aria-label="Search" title="Search"><ChevronRight size={16} /></Button></form></div>;
}
export function Pagination({ input, count, onChange }: { input: ListInput; count: number; onChange: (input: ListInput) => void }) {
  const pages = Math.max(1, Math.ceil(count / 25));
  return <div className="list-pagination"><span>{count === 0 ? 'No results' : `${input.page * 25 + 1}–${Math.min((input.page + 1) * 25, count)} of ${count}`}</span><div><Button variant="ghost" size="icon" aria-label="Previous page" title="Previous page" disabled={input.page === 0} onClick={() => onChange({ ...input, page: input.page - 1 })}><ChevronLeft /></Button><span>Page {input.page + 1} of {pages}</span><Button variant="ghost" size="icon" aria-label="Next page" title="Next page" disabled={input.page + 1 >= pages} onClick={() => onChange({ ...input, page: input.page + 1 })}><ChevronRight /></Button></div></div>;
}