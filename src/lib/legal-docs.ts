import type { Locale } from "./i18n";
import type { PolicyDoc } from "./coins-policy";

/**
 * Kurd Tik's public legal pages (Privacy Policy, Terms of Use, Delete your account, Child Safety
 * Standards), needed by Google Play and readable without signing in, in the app's three
 * languages with the same sections in each. Keep every statement true of the app: what it
 * collects, who it shares with (no ads, no analytics, no selling), what account deletion removes
 * (close_community_account) and keeps (wallet/ledger/gift/cash-out records, reports, audit logs,
 * LIVE chat lines under "Deleted account"), and the contact address.
 */
export const LEGAL_CONTACT = "info@andam.uk";
export const LEGAL_UPDATED = "2026-12-18";

export type LegalKind = "privacy" | "terms" | "delete" | "safety";

const C = LEGAL_CONTACT;

/* ───────────────────────────── Privacy ───────────────────────────── */

const privacyEn: PolicyDoc = {
  title: "Privacy Policy",
  updated: "Last updated: 18 December 2026",
  intro:
    "This policy explains what information Kurd Tik (the app and https://tik.andam.uk) collects, why, who it is shared with, how long it is kept and the choices you have.",
  shortTitle: "In short",
  short: [
    "We collect what the app needs to work: your account, your profile, what you post and how you use LIVE, videos and gifts.",
    "We do not sell your information, we show no ads and we use no advertising or analytics companies.",
    "Camera and microphone are used only when you go LIVE, join the mic or record a video. Face effects run on your phone and are never uploaded.",
    "You can delete your account at any time in Settings.",
    `Questions: ${C}`,
  ],
  sections: [
    {
      title: "1. Who we are",
      text: [
        `Kurd Tik is a short video and LIVE app. In this policy "we" means the Kurd Tik team. Contact us at ${C}.`,
      ],
    },
    {
      title: "2. Information you give us",
      list: [
        "Account: email address, password (stored only as a secure hash) or your Google sign-in (name, email, picture), username and display name.",
        "Profile: photo, cover photo, bio, website and social links, and your settings (private account, follow list privacy, level visibility, notifications).",
        "Content: videos, photo posts, stories, captions, comments, LIVE chat messages, LIVE background pictures and songs you add from your phone.",
        "LIVE audio and video: while you host a LIVE or are on the mic, your camera and microphone are sent live to the people watching. We do not record LIVEs.",
        "LIVE place: when you go LIVE and allow your phone's location, we keep only the country of that LIVE (in the Kurdistan region, the nearest city), shown with your LIVE. Your exact location is never stored or shown. If you do not allow it, your LIVE has no place.",
        "Cash out (only when it is open): name, phone number, city and an ID check, to pay you and prevent fraud.",
        "Messages to us: what you write when you contact us or report something.",
      ],
    },
    {
      title: "3. Information collected when you use the app",
      list: [
        "Activity: follows, likes, views, shares, saves, gifts, coins and wallet history, levels, game results and the people you block or report.",
        "Device and technical data: IP address (for security and to stop abuse), device type, operating system, browser, app version and push notification tokens.",
        "Sound quality reports: while you are in a LIVE, your device sends short technical reports (device, microphone and speaker state, volume, connection) so we can fix sound problems. They are deleted after 7 days.",
        "Your recent searches and some display choices are kept only on your device.",
      ],
    },
    {
      title: "4. Camera, microphone, photos and notifications",
      list: [
        "Camera and microphone: only when you go LIVE, join the mic, use the camera preview or record a video. You can turn them off at any time.",
        "Face filters, masks and face gifts find face points on your own device. These points are never uploaded or stored.",
        "Photos and files: only the files you choose to upload.",
        "Notifications: only if you allow them; you can turn them off in Settings or in your phone's settings.",
      ],
    },
    {
      title: "5. How we use information",
      list: [
        "To run the app: accounts, profiles, videos, LIVE, chat, gifts, wallet, levels and games.",
        "To keep people safe: moderation, reports, blocking, preventing fraud, spam and abuse, and enforcing our Terms. Pictures and videos are checked automatically on our own server before they are shown, and comments are checked against a list of words that are not allowed.",
        "To send notifications you asked for (for example when someone you follow goes LIVE).",
        "To fix problems and improve quality (for example LIVE sound).",
        "To meet legal duties.",
      ],
    },
    {
      title: "6. Who can see or receive information",
      list: [
        "Other users: your profile, public videos, stories, LIVEs, LIVE comments, gifts you send in a LIVE and your level are visible to others, according to your privacy settings. Others can also use the sound of your public videos in their own posts.",
        "Service providers that run the app for us: database and file hosting (Supabase), our own servers for the website and LIVE video, Google (Google sign-in, and translation when you tap Translate on a comment), and the push services of your phone or browser (Google, Apple, Mozilla) to deliver notifications.",
        "Authorities, when the law requires it or to protect someone's safety, including reports of child sexual abuse material.",
        "We never sell your personal information and never share it for advertising.",
      ],
    },
    {
      title: "7. How long we keep information",
      list: [
        "Most information is kept while your account is open.",
        "Stories disappear after 24 hours. Sound quality reports are deleted after 7 days.",
        "When you delete your account, your profile, videos, stories, sounds, comments, follows, links, devices and settings are removed (see the Delete your account page).",
        'Some records are kept after deletion because they are needed for money, safety or the law: wallet and gift records, cash-out records, reports, moderation and security logs, and LIVE chat lines, which then show only as "Deleted account".',
      ],
    },
    {
      title: "8. Your choices",
      list: [
        "Edit or delete your profile, videos, stories and comments in the app.",
        "Make your account private, hide your follow lists or your level, and choose your notifications.",
        "Block or report anyone.",
        `Ask us for a copy of your information or ask a question at ${C}.`,
        "Delete your account in Settings → Delete account.",
      ],
    },
    {
      title: "9. Security",
      text: [
        "All connections use encryption (HTTPS). Passwords are stored only as secure hashes, and access to private data is limited by strict rules on our servers. No system is perfectly secure, so please use a strong password.",
      ],
    },
    {
      title: "10. Age",
      text: [
        "Kurd Tik is for people 18 and older. We do not knowingly collect information from children. If we learn that an account belongs to someone under 18, we close it.",
      ],
    },
    {
      title: "11. Changes and contact",
      text: [
        "If we change this policy we update the date above, and tell you in the app when the change is important.",
        `Contact: ${C}`,
      ],
    },
  ],
};

const privacyCkb: PolicyDoc = {
  title: "سیاسەتی تایبەتمەندی",
  updated: "دوایین نوێکردنەوە: 18ی کانوونی یەکەمی 2026",
  intro:
    "ئەم سیاسەتە ڕوون دەکاتەوە کورد تیک (ئەپەکە و https://tik.andam.uk) چ زانیارییەک کۆدەکاتەوە، بۆچی، لەگەڵ کێ بەشی دەکات، چەند دەیهێڵێتەوە و تۆ چ هەڵبژاردنێکت هەیە.",
  shortTitle: "بە کورتی",
  short: [
    "تەنها ئەوە کۆدەکەینەوە کە ئەپەکە پێویستیەتی: هەژمارەکەت، پرۆفایلەکەت، ئەوەی بڵاوی دەکەیتەوە و چۆن لایڤ و ڤیدیۆ و دیاری بەکاردەهێنیت.",
    "زانیارییەکانت نافرۆشین، ڕیکلام پیشان نادەین و هیچ کۆمپانیایەکی ڕیکلام یان شیکاری بەکارناهێنین.",
    "کامێرا و مایک تەنها کاتێک بەکاردێن کە لایڤ دەکەیت، دەچیتە سەر مایک یان ڤیدیۆ تۆمار دەکەیت. کاریگەرییەکانی ڕووخسار لەسەر مۆبایلەکەت کاردەکەن و هەرگیز نانێردرێن.",
    "هەر کاتێک بتەوێت دەتوانیت هەژمارەکەت لە ڕێکخستنەکان بسڕیتەوە.",
    `پرسیار: ${C}`,
  ],
  sections: [
    {
      title: "1. ئێمە کێین",
      text: [
        `کورد تیک ئەپێکی ڤیدیۆی کورت و لایڤە. لەم سیاسەتەدا «ئێمە» واتە تیمی کورد تیک. پەیوەندیمان پێوە بکە: ${C}.`,
      ],
    },
    {
      title: "2. ئەو زانیارییانەی خۆت پێمانی دەدەیت",
      list: [
        "هەژمار: ئیمەیڵ، وشەی نهێنی (تەنها بە شێوەیەکی شاراوەی پارێزراو هەڵدەگیرێت) یان چوونەژوورەوە بە گووگڵ (ناو، ئیمەیڵ، وێنە)، ناوی بەکارهێنەر و ناوی پیشاندان.",
        "پرۆفایل: وێنە، وێنەی کەڤەر، دەربارە، ماڵپەڕ و بەستەری سۆشیاڵ میدیا، و ڕێکخستنەکانت (هەژماری تایبەت، شاردنەوەی لیستی فۆڵۆو، پیشاندانی لێڤڵ، ئاگادارکردنەوەکان).",
        "ناوەڕۆک: ڤیدیۆ، پۆستی وێنە، ستۆری، نووسینی ژێر ڤیدیۆ، کۆمێنت، نامەی چاتی لایڤ، وێنەی باکگراوەندی لایڤ و ئەو گۆرانییانەی لە مۆبایلەکەتەوە زیادیان دەکەیت.",
        "دەنگ و ڤیدیۆی لایڤ: کاتێک لایڤ دەکەیت یان لەسەر مایکیت، کامێرا و مایکەکەت ڕاستەوخۆ بۆ بینەران دەنێردرێت. ئێمە لایڤەکان تۆمار ناکەین.",
        "شوێنی لایڤ: کاتێک لایڤ دەکەیت و ڕێگە بە شوێنی مۆبایلەکەت دەدەیت، تەنها وڵاتی ئەو لایڤە هەڵدەگرین (لە هەرێمی کوردستان نزیکترین شار)، کە لەگەڵ لایڤەکەت پیشان دەدرێت. شوێنی وردی تۆ هەرگیز هەڵناگیرێت و پیشان نادرێت. ئەگەر ڕێگە نەدەیت، لایڤەکەت شوێنی نابێت.",
        "کاش ئاوت (تەنها کاتێک کراوە بێت): ناو، ژمارەی مۆبایل، شار و پشکنینی ناسنامە، بۆ پارەدان و ڕێگرتن لە فێڵ.",
        "نامەکانت بۆ ئێمە: ئەوەی دەینووسیت کاتێک پەیوەندیمان پێوە دەکەیت یان شتێک ڕاپۆرت دەکەیت.",
      ],
    },
    {
      title: "3. ئەو زانیارییانەی لە کاتی بەکارهێنانی ئەپەکەدا کۆدەکرێنەوە",
      list: [
        "چالاکی: فۆڵۆو، لایک، بینین، شێر، پاشەکەوت، دیاری، کۆین و مێژووی جزدان، لێڤڵ، ئەنجامی یارییەکان و ئەو کەسانەی بلۆک یان ڕاپۆرتیان دەکەیت.",
        "زانیاری ئامێر و تەکنیکی: ناونیشانی IP (بۆ پاراستن و ڕێگرتن لە خراپ بەکارهێنان)، جۆری ئامێر، سیستەم، وێبگەڕ، وەشانی ئەپ و تۆکنی ئاگادارکردنەوە.",
        "ڕاپۆرتی کوالیتی دەنگ: لە کاتی لایڤدا ئامێرەکەت ڕاپۆرتی تەکنیکی کورت دەنێرێت (ئامێر، دۆخی مایک و سپیکەر، دەنگ، پەیوەندی) بۆ چاککردنی کێشەی دەنگ. دوای 7 ڕۆژ دەسڕدرێنەوە.",
        "دوایین گەڕانەکانت و هەندێک هەڵبژاردنی پیشاندان تەنها لەسەر ئامێرەکەت دەمێننەوە.",
      ],
    },
    {
      title: "4. کامێرا، مایک، وێنە و ئاگادارکردنەوە",
      list: [
        "کامێرا و مایک: تەنها کاتێک لایڤ دەکەیت، دەچیتە سەر مایک، پێشبینینی کامێرا بەکاردەهێنیت یان ڤیدیۆ تۆمار دەکەیت. هەر کاتێک بتەوێت دەتوانیت بیانکوژێنیتەوە.",
        "فلتەر و ماسک و دیارییەکانی ڕووخسار خاڵەکانی ڕووخسار لەسەر ئامێرەکەی خۆت دەدۆزنەوە. ئەم خاڵانە هەرگیز نانێردرێن و هەڵناگیرێن.",
        "وێنە و فایل: تەنها ئەو فایلانەی خۆت هەڵیاندەبژێریت بۆ ناردن.",
        "ئاگادارکردنەوە: تەنها ئەگەر ڕێگەت پێدا بێت؛ دەتوانیت لە ڕێکخستنەکانی ئەپ یان مۆبایلەکەت بیکوژێنیتەوە.",
      ],
    },
    {
      title: "5. زانیارییەکان بۆچی بەکاردێن",
      list: [
        "بۆ کارکردنی ئەپەکە: هەژمار، پرۆفایل، ڤیدیۆ، لایڤ، چات، دیاری، جزدان، لێڤڵ و یارییەکان.",
        "بۆ پاراستنی خەڵک: چاودێری، ڕاپۆرت، بلۆک، ڕێگرتن لە فێڵ و سپام و خراپ بەکارهێنان، و جێبەجێکردنی مەرجەکان. وێنە و ڤیدیۆکان پێش ئەوەی پیشان بدرێن لەسەر سێرڤەری خۆمان بە شێوەی خۆکار دەپشکنرێن، و کۆمێنتەکان لەگەڵ لیستێکی وشەی ڕێگەپێنەدراو بەراورد دەکرێن.",
        "بۆ ناردنی ئەو ئاگادارکردنەوانەی خۆت داوات کردوون (بۆ نموونە کاتێک کەسێک کە فۆڵۆوت کردووە لایڤ دەکات).",
        "بۆ چاککردنی کێشەکان و باشترکردنی کوالیتی (بۆ نموونە دەنگی لایڤ).",
        "بۆ جێبەجێکردنی ئەرکە یاساییەکان.",
      ],
    },
    {
      title: "6. کێ دەتوانێت زانیارییەکان ببینێت یان وەریانبگرێت",
      list: [
        "بەکارهێنەرانی تر: پرۆفایل، ڤیدیۆ گشتییەکان، ستۆری، لایڤ، کۆمێنتی لایڤ، ئەو دیارییانەی لە لایڤدا دەینێریت و لێڤڵەکەت بۆ خەڵکی تر دیارن، بە پێی ڕێکخستنی تایبەتمەندییەکەت. کەسانی تر دەتوانن دەنگی ڤیدیۆ گشتییەکانیشت لە پۆستەکانی خۆیاندا بەکاربهێنن.",
        "ئەو کۆمپانیایانەی ئەپەکەمان بۆ کاردەپێکەن: هەڵگرتنی داتابەیس و فایل (Supabase)، سێرڤەرەکانی خۆمان بۆ ماڵپەڕ و ڤیدیۆی لایڤ، گووگڵ (چوونەژوورەوە بە گووگڵ، و وەرگێڕان کاتێک لەسەر کۆمێنتێک «وەرگێڕان» دادەگریت)، و خزمەتگوزاری ئاگادارکردنەوەی مۆبایل یان وێبگەڕەکەت (گووگڵ، ئەپڵ، مۆزیلا).",
        "دەسەڵاتداران، کاتێک یاسا داوای بکات یان بۆ پاراستنی سەلامەتی کەسێک، لەوانە ڕاپۆرتکردنی هەر ناوەڕۆکێکی دەستدرێژی سێکسی بۆ سەر منداڵان.",
        "هەرگیز زانیاری کەسیت نافرۆشین و بۆ ڕیکلام بەشی ناکەین.",
      ],
    },
    {
      title: "7. چەند زانیارییەکان دەهێڵینەوە",
      list: [
        "زۆربەی زانیارییەکان تا هەژمارەکەت کراوە بێت دەمێننەوە.",
        "ستۆری دوای 24 کاتژمێر نامێنێت. ڕاپۆرتی کوالیتی دەنگ دوای 7 ڕۆژ دەسڕدرێتەوە.",
        "کاتێک هەژمارەکەت دەسڕیتەوە، پرۆفایل، ڤیدیۆ، ستۆری، دەنگ، کۆمێنت، فۆڵۆو، بەستەر، ئامێر و ڕێکخستنەکانت لادەبرێن (بڕوانە پەڕەی سڕینەوەی هەژمار).",
        "هەندێک تۆمار دوای سڕینەوە دەمێننەوە چونکە بۆ پارە، سەلامەتی یان یاسا پێویستن: تۆماری جزدان و دیاری، تۆماری کاش ئاوت، ڕاپۆرتەکان، تۆماری چاودێری و پاراستن، و دێڕەکانی چاتی لایڤ کە دواتر تەنها بە «هەژماری سڕاوە» دەردەکەون.",
      ],
    },
    {
      title: "8. هەڵبژاردنەکانت",
      list: [
        "پرۆفایل، ڤیدیۆ، ستۆری و کۆمێنتەکانت لە ئەپەکەدا بگۆڕە یان بسڕەوە.",
        "هەژمارەکەت تایبەت بکە، لیستی فۆڵۆو یان لێڤڵەکەت بشارەوە و ئاگادارکردنەوەکانت هەڵبژێرە.",
        "هەر کەسێک بلۆک یان ڕاپۆرت بکە.",
        `بۆ وەرگرتنی کۆپییەکی زانیارییەکانت یان هەر پرسیارێک: ${C}`,
        "هەژمارەکەت بسڕەوە لە ڕێکخستنەکان ← سڕینەوەی هەژمار.",
      ],
    },
    {
      title: "9. پاراستن",
      text: [
        "هەموو پەیوەندییەکان شاراوەن (HTTPS). وشەی نهێنی تەنها بە شێوەی شاراوەی پارێزراو هەڵدەگیرێت و دەستگەیشتن بە زانیاری تایبەت بە یاسای توند لەسەر سێرڤەرەکانمان سنووردارە. هیچ سیستەمێک بە تەواوی پارێزراو نییە، بۆیە وشەی نهێنییەکی بەهێز بەکاربهێنە.",
      ],
    },
    {
      title: "10. تەمەن",
      text: [
        "کورد تیک بۆ کەسانی 18 ساڵ و سەرووترە. بە ئاگاداری زانیاری لە منداڵان کۆناکەینەوە. ئەگەر بزانین هەژمارێک هی کەسێکی خوار 18 ساڵە، دایدەخەین.",
      ],
    },
    {
      title: "11. گۆڕانکاری و پەیوەندی",
      text: [
        "ئەگەر ئەم سیاسەتە بگۆڕین، ڕێکەوتی سەرەوە نوێ دەکەینەوە و ئەگەر گۆڕانکارییەکە گرنگ بێت لە ئەپەکەدا پێت دەڵێین.",
        `پەیوەندی: ${C}`,
      ],
    },
  ],
};

const privacyAr: PolicyDoc = {
  title: "سياسة الخصوصية",
  updated: "آخر تحديث: 18 ديسمبر 2026",
  intro:
    "توضح هذه السياسة المعلومات التي يجمعها كورد تيك (التطبيق وموقع https://tik.andam.uk)، ولماذا، ومع من تتم مشاركتها، ومدة الاحتفاظ بها، والخيارات المتاحة لك.",
  shortTitle: "باختصار",
  short: [
    "نجمع ما يحتاجه التطبيق ليعمل: حسابك وملفك الشخصي وما تنشره وكيف تستخدم البث المباشر والفيديو والهدايا.",
    "لا نبيع معلوماتك، ولا نعرض إعلانات، ولا نستخدم أي شركات إعلان أو تحليلات.",
    "تُستخدم الكاميرا والميكروفون فقط عند البث المباشر أو الصعود إلى المايك أو تسجيل فيديو. مؤثرات الوجه تعمل على هاتفك ولا تُرفع أبدًا.",
    "يمكنك حذف حسابك في أي وقت من الإعدادات.",
    `للاستفسار: ${C}`,
  ],
  sections: [
    {
      title: "1. من نحن",
      text: [
        `كورد تيك تطبيق للفيديو القصير والبث المباشر. في هذه السياسة تعني «نحن» فريق كورد تيك. تواصل معنا عبر ${C}.`,
      ],
    },
    {
      title: "2. المعلومات التي تقدمها لنا",
      list: [
        "الحساب: البريد الإلكتروني، وكلمة المرور (تُحفظ فقط كقيمة مشفرة آمنة) أو تسجيل الدخول عبر Google (الاسم والبريد والصورة)، واسم المستخدم والاسم الظاهر.",
        "الملف الشخصي: الصورة، صورة الغلاف، النبذة، الموقع وروابط التواصل، وإعداداتك (الحساب الخاص، خصوصية قوائم المتابعة، إظهار المستوى، الإشعارات).",
        "المحتوى: الفيديوهات، منشورات الصور، القصص، النصوص، التعليقات، رسائل دردشة البث، صور خلفية البث والأغاني التي تضيفها من هاتفك.",
        "صوت وصورة البث: أثناء بثك أو وجودك على المايك تُرسل الكاميرا والميكروفون مباشرة إلى المشاهدين. نحن لا نسجل البث.",
        "مكان البث: عندما تبدأ بثاً وتسمح بموقع هاتفك، نحتفظ فقط بدولة هذا البث (وفي إقليم كوردستان أقرب مدينة)، ويظهر مع بثك. لا نحفظ موقعك الدقيق ولا نعرضه أبداً. إن لم تسمح بذلك فلن يكون لبثك مكان.",
        "السحب النقدي (عند فتحه فقط): الاسم، رقم الهاتف، المدينة والتحقق من الهوية، للدفع لك ومنع الاحتيال.",
        "رسائلك إلينا: ما تكتبه عند التواصل معنا أو الإبلاغ عن شيء.",
      ],
    },
    {
      title: "3. المعلومات التي تُجمع عند استخدام التطبيق",
      list: [
        "النشاط: المتابعات، الإعجابات، المشاهدات، المشاركات، الحفظ، الهدايا، العملات وسجل المحفظة، المستويات، نتائج الألعاب والأشخاص الذين تحظرهم أو تبلغ عنهم.",
        "بيانات الجهاز والتقنية: عنوان IP (للأمان ومنع الإساءة)، نوع الجهاز، نظام التشغيل، المتصفح، إصدار التطبيق ورموز الإشعارات.",
        "تقارير جودة الصوت: أثناء البث يرسل جهازك تقارير تقنية قصيرة (الجهاز، حالة الميكروفون والسماعة، مستوى الصوت، الاتصال) لإصلاح مشاكل الصوت. تُحذف بعد 7 أيام.",
        "عمليات البحث الأخيرة وبعض خيارات العرض تبقى على جهازك فقط.",
      ],
    },
    {
      title: "4. الكاميرا والميكروفون والصور والإشعارات",
      list: [
        "الكاميرا والميكروفون: فقط عند البث أو الصعود إلى المايك أو معاينة الكاميرا أو تسجيل فيديو. يمكنك إيقافهما في أي وقت.",
        "الفلاتر والأقنعة وهدايا الوجه تحدد نقاط الوجه على جهازك. هذه النقاط لا تُرفع ولا تُحفظ أبدًا.",
        "الصور والملفات: فقط الملفات التي تختار رفعها.",
        "الإشعارات: فقط إذا سمحت بها، ويمكنك إيقافها من إعدادات التطبيق أو الهاتف.",
      ],
    },
    {
      title: "5. كيف نستخدم المعلومات",
      list: [
        "لتشغيل التطبيق: الحسابات، الملفات الشخصية، الفيديو، البث، الدردشة، الهدايا، المحفظة، المستويات والألعاب.",
        "لحماية الناس: الإشراف، البلاغات، الحظر، منع الاحتيال والرسائل المزعجة والإساءة، وتطبيق الشروط. تُفحص الصور والفيديوهات تلقائيًا على خادمنا الخاص قبل عرضها، وتُقارن التعليقات بقائمة كلمات غير مسموح بها.",
        "لإرسال الإشعارات التي طلبتها (مثلًا عندما يبدأ شخص تتابعه بثًا).",
        "لإصلاح المشاكل وتحسين الجودة (مثل صوت البث).",
        "للوفاء بالالتزامات القانونية.",
      ],
    },
    {
      title: "6. من يمكنه رؤية المعلومات أو تلقيها",
      list: [
        "المستخدمون الآخرون: ملفك الشخصي، فيديوهاتك العامة، القصص، البث، تعليقات البث، الهدايا التي ترسلها في البث ومستواك مرئية للآخرين حسب إعدادات خصوصيتك. ويمكن للآخرين أيضًا استخدام صوت فيديوهاتك العامة في منشوراتهم.",
        "مزودو الخدمات الذين يشغلون التطبيق لنا: استضافة قاعدة البيانات والملفات (Supabase)، خوادمنا للموقع وفيديو البث، Google (تسجيل الدخول، والترجمة عند الضغط على «ترجمة» في تعليق)، وخدمات الإشعارات في هاتفك أو متصفحك (Google وApple وMozilla).",
        "السلطات، عندما يطلب القانون ذلك أو لحماية سلامة شخص، بما في ذلك الإبلاغ عن مواد الاعتداء الجنسي على الأطفال.",
        "لا نبيع معلوماتك الشخصية أبدًا ولا نشاركها لأغراض إعلانية.",
      ],
    },
    {
      title: "7. مدة الاحتفاظ بالمعلومات",
      list: [
        "تُحفظ معظم المعلومات طالما حسابك مفتوح.",
        "تختفي القصص بعد 24 ساعة. تُحذف تقارير جودة الصوت بعد 7 أيام.",
        "عند حذف حسابك تُزال ملفك الشخصي وفيديوهاتك وقصصك وأصواتك وتعليقاتك ومتابعاتك وروابطك وأجهزتك وإعداداتك (راجع صفحة حذف الحساب).",
        "تبقى بعض السجلات بعد الحذف لأنها لازمة للأموال أو السلامة أو القانون: سجلات المحفظة والهدايا، سجلات السحب، البلاغات، سجلات الإشراف والأمان، وأسطر دردشة البث التي تظهر بعدها فقط باسم «حساب محذوف».",
      ],
    },
    {
      title: "8. خياراتك",
      list: [
        "عدّل أو احذف ملفك الشخصي وفيديوهاتك وقصصك وتعليقاتك داخل التطبيق.",
        "اجعل حسابك خاصًا، أخفِ قوائم المتابعة أو مستواك، واختر إشعاراتك.",
        "احظر أو أبلغ عن أي شخص.",
        `لطلب نسخة من معلوماتك أو لأي سؤال: ${C}`,
        "احذف حسابك من الإعدادات ← حذف الحساب.",
      ],
    },
    {
      title: "9. الأمان",
      text: [
        "جميع الاتصالات مشفرة (HTTPS). تُحفظ كلمات المرور كقيم مشفرة آمنة فقط، والوصول إلى البيانات الخاصة محدود بقواعد صارمة على خوادمنا. لا يوجد نظام آمن تمامًا، لذا استخدم كلمة مرور قوية.",
      ],
    },
    {
      title: "10. العمر",
      text: [
        "كورد تيك مخصص لمن هم في 18 عامًا فما فوق. لا نجمع معلومات الأطفال عن علم. إذا علمنا أن حسابًا يعود لشخص دون 18 عامًا فإننا نغلقه.",
      ],
    },
    {
      title: "11. التغييرات والتواصل",
      text: [
        "إذا غيّرنا هذه السياسة نحدّث التاريخ أعلاه، ونخبرك داخل التطبيق إذا كان التغيير مهمًا.",
        `التواصل: ${C}`,
      ],
    },
  ],
};

/* ───────────────────────────── Terms ───────────────────────────── */

const termsEn: PolicyDoc = {
  title: "Terms of Use",
  updated: "Last updated: 18 December 2026",
  intro:
    "These terms are the agreement between you and Kurd Tik for using the app and https://tik.andam.uk. By creating an account or using Kurd Tik you accept them, together with the Privacy Policy and the Coins & Gifts Policy.",
  shortTitle: "In short",
  short: [
    "You must be 18 or older.",
    "Be respectful: no nudity or sexual content, no content involving minors, no hate, harassment, violence, scams or illegal content.",
    "You own what you post; you let Kurd Tik show it in the app. Use only music you have the right to use.",
    "We may remove content or close accounts that break these rules.",
    "Coins and gifts follow the Coins & Gifts Policy.",
  ],
  sections: [
    {
      title: "1. Who can use Kurd Tik",
      text: [
        "You must be at least 18 years old, or older if the law where you live requires it. One person may not use Kurd Tik to impersonate another person or organisation.",
      ],
    },
    {
      title: "2. Your account",
      text: [
        "Keep your password safe and your information true. You are responsible for what happens on your account. Tell us at once if someone else uses it.",
      ],
    },
    {
      title: "3. Community rules",
      list: [
        "No nudity, sexual content or sexual services.",
        "Nothing that sexualises, endangers or exploits children, ever (see the Child Safety Standards).",
        "No hate speech, threats, bullying or harassment.",
        "No violence, self-harm encouragement, terrorism or dangerous acts.",
        "No scams, fraud, spam, fake accounts, or buying and selling coins outside the app's own ways.",
        "No illegal goods, drugs, weapons or gambling.",
        "Do not post other people's private information or content you have no right to use.",
      ],
    },
    {
      title: "4. LIVE",
      text: [
        "The host is responsible for their LIVE, and every guest on the mic for what they say and show. Hosts and LIVE admins may mute, remove or block people in their LIVE. Do not record or republish other people's LIVEs without their permission.",
      ],
    },
    {
      title: "5. Your content",
      text: [
        "You keep ownership of what you post. You give Kurd Tik a non-exclusive, worldwide, free licence to host, store, show, share inside the app and adapt (for example resize or compress) your content, only to run and improve the service. The licence ends when you delete the content or your account, except for copies others already shared within the app or that we must keep by law.",
        "Sounds and music: use only songs and sounds you have the right to use; a song you add from your phone is your own responsibility. Other people can use the sound of your public videos in their own Kurd Tik posts, and if they did, that sound stays on Kurd Tik after you delete your video. If someone shows us that a sound breaks their rights, we hide it and may take it out of the posts that use it.",
      ],
    },
    {
      title: "6. Coins, gifts and levels",
      text: [
        "Coins, gifts, levels, PK points and likes are virtual items with no money value, governed by the Coins & Gifts Policy. Gifts are final and are not refunded.",
      ],
    },
    {
      title: "7. Reports, moderation and closing accounts",
      text: [
        "Anyone can report a profile, video, comment or LIVE. We may remove content, limit features, end a LIVE, or suspend or close an account that breaks these terms or the law, and we may tell the authorities when someone's safety is at risk. Pictures and videos that are not suitable for everyone (nudity, sexual content, including swimwear and underwear photos) are refused before they are posted, and comments with words that are not allowed are not sent. You may stop using Kurd Tik and delete your account at any time.",
      ],
    },
    {
      title: "8. The service",
      text: [
        "We work to keep Kurd Tik running well, but it is provided as it is, and features may change, pause or end. Some features depend on your device, connection and other services.",
      ],
    },
    {
      title: "9. Responsibility",
      text: [
        "As far as the law allows, Kurd Tik is not responsible for content posted by users or for indirect losses. Nothing in these terms removes rights that the law gives you and that cannot be removed.",
      ],
    },
    {
      title: "10. Changes and contact",
      text: [
        "We may update these terms; the date above shows the latest version, and important changes are announced in the app. Continuing to use Kurd Tik means you accept them.",
        `Contact: ${C}`,
      ],
    },
  ],
};

const termsCkb: PolicyDoc = {
  title: "مەرجەکانی بەکارهێنان",
  updated: "دوایین نوێکردنەوە: 18ی کانوونی یەکەمی 2026",
  intro:
    "ئەم مەرجانە ڕێککەوتنی نێوان تۆ و کورد تیکن بۆ بەکارهێنانی ئەپەکە و https://tik.andam.uk. بە دروستکردنی هەژمار یان بەکارهێنانی کورد تیک ئەمانە قبووڵ دەکەیت، لەگەڵ سیاسەتی تایبەتمەندی و سیاسەتی کۆین و دیاری.",
  shortTitle: "بە کورتی",
  short: [
    "دەبێت تەمەنت 18 ساڵ یان زیاتر بێت.",
    "ڕێزدار بە: هیچ ناوەڕۆکێکی ڕووت یان سێکسی، هیچ ناوەڕۆکێک کە منداڵانی تێدا بێت، هیچ ڕق و بێزاری، ئازاردان، توندوتیژی، فێڵ یان شتی نایاسایی.",
    "ئەوەی بڵاوی دەکەیتەوە هی خۆتە؛ ڕێگە بە کورد تیک دەدەیت لە ئەپەکەدا پیشانی بدات. تەنها ئەو گۆرانییانە بەکاربهێنە کە مافی بەکارهێنانیانت هەیە.",
    "دەتوانین ئەو ناوەڕۆک یان هەژمارانە لابەرین کە ئەم یاسایانە دەشکێنن.",
    "کۆین و دیاری بە پێی سیاسەتی کۆین و دیارین.",
  ],
  sections: [
    {
      title: "1. کێ دەتوانێت کورد تیک بەکاربهێنێت",
      text: [
        "دەبێت لانیکەم 18 ساڵ بیت، یان زیاتر ئەگەر یاسای شوێنەکەت داوای بکات. نابێت کەس کورد تیک بەکاربهێنێت بۆ خۆ لە جیاتی کەسێکی تر یان دامەزراوەیەک دانان.",
      ],
    },
    {
      title: "2. هەژمارەکەت",
      text: [
        "وشەی نهێنییەکەت بپارێزە و زانیارییەکانت ڕاست بن. تۆ بەرپرسیاریت لەوەی لە هەژمارەکەتدا ڕوودەدات. ئەگەر کەسێکی تر بەکاری هێنا یەکسەر پێمان بڵێ.",
      ],
    },
    {
      title: "3. یاساکانی کۆمەڵگا",
      list: [
        "هیچ ڕووتی، ناوەڕۆکی سێکسی یان خزمەتگوزاری سێکسی.",
        "هەرگیز هیچ شتێک کە منداڵان بە شێوەی سێکسی پیشان بدات، بیانخاتە مەترسییەوە یان خراپ بەکاریان بهێنێت (بڕوانە ستانداردەکانی سەلامەتی منداڵان).",
        "هیچ قسەی ڕق و بێزاری، هەڕەشە، گاڵتەپێکردن یان ئازاردان.",
        "هیچ توندوتیژی، هاندان بۆ ئازاردانی خۆ، تیرۆر یان کاری مەترسیدار.",
        "هیچ فێڵ، ساختەکاری، سپام، هەژماری ساختە، یان کڕین و فرۆشتنی کۆین بە ڕێگەیەک جگە لە ڕێگاکانی خودی ئەپەکە.",
        "هیچ کاڵای نایاسایی، ماددەی هۆشبەر، چەک یان قومار.",
        "زانیاری تایبەتی خەڵکی تر یان ناوەڕۆکێک کە مافی بەکارهێنانیت نییە بڵاو مەکەرەوە.",
      ],
    },
    {
      title: "4. لایڤ",
      text: [
        "خاوەن لایڤ بەرپرسیارە لە لایڤەکەی، و هەر میوانێکی سەر مایک لەوەی دەیڵێت و پیشانی دەدات. خاوەن لایڤ و ئەدمینەکانی دەتوانن کەسان بێدەنگ بکەن، دەریانبکەن یان بلۆکیان بکەن. بێ ڕەزامەندی خەڵک، لایڤەکانیان تۆمار مەکە و دووبارە بڵاوی مەکەرەوە.",
      ],
    },
    {
      title: "5. ناوەڕۆکەکەت",
      text: [
        "ئەوەی بڵاوی دەکەیتەوە هەر هی خۆتە. مۆڵەتێکی نا-تایبەت، جیهانی و بێ بەرامبەر بە کورد تیک دەدەیت بۆ هەڵگرتن، پیشاندان، بەشکردن لەناو ئەپەکەدا و گونجاندنی ناوەڕۆکەکەت (بۆ نموونە بچووککردنەوە)، تەنها بۆ کارپێکردن و باشترکردنی خزمەتگوزارییەکە. مۆڵەتەکە کۆتایی دێت کاتێک ناوەڕۆکەکە یان هەژمارەکەت دەسڕیتەوە، جگە لەو کۆپیانەی خەڵکی تر پێشتر لەناو ئەپەکەدا بەشیان کردووە یان یاسا داوای هێشتنەوەیان دەکات.",
        "دەنگ و گۆرانی: تەنها ئەو گۆرانی و دەنگانە بەکاربهێنە کە مافی بەکارهێنانیانت هەیە؛ ئەو گۆرانییەی لە مۆبایلەکەتەوە زیادی دەکەیت لەسەر بەرپرسیارێتی خۆتە. کەسانی تر دەتوانن دەنگی ڤیدیۆ گشتییەکانت لە پۆستەکانی خۆیاندا لە کورد تیک بەکاربهێنن، و ئەگەر بەکاریان هێنابێت ئەو دەنگە دوای سڕینەوەی ڤیدیۆکەت لە کورد تیک دەمێنێتەوە. ئەگەر کەسێک پیشانمان بدات کە دەنگێک مافی ئەو دەشکێنێت، دەیشارینەوە و دەتوانین لەو پۆستانەش لای بەرین کە بەکاریان هێناوە.",
      ],
    },
    {
      title: "6. کۆین، دیاری و لێڤڵ",
      text: [
        "کۆین، دیاری، لێڤڵ، خاڵی PK و لایک شتی ڤێرچواڵن و هیچ بەهایەکی پارەیان نییە، و بە پێی سیاسەتی کۆین و دیارین. دیاری کۆتاییە و پارەکەی ناگەڕێتەوە.",
      ],
    },
    {
      title: "7. ڕاپۆرت، چاودێری و داخستنی هەژمار",
      text: [
        "هەر کەسێک دەتوانێت پرۆفایل، ڤیدیۆ، کۆمێنت یان لایڤێک ڕاپۆرت بکات. دەتوانین ناوەڕۆک لابەرین، تایبەتمەندی سنووردار بکەین، لایڤێک کۆتایی پێبهێنین، یان ئەو هەژمارەی ئەم مەرجانە یان یاسا دەشکێنێت ڕابگرین یان دایبخەین، و کاتێک سەلامەتی کەسێک لە مەترسیدایە ئاگاداری دەسەڵاتداران بکەینەوە. ئەو وێنە و ڤیدیۆیانەی بۆ هەمووان گونجاو نین (ڕووتی، ناوەڕۆکی سێکسی، لەوانە وێنەی جلی مەلە و جلی ژێرەوە) پێش بڵاوبوونەوە ڕەت دەکرێنەوە، و ئەو کۆمێنتانەی وشەی ڕێگەپێنەدراویان تێدایە نانێردرێن. تۆش هەر کاتێک بتەوێت دەتوانیت واز لە کورد تیک بهێنیت و هەژمارەکەت بسڕیتەوە.",
      ],
    },
    {
      title: "8. خزمەتگوزارییەکە",
      text: [
        "هەوڵ دەدەین کورد تیک باش کار بکات، بەڵام وەک خۆی پێشکەش دەکرێت و تایبەتمەندییەکان دەکرێت بگۆڕێن، ڕابگیرێن یان کۆتاییان پێبێت. هەندێک تایبەتمەندی پشت بە ئامێر، ئینتەرنێت و خزمەتگوزاری تر دەبەستن.",
      ],
    },
    {
      title: "9. بەرپرسیارێتی",
      text: [
        "تا ئەو جێیەی یاسا ڕێگە دەدات، کورد تیک بەرپرسیار نییە لەو ناوەڕۆکەی بەکارهێنەران بڵاوی دەکەنەوە یان لە زیانی ناڕاستەوخۆ. هیچ شتێک لەم مەرجانەدا ئەو مافانە لانابات کە یاسا پێتی دەدات و لابردنیان نابێت.",
      ],
    },
    {
      title: "10. گۆڕانکاری و پەیوەندی",
      text: [
        "دەکرێت ئەم مەرجانە نوێ بکەینەوە؛ ڕێکەوتی سەرەوە دوایین وەشان پیشان دەدات و گۆڕانکارییە گرنگەکان لە ئەپەکەدا ڕادەگەیەنرێن. بەردەوامبوون لە بەکارهێنانی کورد تیک واتە قبووڵکردنیان.",
        `پەیوەندی: ${C}`,
      ],
    },
  ],
};

const termsAr: PolicyDoc = {
  title: "شروط الاستخدام",
  updated: "آخر تحديث: 18 ديسمبر 2026",
  intro:
    "هذه الشروط هي الاتفاق بينك وبين كورد تيك لاستخدام التطبيق وموقع https://tik.andam.uk. بإنشاء حساب أو استخدام كورد تيك فإنك توافق عليها، مع سياسة الخصوصية وسياسة العملات والهدايا.",
  shortTitle: "باختصار",
  short: [
    "يجب أن يكون عمرك 18 عامًا أو أكثر.",
    "كن محترمًا: لا عري ولا محتوى جنسي، لا محتوى يتعلق بالقاصرين، لا كراهية أو تحرش أو عنف أو احتيال أو محتوى غير قانوني.",
    "ما تنشره ملك لك، وتسمح لكورد تيك بعرضه داخل التطبيق. استخدم فقط الموسيقى التي يحق لك استخدامها.",
    "قد نزيل المحتوى أو نغلق الحسابات التي تخالف هذه القواعد.",
    "تخضع العملات والهدايا لسياسة العملات والهدايا.",
  ],
  sections: [
    {
      title: "1. من يمكنه استخدام كورد تيك",
      text: [
        "يجب أن يكون عمرك 18 عامًا على الأقل، أو أكثر إذا اشترط قانون بلدك ذلك. لا يجوز استخدام كورد تيك لانتحال صفة شخص أو جهة أخرى.",
      ],
    },
    {
      title: "2. حسابك",
      text: [
        "حافظ على كلمة مرورك وأبقِ معلوماتك صحيحة. أنت مسؤول عما يحدث في حسابك. أخبرنا فورًا إذا استخدمه شخص آخر.",
      ],
    },
    {
      title: "3. قواعد المجتمع",
      list: [
        "لا عري ولا محتوى جنسي ولا خدمات جنسية.",
        "لا شيء يُظهر الأطفال بشكل جنسي أو يعرضهم للخطر أو يستغلهم، أبدًا (راجع معايير سلامة الأطفال).",
        "لا خطاب كراهية ولا تهديد ولا تنمر ولا تحرش.",
        "لا عنف ولا تشجيع على إيذاء النفس ولا إرهاب ولا أفعال خطرة.",
        "لا احتيال ولا رسائل مزعجة ولا حسابات وهمية ولا بيع أو شراء العملات خارج طرق التطبيق نفسه.",
        "لا سلع غير قانونية ولا مخدرات ولا أسلحة ولا قمار.",
        "لا تنشر معلومات خاصة بالآخرين أو محتوى لا يحق لك استخدامه.",
      ],
    },
    {
      title: "4. البث المباشر",
      text: [
        "المضيف مسؤول عن بثه، وكل ضيف على المايك مسؤول عما يقوله ويعرضه. يمكن للمضيف ومشرفي البث كتم الأشخاص أو إزالتهم أو حظرهم. لا تسجل بث الآخرين أو تعيد نشره دون إذنهم.",
      ],
    },
    {
      title: "5. محتواك",
      text: [
        "تبقى ملكية ما تنشره لك. تمنح كورد تيك ترخيصًا غير حصري وعالميًا ومجانيًا لاستضافة محتواك وتخزينه وعرضه ومشاركته داخل التطبيق وتكييفه (مثل تغيير الحجم أو الضغط)، فقط لتشغيل الخدمة وتحسينها. ينتهي الترخيص عند حذف المحتوى أو حسابك، باستثناء النسخ التي شاركها الآخرون داخل التطبيق أو التي يلزمنا القانون بالاحتفاظ بها.",
        "الأصوات والموسيقى: استخدم فقط الأغاني والأصوات التي يحق لك استخدامها، والأغنية التي تضيفها من هاتفك على مسؤوليتك. يمكن للآخرين استخدام صوت فيديوهاتك العامة في منشوراتهم على كورد تيك، وإذا استخدموه يبقى هذا الصوت على كورد تيك بعد حذف فيديوك. وإذا أثبت لنا أحد أن صوتًا ينتهك حقوقه، نخفيه وقد نزيله من المنشورات التي تستخدمه.",
      ],
    },
    {
      title: "6. العملات والهدايا والمستويات",
      text: [
        "العملات والهدايا والمستويات ونقاط PK والإعجابات عناصر افتراضية بلا قيمة مالية، وتخضع لسياسة العملات والهدايا. الهدايا نهائية ولا تُسترد.",
      ],
    },
    {
      title: "7. البلاغات والإشراف وإغلاق الحسابات",
      text: [
        "يمكن لأي شخص الإبلاغ عن ملف شخصي أو فيديو أو تعليق أو بث. قد نزيل المحتوى أو نقيّد الميزات أو ننهي بثًا أو نوقف أو نغلق حسابًا يخالف هذه الشروط أو القانون، وقد نبلغ السلطات عندما تكون سلامة شخص في خطر. تُرفض قبل النشر الصور والفيديوهات غير المناسبة للجميع (العري، والمحتوى الجنسي، بما في ذلك صور ملابس السباحة والملابس الداخلية)، ولا تُرسل التعليقات التي تحتوي على كلمات غير مسموح بها. يمكنك التوقف عن استخدام كورد تيك وحذف حسابك في أي وقت.",
      ],
    },
    {
      title: "8. الخدمة",
      text: [
        "نعمل على أن يعمل كورد تيك جيدًا، لكنه يُقدَّم كما هو، وقد تتغير الميزات أو تتوقف أو تنتهي. تعتمد بعض الميزات على جهازك واتصالك وخدمات أخرى.",
      ],
    },
    {
      title: "9. المسؤولية",
      text: [
        "إلى الحد الذي يسمح به القانون، لا يتحمل كورد تيك مسؤولية المحتوى الذي ينشره المستخدمون أو الخسائر غير المباشرة. لا شيء في هذه الشروط يلغي حقوقًا يمنحك إياها القانون ولا يجوز إلغاؤها.",
      ],
    },
    {
      title: "10. التغييرات والتواصل",
      text: [
        "قد نحدّث هذه الشروط؛ يُظهر التاريخ أعلاه أحدث نسخة، ونعلن التغييرات المهمة داخل التطبيق. استمرارك في استخدام كورد تيك يعني قبولك لها.",
        `التواصل: ${C}`,
      ],
    },
  ],
};

/* ───────────────────────────── Delete account ───────────────────────────── */

const deleteEn: PolicyDoc = {
  title: "Delete your Kurd Tik account",
  updated: "Last updated: 17 December 2026",
  intro:
    "You can delete your Kurd Tik account yourself at any time, in the app or on the website. This page explains how, and what is deleted and what is kept.",
  shortTitle: "How to delete your account",
  short: [
    "Open Kurd Tik and sign in.",
    "Go to your Profile and open Settings.",
    'Scroll to the bottom to "Delete account".',
    'Type DELETE and tap "Delete account". It happens at once and cannot be undone.',
    `Can't sign in? Email ${C} from the email address of your account, with your username, and we will delete it within 30 days.`,
  ],
  sections: [
    {
      title: "What is deleted",
      list: [
        "Your sign-in (email, password or Google link).",
        "Your profile: name, username, photo, cover photo, bio and links.",
        "Your videos, stories, video comments and sounds, with their files.",
        "Your follows and followers, blocks, likes, saves, views and notifications.",
        "Your devices for push notifications, alert settings, blue tick requests, Konkan stats and sound reports.",
        "Any LIVE you are hosting ends.",
      ],
    },
    {
      title: "What is kept, and why",
      list: [
        "Wallet, coin and gift records, and cash-out records: needed for money records, fraud prevention and the law.",
        "Reports, moderation and security logs: needed to keep people safe and handle disputes.",
        'Your past LIVE chat lines stay in ended LIVEs but show only as "Deleted account".',
        "Posts other people already made with one of your sounds keep that sound.",
        "Coins left in your wallet are lost and cannot be returned or paid out.",
      ],
    },
    {
      title: "Contact",
      text: [`Questions about deleting your account or your information: ${C}`],
    },
  ],
};

const deleteCkb: PolicyDoc = {
  title: "سڕینەوەی هەژماری کورد تیک",
  updated: "دوایین نوێکردنەوە: 17ی کانوونی یەکەمی 2026",
  intro:
    "هەر کاتێک بتەوێت دەتوانیت خۆت هەژماری کورد تیکەکەت بسڕیتەوە، لە ئەپەکە یان لە ماڵپەڕەکە. ئەم پەڕەیە ڕوون دەکاتەوە چۆن، و چی دەسڕدرێتەوە و چی دەمێنێتەوە.",
  shortTitle: "چۆن هەژمارەکەت بسڕیتەوە",
  short: [
    "کورد تیک بکەرەوە و بچۆ ژوورەوە.",
    "بچۆ سەر پرۆفایلەکەت و ڕێکخستنەکان بکەرەوە.",
    "بۆ خوارەوە بڕۆ تا «سڕینەوەی هەژمار».",
    "DELETE بنووسە و «سڕینەوەی هەژمار» دابگرە. یەکسەر دەسڕدرێتەوە و ناگەڕێتەوە.",
    `ناتوانیت بچیتە ژوورەوە؟ لە ئیمەیڵی هەژمارەکەتەوە بە ناوی بەکارهێنەرەکەت ئیمەیڵ بنێرە بۆ ${C}، لە ماوەی 30 ڕۆژدا دەیسڕینەوە.`,
  ],
  sections: [
    {
      title: "چی دەسڕدرێتەوە",
      list: [
        "چوونەژوورەوەکەت (ئیمەیڵ، وشەی نهێنی یان بەستنەوەی گووگڵ).",
        "پرۆفایلەکەت: ناو، ناوی بەکارهێنەر، وێنە، وێنەی کەڤەر، دەربارە و بەستەرەکان.",
        "ڤیدیۆ، ستۆری، دەنگ و کۆمێنتەکانی سەر ڤیدیۆکانت، لەگەڵ فایلەکانیان.",
        "فۆڵۆوکردن و فۆڵۆوەرەکانت، بلۆک، لایک، پاشەکەوت، بینین و ئاگادارکردنەوەکان.",
        "ئامێرەکانت بۆ ئاگادارکردنەوە، ڕێکخستنی ئاگادارکردنەوە، داواکاری تیکی شین، ئاماری کۆنکان و ڕاپۆرتی دەنگ.",
        "ئەگەر لایڤت هەبێت کۆتایی پێدێت.",
      ],
    },
    {
      title: "چی دەمێنێتەوە، و بۆچی",
      list: [
        "تۆماری جزدان، کۆین و دیاری، و تۆماری کاش ئاوت: بۆ تۆماری پارە، ڕێگرتن لە فێڵ و یاسا پێویستن.",
        "ڕاپۆرت، تۆماری چاودێری و پاراستن: بۆ پاراستنی خەڵک و چارەسەری کێشەکان پێویستن.",
        "دێڕەکانی چاتی لایڤە کۆنەکانت لە لایڤە کۆتاییهاتووەکاندا دەمێننەوە بەڵام تەنها بە «هەژماری سڕاوە» دەردەکەون.",
        "ئەو پۆستانەی خەڵکی تر پێشتر بە یەکێک لە دەنگەکانت دروستیان کردووە، ئەو دەنگە دەهێڵنەوە.",
        "ئەو کۆینانەی لە جزدانەکەتدا ماونەتەوە لەدەست دەچن و ناگەڕێنەوە و پارەیان پێنادرێت.",
      ],
    },
    {
      title: "پەیوەندی",
      text: [`پرسیار دەربارەی سڕینەوەی هەژمار یان زانیارییەکانت: ${C}`],
    },
  ],
};

const deleteAr: PolicyDoc = {
  title: "حذف حسابك في كورد تيك",
  updated: "آخر تحديث: 17 ديسمبر 2026",
  intro:
    "يمكنك حذف حسابك في كورد تيك بنفسك في أي وقت، من التطبيق أو من الموقع. توضح هذه الصفحة الطريقة، وما يُحذف وما يبقى.",
  shortTitle: "كيف تحذف حسابك",
  short: [
    "افتح كورد تيك وسجّل الدخول.",
    "اذهب إلى ملفك الشخصي وافتح الإعدادات.",
    "انزل إلى الأسفل حتى «حذف الحساب».",
    "اكتب DELETE واضغط «حذف الحساب». يتم ذلك فورًا ولا يمكن التراجع عنه.",
    `لا تستطيع تسجيل الدخول؟ راسل ${C} من بريد حسابك مع اسم المستخدم، وسنحذفه خلال 30 يومًا.`,
  ],
  sections: [
    {
      title: "ما الذي يُحذف",
      list: [
        "بيانات تسجيل الدخول (البريد، كلمة المرور أو ربط Google).",
        "ملفك الشخصي: الاسم، اسم المستخدم، الصورة، صورة الغلاف، النبذة والروابط.",
        "فيديوهاتك وقصصك وأصواتك وتعليقاتك على الفيديوهات، مع ملفاتها.",
        "متابعاتك ومتابعوك، الحظر، الإعجابات، المحفوظات، المشاهدات والإشعارات.",
        "أجهزتك للإشعارات، إعدادات التنبيه، طلبات العلامة الزرقاء، إحصاءات كونكان وتقارير الصوت.",
        "ينتهي أي بث مباشر تستضيفه.",
      ],
    },
    {
      title: "ما الذي يبقى، ولماذا",
      list: [
        "سجلات المحفظة والعملات والهدايا وسجلات السحب: لازمة للسجلات المالية ومنع الاحتيال والقانون.",
        "البلاغات وسجلات الإشراف والأمان: لازمة لحماية الناس وحل النزاعات.",
        "تبقى أسطر دردشتك في البثوث المنتهية لكنها تظهر فقط باسم «حساب محذوف».",
        "المنشورات التي صنعها الآخرون مسبقًا بأحد أصواتك تحتفظ بذلك الصوت.",
        "العملات المتبقية في محفظتك تضيع ولا تُعاد ولا تُصرف.",
      ],
    },
    {
      title: "التواصل",
      text: [`للاستفسار عن حذف حسابك أو معلوماتك: ${C}`],
    },
  ],
};

/* ───────────────────────────── Child safety ───────────────────────────── */

const safetyEn: PolicyDoc = {
  title: "Child Safety Standards",
  updated: "Last updated: 16 December 2026",
  intro:
    "Kurd Tik has zero tolerance for child sexual abuse and exploitation (CSAE). These are our standards and how we act on them.",
  shortTitle: "Our standards",
  short: [
    "Kurd Tik is for people 18 and older; accounts of minors are closed.",
    "Any content or behaviour that sexualises, grooms, exploits or endangers a child is forbidden.",
    "Offending content is removed, the account is banned, and we report it to the authorities.",
    `Report in the app, or email ${C}.`,
  ],
  sections: [
    {
      title: "1. What is forbidden",
      list: [
        "Child sexual abuse material (CSAM) of any kind, real, drawn or generated.",
        "Sexualising minors in videos, stories, LIVEs, comments, gifts, names or profile pictures.",
        "Grooming: contacting a minor to build trust for sexual purposes, asking for pictures or meetings.",
        "Sextortion, trafficking, or offering or seeking sexual content involving minors.",
        "Any LIVE or content that puts a child in danger.",
      ],
    },
    {
      title: "2. How to report",
      list: [
        "In the app: tap Report on the profile, video, comment or LIVE and choose the reason.",
        `By email to our child safety contact: ${C}`,
        "If a child is in immediate danger, contact your local police first.",
      ],
    },
    {
      title: "3. What we do",
      list: [
        "We review reports about child safety first, and remove offending content as fast as we can.",
        "We end the LIVE, ban the account and block it from coming back.",
        "We report child sexual abuse material and exploitation to the relevant authorities, including law enforcement and, where applicable, the National Center for Missing & Exploited Children (NCMEC), and keep the evidence they need.",
        "LIVE hosts and admins can mute, remove and block people at once, and every user can block anyone.",
      ],
    },
    {
      title: "4. The law",
      text: [
        "We follow the child safety laws that apply to us and cooperate with the authorities.",
      ],
    },
    {
      title: "5. Contact",
      text: [`Child safety contact for Kurd Tik: ${C}`],
    },
  ],
};

const safetyCkb: PolicyDoc = {
  title: "ستانداردەکانی سەلامەتی منداڵان",
  updated: "دوایین نوێکردنەوە: 16ی کانوونی یەکەمی 2026",
  intro:
    "کورد تیک هیچ لێبووردنێکی نییە بۆ دەستدرێژی سێکسی و خراپ بەکارهێنانی منداڵان. ئەمانە ستانداردەکانمانن و چۆن کاریان پێدەکەین.",
  shortTitle: "ستانداردەکانمان",
  short: [
    "کورد تیک بۆ کەسانی 18 ساڵ و سەرووترە؛ هەژماری کەسانی بچووکتر دادەخرێت.",
    "هەر ناوەڕۆک یان ڕەفتارێک کە منداڵ بە شێوەی سێکسی پیشان بدات، فریوی بدات، خراپ بەکاری بهێنێت یان بیخاتە مەترسییەوە قەدەغەیە.",
    "ئەو ناوەڕۆکە لادەبرێت، هەژمارەکە بلۆک دەکرێت و ڕاپۆرتی دەکەین بۆ دەسەڵاتداران.",
    `لە ئەپەکەدا ڕاپۆرت بکە، یان ئیمەیڵ بنێرە بۆ ${C}.`,
  ],
  sections: [
    {
      title: "1. چی قەدەغەیە",
      list: [
        "هەر جۆرە ناوەڕۆکێکی دەستدرێژی سێکسی بۆ سەر منداڵان، ڕاستەقینە، کێشراو یان دروستکراو.",
        "پیشاندانی منداڵ بە شێوەی سێکسی لە ڤیدیۆ، ستۆری، لایڤ، کۆمێنت، دیاری، ناو یان وێنەی پرۆفایلدا.",
        "فریودان: پەیوەندیکردن بە منداڵێکەوە بۆ دروستکردنی متمانە بە مەبەستی سێکسی، داوای وێنە یان بینین.",
        "هەڕەشەی سێکسی، بازرگانی بە مرۆڤەوە، یان پێشکەشکردن یان داواکردنی ناوەڕۆکی سێکسی کە منداڵی تێدا بێت.",
        "هەر لایڤ یان ناوەڕۆکێک کە منداڵێک بخاتە مەترسییەوە.",
      ],
    },
    {
      title: "2. چۆن ڕاپۆرت بکەیت",
      list: [
        "لە ئەپەکەدا: لەسەر پرۆفایل، ڤیدیۆ، کۆمێنت یان لایڤەکە «ڕاپۆرت» دابگرە و هۆکارەکە هەڵبژێرە.",
        `بە ئیمەیڵ بۆ بەرپرسی سەلامەتی منداڵان: ${C}`,
        "ئەگەر منداڵێک لە مەترسی ڕاستەوخۆدایە، یەکەمجار پەیوەندی بە پۆلیسی ناوچەکەتەوە بکە.",
      ],
    },
    {
      title: "3. ئێمە چی دەکەین",
      list: [
        "ڕاپۆرتەکانی سەلامەتی منداڵان پێش هەموو شتێک دەپشکنین و ناوەڕۆکی خراپ بە خێراترین کات لادەبەین.",
        "لایڤەکە کۆتایی پێدەهێنین، هەژمارەکە بلۆک دەکەین و ڕێگە نادەین بگەڕێتەوە.",
        "ناوەڕۆکی دەستدرێژی سێکسی و خراپ بەکارهێنانی منداڵان ڕاپۆرت دەکەین بۆ دەسەڵاتدارانی پەیوەندیدار، لەوانە پۆلیس و لە شوێنی پێویستدا ناوەندی نیشتمانی بۆ منداڵانی ونبوو و خراپ بەکارهێنراو (NCMEC)، و ئەو بەڵگانەی پێویستیانە دەپارێزین.",
        "خاوەن لایڤ و ئەدمینەکان دەتوانن یەکسەر کەسان بێدەنگ بکەن، دەریانبکەن و بلۆکیان بکەن، و هەموو بەکارهێنەرێک دەتوانێت هەر کەسێک بلۆک بکات.",
      ],
    },
    {
      title: "4. یاسا",
      text: [
        "پابەندی ئەو یاسایانەی سەلامەتی منداڵانین کە لەسەرمان جێبەجێ دەبن و هاوکاری دەسەڵاتداران دەکەین.",
      ],
    },
    {
      title: "5. پەیوەندی",
      text: [`بەرپرسی سەلامەتی منداڵان لە کورد تیک: ${C}`],
    },
  ],
};

const safetyAr: PolicyDoc = {
  title: "معايير سلامة الأطفال",
  updated: "آخر تحديث: 16 ديسمبر 2026",
  intro:
    "لا يتسامح كورد تيك إطلاقًا مع الاعتداء الجنسي على الأطفال واستغلالهم. هذه معاييرنا وكيف نطبقها.",
  shortTitle: "معاييرنا",
  short: [
    "كورد تيك مخصص لمن هم في 18 عامًا فما فوق، وتُغلق حسابات القاصرين.",
    "يُمنع أي محتوى أو سلوك يُظهر الطفل بشكل جنسي أو يستدرجه أو يستغله أو يعرضه للخطر.",
    "يُزال المحتوى المخالف ويُحظر الحساب ونبلغ السلطات.",
    `أبلغ داخل التطبيق، أو راسل ${C}.`,
  ],
  sections: [
    {
      title: "1. ما هو ممنوع",
      list: [
        "أي مواد اعتداء جنسي على الأطفال، حقيقية أو مرسومة أو مولّدة.",
        "إظهار القاصرين بشكل جنسي في الفيديو أو القصص أو البث أو التعليقات أو الهدايا أو الأسماء أو صور الملف الشخصي.",
        "الاستدراج: التواصل مع قاصر لبناء الثقة لأغراض جنسية، أو طلب صور أو لقاءات.",
        "الابتزاز الجنسي أو الاتجار بالبشر أو عرض أو طلب محتوى جنسي يتعلق بالقاصرين.",
        "أي بث أو محتوى يعرّض طفلًا للخطر.",
      ],
    },
    {
      title: "2. كيف تبلغ",
      list: [
        "داخل التطبيق: اضغط «إبلاغ» على الملف الشخصي أو الفيديو أو التعليق أو البث واختر السبب.",
        `بالبريد إلى مسؤول سلامة الأطفال: ${C}`,
        "إذا كان طفل في خطر مباشر، اتصل بالشرطة المحلية أولًا.",
      ],
    },
    {
      title: "3. ماذا نفعل",
      list: [
        "نراجع بلاغات سلامة الأطفال أولًا ونزيل المحتوى المخالف بأسرع ما يمكن.",
        "ننهي البث ونحظر الحساب ونمنعه من العودة.",
        "نبلغ عن مواد الاعتداء الجنسي على الأطفال واستغلالهم إلى السلطات المختصة، بما فيها جهات إنفاذ القانون، وعند الاقتضاء المركز الوطني للأطفال المفقودين والمستغلين (NCMEC)، ونحتفظ بالأدلة التي يحتاجونها.",
        "يمكن لمضيفي البث والمشرفين كتم الأشخاص وإزالتهم وحظرهم فورًا، ويمكن لكل مستخدم حظر أي شخص.",
      ],
    },
    {
      title: "4. القانون",
      text: ["نلتزم بقوانين سلامة الأطفال المطبقة علينا ونتعاون مع السلطات."],
    },
    {
      title: "5. التواصل",
      text: [`مسؤول سلامة الأطفال في كورد تيك: ${C}`],
    },
  ],
};

const DOCS: Record<LegalKind, Record<Locale, PolicyDoc>> = {
  privacy: { en: privacyEn, ckb: privacyCkb, ar: privacyAr },
  terms: { en: termsEn, ckb: termsCkb, ar: termsAr },
  delete: { en: deleteEn, ckb: deleteCkb, ar: deleteAr },
  safety: { en: safetyEn, ckb: safetyCkb, ar: safetyAr },
};

export function legalDoc(kind: LegalKind, locale: Locale): PolicyDoc {
  return DOCS[kind][locale] ?? DOCS[kind].en;
}

/** Paths of the legal pages, for links (all public, no sign-in). */
export const LEGAL_PATHS = {
  privacy: "/privacy",
  terms: "/terms",
  delete: "/delete-account",
  safety: "/child-safety",
} as const;
