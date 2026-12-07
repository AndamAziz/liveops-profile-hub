/**
 * A member's display name on one line. Decorated names (symbols, emoji, mixed scripts such as
 * "▂▃▅▇█🦂November🦂█▇▅▃▂") stay whole: no wrapping mid-name, isolated from the surrounding text
 * direction, and cut with an ellipsis when there is no room.
 */
export function DisplayName({ name, className = "" }: { name: string; className?: string }) {
  return (
    <bdi className={`kt-name ${className}`} title={name}>
      {name}
    </bdi>
  );
}
