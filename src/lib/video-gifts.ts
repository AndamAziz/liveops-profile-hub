/**
 * Big video gifts: a few seconds of real footage with its own sound, shown over the LIVE.
 * Files live in /public/gifts/video. `alpha` clips are packed side by side (colour left,
 * alpha mask right, H.264) and drawn on a WebGL canvas so the animal stands on the LIVE
 * itself; plain clips are shown full screen with feathered edges.
 */
export type VideoGift = {
  key: string;
  src: string;
  poster: string;
  /** Seconds; the scene ends on `ended`, or this plus a margin if the clip stalls. */
  duration: number;
  alpha: boolean;
  /** Milliseconds into the clip where a roar/howl lands (the stage shakes and flashes). */
  impacts: number[];
  /** True once the licensed clip is in /public/gifts/video (made with scripts/gift-video.sh). */
  shipped: boolean;
};

// Served by the gift-video route with byte ranges (206): Safari plays a <video> only from a
// server that answers Range requests, and the plain static files never did.
const base = "/api/public/gift-video";
export const VIDEO_GIFTS: Record<string, VideoGift> = {
  big_lion: {
    key: "big_lion",
    src: `${base}/big-lion.mp4`,
    poster: `${base}/big-lion.jpg`,
    duration: 10,
    alpha: false,
    impacts: [3800, 8700],
    shipped: true,
  },
  lion_family: {
    key: "lion_family",
    src: `${base}/lion-family.mp4`,
    poster: `${base}/lion-family.jpg`,
    duration: 10,
    alpha: false,
    impacts: [3500],
    shipped: true,
  },
  romantic_dance: {
    key: "romantic_dance",
    src: `${base}/romantic-dance.mp4`,
    poster: `${base}/romantic-dance.jpg`,
    duration: 10,
    alpha: false,
    impacts: [],
    shipped: true,
  },
  big_wolf: {
    key: "big_wolf",
    src: `${base}/big-wolf.mp4`,
    poster: `${base}/big-wolf.jpg`,
    duration: 10,
    alpha: false,
    impacts: [6000, 7800],
    shipped: true,
  },
  red_dino: {
    key: "red_dino",
    src: `${base}/red-dino.mp4`,
    poster: `${base}/red-dino.jpg`,
    duration: 10,
    alpha: false,
    impacts: [1000, 3500, 8000],
    shipped: true,
  },
  dragon: {
    key: "dragon",
    src: `${base}/dragon.mp4`,
    poster: `${base}/dragon.jpg`,
    duration: 10,
    alpha: false,
    impacts: [2000, 5000, 9000],
    shipped: true,
  },
  boss: {
    key: "boss",
    src: `${base}/boss.mp4`,
    poster: `${base}/boss.jpg`,
    duration: 10,
    alpha: false,
    impacts: [],
    shipped: true,
  },
  royal_dance: {
    key: "royal_dance",
    src: `${base}/royal-dance.mp4`,
    poster: `${base}/royal-dance.jpg`,
    duration: 10,
    alpha: false,
    impacts: [],
    shipped: true,
  },
  fire_dragon: {
    key: "fire_dragon",
    src: `${base}/fire-dragon.mp4`,
    poster: `${base}/fire-dragon.jpg`,
    duration: 10,
    alpha: false,
    impacts: [3200, 6000],
    shipped: true,
  },
  dark_dragon: {
    key: "dark_dragon",
    src: `${base}/dark-dragon.mp4`,
    poster: `${base}/dark-dragon.jpg`,
    duration: 10,
    alpha: false,
    impacts: [1700, 6000],
    shipped: true,
  },
  roaring_lion: {
    key: "roaring_lion",
    src: `${base}/roaring-lion.mp4`,
    poster: `${base}/roaring-lion.jpg`,
    duration: 10,
    alpha: false,
    impacts: [1800, 5250],
    shipped: true,
  },
  fox_lion: {
    key: "fox_lion",
    src: `${base}/fox-lion.mp4`,
    poster: `${base}/fox-lion.jpg`,
    duration: 10,
    alpha: false,
    impacts: [2100, 4800],
    shipped: true,
  },
  big_whale: {
    key: "big_whale",
    src: `${base}/big-whale.mp4`,
    poster: `${base}/big-whale.jpg`,
    duration: 10,
    alpha: false,
    impacts: [4600],
    shipped: true,
  },
  phoenix: {
    key: "phoenix",
    src: `${base}/phoenix.mp4`,
    poster: `${base}/phoenix.jpg`,
    duration: 10,
    alpha: false,
    impacts: [2000, 7250],
    shipped: true,
  },
  kings_crown: {
    key: "kings_crown",
    src: `${base}/kings-crown.mp4`,
    poster: `${base}/kings-crown.jpg`,
    duration: 10,
    alpha: false,
    impacts: [6000],
    shipped: true,
  },
  golden_supercar: {
    key: "golden_supercar",
    src: `${base}/golden-supercar.mp4`,
    poster: `${base}/golden-supercar.jpg`,
    duration: 10,
    alpha: false,
    impacts: [1000, 4250],
    shipped: true,
  },
  dragon_king: {
    key: "dragon_king",
    src: `${base}/dragon-king.mp4`,
    poster: `${base}/dragon-king.jpg`,
    duration: 10,
    alpha: false,
    impacts: [3250, 6250],
    shipped: true,
  },
  golden_eagle: {
    key: "golden_eagle",
    src: `${base}/golden-eagle.mp4`,
    poster: `${base}/golden-eagle.jpg`,
    duration: 8,
    alpha: false,
    impacts: [1250, 6500],
    shipped: true,
  },
  castle: {
    key: "castle",
    src: `${base}/erbil-citadel.mp4`,
    poster: `${base}/erbil-citadel.jpg`,
    duration: 8,
    alpha: false,
    impacts: [2250],
    shipped: true,
  },
  storm_eagle: {
    key: "storm_eagle",
    src: `${base}/storm-eagle.mp4`,
    poster: `${base}/storm-eagle.jpg`,
    duration: 10,
    alpha: false,
    impacts: [4250, 6250],
    shipped: true,
  },
  royal_lion: {
    key: "royal_lion",
    src: `${base}/royal-lion.mp4`,
    poster: `${base}/royal-lion.jpg`,
    duration: 10,
    alpha: false,
    impacts: [6250, 8250],
    shipped: true,
  },
  love_jet: {
    key: "love_jet",
    src: `${base}/love-jet.mp4`,
    poster: `${base}/love-jet.jpg`,
    duration: 10,
    alpha: false,
    impacts: [3500, 7250],
    shipped: true,
  },
  blue_eagle: {
    key: "blue_eagle",
    src: `${base}/blue-eagle.mp4`,
    poster: `${base}/blue-eagle.jpg`,
    duration: 10,
    alpha: false,
    impacts: [3500, 5250],
    shipped: true,
  },
  royal_leopard: {
    key: "royal_leopard",
    src: `${base}/royal-leopard.mp4`,
    poster: `${base}/royal-leopard.jpg`,
    duration: 10,
    alpha: false,
    impacts: [6250, 7750],
    shipped: true,
  },
  moon_wolf: {
    key: "moon_wolf",
    src: `${base}/moon-wolf.mp4`,
    poster: `${base}/moon-wolf.jpg`,
    duration: 10,
    alpha: false,
    impacts: [4250, 7250],
    shipped: true,
  },
  white_lion: {
    key: "white_lion",
    src: `${base}/white-lion.mp4`,
    poster: `${base}/white-lion.jpg`,
    duration: 10,
    alpha: false,
    impacts: [3250, 8000],
    shipped: true,
  },
  white_leopard: {
    key: "white_leopard",
    src: `${base}/white-leopard.mp4`,
    poster: `${base}/white-leopard.jpg`,
    duration: 10,
    alpha: false,
    impacts: [7500],
    shipped: true,
  },
  sky_ship: {
    key: "sky_ship",
    src: `${base}/spaceship.mp4`,
    poster: `${base}/spaceship.jpg`,
    duration: 10,
    alpha: false,
    impacts: [2500, 4500],
    shipped: true,
  },
  blue_dragon: {
    key: "blue_dragon",
    src: `${base}/blue-dragon.mp4`,
    poster: `${base}/blue-dragon.jpg`,
    duration: 10,
    alpha: false,
    impacts: [3500, 6000],
    shipped: true,
  },
  blue_thunder_dragon: {
    key: "blue_thunder_dragon",
    src: `${base}/blue-thunder-dragon.mp4`,
    poster: `${base}/blue-thunder-dragon.jpg`,
    duration: 10,
    alpha: false,
    impacts: [1000, 6500],
    shipped: true,
  },
  royal_trend: {
    key: "royal_trend",
    src: `${base}/royal-trend.mp4`,
    poster: `${base}/royal-trend.jpg`,
    duration: 15,
    alpha: false,
    impacts: [600, 7500, 13000],
    shipped: true,
  },
  inferno_lord: {
    key: "inferno_lord",
    src: `${base}/inferno-lord.mp4`,
    poster: `${base}/inferno-lord.jpg`,
    duration: 16,
    alpha: false,
    impacts: [2000, 6000, 10500, 14000],
    shipped: true,
  },
  gold_lion: {
    key: "gold_lion",
    src: `${base}/gold-lion.mp4`,
    poster: `${base}/gold-lion.jpg`,
    duration: 10,
    alpha: false,
    impacts: [600, 5500],
    shipped: true,
  },
  red_scorpion: {
    key: "red_scorpion",
    src: `${base}/red-scorpion.mp4`,
    poster: `${base}/red-scorpion.jpg`,
    duration: 10,
    alpha: false,
    impacts: [3500, 7000],
    shipped: true,
  },
  thunder_train: {
    key: "thunder_train",
    src: `${base}/thunder-train.mp4`,
    poster: `${base}/thunder-train.jpg`,
    duration: 15.7,
    alpha: false,
    impacts: [5500, 7600, 11500],
    shipped: true,
  },
};

/** Art keys whose clips have shipped; until then the gift uses the regular art and scene. */
export const VIDEO_GIFT_KEYS = Object.values(VIDEO_GIFTS)
  .filter((g) => g.shipped)
  .map((g) => g.key);

export function videoGift(artKey: string): VideoGift | null {
  const gift = VIDEO_GIFTS[artKey];
  return gift?.shipped ? gift : null;
}

/** Ready-to-play copies, so a gift starts at once instead of buffering mid-LIVE. */
const ready = new Map<string, string>();
const loading = new Map<string, Promise<void>>();

export function videoGiftSource(gift: VideoGift) {
  return ready.get(gift.key) ?? gift.src;
}

/** Queue of downloads: one clip at a time, so the LIVE's own video keeps its bandwidth. */
let chain: Promise<void> = Promise.resolve();

/** Downloads the clips of the given art keys in the background (skipped on Save-Data). */
export function preloadVideoGifts(artKeys: string[]) {
  if (typeof window === "undefined") return;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;
  for (const key of artKeys) {
    const gift = VIDEO_GIFTS[key];
    if (!gift || ready.has(key) || loading.has(key)) continue;
    const job = chain.then(() =>
      fetch(gift.src, { cache: "force-cache", priority: "low" } as RequestInit)
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
        .then((blob) => void ready.set(key, URL.createObjectURL(blob)))
        .catch(() => void loading.delete(key)),
    );
    loading.set(key, job);
    chain = job;
  }
}
