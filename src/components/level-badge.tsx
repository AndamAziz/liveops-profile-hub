import { Shield } from 'lucide-react';
import { badgeForLevel } from '@/lib/phase2-schemas';

export function LevelBadge({ level }: { level: number | null }) {
  const value = level ?? 1;
  const group = badgeForLevel(value);
  return <span className={`level-badge badge-${group}`} title={`${group} · Level ${value}`} aria-label={`${group} level ${value}`}><Shield size={12} />{value}</span>;
}