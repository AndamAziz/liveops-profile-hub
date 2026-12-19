import { useState } from 'react';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { MessageSquare, ChevronRight, ArrowUp, LoaderCircle } from 'lucide-react';
import { activityQuery, usersQuery } from '@/lib/admin-queries';
import type { ListInput } from '@/lib/phase2-schemas';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { AdminHeading, ListToolbar, Pagination } from './admin-list';
import { LevelBadge } from './level-badge';
import { ChatMessage } from './chat-message';
import { ModerationPanel } from './moderation-panel';
import { HostAccessPanel } from './host-access-panel';
import { VerifyRequestsPanel } from './verify-requests-panel';
import { FoundersPanel } from './founders-panel';

function UserActivity({ userId }: { userId: string }) {
  const { data, isPending, error } = useQuery(activityQuery(userId));
  if (isPending) return <div className="no-results"><LoaderCircle className="spinner" /></div>;
  if (error || !data) return <p role="alert" className="form-error">Unable to load activity.</p>;
  return <div className="activity-sections"><HostAccessPanel userId={userId} /><ModerationPanel userId={userId} /><h3>Level history</h3>{data.levels.length === 0 && <p className="muted-copy">No level-ups yet.</p>}{data.levels.map(event => <div className="level-event" key={event.id}><ArrowUp size={16} /><div><strong>Level {event.previous_level} → {event.new_level}</strong><span>{event.total_coins_sent.toLocaleString()} coins sent · {new Date(event.created_at).toLocaleDateString()}</span></div><LevelBadge level={event.new_level} /></div>)}<h3><MessageSquare size={16} />Recent chat</h3>{data.chat.length === 0 && <p className="muted-copy">No messages yet.</p>}{data.chat.map(message => <ChatMessage key={message.id} name={message.profiles?.display_name ?? ''} level={message.profiles?.level ?? 1} body={message.body} />)}</div>;
}
export function UsersPage({ input, onSearch }: { input: ListInput; onSearch: (input: ListInput) => void }) {
  const { data } = useSuspenseQuery(usersQuery(input));
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(null);
  return <main className="workspace operational-workspace"><AdminHeading title="Users" subtitle="Your community, one connection at a time." /><VerifyRequestsPanel /><FoundersPanel /><div className="level-legend">{[1,11,21,31,41,51,61].map(level => <div key={level}><LevelBadge level={level} /><span>{level}–{level === 61 ? 69 : level + 9}</span></div>)}</div><ListToolbar input={input} onSearch={onSearch} count={data.count} label="users" /><div className="data-table-scroll"><table className="data-table"><thead><tr><th>User</th><th>Total coins sent</th><th>Joined</th><th>Activity</th></tr></thead><tbody>{data.rows.map(user => <tr key={user.id}><td><div className="user-cell"><span className="user-avatar">{(user.display_name || 'U').slice(0,1).toUpperCase()}</span><div><div className="user-name"><strong>{user.display_name || 'Unnamed user'}</strong><LevelBadge level={user.level} /></div><span className="record-id" title={user.id}>{user.id.slice(0,8)}…</span></div></div></td><td className="numeric">{user.total_coins_sent.toLocaleString()}</td><td>{new Date(user.created_at).toLocaleDateString()}</td><td><Button variant="ghost" size="icon" aria-label={`View activity for ${user.display_name || 'Unnamed user'}`} title="View user activity" onClick={() => setSelected({ id: user.id, name: user.display_name || 'Unnamed user' })}><ChevronRight /></Button></td></tr>)}</tbody></table></div>{data.rows.length === 0 && <div className="no-results">No users found.</div>}<Pagination input={input} count={data.count} onChange={onSearch} /><Dialog open={selected !== null} onOpenChange={open => { if (!open) setSelected(null); }}><DialogContent className="activity-dialog"><DialogHeader><DialogTitle>{selected?.name}</DialogTitle><DialogDescription>User activity</DialogDescription></DialogHeader>{selected && <UserActivity userId={selected.id} />}</DialogContent></Dialog></main>;
}