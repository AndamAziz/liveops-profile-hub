import { giftFailCount } from "./gift-failures";
/** What a push notification says and opens, in the language its device chose (en, ckb, ar). */
export type PushLang = "en" | "ckb" | "ar";
export type PushRow = {
  id: string;
  kind: string;
  title: string;
  body: string;
  actor_id: string | null;
  actor_name: string | null;
};
export type PushMessage = { title: string; body: string; url: string; tag: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const T = {
  live: {
    en: (n) => `${n} is LIVE`,
    ckb: (n) => `${n} لایڤی دەست پێکرد`,
    ar: (n) => `${n} في بث مباشر`,
  },
  liveBody: {
    en: () => "Tap to watch now",
    ckb: () => "کرتە بکە بۆ سەیرکردن",
    ar: () => "اضغط للمشاهدة الآن",
  },
  storyLike: {
    en: (n) => `${n} liked your story`,
    ckb: (n) => `${n} ستۆریەکەتی بەدڵ بوو`,
    ar: (n) => `أعجب ${n} بقصتك`,
  },
  storyShare: {
    en: (n) => `${n} shared your video to their story`,
    ckb: (n) => `${n} ڤیدیۆکەتی خستە سەر ستۆریەکەی`,
    ar: (n) => `شارك ${n} الفيديو الخاص بك في قصته`,
  },
  follow: {
    en: (n) => `${n} started following you`,
    ckb: (n) => `${n} فۆڵۆی کردیت`,
    ar: (n) => `${n} بدأ بمتابعتك`,
  },
  like: {
    en: (n) => `${n} liked your video`,
    ckb: (n) => `${n} ڤیدیۆکەتی بەدڵ بوو`,
    ar: (n) => `${n} أعجب بالفيديو الخاص بك`,
  },
  comment: {
    en: (n) => `${n} commented on your video`,
    ckb: (n) => `${n} کۆمێنتی لە ڤیدیۆکەت کرد`,
    ar: (n) => `${n} علّق على الفيديو الخاص بك`,
  },
  coins: {
    en: () => "Coins were added to your wallet",
    ckb: () => "کۆین زیاد کرا بۆ جزدانەکەت",
    ar: () => "أضيفت عملات إلى محفظتك",
  },
  share: {
    en: () => "LIVE host share (15%)",
    ckb: () => "بەشی خاوەن لایڤ (15%)",
    ar: () => "حصة مضيف البث (15%)",
  },
  pk: {
    en: () => "PK match points",
    ckb: () => "خاڵەکانی یاری PK",
    ar: () => "نقاط مباراة PK",
  },
  someone: { en: () => "Someone", ckb: () => "کەسێک", ar: () => "شخص ما" },
  tickAsk: {
    en: (n: string) => `${n} asked for the blue tick`,
    ckb: (n: string) => `${n} داوای تیکی شینی کرد`,
    ar: (n: string) => `${n} طلب العلامة الزرقاء`,
  },
  posted: {
    en: (n: string) => `${n} posted a new video`,
    ckb: (n: string) => `${n} ڤیدیۆیەکی نوێی بڵاوکردەوە`,
    ar: (n: string) => `${n} نشر فيديو جديدًا`,
  },
  tickYes: {
    en: () => "Your blue tick request was approved",
    ckb: () => "داواکاریی تیکی شینەکەت پەسەند کرا",
    ar: () => "تمت الموافقة على طلب العلامة الزرقاء",
  },
  tickNo: {
    en: () => "Your blue tick request was declined",
    ckb: () => "داواکاریی تیکی شینەکەت ڕەت کرایەوە",
    ar: () => "تم رفض طلب العلامة الزرقاء",
  },
  cashAsk: {
    en: (n: string) => `${n} asked to cash out coins`,
    ckb: (n: string) => `${n} داوای گۆڕینی کۆین بە پارەی کرد`,
    ar: (n: string) => `${n} طلب تحويل العملات إلى نقود`,
  },
  giftFail: {
    en: () => "Gift sending has a problem",
    ckb: () => "ناردنی گیفت کێشەی هەیە",
    ar: () => "إرسال الهدايا فيه مشكلة",
  },
  giftFailBody: {
    en: (n: string) => `${n} gifts failed in the last 10 minutes`,
    ckb: (n: string) => `لە 10 خولەکی ڕابردوودا ${n} گیفت نەڕۆیشت`,
    ar: (n: string) => `تعذّر إرسال ${n} هدية خلال آخر 10 دقائق`,
  },
  cashPaid: {
    en: () => "Your cash out was paid",
    ckb: () => "پارەی کۆینەکانت درا",
    ar: () => "تم دفع طلب السحب",
  },
  cashNo: {
    en: () => "Your cash out was declined and the coins came back",
    ckb: () => "داواکاریی پارەکەت ڕەت کرایەوە و کۆینەکان گەڕانەوە",
    ar: () => "تم رفض طلب السحب وأعيدت العملات",
  },
  resetSoonTitle: {
    en: () => "Test coins end on 23 December",
    ckb: () => "کۆینی تاقیکردنەوە 23ی کانوونی یەکەم کۆتایی دێت",
    ar: () => "تنتهي عملات التجربة في 23 ديسمبر",
  },
  resetTonightTitle: {
    en: () => "Test coins end tonight at 12 (Erbil time)",
    ckb: () => "کۆینی تاقیکردنەوە ئەمشەو کاتژمێر 12ی شەو کۆتایی دێت (کاتی هەولێر)",
    ar: () => "تنتهي عملات التجربة الليلة الساعة 12 (بتوقيت أربيل)",
  },
  resetSoon: {
    en: () => "Test coins are removed from every wallet. Founders get 10,000 coins.",
    ckb: () => "کۆینی تاقیکردنەوە لە هەموو جزدانێک دەسڕدرێتەوە. دامەزرێنەران 10,000 کۆین وەردەگرن.",
    ar: () => "تُحذف عملات التجربة من كل محفظة. يحصل المؤسسون على 10,000 عملة.",
  },
  resetCleared: {
    en: () => "The test period ended: test coins were removed",
    ckb: () => "قۆناغی تاقیکردنەوە کۆتایی هات: کۆینی تاقیکردنەوە سڕایەوە",
    ar: () => "انتهت فترة التجربة: حُذفت عملات التجربة",
  },
  resetDone: {
    en: () => "The test period ended: your 10,000 coins are here",
    ckb: () => "قۆناغی تاقیکردنەوە کۆتایی هات: 10,000 کۆینەکەت گەیشت",
    ar: () => "انتهت فترة التجربة: وصلت عملاتك الـ 10,000",
  },
} satisfies Record<string, Record<PushLang, (name: string) => string>>;

export function pushMessage(row: PushRow, lang: PushLang): PushMessage | null {
  const name = row.actor_name?.trim() || T.someone[lang]();
  const app = "Kurd Tik";
  switch (row.kind) {
    case "live_started":
      if (!UUID.test(row.body)) return null;
      return {
        title: T.live[lang](name),
        body: T.liveBody[lang](),
        url: `/room/${row.body}`,
        tag: `live:${row.actor_id ?? row.body}`,
      };
    case "follow":
      return {
        title: app,
        body: T.follow[lang](name),
        url: row.actor_id ? `/profile/${row.actor_id}` : "/notifications",
        tag: `follow:${row.actor_id ?? row.id}`,
      };
    case "video_posted":
      if (!UUID.test(row.body)) return null;
      return {
        title: app,
        body: T.posted[lang](name),
        url: `/video/${row.body}`,
        tag: `post:${row.actor_id ?? row.body}`,
      };
    case "story_liked":
      return {
        title: app,
        body: T.storyLike[lang](name),
        url: row.actor_id ? `/profile/${row.actor_id}` : "/notifications",
        tag: `story_like:${row.actor_id ?? row.id}`,
      };
    case "story_shared":
      return {
        title: app,
        body: T.storyShare[lang](name),
        url: UUID.test(row.body) ? `/video/${row.body}` : "/notifications",
        tag: `n:${row.id}`,
      };
    case "video_like":
      return { title: app, body: T.like[lang](name), url: "/notifications", tag: "video_like" };
    case "video_comment":
      return { title: app, body: T.comment[lang](name), url: "/notifications", tag: `c:${row.id}` };
    case "coins_received":
      return { title: T.coins[lang](), body: row.body, url: "/wallet", tag: `n:${row.id}` };
    case "host_share":
      return { title: T.share[lang](), body: row.body, url: "/wallet", tag: `n:${row.id}` };
    case "pk_points":
      return { title: T.pk[lang](), body: row.body, url: "/notifications", tag: `n:${row.id}` };
    case "verify_request":
      return { title: app, body: T.tickAsk[lang](name), url: "/admin/users", tag: `n:${row.id}` };
    case "verify_approved":
      return { title: app, body: T.tickYes[lang](), url: "/account", tag: `n:${row.id}` };
    case "verify_rejected":
      return { title: app, body: T.tickNo[lang](), url: "/account", tag: `n:${row.id}` };
    case "cashout_request":
      return {
        title: app,
        body: T.cashAsk[lang](name),
        url: "/admin/cashouts",
        tag: `n:${row.id}`,
      };
    case "gift_failing":
      return {
        title: T.giftFail[lang](),
        body: T.giftFailBody[lang](String(giftFailCount(row.body) ?? 1)),
        url: "/notifications",
        tag: "gift_failing",
      };
    case "coin_reset_soon":
      return {
        title: (row.body === "last_day" ? T.resetTonightTitle : T.resetSoonTitle)[lang](),
        body: T.resetSoon[lang](),
        url: "/wallet",
        tag: "coin_reset",
      };
    case "coin_reset_done":
      // Founders get "+10,000 coins · balance N"; everyone else "cleared" (founders-only reset).
      return row.body === "cleared"
        ? { title: T.resetCleared[lang](), body: "", url: "/wallet", tag: "coin_reset" }
        : { title: T.resetDone[lang](), body: row.body, url: "/wallet", tag: "coin_reset" };
    case "cashout_paid":
      return {
        title: T.cashPaid[lang](),
        body: row.body,
        url: "/wallet/cashout",
        tag: `n:${row.id}`,
      };
    case "cashout_rejected":
      return {
        title: T.cashNo[lang](),
        body: row.body,
        url: "/wallet/cashout",
        tag: `n:${row.id}`,
      };
    default:
      return { title: row.title || app, body: row.body, url: "/notifications", tag: `n:${row.id}` };
  }
}
