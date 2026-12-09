type Supporter = {
  user_id: string;
  name: string;
  avatar_url: string | null;
  points: number;
  /** Optional gift count, added up like the points. */
  gifts?: number;
};

/**
 * A 2 vs 2 team's top gifters: both teammates' top supporters merged (someone who supported
 * both hosts counts once with their points added), most points first, at most `max`.
 */
export function teamSupporters<T extends Supporter>(lists: T[][], max = 3): T[] {
  const byUser = new Map<string, T>();
  for (const list of lists)
    for (const s of list) {
      const seen = byUser.get(s.user_id);
      byUser.set(
        s.user_id,
        seen
          ? {
              ...seen,
              points: seen.points + s.points,
              ...(seen.gifts !== undefined && s.gifts !== undefined
                ? { gifts: seen.gifts + s.gifts }
                : {}),
            }
          : { ...s },
      );
    }
  return [...byUser.values()]
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    .slice(0, max);
}
