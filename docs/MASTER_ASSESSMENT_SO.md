# Kurd Tik — هەڵسەنگاندنی تەکنیکی و نەخشەی جێبەجێکردن

**بەرواری پشکنینی سەرچاوەکان: 2026-12-06، UTC.**

ئەم بەڵگەنامەیە وەڵامی فایلە سەرەکییەکەیە، نە جێبەجێکردنی هەموو ئەپەکە. هیچ ڤیدیۆ، پارەدان، APK یان خزمەتگوزاریی نوێ لەم کارەدا دامەزرێنراو نییە. کلیلی Logo.dev بۆ ئەم هەڵسەنگاندنە بەکار نەهاتووە؛ کلیلی لوگۆ جێگرەوەی خزمەتگوزاریی ڤیدیۆ، پارەدان یان ناسنامەی تایبەتی Kurd Tik نییە.

**مانای نیشانەکان:** «پشکنراوی کۆد» واتە لە سەرچاوەکانی پڕۆژەدا هەیە؛ «تاقیکردنەوەی پێشوو» واتە بەڵگەی تاقیکردنەوە لە پڕۆژەدا تۆمار کراوە، نە تاقیکردنەوەی نوێی ئەم داواکارییە؛ «ڕاسپاردە» واتە پێشنیار و پێویستی بە پەسەندکردن هەیە؛ «خەمڵاندن» واتە حسابی پلانە، نە نرخی گرێبەست یان بەڵێنی توانای سیستەم.

## A. پوختەی بەڕێوەبەرایەتی

Kurd Tik بە تەکنیکی دروستکردنی دەکرێت؛ بەڵام ڤیدیۆ، سەلامەتی بەکارهێنەر و ئابووریی دیاری کارێکی گەورەترن لە دروستکردنی چەند پەڕە. باشترین دەستپێک، بێتایەکی داخراوە بە Android ڕەسەن، ژمارەی سنوورداری میوان و ڤیدیۆی بەڕێوەبراو، نە هەوڵی یەکجارەکی 50,000 بینەر.

**ڕاسپاردە:** Kotlin/Compose بۆ Android؛ Lovable Cloud و PostgreSQL بۆ ناسنامە، داتا، لێدجەر و PK؛ API ـەکانی ئێستای Kurd Tik بۆ فەرمانەکان؛ LiveKit Cloud بۆ پەیوەندیی ڤیدیۆی میوانەکان. سەرەتا بینەری سنووردار بە WebRTC؛ دواتر تاقیکردنەوەی بەراوردی WebRTC بەرامبەر ڤیدیۆی تێکەڵکراو و HLS/CDN. بۆ گەشەی گەورە، پلانی کاری بریتییە لە LiveKit بۆ میوانەکان و دەرچوونی ڤیدیۆ بۆ Cloudflare Stream/HLS، بە مەرجی سەرکەوتنی تاقیکردنەوەی دواخستن و هاوکاتیی PK.

**گرنگ:** گۆڕینی بنکەدراوە یان زیادکردنی Redis بە تەنها 50,000 بینەری ڤیدیۆ دروست ناکات. بەدیهێنانی ئەو ئامانجە پێویستی بە گرێبەستی ظرفیت، بودجە، چاودێری و تاقیکردنەوەی بار هەیە.

## B. هەڵسەنگاندنی ئەگەری جێبەجێکردن

### دۆخی ئێستای پڕۆژە

| بەش | دۆخ و سنوور |
|---|---|
| چوونەژوورەوەی گشتی | `/` و `/auth` هەمان فۆڕمی ئیمەیڵ/Google بەکار دەهێنن؛ `/admin-login` جیا و noindex ـە |
| دەسەڵاتی ئەدمین | پشکنینی ڕۆڵ لە سێرڤەر؛ تەنها هەژماری پشتڕاستکراوی Outlook ڕێگەپێدراوە؛ Gmail بەکارهێنەری ئاسایی دەبێت بمێنێتەوە |
| دیاری، وۆڵێت، ئاست | کۆد و migration هەیە بۆ مامەڵەی یەکپارچە، دووبارە‌نەبوونەوە، لێدجەر و ئاستی 1–50 |
| PK | بانگهێشت، ڕازیبوون، هەڕەمەکی، 3 چرکە، 300 چرکە، 60 چرکە، x3 بۆ یەکەم دیاریی هەر میوان، سێ پشتگیر و Stop هەیە |
| چات و Realtime | ڕووداوی تایبەت، نوێکردنەوەی داتای سێرڤەر، mute/ban و سنووری پەیام هەیە |
| ژمارەی بینەر | ژمارەی بەکارهێنەری ناهاوپۆش بە lease؛ نە بەڵگەی بینینی ڤیدیۆ |
| تاقیکردنەوە | بەڵگەی پێشوو لە `PHASE3-CORRECTION-RESULT.md`؛ نە تاقیکردنەوەی بار یان Android |
| Android و ڤیدیۆ | APK، ڤیدیۆی ڕاستەقینە، LiveKit، HLS و CDN لەم پڕۆژەیەدا جێبەجێ نەکراون |
| پارە و سەلامەتی | پارەدان، دەرکردنی داهات، ڕاپۆرتی تەواو، سڕینەوەی هەژمار و پلانی مۆدێرەیشنی گشتی تەواو نین |

ئەم خشتەیە لە کۆد، migration و بەڵگەنامەکانەوە هەڵسەنگێنراوە. لەم داواکارییەدا داتای زیندووی هەژمارەکان یان دۆخی ئەپی بڵاوکراوە دووبارە تاقی نەکراوەتەوە. دۆخی preview بەڵگەی یەکسانی وەشانی بڵاوکراوە نییە.

### مەترسییەکان پێش زیادکردنی تایبەتمەندی

1. **تێچووی ڤیدیۆ:** بە کاتی بینین دەگەورێت؛ یەک ئەدمین بە تەنها ناتوانێت چاودێری 50,000 بینەر و میوانەکانیان بکات.
2. **دواخستنی PK:** ڤیدیۆی HLS دەکرێت لە سکۆر و دیاری دوا بکەوێت؛ دوو پلەی کات پێویستیان بە چارەسەر هەیە.
3. **باری بنکەدراوە:** refetch بۆ هەر ڕووداوێک لە هەموو بینەراندا دەکرێت سێرڤەر داڕووخێنێت.
4. **پێشکەشکردنی گشتی:** بێ report/block، چاودێری ڤیدیۆ، مافی سڕینەوە و هەڵسەنگاندنی تەمەن، ڕێگەی بڵاوکردنەوە ناکرێتەوە.
5. **سامان:** وۆڵێتی دیاریی ئێستا بە مانای داهاتی کاش نییە؛ پارەی ڕاستەقینە پێویستی بە حسابداری و سیاسەتی جیا هەیە.

**حوکم:** بێتای داخراو گونجاوە؛ بڵاوکردنەوەی گشتی و بانگەشەی 50,000 بینەر ئێستا گونجاو نییە.

## C. تەکنەلۆژیا پێشنیارکراوەکان

| بڕیار | ڕاسپاردە و بەراورد | تێچوو، گەشە و ڕێگای گواستنەوە |
|---|---|---|
| Android | Kotlin، Jetpack Compose، Coroutines/Flow؛ نە WebView و نە APK لە Lovable | بەشی جیا، تاقیکردنەوەی ئامێر و کەسی Android پێویستە؛ API ـەکان دەمێننەوە |
| میوانی ڤیدیۆ | LiveKit Cloud؛ جێگرەوە Amazon IVS Real-Time یان Agora بە نرخ و capacity ـی پشتڕاستکراو | بەڕێوەبردنی کەمتر؛ وابەستەی دابینکەر؛ adapter بۆ token/room/webhook، نە گۆڕینی لێدجەر |
| بینەران | WebRTC بۆ بێتای سنووردار؛ HLS/CDN بۆ گەشە ئەگەر دواخستن قبوڵ بکرێت | HLS سادەتر بۆ بڵاوکردنەوە؛ WebRTC کاتی کەمتر و پەیوەندیی زیاتر؛ player adapter ڕێگەی گۆڕینە |
| بنکەدراوە | Lovable Cloud/PostgreSQL ـی ئێستا؛ نە NestJS ـی نوێ لە دەستپێک | RLS و مامەڵەکان پارێزراون؛ خزمەتگوزاریی تایبەت تەنها کاتێک زیاد بکرێت bottleneck بە پێوانە دەرکەوت |
| Realtime | خزمەتگوزاریی Realtime ـی Cloud بۆ بێتا؛ fanout gateway و Redis بۆ پلەی گەورە | Redis تێچوو و چاودێری زیاد دەکات؛ بۆ cache/presence/fanout، نە سەرچاوەی وۆڵێت |
| CDN | بەڕێوەبراو، وەک Cloudflare Stream؛ نە ڤیدیۆ لە وێب‌سێرڤەری ئەپ | نرخی viewer-minute؛ کوۆتا و هاوکاتی پێش گرێبەست پشتڕاست بکرێنەوە |
| ناوچە | یەک ناوچەی نووسینی مالی، نزیک بە ناوچەی سەرەکی بەکارهێنەر، لەگەڵ media/CDN ـی دابینکەر | لە دەستپێک multi-writer مەکە؛ replica بۆ خوێندنەوە و DR دواتر، بەپێی ڕێکەوتنی داتا |
| پارەدان | Google Play Billing بۆ coins ـی Android لە Play | جێگرەوەی پارەدان تەنها بە پشکنینی سیاسەتی ناوچە و یاسا؛ receipt adapter لە سێرڤەر |
| ئاگادارکردنەوە | FCM، پەسەندی بەکارهێنەر و سنووری ناردن | نە بۆ کاتی وردی PK؛ داتای نوێ دوای کرانەوە لە API وەربگیرێت |

قابلیەتی HLS لە Media3 لە [3](https://developer.android.com/media/media3/exoplayer/hls)، جیاوازیی IVS لە [1](https://docs.aws.amazon.com/ivs/latest/LowLatencyUserGuide/what-is.html)، و سیاسەتی پارەدان لە [1](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en) پشتڕاست دەکرێنەوە. نرخی Agora لەم هەڵسەنگاندنەدا پشتڕاست نەکراوە و حسابێکی بۆ دانەنراوە.

## D. نەخشەی تەواوی سیستەم

نەخشەکە **ئامانجی پێشنیارکراو** ـە؛ خانەی ڤیدیۆ، Redis، gateway، پارەدان و FCM ئێستا نەدامەزراون.

```mermaid
flowchart TB
  A[Native Android: Kotlin / Compose]
  W[Admin web: verified admin only]
  AUTH[Lovable Cloud Auth]
  API[Kurd Tik authenticated JSON APIs]
  PG[(PostgreSQL: profiles / PK / immutable ledger)]
  RT[Private Cloud Realtime: initial beta]
  LK[LiveKit Cloud: hosts and limited RTC viewers]
  E[Managed compositor / egress]
  CDN[Cloudflare Stream: HLS / CDN viewers]
  Q[Durable outbox and deadline workers: future scale]
  R[(Redis: cache / presence / fanout only)]
  G[Regional authenticated fanout gateway: future scale]
  PLAY[Google Play Billing and purchase verification]
  FCM[FCM push]
  OBS[Metrics / alerts / cost limits]
  A --> AUTH
  W --> AUTH
  A --> API
  W --> API
  API --> PG
  PG --> RT
  RT --> A
  API -->|short-lived room grants| A
  A <-->|host WebRTC media| LK
  LK --> E
  E --> CDN
  CDN -->|audience video| A
  PG --> Q
  Q --> R
  R --> G
  G -->|safe cached events and snapshots| A
  Q --> FCM
  FCM --> A
  A --> PLAY
  PLAY -->|verified server result| API
  API --> OBS
  Q --> OBS
  LK --> OBS
  CDN --> OBS
```

فەرمانی مالی لە gateway/Redis ناگۆڕدرێت؛ هەموو debit/credit و سکۆر لە PostgreSQL یەکلا دەبنەوە. ڤیدیۆ لە API ـی Kurd Tik تێناپەڕێت.

## E. بیناسازیی ڤیدیۆی زیندوو

### بێتای سەرەتایی

- میوان بە API ناسنامە و مافی میوانبوون پشتڕاست دەکات؛ سێرڤەر room و token ـی کورت‌ماوەی publish/subscribe دروست دەکات. token لە Android دروست ناکرێت.
- Android بە LiveKit Android SDK کامێرا، مایکرۆفۆن، mute، گۆڕینی کامێرا و network recovery بەڕێوە دەبات. CameraX تەنها بۆ کاری زیادەی پێویست؛ دوو سیستەمی capture هەمان کامێرا ناگرن.
- ژمارەی بینەری WebRTC بە کوۆتای پەسەندکراو سنووردار بکرێت؛ نە بە ژمارەی ئامانجی داهاتوو.
- live room ـی ئێستا تەنها room ـی داتایە؛ مافی publish و دۆخی ڤیدیۆ بە webhook ـی واژۆکراو و reconciliation زیاد دەکرێن. ban/Stop دەبێت ڤیدیۆش بوەستێنێت، نە تەنها داتا.

### ڕێگای گەشە

میوانەکان بە WebRTC دەکەونە media room ـێکی هاوبەش؛ دەرچوونێکی تێکەڵکراو دوو میوان لە یەک ڤیدیۆی PK نیشان دەدات. لە Cloudflare Stream بە RTMP/SRT وەردەگیرێت، ABR دروست دەکرێت و Media3 HLS دەیخوێنێتەوە. دوو logical room ـی ئێستا ناسنامە و chat/recipient ـی خۆیان دەپارێزن؛ `media_session_id` و نەخشەی host-room-media لە قۆناغی ڤیدیۆ زیاد دەکرێت. دوای PK هەر میوان بۆ ڕوومی خۆی دەگەڕێتەوە، بە تاقیکردنەوەی transition و duplicate audio.

LiveKit دەرچوونی composite، HLS segments و RTMP هەیە؛ بەڵام هەبوونی HLS segments بە مانای CDN، ABR ladder یان LL-HLS ـی خۆکار نییە. دەرچوونی managed پێویستی بە ظرفیت و نرخی transcoding هەیە. [2](https://docs.livekit.io/transport/media/ingress-egress/egress/outputs/) Cloudflare ڤیدیۆی RTMPS/SRT و HLS/DASH بەڕێوە دەبات. [3](https://developers.cloudflare.com/stream/stream-live/)

**ئامانجی تاقیکردنەوە، نە بەڵێن:** host-to-host p95 ≤500ms لە تۆڕی گونجاو؛ viewer startup p95 ≤3s؛ viewer glass-to-glass p95 ≤5s بۆ شێوازی هەڵبژێردراو. تۆڕی خراپ دەکرێت سنوورەکان تێپەڕێنێت. ئەگەر HLS ئەم ئامانجە نەپێکێت، IVS low-latency یان managed WebRTC audience بە نرخ و quota بەراورد بکرێت؛ architecture بە زۆر ناسەپێنرێت.

**هاوکاتی:** سکۆر و winner بە کاتی سێرڤەر یەکلا دەبنەوە، نە کاتی پخش. Android playback offset نیشان/پێوانە دەکات؛ system/gift presentation دەکرێت بە کاتی ڤیدیۆ ڕێکبخرێت، بەڵام debit و deadline دوا ناخات. دوو feed ـی جیا لە دوو player ڕێگەی drift و دوو قات باری دانلود دروست دەکات؛ بۆ HLS، یەک composite باشترە.

**پاراستن و ئامێر:** signed playback، expiry/renewal، بەرگری لە hotlink، audio focus، lifecycle، پرسیاری camera/mic لە کاتی پێویست، پلەی quality و battery/thermal testing. E2EE ـی تەواو لەگەڵ server composition/moderation ناگونجێت مگر بە دیزاینی جیا؛ تەنها بە هەبوونی TLS بانگەشەی E2EE مەکە.

## F. PK و ماشینەی دۆخەکان

### دۆخی جێبەجێکراو

```mermaid
stateDiagram-v2
  [*] --> invited: host invite or queue match
  invited --> declined: recipient declines
  invited --> expired: invitation deadline
  invited --> countdown: recipient accepts
  countdown --> active: server starts_at
  active --> victory_lap: server ends_at and winner/draw
  victory_lap --> ended: server victory_ends_at
  invited --> stopped: admin Stop
  countdown --> stopped: admin Stop
  active --> stopped: admin Stop
  victory_lap --> stopped: admin Stop, preserve decided result
  declined --> [*]
  expired --> [*]
  stopped --> [*]
  ended --> [*]
```

| گواستنەوە | یاسا |
|---|---|
| دروستبوون → invited | دوو میوانی جیا، ڕوومی چالاک، نە banned و نە busy؛ random queue ڕازیبوون هەڵناوەشێنێتەوە |
| invited → countdown | تەنها وەرگری بانگهێشت، پێش expiry؛ ڕازیبوونی دووبارە timer نوێ ناکات |
| countdown → active | دوای 3 چرکە بە timestamp ـی سێرڤەر |
| active → victory_lap | بنەڕەت 300 چرکە؛ سکۆر دادەخرێت، گەورەترین سکۆر winner؛ یەکسان draw |
| victory_lap → ended | بنەڕەت 60 چرکە؛ chat/gift دەکرێت بەردەوام بێت، points زیاد نابن |
| Stop | ئەدمین تەنها view/Stop؛ پێش deadline براوە دروست ناکات، دوای یەکلاکردنەوە ئەنجام دەپارێزێت |

settings لە بانگهێشت snapshot دەکرێن؛ گۆڕان لە ئێستادا بۆ battle ـی پێشووتر نییە. x3 تەنها یەکەم **gift transaction ـی سکۆردراوی** هەر میوانە؛ quantity ـی یەک مامەڵە بەپێی یاسای ئێستا هەمووی لە هەمان یەکەم transaction ـدایە. coins ×3 ناکرێن. Top 3 بۆ هەر میوان لە scored gifts، بە tie-break ـی دیاریکراو.

**جیاوازی لە master prompt:** `CREATED` تەنها دروستکردنی مامەڵەیە و persisted phase نییە؛ `ACCEPTED` event/accepted_at ـە و بە ڕاستەوخۆ دەبێتە countdown؛ `FINISHED` بریتییە لە ended؛ `CANCELLED` لە stopped/declined/expired جیا کراوەتەوە. `INTERRUPTED` ئێستا phase نییە. enum ـە نوێکان بەبێ migration و versioning مەسەپێنە.

**ڕاسپاردەی ڤیدیۆ:** disconnect ـی کورت timer ناوەستێنێت؛ reconnect grace ـی 15 چرکە تاقی بکرێتەوە. دوای ئەوە سێرڤەر battle دەکاتە interrupted/cancelled بە reason، نە براوەی خۆکار. gift ـی نوێ بۆ میوانی پخش‌وەستاو ڕەت بکرێتەوە؛ مامەڵەی پێشوو ناسڕدرێتەوە. ئەمە یاسای پێشنیارکراوە و پێش جێبەجێکردن پەسەندی دەوێت.

**مەترسیی deadline:** job ـە SQL ـەکانی ئێستا sleep تا کاتی ورد بەکار دەهێنن؛ بۆ تاقیکردنەوەی کەم بەڵگە هەیە، بەڵام بۆ battle ـی زۆر connection و cron capacity دەگیرێت. پێش گەشە، durable deadline worker لەگەڵ retry، recovery و row lock پێشنیار دەکرێت. job تەنها finalization بانگ دەکات؛ یاسای winner لە PostgreSQL دەمێنێتەوە.

## G. دیاری، وۆڵێت و پارەدان

### دیاری

catalog ـی نۆ دیاریی کوردیی ئێستا بپارێزرێت؛ نموونە generic ـەکانی master prompt جێگرەوەی ناو/نرخی پەسەندکراو نین. `animation_type` ـی small/medium/fullscreen هەیە؛ duration، priority، asset-version و localized names پێشنیاری قۆناغی animation ـن. asset ـەکان original و مۆڵەتدار بن؛ ڕووداوە دووبارەکان animation دووبارە ناکەنەوە.

### مامەڵەی یەکپارچە

ناسنامە → gift/room/recipient/ban validation → lock ـی وۆڵێتەکان بە ڕیزێکی جێگیر → پشکنینی balance و idempotency → debit/credit + gift history + score + levels + safe event → commit. شکستی هەر بەشێک هەموو مامەڵەکە rollback دەکات. یەک key بە داواکاریی جیا ڕەت دەکرێتەوە؛ retry ـی هەمان مەبەست هەمان ئەنجام دەگەڕێنێتەوە. isolation/lock و retry پێویستیان بە تاقیکردنەوەی concurrent هەیە. [1](https://www.postgresql.org/docs/current/transaction-iso.html)

### جیاکردنەوەی ئابووری

- **Purchased coins:** کڕینێکی پشتڕاستکراوی store؛ بە مانای کاشی وەرگر نییە.
- **Promotional coins:** allowance/test/promotions بە provenance و سنووری تایبەت؛ ئێستا 100 test coins یەکجارە هەیە.
- **Gift spending:** coins ـی خەرجکراو، بە snapshot ـی نرخ؛ refund بە entry ـی پێچەوانە، نە دەستکاری history.
- **Creator rewards:** هەژمارێکی جیا بە یاسای پەسەندکراو، نە یەکسانکردنی balance ـی دیاری بە دۆلار.
- **Withdrawable earnings:** deferred؛ KYC، تەمەن، sanctions، tax، fraud، provider و پشکنینی regulated payment/consumer rules پێویستە.

لێدجەری ئێستا بۆ گواستنەوەی gift هەیە، بەڵام accounting ـی تەواوی purchased/promotional/creator liabilities نییە. پێش پارەدان `asset_type` و account/bucket ـی جیا، unique purchase token و reconciliation زیاد بکرێن. integer بۆ coins، smallest currency unit بۆ پارە؛ floating point بۆ حسابداری مەبەکاربهێنە.

**کڕین:** Android Play Billing → سێرڤەر package/product/user/token پشتڕاست دەکاتەوە → تەنها PURCHASED entitlement دەدرێت → یەکجار credit و consume/acknowledge → retry ـی durable. PENDING coins نادات؛ RTDN بە تەنها بەڵگەی کڕین نییە، state لە Play API دووبارە بخوێنرێتەوە. refunds/voids بە entry ـی نوێ و account freeze/debt policy، نە history deletion. [2](https://developer.android.com/google/play/billing/integrate) [3](https://developer.android.com/google/play/billing/lifecycle/one-time)

## H. schema و پەیوەندییەکان

```mermaid
erDiagram
  PROFILES ||--o{ USER_ROLES : has
  PROFILES ||--|| WALLETS : owns
  WALLETS ||--o{ WALLET_LEDGER : records
  PROFILES ||--o{ FOLLOWS : follows
  PROFILES ||--o{ LIVE_ROOMS : hosts
  LIVE_ROOMS ||--o{ LIVE_VIEWER_SESSIONS : leases
  LIVE_ROOMS ||--o{ LIVE_PARTICIPANTS : members
  LIVE_ROOMS ||--o{ CHAT_MESSAGES : contains
  PK_BATTLES ||--|{ PK_PARTICIPANTS : pairs
  LIVE_ROOMS ||--o{ PK_PARTICIPANTS : joins
  GIFTS ||--o{ GIFT_TRANSACTIONS : prices_snapshot
  PROFILES ||--o{ GIFT_TRANSACTIONS : sends_receives
  GIFT_TRANSACTIONS ||--o{ WALLET_LEDGER : posts
  GIFT_TRANSACTIONS ||--o| PK_SCORE_EVENTS : scores
  GIFT_TRANSACTIONS ||--o{ LEVEL_UP_EVENTS : levels
  LIVE_ROOMS ||--o{ LIVE_EVENTS : safe_presentation
  COIN_PACKAGES ||--o{ PURCHASES : future_billing
  PROFILES ||--o{ NOTIFICATIONS : receives
  PROFILES ||--o{ REPORTS : submits
  REPORTS ||--o{ MODERATION_ACTIONS : resolves
  PROFILES ||--o{ AUDIT_LOGS : acts
```

`auth` ناسنامە بەڕێوە دەبات، `profiles` زانیاریی کەس، `user_roles` دەسەڵات؛ `admin_users` ـی دووبارە پێویست نییە. gift ـی بێ battle score event نییە؛ هەر gift ـێک دەکرێت چەند level-up بنووسێت. `battle_settings` singleton، `pk_match_queue` lease و test coin claims هەیە. هەبوونی coin_packages/purchases/notifications/reports table بە مانای workflow ـی تەواویان نییە.

**پێشنیارکراو بۆ داهاتوو:** blocks، device push tokens، purchase verification attempts، outbox، media sessions، moderation evidence و account-deletion requests. دوو هێڵی `@secret` لە لیستی schema ـی فایلەکە **خشتە نین** و نابێت بکرێنە column/table.

**کلیل/ئێندێکس:** UUID بۆ entities؛ BIGINT cursor بۆ events/ledger؛ FK بۆ public profiles؛ unique(sender,idempotency_key)، unique purchase token، unique(follower,followed)؛ room+cursor بۆ events، room+created_at+id بۆ چات، participant/battle و phase+deadline بۆ PK؛ owner+time بۆ wallet/history. index ـە پێشنیارکراوەکان بە EXPLAIN و باری ڕاستەقینە پشکنرێن، نە index بۆ هەموو column.

**پاراستن:** RLS، GRANT ـی دیاریکراو، revoke ـی financial/score writes، service-only RPC و caller checks. Migration additive → backfill → constraints → API version rollout؛ هیچ enum/contract ـێک بەبێ compatibility نگۆڕدرێت.

**retention ـی پێشنیارکراو:** چاتی ئاسایی 30 ڕۆژ، safe presentation events تا 7 ڕۆژ، metrics/raw logs تا 30 ڕۆژ، viewer leases بە ماوەی کورت؛ evidence/legal holds بە policy ـی جیا. ئەمانە پێشنیارن، نە یاسای جێبەجێکراو. financial/audit retention بە ڕاوێژی یاسایی دیاری بکرێت؛ append-only بە مانای هەڵگرتنی هەمیشەیی هەموو PII نییە. سڕینەوەی هەژمار دەبێت ناسنامە و داتای پێویست‌نەماو بسڕێتەوە/بێناسنامە بکات، بە ڕوونکردنەوەی legal exceptions.

**backup:** RPO ≤15 خولەک و RTO ≤4 کاتژمێر ئامانجی production ـن؛ قابلیتەکانی پلانی Cloud پشتڕاست بکرێن، restore drill لە ژینگەی جیا بکرێت، backup ـی storage ـش جیا پشکنرێت. SQL dump بە تەنها PITR نییە. [2](https://www.postgresql.org/docs/current/continuous-archiving.html)

## I. سێرڤەر و API

ئێستا `/api/public/v1` بۆ Android هەیە؛ وشەی public بە مانای بێ ناسنامە نییە. هەر handler دەبێت bearer، input، ownership/role و access پشتڕاست بکاتەوە. website guard پاراستنی API نییە. API ـی admin بە server function ـی ڕۆڵ‌پشکن بەردەوام بێت؛ wallet write UI زیاد نەکرێت.

| جێبەجێکراو | مەبەست |
|---|---|
| `/me`, `/wallet` | profile/level و balance ـی خۆت |
| `/gifts`, `/gifts/send` | catalog و gift transaction |
| `/rooms`, `/rooms/action`, `/rooms/events` | room snapshot، join/heartbeat/leave/chat و events بە cursor |
| `/chat` | مێژوو/ناردن بە badge و rate limit |
| `/pk-battles` | invite/accept/decline/queue و battle/inbox snapshot |

**داهاتوو:** OpenAPI و error codes ـی versioned، discovery/search، profile/social/block، account deletion، media token/session/end، store verify/history، push preferences و reports. Path ـی نوێ لەم هەڵسەنگاندنەدا دروست نەکراوە. Google ـی وێب هەبوون بەڵگەی تەواوی native Google sign-in نییە؛ Android credential flow و deep-link/session exchange دەبێت جیا تاقی بکرێتەوە، identity backend هەمان بێت.

cursor pagination، bounded payload، 401/403/409/429 و request-id، ناوپۆشیی کاتی سێرڤەر، timeout/backoff و idempotency. JSON API ـی native پێویستی بە CORS نییە، CORS مۆڵەتی دەستکاری نییە. Sensitive response `no-store`؛ shared cached snapshots تەنها safe presentation و access-aware.

### Realtime بۆ گەشە

ڕێگای ئێستا data-free private doorbell → debounced authenticated refetch ـە. بۆ بێتا باشە؛ بۆ 50,000 کەس لە هەر score update ـێکدا داتای تکراری زۆر دەخوێنرێتەوە. ڕاسپاردە: transactional outbox → batch/coalescing → cache snapshot ـی versioned → authenticated room gateway. سکۆر 2–5 جار/چرکە نوێ بکرێتەوە، نە بۆ هەر coin؛ raw chat بە سنووری room display rate و replay cursor؛ شاردنەوەی wallet/PII.

کانالەکان تەنها بۆ ڕوومی کراوە، battle ـی پەیوەندیدار و host inbox ـی خۆت؛ هیچ platform-wide chat broadcast نییە. At-least-once event و dedup/cursor recovery؛ delivery جێگرەوەی command acknowledgement نییە. ڕووداوی gap واتە snapshot/refetch، نە سکۆری داهێنراوی مۆبایل. chat moderation و mute/ban هێشتا سێرڤەر یەکلا دەکاتەوە؛ Redis ـی نوێ clients ناتوانن سنووری پەیام هەڵبوەشێننەوە.

## J. بیناسازیی Android ڕەسەن

**ڕاسپاردە:** Android Studio + Gradle + Kotlin + Compose، minSdk ـی پێشنیارکراو 26 بە پشکنینی SDK و ئامێرە ئامانجەکان؛ targetSdk بەپێی داواکاریی Play لە کاتی بڵاوکردنەوە، نە ژمارەی هەڵبەستراو.

modules: `app`، `core-model`، `core-network`، `core-auth`، `core-ui`، `core-database`، `feature-auth`، `profile`، `discovery`، `live`، `player`، `pk`، `chat`، `gifts`، `wallet`، `notifications`، `safety`، `settings`. Repository → use case لە شوێنی پێویست → ViewModel/StateFlow → Compose؛ dependency injection و fake adapters بۆ test.

- Session/refresh token بە storage ـی پارێزراو بە کلیلێکی Keystore-backed؛ هیچ token لە log/crash/analytics نییە.
- Room/DataStore بۆ cached public profile/preferences؛ wallet/score cache تەنها نیشاندانی کاتی، سەرچاوەی دەسەڵات نییە.
- هیچ debit، coin grant یان winner لە offline mode نییە؛ pending gift retry هەمان idempotency key بەکار دەهێنێت و stale balance ڕوون نیشان دەدرێت.
- lifecycle-aware subscriptions، player release، microphone/camera indicators، audio focus، قطع/گەڕانەوەی Wi‑Fi↔mobile، background policy و foreground service ـی پێویست بەپێی Android.
- FCM بۆ follower/live/invitation/security؛ preference، dedup و سنووری ناردن. Push دەتوانێت دوا بکەوێت؛ state لە کرانەوەی ئەپ لە API بخوێنرێتەوە. مۆڵەتی notification لە وەشانی پەیوەندیدار داوا دەکرێت. [1](https://firebase.google.com/docs/cloud-messaging/android/first-message)

### نەخشەی شاشەکان

Splash → onboarding/language → signup/login → home/discovery؛ live viewer → chat/gift/supporters/report/block؛ studio → invite/queue → countdown → PK → victory lap؛ profile → followers/following؛ wallet → history → coin packages (تەنها دوای پارەدانی پەسەندکراو)؛ search؛ notifications؛ settings → privacy/security/account deletion.

Home سەرەتا بە ranking ـی ڕوون: followed hosts، room ـی مۆدێرەیتکراو، language، تازەبوون و **qualified viewers** بە anti-bot؛ raw gift spending تەنها معیار نەبێت. diversity و creator rotation، reason labels و pagination. هیچ AI recommendation جێبەجێ نەکراوە؛ دواتر بە پێوانەی fairness/safety A/B test بکرێت.

**دیزاین:** تاریکی charcoal و teal ـی Kurd Tik بپارێزرێت؛ tier colors تەنها بۆ badges؛ ڤیدیۆ full-bleed، gift icon بچووک تەنیشت چات، recipient ڕوون، دوو میوان و سکۆری جیا، timer بە ژمارەی جێگیر، سێ پشتگیر و victory lap بە ئەنجامی سێرڤەر. loading، reconnect، muted، banned، empty و payment-pending بە دۆخی ڕاستەقینە، نە ژمارەی ساختە.

Sorani بە RTL، English/Arabic و Badini دوای پشکنینی وەرگێڕان و فۆنت. فۆنتی Unicode ـی مۆڵەتدار وەک Noto Sans Arabic بە glyph test؛ touch target ≥48dp، text scaling تا 200%، TalkBack، safe areas، keyboard و tablet adaptive layout. Animation ـی original bounded، reduced-motion و queue؛ animation نابێت gift transaction یان چات بگرێت. specification ـی ئێستا لە `ANDROID_UI_SPEC.md` بنەمای ئەم کارەیە، نە شاشەی Android ـی دروستکراو.

## K. ڕۆڵ و سنووری Lovable

Lovable بۆ وێب، dashboard، Cloud، schema، RLS، API، tests و docs گونجاوە. [2](https://docs.lovable.dev/features/cloud) Android Studio/agent ـی Android بۆ Kotlin، Compose، camera، LiveKit SDK، Media3، Play Billing و APK/AAB پێویستە. Lovable وێب بە native Android APK تەواو ناگۆڕێت.

Media server، Redis daemon و transcoder نابێت لە hosting ـی ئەم ئەپەدا دامەزرێنرێن؛ دەبێت لە دابینکەری جیا بەڕێوە ببرێن. سرویسەکانی دەرەکی بە HTTP API و secret store پەیوەست دەکرێن، نە کلیل لە کۆد. Export ـی code/API spec و migration discipline ڕێگای هاوکاریی Android team ـە. ڕێککەوتنی API و version ـەکان پێش کۆدی Android جێگیر بکرێن.

## L. پانێڵی ئەدمین

بەشە ئێستاکان: Gifts، Users/moderation، Wallets read-only، Live Rooms، PK view/Stop، battle Settings؛ Reports هێشتا placeholder ـە. ئەدمین battle دروست ناکات، coins بە UI زیاد ناکات و سکۆر/ئاست دەستکاری ناکات.

**پێش گشتی:** queue ـی reports/evidence، stop ـی ڤیدیۆی دابینکەر، audit ـی کردار، session security/MFA، analytics و cost alarms. Finance review read-only و correction workflow ـی تۆمارکراو، نە balance editor. مافی هەر moderator ـێکی داهاتوو پێویستی بە داواکاری و role design ـی جیا هەیە؛ ئەدمینی نوێ دروست ناکرێت.

تەنها هەژماری پشتڕاستکراوی `Andam@outlook.com` بە case-insensitive admin؛ `andamazhi@gmail.com` بەکارهێنەری ئاسایی. `/admin-login` ـی شاراوە شێوازی ڕێنیشاندەرە، نە سنووری ئاسایش؛ دەسەڵات لە هەر API و بنکەدراوەدا پشکنین دەکرێت.

## M. پلانی ئاسایش و دژەفێڵ

| هێرش/مەترسی | بەرگری و تاقیکردنەوە |
|---|---|
| گۆڕینی client balance/score | هیچ write ـی client؛ RPC ـی یەکپارچە، RLS/GRANT و test بە token ـی user/admin/host |
| gift replay و race | unique key، parameter binding، deterministic locks؛ concurrent retries و last-coin test |
| سکۆر دوای deadline | server clock و battle lock؛ boundary tests لە پێش/دوای ends_at |
| account takeover | password reset/verification، MFA بۆ admin، login throttling، session revoke، security notifications |
| IDOR / private channel | caller identity، ownership/access لە handler و topic؛ outsider/ban/expired-session tests |
| ڤیدیۆی ناسەرەکی | short-lived publish grants، signed webhook، replay check و provider room termination |
| spam/bots | یاسای ئێستا 1 پەیام/چرکە و 5/10 چرکە؛ per-user transaction lock؛ IP/device/WAF بۆ باری پێش auth |
| payment fraud | store server verification، unique purchase token، account binding، RTDN reconciliation و Voided Purchases |
| دزینی secret | هیچ secret لە APK/browser/log؛ connector/secret store، least privilege و rotation |
| UGC/وێنەی خراپ | MIME/size/metadata validation، storage policy، evidence access، report/block و مۆدێرەیشنی مرۆیی |
| DDoS و تێچوو | edge rate caps، bounded queries/payload، backpressure، quota alarms، circuit breakers |

Policy ـی store پارەدان بە پشتڕاستکردنەوەی سێرڤەر بەهێز دەکات. [1](https://developer.android.com/google/play/billing/security) Signed playback بەڵگەی نەکۆپیکردنی ڤیدیۆ نییە؛ screen recording بە تەواوی ڕێگری ناکرێت. هیچ scan ـێک بەڵگەی نەبوونی هەموو هێرشێک نییە؛ penetration test و incident runbook پێویستن.

## N. پلانی ظرفیت: 50,000 بینەری هاوکات

### جیاوازیی ژمارەکان

50,000 registered account ≠ 50,000 daily active ≠ 50,000 connected app ≠ 50,000 simultaneous video viewers. ئامانجی فایلەکە ئەوەی کۆتاییە؛ ژمارەی lease ـی ڕوومی تاقیکردنەوەی ئێستا ئەوە پشتڕاست ناکاتەوە.

**حسابی bitrate، بە یەکەی decimal، بێ overhead:**

\[
50{,}000 \times 1.5\,Mbps = 75\,Gbps
\]

\[
75\times10^9\times3600/8 = 33.75\,TB/hour
\]

هەر viewer-hour ـێک 0.675GB؛ بە overhead/headroom ـی 20–30%، پلانی 90–97.5Gbps و 40.5–43.875TB/hour. دوو ڤیدیۆی 1.5Mbps بۆ هەر بینەر =150Gbps و 67.5TB/hour پێش overhead؛ بۆیە composite ـی یەک-stream گرنگە.

**سیناریۆی بار، نە capacity ـی پشتڕاستکراو:** 200 میوان، 100 battle تا ئەوپەڕە، 50,000 بینەر؛ average 250 بینەر/میوان، بەڵام hotspot ـی 20,000 کەس لە یەک room دەبێت جیا تاقی بکرێتەوە. بۆ ladder ـی 0.5+1+1.5Mbps، 200 output ـی CDN نزیک 600Mbps origin output ـی سەرەتایی دەوێت؛ composite/encoding/cache ـی دابینکەر ژمارەکە دەگۆڕێت. Origin بۆ هەر بینەر نوێ ناکرێتەوە، بەڵام miss/failover و quotas پێویستیان بە پێوانە هەیە.

- **WebSocket:** نزیک 50,000 viewer sessions + host/admin؛ پەیوەندییەکان × channel fanout ـش تێچووی جیا هەیە. quota ـی vendor پشتڕاست بکرێت، نە فرض.
- **Presence:** heartbeat هەر 30s → نزیک 1,667 request/s؛ lease expiry/dedup لە گەشەدا Redis/server aggregation، flush ـی bounded بۆ داتای غیرمالی. qualified-viewer دەتوانێت session/player signal بەکاربهێنێت، بەڵام client count قبوڵ ناکرێت.
- **Chat:** ئەگەر 2% بینەران هەر 10s پەیام بدەن →100 write/s؛ پەیامی 300-byte بۆ هەموو 50,000 کەس لە یەک hotspot =1.5GB/s پێش overhead. per-user limit بە تەنها room fanout سنووردار ناکات؛ chat sampling/priority/display caps پێویستن.
- **Refetch storm:** هەر 1s نوێکردنەوە بۆ 50,000 بینەر →50,000 request/s؛ debounce ـی 150ms چەند packet کۆدەکاتەوە، بەڵام چارەسەری scale نییە. cache/gateway لە سێرڤەر aggregate بکات.
- **Redis memory:** خەمڵاندنی 1–2KB/session →50–100MB خام؛ overhead/replica/headroom بۆ پلان 0.5–2GB، بە benchmark و TTL، نە quote ـی instance.
- **PostgreSQL:** viewer پەیوەندیی SQL ـی تایبەت نییە؛ pooling، bounded query، primary writer و partitioning ـی events/ledger تەنها دوای query plan. load test ـی gift 100/s و burst 1,000/s پێشنیارە، نە ئەنجام.

All-WebRTC managed دەتوانێت بۆ ظرفیتە گەورەکان لە دابینکەرەکان هەبێت؛ بانگەشەی دابینکەر بەڵگەی Kurd Tik نییە. یەک SFU ـی self-hosted بە default بۆ 50,000 کەس فرض ناکرێت. Hybrid HLS سادەتر بۆ fanout، بە تاوانی delay؛ managed WebRTC تێچووی GB و connection-minute و quota ـی جیا هەیە. Self-hosting پێویستی بە SFU/TURN/egress/CDN و تیمی on-call هەیە؛ سەرەتا پێشنیار ناکرێت.

پەلەی تاقیکردنەوە: 100 →1,000 →5,000 →10,000 →50,000، هەر پەلە بە sustained media traffic، chat/gift، reconnect storm، hotspot و outage؛ هیچ بانگەشەی 50,000 پێش پەلەی کۆتایی نییە.

## O. UK، تایبەتمەندی و پەیڕەوی یاسا

ئەمە ڕاوێژی یاسایی نییە. بڵاوکردنەوەی UK پێویستی بە کەسی شارەزای یاسا و safety هەیە؛ hosting ناوچەی EU بە تەنها GDPR compliance نییە.

**ئەرکی یاسایی بە مەرجی applicability:** lawful basis و transparency، purpose/data minimisation، مافی access/deletion، retention، security، DPA و international transfer review لە UK GDPR/Data Protection Act و گۆڕانکارییە یاساییە جارییەکان. DPIA پێش high-risk processing؛ تایبەت بە منداڵانی کە دەکرێت دەستڕاگەیشتن هەبێت. [1](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/2-data-protection-impact-assessments/)

Online Safety Act: service ـی user-to-user پێویستی بە پشکنینی in-scope، illegal-content risk، children’s access assessment و ئەگەر پێویست بوو children’s risk assessment/protections، record keeping و complaint/report processes هەیە. نووسینی «18+» بە تەنها ئەم ئەرکانە هەڵناوەشێنێتەوە. [1](https://www.ofcom.org.uk/online-safety/protecting-children/protection-of-children-duties-under-the-online-safety-act)

**ڕاسپاردەی بەرهەم، نە حوکمی یاسا:** closed adult beta، age assurance بە ڕێژەی مەترسی، no withdrawals، no public discovery تا moderation ئامادە بێت؛ no recording بە default، privacy ـی بەهێز، spending controls و report/block ـی ئاسان. منداڵان high privacy و data minimisation پێویست دەکەن. [3](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/code-standards/)

**ئەرکی store:** UGC terms، report/block، ongoing moderation؛ account deletion لە ناو ئەپ و web link، Data Safety، permissions و SDK disclosure. [3](https://support.google.com/googleplay/android-developer/answer/9876937?hl=en) [1](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en) Copyright/music/flag/art rights و community guidelines جیا پشکنرێن؛ PK بە reward/gambling ـی مالی نەگۆڕدرێت بەبێ پشکنینی یاسایی.

## P. هەڵبژاردەی ژێرخان و تێچوو

### نرخی سەرچاوە فەرمییە پشکنراوەکان

USD، پشکنین لە 2026-12-06؛ tax، FX، پێشکەشکردنی volume و discounts ناگرێتەوە. Cloudflare Stream: $1/1,000 delivered minutes؛ $5/1,000 stored minutes/month capacity، ingestion/encoding و bandwidth لە نرخی ڤیدیۆدا. WebRTC delivery ئێستا لە pricing ـدا هەژمار دەکرێت؛ فرضی «هەمیشە بێبەرامبەرە» هەڵەیە. [1](https://developers.cloudflare.com/stream/pricing/)

LiveKit pricing ـی پشکنراو: Ship لە $50/month، 150,000 WebRTC minutes و 250GB، overage $0.0005/min و $0.12/GB؛ 600 transcode minutes و overage video $0.02/min. Scale لە $500/month، 1.5M minutes و 3TB، overage $0.0004/min و $0.10/GB؛ 8,000 transcode minutes و $0.015/min. لە خشتەی نرخدا concurrent connections: Build 100، Ship 1,000، Scale 5,000؛ exports 2/100/500. ئەمانە quota ـی Kurd Tik نیین و بۆ 50,000 viewer WebRTC پێویستی بە approval/Enterprise هەیە. [1](https://livekit.com/pricing)

host receiving bitrate ـی خەمڵێنراو 2Mbps، یەک transcode output بۆ هەر میوان و یەک audience composite playback. تێچووی ئێستا لە پلانی تایبەتی Cloud، backups و monitor پشتڕاست نەکراوەتەوە؛ ژمارەکانیان **budget reserve** ـن، نە نرخی دابینکەر. Cloud hosting و credit usage لە پلانی جاری جیاواز دەبن؛ تێچووی coding subscription لە runtime جیا بخوێنرێتەوە. [1](https://docs.lovable.dev/introduction/credits-and-usage)

### A — گەشەپێدان و تاقیکردنەوەی کەم‌تێچوو

**فرض:** تا 20 viewer هاوکات، 10,000 viewer-min/month، 2,000 host-min/month، تا 2 host/egress هاوکات؛ audience بە WebRTC، no CDN بە default. LiveKit Build ـی پلانی پشکنراو $0 base ـە بە سنوور؛ هەموو usage لە allowance ناگونجێت. بۆ budget ـی بێ overage surprise، Ship هەژمار بکە: 12,000 connection-min، نزیک 142.5GB audience+hosts، هەردووکیان لە allowance ـی Ship؛ base $50. CDN ـی optional smoke test 10,000 delivered minutes = $10، storage 1,000 = $5؛ export overage ئەگەر هەبوو جیا.

| بەش | budget ـی مانگانە |
|---|---:|
| LiveKit host + RTC viewer | $50، بەپێی فرضەکان |
| Cloud/backend/database | reserve $25–100 |
| Redis/CDN | $0 لە پلانی default؛ خزمەتگوزاری نەدامەزراوە |
| وێنە/storage | reserve $5–20 |
| monitor و backup | reserve $20–60 |
| کۆی پلانی default | $100–230؛ نە quote |

پیچیدەیی کەمتر؛ بۆ public production گونجاو نییە. «Build $0» بە مانای هەموو پڕۆژە بێتێچوو نییە.

### B — دەستپێکی production بە گەشەی کۆنترۆڵکراو

**فرض:** 500 viewer بە تێکڕا 4h/day، 30 ڕۆژ →3.6M viewer-min/month؛ 20 host بە تێکڕا لە هەمان کات →144,000 host/egress-min، 2,160GB host receiving؛ audience بە یەک HLS stream. no recording بە default.

| بەش | حسابی مانگانە |
|---|---:|
| CDN ڤیدیۆ | 3.6M × $0.001 = $3,600 |
| LiveKit Ship base | $50 |
| host connection overage | $0 لە فرضی 144k، پێش usage ـی زیادە |
| host downstream overage | (2,160−250) × $0.12 = $229.20 |
| composite/export | (144,000−600) × $0.02 = $2,868 |
| Cloud/backend/database | reserve $300–700 |
| Redis/fanout ئەگەر پێویست بوو | reserve $100–300 |
| storage و وێنە | reserve $50–150 |
| monitor و backup | reserve $150–400 |
| usage headroom/ناڕوونیی provider | reserve $200–450 |
| کۆ | خەمڵاندن $7,547–8,747/month |

ئەمە minimum ـی هەر launch ـێک نییە؛ بەپێی viewer-hours دەگۆڕێت. 20 host record ـی 120h/month و retention ـی مانگێک =144,000 stored minutes، $720/month ـی زیادە لە Cloudflare، ئەگەر recording هەڵبژێردرێت. Export transport/additional destination usage بەپێی billing ـی provider پشکنرێت؛ headroom بەڵێنی ئەوە نییە کە هەموو usage ـی زیادە دەگرێتەوە.

### C — ژێرخانی ئامانجی 50,000 viewer

**فرض:** 50,000 viewer بە تێکڕا 4h/day ×30، نە تەنها peak ـی یەک خولەک →360M viewer-min/month و 4.05PB ڤیدیۆ لە 1.5Mbps؛ 200 host بە تێکڕا لە هەمان کات →1.44M host/egress-min و 21,600GB host receiving. Hybrid audience؛ no recording.

| بەش | حسابی مانگانە |
|---|---:|
| CDN ڤیدیۆ | 360M × $0.001 = $360,000 |
| LiveKit Scale base | $500 |
| host connection overage | $0 لە فرضی 1.44M، پێش usage ـی زیادە |
| host downstream overage | (21,600−3,000) × $0.10 = $1,860 |
| composite/export | (1.44M−8,000) × $0.015 = $21,480 |
| Cloud/database API workers | reserve $3,000–8,000 |
| Redis و fanout gateways | reserve $3,000–8,000 |
| storage/origin images | reserve $1,000–4,000 |
| monitor، backup و DR | reserve $2,000–6,000 |
| headroom ـی ژێرخان | reserve $1,000–4,000 |
| کۆ | خەمڵاندن $393,840–413,840/month |

ئەمە **budget model** ـە؛ CDN/LiveKit capacity، concurrent export، signed playback و viewer contract هێشتا پەسەند نەکراون. نرخی Enterprise دەکرێت جیا بێت؛ quote ـی volume بگیرێت. 50,000 کەس تەنها 1h =3M viewer-min = $3,000 delivered video بەپێی نرخی لیست، نە تێچووی مانگانە.

**بەراوردی marginal all-WebRTC:** لە 50,000 viewer و 1.5Mbps، هەر کاتژمێر 3M connection-min و 33,750GB؛ بە نرخی overage ـی Scale، نزیک $1,200+$3,375=$4,575/hour پێش base/hosts و allowances. ئەمە quote نییە و Scale ـی 5,000 connections بۆ ئەم بارە ڕێگە نادات؛ Enterprise پێویستە. Hybrid CDN $3,000/hour پێش host/export بە delay ـی زیاتر. دابینکەری کۆتایی بە تاقیکردنەوە و quote هەڵبژێردرێت، نە تەنها ئەم حسابە.

**لە هەموو کۆکاندا ناگرێتەوە:** مووچەی Android/backend/DevOps، moderation 24/7، ڕاوێژی یاسایی، test devices، Google Play fees/commission، VAT/tax، advertising، payout/KYC، data migration، recording و load-test traffic. زیادکردنی budget alarm لە 50/75/90% و cap ـی session پێش launch گرنگە؛ alert بە تەنها spend ناوەستێنێت.

## Q. ڕێڕەوی قۆناغ‌بەقۆناغ

ژمارەکانی ئەم خشتەیە **قۆناغی master roadmap ـن**؛ Phase 1–3 ـی پێشووی پڕۆژە بە مانای ئەوە نییە سەرەتا دووبارە بسازرێنەوە. خەمڵاندنی هەفتە بۆ تیمێکی شارەزا و acceptance gate ـە، نە بەڵێن. بۆ یەک کەس بە AI دەکرێت زۆر درێژتر بێت؛ مۆدێرەیشن و یاسا کارێکی بەردەوامن.

| قۆناغ | ئامانج/بەرهەم و تەکنەلۆژیا | dependency | test و مەرجی تێپەڕین | مەترسی؛ پیچیدەیی |
|---|---|---|---|---|
| 0: feasibility | ئەم blueprint، budget cap، ADR ـی media و safety gates | هیچ | نرخ/quote و تصمیمی audience latency پەسەند | گەورەبوونی scope؛ مامناوەند، 1–2 هەفتە |
| 1: foundation | audit ـی Cloud/schema/backup، نە rebuild | 0 | RLS/GRANT، restore drill، migration replay | data loss؛ مامناوەند، 1–2 |
| 2: auth/profile | auth ـی native، Sorani/RTL، public-safe profiles | 1 | email confirmation/reset، Google لە device، unauthorized tests | session/deep-link؛ مامناوەند، 2–3 |
| 3: APIs/security | OpenAPI، error contracts، edge limits، contract regression | 1–2 | bearer/IDOR/ban، bounded list، latency baseline | mismatch؛ مامناوەند، 2–3 |
| 4: Android base | Compose navigation، modular build، real `/me`/wallet | 2–3 | two devices، tablet/RTL، signout clears private cache | UI/lifecycle؛ گەورە، 3–5 |
| 5: host video | LiveKit publish/subscribe، token، webhooks، mic/camera | 3–4 | دوو host، network recovery و real Stop | permissions/media؛ گەورە، 3–5 |
| 6: audience | WebRTC beta و HLS/CDN proof، Media3 playback | 5 | startup/latency/ABR و media transitions؛ quota approval | PK desync/cost؛ زۆر گەورە، 3–6 |
| 7: chat/presence | native private Realtime، cursor، leases و block filtering | 3–6 | 1/s و5/10s، duplicate/reconnect، count expiry | fanout storm؛ گەورە، 2–4 |
| 8: PK native | reuse engine، dual-host media mapping و interrupted policy | 5–7 | real 3/300/60 battle، draw، disconnect و Stop | deadline/AV sync؛ گەورە، 3–5 |
| 9: gifts | original animation sets، catalog versions و safe renderer | 7–8 | retry once، top3، x3 per-host، reduced motion | GPU/backpressure؛ مامناوەند، 2–4 |
| 10: wallet/payment | Play Billing، buckets، verification/refunds/reconciliation | 3،9 و legal approval | sandbox purchased/pending/voided، unique token، ledger reconciliation | fraud/policy؛ زۆر گەورە، 4–8 |
| 11: admin completion | reports/evidence و provider stream-stop؛ existing view/Stop بپارێزە | 5،7–10 بەپێی workflow | sole admin، audit، no balance editor، ban disconnect | privilege؛ گەورە، 2–4 |
| 12: safety/push | FCM/preferences، reports/block و staffed moderation | 4–7،11 | report→review→action، deleted token، muted push | safety/coverage؛ گەورە، 3–6 |
| 13: release hardening | load/security/chaos، gateway/worker تەنها بە benchmark | 6–12 | acceptance ـی R، cost cap و restore/incident drill | untested scale؛ زۆر گەورە، 4–8+ |
| 14: Play release | privacy/terms/Data Safety، signed AAB و staged rollout | 13 و legal review | internal→closed→production، policy و crash checks | store rejection؛ مامناوەند، 2–4+ |

قۆناغی 12/11 ـی سەلامەتی پێش public beta تەواو دەکرێن، تەنانەت ئەگەر پارەدان دوا بکەوێت. قۆناغی 10 و withdrawal بەڵگەنامەی جیا و پەسەندی جیا دەوێت. work packages بە 1–2 هەفتە و demo+test report، نە داواکاریی «هەموو ئەپەکە یەکجار بسازە».

## R. تاقیکردنەوە و مەرجی بڵاوکردنەوە

### پێداویستیی تاقیکردنەوە

- Unit: validation، contracts، server levels و UI state machines؛ یاسای score بە SQL integration، نە کۆپیی client calculator.
- Database/API: real auth roles، RLS/GRANT، concurrent gifts، idempotency mismatch، deadline race، ban/chat locks، ledger totals و level events.
- Android: Compose UI، RTL/Kurdish glyphs، text scaling، real camera permissions، lifecycle، thermal/battery، tablets، low-memory.
- Media: دوو device ـی ڕاستەقینە، Wi‑Fi/4G، packet loss 1–5%، bandwidth 0.5–5Mbps، audio echo/sync، switch camera، disconnect/reconnect و Stop.
- Billing: Play sandbox، pending/cancel/purchased/duplicate/voided/refund، acknowledgement retry، chargeback after gifted coins.
- Load: synthetic signed clients لە ژینگەی جیا، media traffic ـی ڕاستەقینە؛ token/HTTP test بە تەنها CDN ظرفیت ناپێوێت. دابینکەر پێش بارە گەورەکە ڕازی بێت.
- Security/chaos: expired/revoked sessions، unauthorized channel، forged webhook، gateway restart، DB outage، duplicate jobs/events و cost alarm.

### acceptance ـی پێشنیارکراو

| پێوانە | مەرج |
|---|---|
| مالی/سکۆر | 0 unauthorized writes؛ 0 double debit/score لە 10,000 retry/concurrent scenarios |
| PK | هەموو timestamps بە سێرڤەر؛ no post-deadline score؛ winner/draw و Stop بە real UI readback |
| API | p95 read ≤300ms و gift ≤800ms لە target load، errors <0.1% بە جیاکردنەوەی intentional 4xx |
| Realtime | gift/score presentation p95 ≤1s لە شێوازی RTC، missed-event recovery ≤5s دوای reconnect |
| ڤیدیۆ | startup p95 ≤3s، rebuffer ratio <1% لە qualified network، audio/video skew ≤100ms؛ HLS delay بە ئاشکرا پێوانە بکرێت |
| viewer count | دووبارە session ناژمێردرێت؛ abandoned session لە lease + poll window ـدا دەردەچێت |
| Android | crash-free sessions ≥99.5% لە بێتا، RTL و keyboard بێ occlusion و leak، ≥48dp controls |
| 50,000 | 2h sustained و 15min burst، hotspot، reconnect storm و 30% capacity headroom؛ metrics/report/provider approval پێویستن |
| recovery | RPO ≤15min/RTO ≤4h بە restore ـی تاقیکراو؛ stream-stop ≤5s ئامانجی provider test |
| compliance | report/block/deletion، policy/age risk review، staffed moderation و incident owner پێش public launch |

ئەم threshold ـانە ئامانجن و هێشتا بەدیهێنراو نین. بەڵگەی پێشووی battle 361–310 و 52 checks تەنها engine/web flow دەگرێتەوە، نە ئەم release matrix ـە. لەم کارەدا payment/video/load tests نەکراون چونکە ئەو بەشانە دامەزراو نین.

## S. مەترسییە سەرەکییەکان و کەمکردنەوەیان

1. **Budget collapse:** invite-only caps، viewer-hour budget و provider alarms؛ no unlimited autoplay/preload.
2. **PK/ڤیدیۆ drift:** composite feed، timestamps/offset، A/B latency proof پێش CDN هەڵبژاردن.
3. **Deadline jobs ـی database:** benchmark، bounded durable workers و atomic finalization پێش battle concurrency گەورە.
4. **Realtime refetch amplification:** room subscriptions، cache/outbox/fanout؛ ledger SQL writes لە cache جیا.
5. **Coin-to-cash confusion:** جیاکردنەوەی units/buckets، reward terms و no withdrawals تا legal/KYC.
6. **کەمبوونی moderation:** سقفی host/room، report/block، stop provider و staffing؛ تەنها ئەدمینی یەک کەس ناگونجێت بۆ scale.
7. **Vendor lock-in/quotas:** media adapter، own identifiers/contracts، cost/export/egress limits و approved migration plan.
8. **ڕێڕەوی Android بە AI:** code review و test devices؛ هیچ APKێکی mock بێ ڤیدیۆ بە finished product ناونرێت.
9. **تایبەتمەندی و Unicode:** original licensed assets، Kurdish glyph tests، RTL، typography/accessibility و review ـی وەرگێڕان.
10. **Backup/PII:** restore drill، retention policy، legal holds و account deletion؛ historyی مالی بەبێ هۆکار ناسڕدرێتەوە.

## T. سەرچاوە فەرمییەکان

لینکەکان لە 2026-12-06 پشکنراون؛ pricing و SDK/policy دەتوانن بگۆڕێن. هەموو capability ـێک لە native device و پلانی هەڵبژێردراو دووبارە تاقی بکرێتەوە.

- LiveKit pricing: https://livekit.com/pricing
- LiveKit billing/metering: https://docs.livekit.io/deploy/admin/billing/
- LiveKit egress API: https://docs.livekit.io/reference/other/egress/api/
- LiveKit export outputs: https://docs.livekit.io/transport/media/ingress-egress/egress/outputs/
- LiveKit egress overview: https://docs.livekit.io/transport/media/ingress-egress/egress/
- Cloudflare Stream pricing: https://developers.cloudflare.com/stream/pricing/
- Cloudflare live ingest/ABR: https://developers.cloudflare.com/stream/stream-live/
- Cloudflare WebRTC: https://developers.cloudflare.com/stream/webrtc/
- Amazon IVS latency architecture: https://docs.aws.amazon.com/ivs/latest/LowLatencyUserGuide/what-is.html
- Android Media3 HLS: https://developer.android.com/media/media3/exoplayer/hls
- Android offline-first: https://developer.android.com/topic/architecture/data-layer/offline-first
- Play Billing integration: https://developer.android.com/google/play/billing/integrate
- Play Billing security: https://developer.android.com/google/play/billing/security
- Play purchase lifecycle: https://developer.android.com/google/play/billing/lifecycle/one-time
- Play Payments policy: https://support.google.com/googleplay/android-developer/answer/9858738?hl=en
- Play UGC policy: https://support.google.com/googleplay/android-developer/answer/9876937?hl=en
- Play account deletion: https://support.google.com/googleplay/android-developer/answer/13327111?hl=en
- FCM Android: https://firebase.google.com/docs/cloud-messaging/android/first-message
- PostgreSQL isolation: https://www.postgresql.org/docs/current/transaction-iso.html
- PostgreSQL PITR: https://www.postgresql.org/docs/current/continuous-archiving.html
- Lovable Cloud: https://docs.lovable.dev/features/cloud
- Lovable usage: https://docs.lovable.dev/introduction/credits-and-usage
- ICO DPIA: https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/2-data-protection-impact-assessments/
- ICO children’s code: https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/code-standards/
- Ofcom children’s protection: https://www.ofcom.org.uk/online-safety/protecting-children/protection-of-children-duties-under-the-online-safety-act

بەڵگەی ناوخۆ: `ARCHITECTURE.md`، `ANDROID_UI_SPEC.md`، `PHASE3-CORRECTION-RESULT.md` و migration/API ـەکان. سەرچاوەی ناوخۆ بەڵگەی قابلیتەکانی third-party نییە.

## U. ڕاسپاردەی کۆتایی و دەستپێکی دیاریکراو

**بنەمای هەڵبژێردراو بۆ پەسەندکردن:** بنکەی ئێستای Lovable Cloud/PostgreSQL بپارێزە؛ Android ڕەسەن بە Kotlin/Compose بسازە؛ LiveKit Cloud بۆ دوو میوان و بێتای سنوورداری RTC؛ media adapter و ڕێگای composite→Cloudflare Stream/HLS بۆ گەشە بە latency gate. Redis/fanout و durable workers لە کاتی هەڵسەنگاندنی بار زیاد بکە، نە پێش بەڵگە. Play Billing تەنها دوای safety/legal/ledger readiness؛ creator withdrawals deferred.

**یەکەم implementation package:** «بنەمای Android و audit ـی API»؛ login/signup/logout، profile/wallet/level لە داتای ڕاستەقینە، Sorani/RTL، real normal-user gift و denied admin access، لەگەڵ OpenAPI، backup/security baseline. live video، پارەدان و ڕۆڵی ئەدمینی نوێ لەم package ـەدا نییە. قۆناغی foundation دووبارە لە صفر دروست مەکە.

### 1. ئامراز و هەژمارە پێویستەکان

- ئێستا: پڕۆژەی Lovable، Android Studio لە کۆمپیوتەر، repository ـی جیا بۆ Android، دوو مۆبایلی Android و emulator/tablet، هەژماری Google بۆ device test.
- پێش ڤیدیۆ: LiveKit Cloud project و cost cap؛ دواتر Cloudflare Stream account تەنها دوای پەسەندی latency/capacity/budget. هەژمار/connection ـی دامەزراوی ئەم خزمەتگوزارییانە لەم کارەدا پشتڕاست نەکراون.
- پێش push: Firebase project/FCM و preferences؛ پێش پارەدان: Play Console، products و API verification access ـی پارێزراو.
- پێش public: legal/safety review، privacy/terms/domain، moderation coverage، monitoring و backup restore test.

کلیلە تایبەتەکان لە secret store یان connector ـی پەسەندکراو؛ هیچ کلیلێک لە chat یان Android مەنووسە. ئاماژەی `@secret` پێویستی بە دووبارە ناردنی value نییە.

### 2. یەکەم هەنگاوی تۆ وەک کەسێکی ناپڕۆگرامەر

ئەم blueprint ـە و budget model ـە بخوێنەوە؛ سقفی تێچووی مانگانە و ژمارەی بەکارهێنەری بێتای داخراو دیاری بکە. تەنها implementation package ـی سەرەوە بە کەسی Android/agent بدە، لەگەڵ API spec و test evidence. هەر package بە demo ـی ئامێری ڕاستەقینە و test report وەرگرە؛ «دەکرێت کار بکات» بەڵگە نییە.

### 3. چی لە Lovable دروست دەکرێت؟

API/schema/security audit، OpenAPI/contracts، backend ـی میدیا و پارەدان لە قۆناغی پەسەندکراو، dashboard و reports، tests و docs. سکۆر، وۆڵێت و ئاست هێشتا سێرڤەر دەیانسازێت؛ normal user ـەکان ئەدمین ناکرێن.

### 4. چی جیا لە Android دروست دەکرێت؟

Kotlin/Compose app، camera/mic، LiveKit Android SDK، Media3، RTL، gift animations، lifecycle/recovery، FCM و Play Billing ـی native؛ signed AAB و Play testing.

### 5. پێش قۆناغی دواتر چی تاقی دەکرێتەوە؟

دوو ئامێر signup/login/session/logout، profile/wallet/level ـی ڕاستەقینە، gift retry بێ دووبارە debit، normal-user denied admin، no client wallet/score writes، Kurdish/RTL/keyboard، API contract و backup restore. تەنها دوای ئەمانە host-video package دەست پێ دەکات؛ 50,000 viewer تەنها دوای تاقیکردنەوەی sustained media load و گرێبەستی capacity.

**کۆتایی:** ئەم داواکارییە هەڵسەنگاندن و blueprint بوو؛ کۆدی ئەپ، داتای بەکارهێنەر، ڤیدیۆ و پارەدان نەگۆڕدراون. implementation ـی قۆناغی نوێ پێش پەسەندکردنی سنوور و بودجە دەست پێ ناکات.