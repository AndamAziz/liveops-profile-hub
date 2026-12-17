import type { Locale } from "./i18n";

/**
 * Kurd Tik's own Coins & Gifts Policy (the /coins-policy page), in the app's three languages.
 * Written for how Kurd Tik really works: coins come from Kurd Tik or an approved reseller,
 * bought coins never turn back into money, only gift coins received can be cashed out through
 * Kurd Tik's Cash out (waiting time, minimum, weekly limit and price on that page, ID checked the
 * first time), receivers keep the gift price minus the app's share, and the minimum age is 18. Keep every statement true of the app.
 */
export type PolicySection = { title: string; text?: string[]; list?: string[] };
export type PolicyDoc = {
  title: string;
  updated: string;
  intro: string;
  shortTitle: string;
  short: string[];
  sections: PolicySection[];
};

export const POLICY_UPDATED = "2026-12-17";

const en: PolicyDoc = {
  title: "Coins & Gifts Policy",
  updated: "Last updated: 17 December 2026",
  intro:
    "This policy explains how coins, gifts, levels and other virtual items work on Kurd Tik. By getting coins, sending a gift or receiving one, you agree to it together with the Kurd Tik community guidelines.",
  shortTitle: "In short",
  short: [
    "You must be 18 or older to get coins, send gifts or receive them.",
    "Coins are not money and only work inside Kurd Tik. Bought coins cannot be turned back into money; only coins you receive as gifts can be cashed out, through Cash out in your Wallet.",
    "Get coins only from Kurd Tik or from an approved reseller listed in your Wallet.",
    "A gift is spent the moment you send it and cannot be refunded.",
    "The person who receives a gift gets its coins minus the app's share, and can use them to send gifts.",
    "Cheating, fraud or selling coins outside the app can cost you your coins, levels and account.",
  ],
  sections: [
    {
      title: "1. Who can use coins and gifts",
      text: [
        "You must be at least 18 years old, or the age of adulthood where you live if that is higher, to get coins, send gifts or receive coins from gifts.",
        "If we believe an account belongs to someone younger, we may freeze its coins and turn off gifting for it.",
      ],
    },
    {
      title: "2. What coins are",
      text: [
        "Coins are a digital unit used only inside Kurd Tik: to send gifts in LIVEs and to use other features that show a coin price.",
        "Your coin balance and every coin that comes in or goes out are shown in your Wallet.",
      ],
    },
    {
      title: "3. Coins and money",
      list: [
        "Coins are not a currency, a deposit or a savings account, and they only work inside Kurd Tik.",
        "Coins you bought or were given cannot be turned back into money, goods or services. Only coins you received as gifts can be cashed out, and only through Kurd Tik's Cash out in your Wallet, under the rules in section 6. Nobody else may buy coins back from you.",
        "Coins do not earn interest and do not belong to you as property: Kurd Tik gives you a personal, limited right to use them in the app.",
      ],
    },
    {
      title: "4. Getting coins",
      list: [
        "From Kurd Tik, for example a top-up or a promotion.",
        "From an approved reseller shown in your Wallet. Only the resellers listed there are allowed to pass on coins.",
        "From gifts you receive in a LIVE (see section 6).",
      ],
      text: [
        "Buying or receiving coins in any other way, such as from a person who is not an approved reseller, is not allowed, and those coins can be removed.",
      ],
    },
    {
      title: "5. Sending gifts",
      list: [
        "Every gift shows its coin price before you send it.",
        "A gift is spent the moment it is sent, so it cannot be cancelled or refunded.",
        "Your name, the gift and the person it was sent to are shown to everyone in that LIVE.",
        "Some gifts may need a certain level before you can send them.",
        "A gift is a way to show support. It is not a payment and does not buy any service from the person who receives it.",
      ],
    },
    {
      title: "6. Receiving gifts",
      list: [
        "When someone sends you a gift, you receive its coins minus the app's share. The share in force is shown in your LIVE report.",
        "Coins you receive as gifts can be used to send gifts, or cashed out through Cash out in your Wallet: only gift coins, after a waiting time, within the minimum amount, the weekly limit and the price shown on the Cash out page. Cash out is not open yet: until it opens, the Wallet shows Coming soon.",
        "The first time you cash out, Kurd Tik checks your ID and the name must match it. For now the money is paid in cash and Kurd Tik contacts you on the phone number you give. You can cancel a request while it waits; if it is declined, the coins come back to your wallet. Kurd Tik may decline or hold a request that looks like fraud.",
        "If you are a guest on someone's mic, the host receives a share of the coins viewers gift you in that LIVE. The share moves to the host with each gift, at the moment it arrives (shown in the LIVE report).",
        "Kurd Tik may change the app's share. A change only applies to gifts sent after it.",
      ],
    },
    {
      title: "7. Levels, rankings and match points",
      list: [
        "Your gifter level grows with the coins you send. Levels, badges, rankings and entrance effects are for display only and have no money value.",
        "PK points, boosts and likes only count toward a match score. They never add coins to anyone's wallet.",
        "Levels and rankings reached through cheating or fraud can be lowered or removed.",
      ],
    },
    {
      title: "8. Approved resellers",
      list: [
        "Approved resellers are listed in your Wallet. Kurd Tik can add or remove a reseller at any time.",
        "A coin transfer from a reseller is final once it reaches your wallet, so check that the username is correct.",
        "Any payment you make to a reseller is arranged between you and that reseller. Never pay anyone who is not on the list in your Wallet.",
        "If you have a problem with an approved reseller, tell us. We may review it and remove the reseller.",
      ],
    },
    {
      title: "9. Refunds and mistakes",
      list: [
        "Coins that have reached your wallet and gifts that have been sent are not refundable.",
        "If coins reach an account by mistake or because of a fault in our system, Kurd Tik may correct the balance, including removing those coins.",
      ],
    },
    {
      title: "10. What is not allowed",
      list: [
        "Buying, selling or trading coins, gifts or accounts outside the app or through anyone who is not an approved reseller.",
        "Using stolen, borrowed or unauthorised payment methods, or reversing a payment after receiving coins.",
        "Arranging gifts between accounts to fake popularity, rankings, PK results or levels, or using several accounts for this.",
        "Using bots, scripts or faults in the app to get coins, gifts, points or levels.",
        "Promising viewers money, prizes or anything outside the app in return for gifts.",
        "Sending gifts between your own accounts, or with others, to turn bought or free coins into money.",
      ],
    },
    {
      title: "11. What Kurd Tik may do",
      text: [
        "If we find or reasonably suspect a breach of this policy or the community guidelines, we may, without notice: freeze or remove coins, cancel coins received through the breach, lower levels or rankings, turn off gifting, or suspend or close the account.",
      ],
    },
    {
      title: "12. Closing your account",
      text: [
        "If your account is closed by you or by us, any unused coins are lost and are not refunded or paid out. Records of coin and gift transactions are kept, as the law and the app's security require.",
      ],
    },
    {
      title: "13. Changes",
      text: [
        "Kurd Tik may change gift prices, the available gifts, the app's share, levels and this policy. Changes apply from the moment they are published and do not change gifts that were already sent. The date at the top shows the latest version.",
      ],
    },
    {
      title: "14. Taxes",
      text: ["You are responsible for any tax or legal duty that applies to you where you live."],
    },
    {
      title: "15. Contact",
      text: [
        "For questions about coins, gifts or a reseller, contact Kurd Tik through the official @kurdtik account in the app.",
      ],
    },
  ],
};

const ckb: PolicyDoc = {
  title: "سیاسەتی کۆین و گیفتەکان",
  updated: "دوایین نوێکردنەوە: ١٧ی کانوونی یەکەمی ٢٠٢٦",
  intro:
    "ئەم سیاسەتە ڕوونی دەکاتەوە کە کۆین و گیفت و لیڤڵ و شتە دیجیتاڵییەکانی تر لە کورد تیک چۆن کار دەکەن. کاتێک کۆین وەردەگریت، یان گیفت دەنێریت یان وەری دەگریت، ڕازی دەبیت بەم سیاسەتە و بە ڕێنماییەکانی کۆمەڵگەی کورد تیک.",
  shortTitle: "بە کورتی",
  short: [
    "بۆ وەرگرتنی کۆین و ناردن و وەرگرتنی گیفت دەبێت تەمەنت ١٨ ساڵ یان زیاتر بێت.",
    "کۆین پارە نییە و تەنها لە ناو کورد تیک بەکار دێت. کۆینی کڕدراو ناکرێتەوە بە پارە؛ تەنها ئەو کۆینانەی بە گیفت وەریان دەگریت دەکرێنە پارە، لە ڕێگەی بەشی «وەرگرتنی پارە» لە جزدانەکەت.",
    "کۆین تەنها لە کورد تیک یان لە فرۆشیارێکی پەسەندکراو وەربگرە کە ناوی لە جزدانەکەتدایە.",
    "گیفت هەر کە نێردرا خەرج دەبێت و ناگەڕێتەوە.",
    "ئەو کەسەی گیفتی پێ دەگات، کۆینی گیفتەکە وەردەگرێت دوای لابردنی پشکی ئەپ، و دەتوانێت گیفتی پێ بنێرێت.",
    "فێڵ و ساختەکاری یان فرۆشتنی کۆین لە دەرەوەی ئەپ دەبێتە هۆی لەدەستدانی کۆین و لیڤڵ و هەژمارەکەت.",
  ],
  sections: [
    {
      title: "١. کێ دەتوانێت کۆین و گیفت بەکار بهێنێت",
      text: [
        "بۆ وەرگرتنی کۆین، ناردنی گیفت، یان وەرگرتنی کۆین لە گیفت، دەبێت تەمەنت لانیکەم ١٨ ساڵ بێت، یان تەمەنی گەورەبوون لە وڵاتەکەت ئەگەر لەوە زیاتر بێت.",
        "ئەگەر پێمان وابێت هەژمارێک هی کەسێکی بچووکترە، دەتوانین کۆینەکانی ڕابگرین و ناردنی گیفتی بۆ بکوژێنینەوە.",
      ],
    },
    {
      title: "٢. کۆین چییە",
      text: [
        "کۆین یەکەیەکی دیجیتاڵییە کە تەنها لە ناو کورد تیک بەکار دێت: بۆ ناردنی گیفت لە لایڤەکاندا و بۆ ئەو تایبەتمەندییانەی کە نرخی کۆینیان لە سەرە.",
        "کۆینەکانت و هەموو کۆینێک کە دێت یان دەڕوات لە جزدانەکەتدا دیارە.",
      ],
    },
    {
      title: "٣. کۆین و پارە",
      list: [
        "کۆین دراو یان پاشەکەوت یان هەژماری بانک نییە، و تەنها لە ناو کورد تیک بەکار دێت.",
        "ئەو کۆینانەی کڕیوتن یان پێت دراون ناکرێنەوە بە پارە یان کاڵا یان خزمەتگوزاری. تەنها ئەو کۆینانەی بە گیفت وەرتگرتوون دەکرێنە پارە، ئەویش تەنها لە ڕێگەی «وەرگرتنی پارە»ی کورد تیک لە جزدانەکەت، بەپێی یاساکانی بەشی ٦. هیچ کەسێکی تر بۆی نییە کۆینت لێ بکڕێتەوە.",
        "کۆین قازانج ناهێنێت و موڵکی تۆ نییە: کورد تیک مافێکی کەسی و سنووردارت پێ دەدات کە لە ناو ئەپدا بەکاری بهێنیت.",
      ],
    },
    {
      title: "٤. چۆن کۆین وەردەگیرێت",
      list: [
        "لە کورد تیکەوە، بۆ نموونە زیادکردنی کۆین یان پێشکەشکردنێک.",
        "لە فرۆشیارێکی پەسەندکراوەوە کە ناوی لە جزدانەکەتدایە. تەنها ئەو فرۆشیارانە ڕێگەیان پێ دراوە کۆین بدەن.",
        "لەو گیفتانەی لە لایڤدا پێت دەگەن (بڕوانە خاڵی ٦).",
      ],
      text: [
        "کڕین یان وەرگرتنی کۆین بە هەر ڕێگەیەکی تر، بۆ نموونە لە کەسێک کە فرۆشیاری پەسەندکراو نییە، ڕێگەپێدراو نییە، و ئەو کۆینانە دەکرێت لاببرێن.",
      ],
    },
    {
      title: "٥. ناردنی گیفت",
      list: [
        "نرخی هەر گیفتێک بە کۆین پێش ناردن دیارە.",
        "گیفت هەر کە نێردرا خەرج دەبێت، بۆیە هەڵناوەشێتەوە و ناگەڕێتەوە.",
        "ناوی تۆ و گیفتەکە و ئەو کەسەی بۆی نێردراوە بۆ هەمووانی ناو ئەو لایڤە دیارە.",
        "هەندێک گیفت لەوانەیە پێویستیان بە لیڤڵێکی دیاریکراو هەبێت بۆ ناردن.",
        "گیفت ڕێگەیەکە بۆ پشتگیری. پارەدان نییە و هیچ خزمەتگوزارییەک لە وەرگرەکە ناکڕێت.",
      ],
    },
    {
      title: "٦. وەرگرتنی گیفت",
      list: [
        "کاتێک کەسێک گیفتت بۆ دەنێرێت، کۆینی گیفتەکە وەردەگریت دوای لابردنی پشکی ئەپ. ڕێژەی ئێستای پشکی ئەپ لە ڕاپۆرتی لایڤەکەتدا دیارە.",
        "ئەو کۆینانەی بە گیفت وەریان دەگریت بۆ ناردنی گیفت بەکار دێن، یان لە ڕێگەی «وەرگرتنی پارە» لە جزدانەکەت دەکرێنە پارە: تەنها کۆینی گیفت، دوای ماوەیەکی چاوەڕوانی، بەپێی کەمترین بڕ و سنووری هەفتانە و ئەو نرخەی لە پەڕەی «وەرگرتنی پارە» دیارە. وەرگرتنی پارە هێشتا نەکراوەتەوە: تا دەکرێتەوە، جزدانەکە «بەم زووانە» پیشان دەدات.",
        "جاری یەکەم کە پارە وەردەگریت، کورد تیک ناسنامەکەت دەبینێت و دەبێت ناوەکە وەک ناسنامەکەت بێت. ئێستا پارەکە بە کاش دەدرێت و کورد تیک لەسەر ئەو ژمارە مۆبایلەی دەینووسیت پەیوەندیت پێوە دەکات. تا داواکارییەکە چاوەڕێیە دەتوانیت هەڵیبوەشێنیتەوە؛ ئەگەر ڕەت کرایەوە، کۆینەکان دەگەڕێنەوە بۆ جزدانەکەت. کورد تیک دەتوانێت داواکارییەک کە وەک ساختەکاری دەردەکەوێت ڕەت بکاتەوە یان ڕایبگرێت.",
        "ئەگەر لە سەر مایکی کەسێک گێست بیت، لایڤچی بەشێک لەو کۆینانە وەردەگرێت کە بینەران لەو لایڤەدا بە گیفت بۆتی دەنێرن. ئەم بەشە لەگەڵ هەر گیفتێکدا، هەر ئەو کاتەی دێت، دەچێتە لای لایڤچی (لە ڕاپۆرتی لایڤدا دیارە).",
        "کورد تیک دەتوانێت پشکی ئەپ بگۆڕێت. گۆڕانکارییەکە تەنها بۆ ئەو گیفتانەیە کە دوای ئەو دەنێردرێن.",
      ],
    },
    {
      title: "٧. لیڤڵ و ڕیزبەندی و خاڵی پی کەی",
      list: [
        "لیڤڵی گیفتنێرەکەت بە کۆینی نێردراو بەرز دەبێتەوە. لیڤڵ و نیشانە و ڕیزبەندی و ئەفێکتی هاتنە ژوورەوە تەنها بۆ پیشاندانن و هیچ بەهایەکی پارەییان نییە.",
        "خاڵی پی کەی و بوستەکان و لایکەکان تەنها بۆ ئەنجامی یارییەکەن. هەرگیز کۆین ناخەنە جزدانی هیچ کەسێک.",
        "ئەو لیڤڵ و ڕیزبەندییانەی بە فێڵ یان ساختەکاری بەدەست هاتوون، دەکرێت کەم بکرێنەوە یان لاببرێن.",
      ],
    },
    {
      title: "٨. فرۆشیارانی پەسەندکراو",
      list: [
        "فرۆشیارانی پەسەندکراو لە جزدانەکەتدا دیارن. کورد تیک دەتوانێت هەر کاتێک فرۆشیارێک زیاد بکات یان لابەرێت.",
        "ناردنی کۆین لە فرۆشیارەوە کە گەیشتە جزدانەکەت کۆتایی دێت و ناگەڕێتەوە، بۆیە دڵنیا بە یوزەرنەیمەکە ڕاستە.",
        "هەر پارەیەک بە فرۆشیارێکی دەدەیت، ڕێککەوتنێکە لە نێوان تۆ و ئەو فرۆشیارەدا. هەرگیز پارە مەدە بە کەسێک کە ناوی لە لیستی جزدانەکەتدا نییە.",
        "ئەگەر کێشەت لەگەڵ فرۆشیارێکی پەسەندکراو هەبوو، پێمان بڵێ. دەتوانین سەیری بکەین و فرۆشیارەکە لاببەین.",
      ],
    },
    {
      title: "٩. گەڕاندنەوە و هەڵە",
      list: [
        "ئەو کۆینانەی گەیشتوونەتە جزدانەکەت و ئەو گیفتانەی نێردراون ناگەڕێنەوە.",
        "ئەگەر کۆین بە هەڵە یان بەهۆی کێشەیەکی سیستەمەکەمانەوە گەیشتە هەژمارێک، کورد تیک دەتوانێت باڵانسەکە ڕاست بکاتەوە، لەوانە لابردنی ئەو کۆینانە.",
      ],
    },
    {
      title: "١٠. ئەوەی ڕێگەپێدراو نییە",
      list: [
        "کڕین، فرۆشتن یان ئاڵوگۆڕی کۆین یان گیفت یان هەژمار لە دەرەوەی ئەپ، یان لە ڕێگەی کەسێکەوە کە فرۆشیاری پەسەندکراو نییە.",
        "بەکارهێنانی ڕێگەی پارەدانی دزراو یان قەرزکراو یان بێ مۆڵەت، یان گەڕاندنەوەی پارە دوای وەرگرتنی کۆین.",
        "ڕێکخستنی گیفت لە نێوان هەژمارەکاندا بۆ دروستکردنی ناوبانگ یان ڕیزبەندی یان ئەنجامی پی کەی یان لیڤڵی ساختە، یان بەکارهێنانی چەند هەژمارێک بۆ ئەمە.",
        "بەکارهێنانی بۆت یان پرۆگرام یان هەڵەکانی ئەپ بۆ وەرگرتنی کۆین یان گیفت یان خاڵ یان لیڤڵ.",
        "بەڵێندان بە بینەران بە پارە یان خەڵات یان هەر شتێک لە دەرەوەی ئەپ لە بەرامبەر گیفتدا.",
        "ناردنی گیفت لە نێوان هەژمارەکانی خۆتدا، یان لەگەڵ کەسانی تر، بۆ ئەوەی کۆینی کڕدراو یان بێبەرامبەر بکەیتە پارە.",
      ],
    },
    {
      title: "١١. کورد تیک چی دەتوانێت بکات",
      text: [
        "ئەگەر پێشێلکردنی ئەم سیاسەتە یان ڕێنماییەکانی کۆمەڵگەمان بینی یان گومانی بەهێزمان لێی هەبوو، دەتوانین بێ ئاگادارکردنەوە: کۆین ڕابگرین یان لاببەین، ئەو کۆینانە هەڵبوەشێنینەوە کە بەو ڕێگەیە وەرگیراون، لیڤڵ یان ڕیزبەندی کەم بکەینەوە، ناردنی گیفت بکوژێنینەوە، یان هەژمارەکە ڕابگرین یان دابخەین.",
      ],
    },
    {
      title: "١٢. داخستنی هەژمار",
      text: [
        "ئەگەر هەژمارەکەت داخرا، چ لە لایەن خۆتەوە چ لە لایەن ئێمەوە، ئەو کۆینانەی خەرج نەکراون لە دەست دەچن و ناگەڕێنەوە و نادرێن. تۆماری مامەڵەکانی کۆین و گیفت دەهێڵرێنەوە، بەو جۆرەی یاسا و پاراستنی ئەپ پێویستی پێیەتی.",
      ],
    },
    {
      title: "١٣. گۆڕانکاری",
      text: [
        "کورد تیک دەتوانێت نرخی گیفتەکان، ئەو گیفتانەی هەن، پشکی ئەپ، لیڤڵەکان و ئەم سیاسەتە بگۆڕێت. گۆڕانکارییەکان لەو کاتەوە کار دەکەن کە بڵاو دەکرێنەوە و ئەو گیفتانە ناگۆڕن کە پێشتر نێردراون. بەرواری سەرەوە دوایین وەشان پیشان دەدات.",
      ],
    },
    {
      title: "١٤. باج",
      text: ["تۆ بەرپرسیاریت لە هەر باجێک یان ئەرکێکی یاسایی کە لە شوێنی ژیانت دەکەوێتە سەرت."],
    },
    {
      title: "١٥. پەیوەندی",
      text: [
        "بۆ پرسیار دەربارەی کۆین، گیفت یان فرۆشیارێک، لە ڕێگەی هەژماری فەرمیی @kurdtik لە ناو ئەپەکەوە پەیوەندیمان پێوە بکە.",
      ],
    },
  ],
};

const ar: PolicyDoc = {
  title: "سياسة العملات والهدايا",
  updated: "آخر تحديث: ١٧ كانون الأول ٢٠٢٦",
  intro:
    "توضّح هذه السياسة كيف تعمل العملات والهدايا والمستويات وغيرها من العناصر الرقمية في كورد تيك. عند حصولك على عملات أو إرسالك هدية أو استلامك لها، فإنك توافق على هذه السياسة وعلى إرشادات مجتمع كورد تيك.",
  shortTitle: "باختصار",
  short: [
    "يجب أن يكون عمرك ١٨ عامًا أو أكثر للحصول على العملات أو إرسال الهدايا أو استلامها.",
    "العملات ليست نقودًا وتعمل داخل كورد تيك فقط. لا يمكن تحويل العملات المشتراة إلى نقود؛ فقط العملات التي تستلمها كهدايا يمكن سحبها عبر «سحب الأموال» في محفظتك.",
    "احصل على العملات فقط من كورد تيك أو من بائع معتمد مذكور في محفظتك.",
    "تُستهلك الهدية لحظة إرسالها ولا يمكن استردادها.",
    "يحصل مستلم الهدية على عملاتها بعد خصم حصة التطبيق، ويمكنه استخدامها لإرسال الهدايا.",
    "الغش أو الاحتيال أو بيع العملات خارج التطبيق قد يُفقدك عملاتك ومستواك وحسابك.",
  ],
  sections: [
    {
      title: "١. من يمكنه استخدام العملات والهدايا",
      text: [
        "يجب ألا يقل عمرك عن ١٨ عامًا، أو سن الرشد في بلدك إن كان أعلى، للحصول على العملات أو إرسال الهدايا أو استلام عملات من الهدايا.",
        "إذا اعتقدنا أن حسابًا يعود لشخص أصغر سنًا، فقد نجمّد عملاته ونوقف إرسال الهدايا له.",
      ],
    },
    {
      title: "٢. ما هي العملات",
      text: [
        "العملات وحدة رقمية تُستخدم داخل كورد تيك فقط: لإرسال الهدايا في البث المباشر ولاستخدام الميزات الأخرى التي تُظهر سعرًا بالعملات.",
        "يظهر رصيدك وكل عملة تدخل أو تخرج في محفظتك.",
      ],
    },
    {
      title: "٣. العملات والمال",
      list: [
        "العملات ليست عملة ولا وديعة ولا حساب ادخار، وتعمل داخل كورد تيك فقط.",
        "لا يمكن تحويل العملات التي اشتريتها أو مُنحت لك إلى مال أو سلع أو خدمات. فقط العملات التي استلمتها كهدايا يمكن سحبها، وفقط عبر «سحب الأموال» من كورد تيك في محفظتك، وفق قواعد القسم ٦. لا يحق لأي شخص آخر شراء العملات منك.",
        "لا تدرّ العملات أي فائدة ولا تُعد ملكًا لك: يمنحك كورد تيك حقًا شخصيًا ومحدودًا لاستخدامها داخل التطبيق.",
      ],
    },
    {
      title: "٤. الحصول على العملات",
      list: [
        "من كورد تيك، مثل الشحن أو العروض الترويجية.",
        "من بائع معتمد يظهر في محفظتك. البائعون المذكورون هناك فقط مسموح لهم بتحويل العملات.",
        "من الهدايا التي تصلك في البث المباشر (انظر البند ٦).",
      ],
      text: [
        "لا يُسمح بشراء العملات أو الحصول عليها بأي طريقة أخرى، مثل الشراء من شخص ليس بائعًا معتمدًا، ويمكن إزالة تلك العملات.",
      ],
    },
    {
      title: "٥. إرسال الهدايا",
      list: [
        "يظهر سعر كل هدية بالعملات قبل إرسالها.",
        "تُستهلك الهدية لحظة إرسالها، فلا يمكن إلغاؤها أو استردادها.",
        "يظهر اسمك والهدية والشخص الذي أُرسلت إليه لجميع من في ذلك البث.",
        "قد تتطلب بعض الهدايا مستوى معيّنًا لإرسالها.",
        "الهدية وسيلة للتشجيع، وليست دفعة مالية ولا تشتري أي خدمة من مستلمها.",
      ],
    },
    {
      title: "٦. استلام الهدايا",
      list: [
        "عندما يرسل لك أحدهم هدية، تحصل على عملاتها بعد خصم حصة التطبيق. تظهر النسبة المعمول بها في تقرير البث الخاص بك.",
        "يمكن استخدام العملات التي تستلمها كهدايا لإرسال الهدايا، أو سحبها عبر «سحب الأموال» في محفظتك: عملات الهدايا فقط، بعد مدة انتظار، وضمن الحد الأدنى والحد الأسبوعي والسعر الظاهر في صفحة سحب الأموال. سحب الأموال غير متاح بعد: حتى يُفتح تعرض المحفظة «قريبًا».",
        "في أول عملية سحب يتحقق كورد تيك من هويتك ويجب أن يطابقها الاسم. يُدفع المال حاليًا نقدًا ويتواصل معك كورد تيك على رقم الهاتف الذي تكتبه. يمكنك إلغاء الطلب ما دام قيد الانتظار، وإذا رُفض تعود العملات إلى محفظتك. يجوز لكورد تيك رفض أو تعليق أي طلب يبدو احتيالًا.",
        "إذا كنت ضيفًا على مايك شخص ما، يحصل المضيف على حصة من العملات التي يهديك إياها المشاهدون في ذلك البث. تنتقل هذه الحصة إلى المضيف مع كل هدية لحظة وصولها (تظهر في تقرير البث).",
        "يجوز لكورد تيك تغيير حصة التطبيق، ولا يسري التغيير إلا على الهدايا المرسلة بعده.",
      ],
    },
    {
      title: "٧. المستويات والتصنيفات ونقاط المواجهة",
      list: [
        "يرتفع مستوى المُهدي لديك مع العملات التي ترسلها. المستويات والشارات والتصنيفات ومؤثرات الدخول للعرض فقط وليست لها قيمة نقدية.",
        "نقاط مواجهات PK والمضاعفات والإعجابات تُحتسب لنتيجة المواجهة فقط، ولا تضيف أي عملات إلى محفظة أحد.",
        "يمكن خفض أو إزالة المستويات والتصنيفات التي تحققت بالغش أو الاحتيال.",
      ],
    },
    {
      title: "٨. البائعون المعتمدون",
      list: [
        "يظهر البائعون المعتمدون في محفظتك، ويمكن لكورد تيك إضافة بائع أو إزالته في أي وقت.",
        "تحويل العملات من البائع نهائي بمجرد وصوله إلى محفظتك، لذا تأكد من صحة اسم المستخدم.",
        "أي دفعة تقدّمها لبائع هي اتفاق بينك وبين ذلك البائع. لا تدفع أبدًا لأي شخص غير مذكور في قائمة محفظتك.",
        "إذا واجهت مشكلة مع بائع معتمد فأخبرنا، وقد نراجع الأمر ونزيل البائع.",
      ],
    },
    {
      title: "٩. الاسترداد والأخطاء",
      list: [
        "العملات التي وصلت إلى محفظتك والهدايا التي أُرسلت غير قابلة للاسترداد.",
        "إذا وصلت عملات إلى حساب عن طريق الخطأ أو بسبب عطل في نظامنا، يجوز لكورد تيك تصحيح الرصيد، بما في ذلك إزالة تلك العملات.",
      ],
    },
    {
      title: "١٠. ما هو غير مسموح",
      list: [
        "شراء أو بيع أو تبادل العملات أو الهدايا أو الحسابات خارج التطبيق أو عبر شخص ليس بائعًا معتمدًا.",
        "استخدام وسائل دفع مسروقة أو مستعارة أو غير مصرّح بها، أو إلغاء الدفع بعد استلام العملات.",
        "تنسيق الهدايا بين الحسابات لاصطناع الشهرة أو التصنيفات أو نتائج المواجهات أو المستويات، أو استخدام عدة حسابات لذلك.",
        "استخدام البرامج الآلية أو الثغرات في التطبيق للحصول على العملات أو الهدايا أو النقاط أو المستويات.",
        "وعد المشاهدين بالمال أو الجوائز أو أي شيء خارج التطبيق مقابل الهدايا.",
        "إرسال الهدايا بين حساباتك أو مع آخرين لتحويل العملات المشتراة أو المجانية إلى نقود.",
      ],
    },
    {
      title: "١١. ما يمكن أن يفعله كورد تيك",
      text: [
        "إذا اكتشفنا أو اشتبهنا بشكل معقول في مخالفة هذه السياسة أو إرشادات المجتمع، يجوز لنا دون إشعار: تجميد العملات أو إزالتها، وإلغاء العملات المستلمة عبر المخالفة، وخفض المستويات أو التصنيفات، وإيقاف إرسال الهدايا، أو تعليق الحساب أو إغلاقه.",
      ],
    },
    {
      title: "١٢. إغلاق الحساب",
      text: [
        "إذا أُغلق حسابك، سواء بقرارك أو بقرارنا، تُفقد العملات غير المستخدمة ولا تُسترد ولا تُصرف. تُحفظ سجلات معاملات العملات والهدايا وفق ما يتطلبه القانون وأمان التطبيق.",
      ],
    },
    {
      title: "١٣. التغييرات",
      text: [
        "يجوز لكورد تيك تغيير أسعار الهدايا والهدايا المتاحة وحصة التطبيق والمستويات وهذه السياسة. تسري التغييرات من لحظة نشرها ولا تغيّر الهدايا التي أُرسلت سابقًا. يوضّح التاريخ في الأعلى أحدث نسخة.",
      ],
    },
    {
      title: "١٤. الضرائب",
      text: ["أنت مسؤول عن أي ضريبة أو التزام قانوني يسري عليك في بلدك."],
    },
    {
      title: "١٥. التواصل",
      text: [
        "للاستفسار عن العملات أو الهدايا أو أحد البائعين، تواصل مع كورد تيك عبر الحساب الرسمي ‎@kurdtik داخل التطبيق.",
      ],
    },
  ],
};

const DOCS: Record<Locale, PolicyDoc> = { en, ckb, ar };

export function coinsPolicy(locale: Locale): PolicyDoc {
  return DOCS[locale] ?? en;
}
