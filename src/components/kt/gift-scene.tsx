import { useEffect, useMemo } from "react";
import { GiftArt } from "../gift-art";
import { Avatar } from "./avatar";
import { playGiftSound } from "@/lib/gift-sound";

export type SceneGift = {
  id: string;
  name: string;
  art: string;
  sender: string;
  /** The sender's id (cheap repeats of one sender's gift merge into one scene). */
  senderId?: string;
  avatar?: string | null;
  /** Sender level, for the badge on the video gift's name pill. */
  level?: number | null;
  type: string;
  quantity: number;
  /** Who the gift is for (face gifts land on that person's face). */
  target?: string | null;
  /** The recipient's name (shown on the video gift's sender pill). */
  to?: string | undefined;
};

/** Particles that suit each gift: embers for fire, drops for water, snow on Halgurd, etc. */
const PARTICLE: Record<string, string> = {
  fire: "ember",
  newroz: "ember",
  waterfall: "drop",
  halgurd: "snow",
  lalish: "light",
  castle: "firework",
  eagle: "feather",
  peshmerga: "confetti",
  sun_flag: "confetti",
  daf: "note",
  tembur: "note",
  dance: "note",
  dress: "sparkle",
};

/**
 * Full-stage animation for medium and fullscreen gifts: the art flies in over a themed
 * backdrop with particles, and its synthesised sound plays once.
 */
export function GiftScene({ gift }: { gift: SceneGift }) {
  const kind = PARTICLE[gift.art] ?? "sparkle";
  const parts = useMemo(
    () =>
      Array.from({ length: gift.type === "fullscreen" ? 28 : 16 }, (_, i) => ({
        i,
        left: Math.round(Math.random() * 100),
        delay: Math.round(Math.random() * 1800),
        dur: 1800 + Math.round(Math.random() * 2200),
        size: 6 + Math.round(Math.random() * 12),
        hue: Math.round(Math.random() * 360),
      })),
    [gift.id, gift.type],
  );
  useEffect(() => {
    playGiftSound(gift.art, gift.type === "fullscreen" ? "legendary" : "epic");
  }, [gift.id, gift.art, gift.type]);
  return (
    <div
      className={`kt-scene is-${gift.type}`}
      data-art={gift.art}
      role="status"
      aria-live="polite"
    >
      <div className="kt-scene-sky" />
      <div className="kt-scene-rays" />
      <div className={`kt-scene-parts is-${kind}`} aria-hidden="true">
        {parts.map((p) => (
          <i
            key={p.i}
            style={{
              left: `${p.left}%`,
              animationDelay: `${p.delay}ms`,
              animationDuration: `${p.dur}ms`,
              width: p.size,
              height: p.size,
              ["--hue" as string]: p.hue,
            }}
          />
        ))}
      </div>
      <div className="kt-scene-art">
        <GiftArt artKey={gift.art} rarity="legendary" animate />
      </div>
      <div className="kt-scene-caption">
        <Avatar src={gift.avatar ?? null} name={gift.sender} size={34} />
        <span>
          <strong>{gift.sender}</strong>
          <small>
            {gift.name}
            {gift.quantity > 1 ? ` ×${gift.quantity}` : ""}
          </small>
        </span>
      </div>
    </div>
  );
}
