import { LevelBadge } from './level-badge';
export function ChatMessage({ name, level, body }: { name: string; level: number | null; body: string }) {
  return <div className="chat-message"><div className="user-name"><strong>{name || 'Unnamed user'}</strong><LevelBadge level={level} /></div><p>{body}</p></div>;
}