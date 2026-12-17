// Draws the Google Play / APKPure pictures: 6 phone screenshots (1080x1920) with Kurdish
// captions, the feature graphic (1024x500) and the 512x512 icon.
// Every person is a drawn illustration with a made-up name: no real user or photo is used.
// Run from the repo root: node store/graphics/make.mjs
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

// Playwright comes pre-installed globally in the build machine; fall back to a local install.
const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = require("/opt/node22/lib/node_modules/playwright"));
}
const root = resolve(import.meta.dirname, "../..");
const out = resolve(root, "store/google-play");
mkdirSync(out, { recursive: true });
const fontDir = process.env.KT_FONTS ?? "/tmp/claude-0/s/576229287816/scratchpad/fonts";
const b64 = (p) => readFileSync(p).toString("base64");
const font = (f) => `data:font/ttf;base64,${b64(`${fontDir}/${f}`)}`;
const gift = (k) => `data:image/webp;base64,${b64(`${root}/public/gifts/art/${k}.webp`)}`;
const logo = `data:image/png;base64,${b64(`${root}/public/icon-512.png`)}`;

/* ── Drawn people (flat illustration) ── */
const SKIN = ["#f1c7a3", "#e0ac82", "#c98c62", "#f5d3b8"];
function person({ skin = 0, hair = "#2b1d16", shirt = "#7c3aed", long = false, beard = false, bg = ["#3b1d4a", "#ff5c8a"], scale = 1, scarf = null, w = 400, h = 760 }) {
  const s = SKIN[skin];
  const cx = w / 2;
  const hy = h * 0.42;
  const r = 70 * scale;
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="g${bg.join("").replace(/#/g, "")}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></linearGradient>
  <radialGradient id="v" cx=".5" cy=".4" r=".7"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#g${bg.join("").replace(/#/g, "")})"/>
  <g opacity=".35"><circle cx="${w * 0.15}" cy="${h * 0.18}" r="${36 * scale}" fill="#fff" opacity=".25"/><circle cx="${w * 0.85}" cy="${h * 0.28}" r="${22 * scale}" fill="#ffd58a" opacity=".5"/><circle cx="${w * 0.78}" cy="${h * 0.12}" r="${50 * scale}" fill="#fff" opacity=".12"/><circle cx="${w * 0.1}" cy="${h * 0.55}" r="${28 * scale}" fill="#ffd58a" opacity=".3"/></g>
  ${long ? `<path d="M${cx - r * 1.25} ${hy - r * 0.2} Q${cx - r * 1.5} ${hy + r * 2.4} ${cx - r * 1.1} ${hy + r * 3.1} L${cx + r * 1.1} ${hy + r * 3.1} Q${cx + r * 1.5} ${hy + r * 2.4} ${cx + r * 1.25} ${hy - r * 0.2} Z" fill="${hair}"/>` : ""}
  <path d="M${cx - r * 2.6} ${h} Q${cx - r * 2.5} ${hy + r * 1.75} ${cx} ${hy + r * 1.55} Q${cx + r * 2.5} ${hy + r * 1.75} ${cx + r * 2.6} ${h} Z" fill="${shirt}"/>
  ${scarf ? `<path d="M${cx - r * 0.9} ${hy + r * 1.45} Q${cx} ${hy + r * 2.3} ${cx + r * 0.9} ${hy + r * 1.45} L${cx + r * 0.6} ${hy + r * 2.9} L${cx - r * 0.6} ${hy + r * 2.9} Z" fill="${scarf}" opacity=".9"/>` : ""}
  <rect x="${cx - r * 0.34}" y="${hy + r * 0.7}" width="${r * 0.68}" height="${r * 0.95}" rx="${r * 0.3}" fill="${s}"/>
  <path d="M${cx - r * 0.34} ${hy + r * 1.2} Q${cx} ${hy + r * 1.55} ${cx + r * 0.34} ${hy + r * 1.2} L${cx + r * 0.34} ${hy + r * 1.4} Q${cx} ${hy + r * 1.75} ${cx - r * 0.34} ${hy + r * 1.4} Z" fill="#000" opacity=".12"/>
  <ellipse cx="${cx}" cy="${hy}" rx="${r * 0.86}" ry="${r}" fill="${s}"/>
  <ellipse cx="${cx - r * 0.86}" cy="${hy + r * 0.1}" rx="${r * 0.14}" ry="${r * 0.22}" fill="${s}"/><ellipse cx="${cx + r * 0.86}" cy="${hy + r * 0.1}" rx="${r * 0.14}" ry="${r * 0.22}" fill="${s}"/>
  <path d="M${cx - r * 0.92} ${hy - r * 0.05} Q${cx - r * 0.95} ${hy - r * 1.15} ${cx} ${hy - r * 1.12} Q${cx + r * 0.95} ${hy - r * 1.15} ${cx + r * 0.92} ${hy - r * 0.05} Q${cx + r * 0.7} ${hy - r * 0.62} ${cx + r * 0.1} ${hy - r * 0.6} Q${cx - r * 0.5} ${hy - r * 0.66} ${cx - r * 0.92} ${hy - r * 0.05} Z" fill="${hair}"/>
  <path d="M${cx - r * 0.5} ${hy - r * 0.22} q${r * 0.18} -${r * 0.1} ${r * 0.32} 0" stroke="${hair}" stroke-width="${r * 0.07}" fill="none" stroke-linecap="round"/><path d="M${cx + r * 0.18} ${hy - r * 0.22} q${r * 0.16} -${r * 0.1} ${r * 0.32} 0" stroke="${hair}" stroke-width="${r * 0.07}" fill="none" stroke-linecap="round"/>
  <ellipse cx="${cx - r * 0.33}" cy="${hy}" rx="${r * 0.08}" ry="${r * 0.1}" fill="#2a1a14"/><ellipse cx="${cx + r * 0.33}" cy="${hy}" rx="${r * 0.08}" ry="${r * 0.1}" fill="#2a1a14"/>
  <circle cx="${cx - r * 0.3}" cy="${hy - r * 0.03}" r="${r * 0.025}" fill="#fff"/><circle cx="${cx + r * 0.36}" cy="${hy - r * 0.03}" r="${r * 0.025}" fill="#fff"/>
  <ellipse cx="${cx - r * 0.5}" cy="${hy + r * 0.32}" rx="${r * 0.14}" ry="${r * 0.08}" fill="#ff7a8a" opacity=".35"/><ellipse cx="${cx + r * 0.5}" cy="${hy + r * 0.32}" rx="${r * 0.14}" ry="${r * 0.08}" fill="#ff7a8a" opacity=".35"/>
  <path d="M${cx - r * 0.06} ${hy + r * 0.08} q${r * 0.06} ${r * 0.2} ${r * 0.14} ${r * 0.16}" stroke="#000" stroke-opacity=".18" stroke-width="${r * 0.05}" fill="none" stroke-linecap="round"/>
  ${beard ? `<path d="M${cx - r * 0.78} ${hy + r * 0.15} Q${cx - r * 0.7} ${hy + r * 1.08} ${cx} ${hy + r * 1.08} Q${cx + r * 0.7} ${hy + r * 1.08} ${cx + r * 0.78} ${hy + r * 0.15} Q${cx + r * 0.5} ${hy + r * 0.62} ${cx} ${hy + r * 0.62} Q${cx - r * 0.5} ${hy + r * 0.62} ${cx - r * 0.78} ${hy + r * 0.15} Z" fill="${hair}"/>` : ""}
  <path d="M${cx - r * 0.3} ${hy + r * 0.48} Q${cx} ${hy + r * 0.74} ${cx + r * 0.3} ${hy + r * 0.48} Q${cx} ${hy + r * 0.6} ${cx - r * 0.3} ${hy + r * 0.48} Z" fill="#b8323f"/>
  <rect width="${w}" height="${h}" fill="url(#v)"/>
  </svg>`;
}
const faceSvg = (o) => person({ ...o, w: 100, h: 100, scale: 0.55, bg: o.bg ?? ["#4b2a5a", "#ff7aa2"] });
const PEOPLE = {
  avan: { skin: 0, hair: "#3a2418", shirt: "#e11d48", long: true, bg: ["#2a1036", "#ff5c8a"] },
  hemn: { skin: 1, hair: "#1d1410", shirt: "#0f766e", beard: true, bg: ["#0b2a3a", "#22d3ee"] },
  rozhan: { skin: 3, hair: "#6b3a1f", shirt: "#7c3aed", long: true, bg: ["#2b1650", "#c084fc"] },
  diler: { skin: 2, hair: "#120c09", shirt: "#1d4ed8", bg: ["#102044", "#60a5fa"] },
  shilan: { skin: 0, hair: "#2b1d16", shirt: "#db2777", long: true, bg: ["#3a0f2a", "#fb7185"] },
  karwan: { skin: 1, hair: "#2e2018", shirt: "#ca8a04", beard: true, bg: ["#3a2a0b", "#fbbf24"] },
  bafrin: { skin: 3, hair: "#8a5a2b", shirt: "#16a34a", long: true, bg: ["#0f2e1c", "#4ade80"] },
  nazdar: { skin: 2, hair: "#1a110c", shirt: "#9333ea", long: true, bg: ["#2a0f3a", "#e879f9"] },
};
const av = (k, size = 32, ring = "") =>
  `<span class="av" style="width:${size}px;height:${size}px;${ring ? `box-shadow:0 0 0 2px ${ring}` : ""}">${faceSvg(PEOPLE[k])}</span>`;

/* ── Small UI pieces ── */
const LB = { 1: "#22b26a", 2: "#14b8a6", 3: "#3b82f6", 4: "#6366f1", 5: "#a855f7", 6: "#ec4899", 7: "#ef4444", 8: "#f97316" };
const lvl = (n) => `<span class="lv" style="background:${LB[Math.min(8, Math.ceil(n / 5))]}"><i>◆</i>${n}</span>`;
const heart = (c = "#fe2c55", s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="${c}" d="M12 21s-7.5-4.6-10-9.3C.4 8.4 2.3 4.5 6 4.5c2.2 0 3.6 1.2 4.4 2.4h.2c.8-1.2 2.2-2.4 4.4-2.4 3.7 0 5.6 3.9 4 7.2C19.5 16.4 12 21 12 21z"/></svg>`;
const icon = {
  gift: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>`,
  share: `<svg viewBox="0 0 24 24" width="22" height="22" fill="#fff"><path d="M14 4l8 7-8 7v-4c-6 0-9 2-12 6 1-6 4-11 12-12z"/></svg>`,
  dots: `<svg viewBox="0 0 24 24" width="22" height="22" fill="#fff"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`,
  comment: `<svg viewBox="0 0 24 24" width="30" height="30" fill="#fff"><path d="M12 3C6.5 3 2 6.8 2 11.5c0 2.6 1.4 4.9 3.6 6.5L5 22l4.3-2.3c.9.2 1.8.3 2.7.3 5.5 0 10-3.8 10-8.5S17.5 3 12 3z"/></svg>`,
  save: `<svg viewBox="0 0 24 24" width="28" height="28" fill="#fff"><path d="M6 2h12a1 1 0 0 1 1 1v19l-7-4-7 4V3a1 1 0 0 1 1-1z"/></svg>`,
  home: `<svg viewBox="0 0 24 24" width="24" height="24" fill="#fff"><path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>`,
  search: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fff" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>`,
  inbox: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fff" stroke-width="2"><path d="M4 4h16v12H8l-4 4z"/></svg>`,
  user: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fff" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>`,
  coin: `<svg viewBox="0 0 24 24" width="14" height="14"><circle cx="12" cy="12" r="10" fill="#f5b30b"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#fff3c4" stroke-width="1.6"/></svg>`,
  tick: `<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="11" fill="#20d5ec"/><path d="M7 12.5l3.2 3L17 9" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  close: `<svg viewBox="0 0 24 24" width="20" height="20" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
};
const roomHeader = (host, name, likes) => `
  <div class="rhead">
    <div class="hpill">${av(host, 34)}<div class="hname"><b>${name}</b><small>${heart("#fff", 10)} ${likes}</small></div><span class="fol">+</span></div>
    <div class="rviewers">${av("diler", 26)}${av("shilan", 26)}<span class="vc">1.2K</span><span class="x">${icon.close}</span></div>
  </div>`;
const chat = (lines) =>
  `<div class="chat">${lines
    .map(
      (l) =>
        l.gift
          ? `<div class="cl">${av(l.who, 28)}<div><span class="cn">${lvl(l.lv)} ${l.name}</span><span class="cm">ناردی ${l.giftName} <img class="ci" src="${gift(l.gift)}"/> ×${l.n}</span></div></div>`
          : l.join
            ? `<div class="cl is-q"><span class="jq">${heart("#fff", 14)}</span><div><span class="cm muted"><b>${l.name}</b> هاتە ناو لایڤەکە</span></div></div>`
            : `<div class="cl">${av(l.who, 28)}<div><span class="cn">${lvl(l.lv)} ${l.name}${l.top ? `<em class="top">Top ${l.top}</em>` : ""}</span><span class="cm">${l.text}</span></div></div>`,
    )
    .join("")}</div>`;
const bottomBar = () => `
  <div class="rbar"><div class="cin">کۆمێنت بنووسە…</div><span class="rb">${icon.mic}</span><span class="rb">${icon.share}</span><span class="rb is-gift">${icon.gift}</span><span class="rb">${icon.dots}</span></div>`;
const banner = (who, name, giftKey, giftName, n) =>
  `<div class="gb"><div class="gbp">${av(who, 30)}<div><b>${name}</b><small>ناردی ${giftName}</small></div><img src="${gift(giftKey)}"/></div><span class="gbn">× ${n}</span></div>`;
const hearts = () =>
  `<div class="hearts">${["#fe2c55", "#ff9f1c", "#a855f7", "#22d3ee", "#fe2c55", "#ffd166"].map((c, i) => `<span style="bottom:${10 + i * 38}px;right:${6 + (i % 3) * 14}px;opacity:${1 - i * 0.12};transform:scale(${1 - i * 0.06}) rotate(${(i % 2 ? -1 : 1) * 12}deg)">${heart(c, 30)}</span>`).join("")}</div>`;

/* ── Scenes (drawn landscapes) ── */
const mountains = (w = 400, h = 760, sky = ["#ff9a5a", "#ffd27a"]) => `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="sk${sky[0].slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient><linearGradient id="wf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0f7ff"/><stop offset="1" stop-color="#7dd3fc"/></linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#sk${sky[0].slice(1)})"/>
  <circle cx="${w * 0.72}" cy="${h * 0.26}" r="${w * 0.13}" fill="#fff4c2"/>
  <g fill="#fff4c2" opacity=".6">${Array.from({ length: 21 }, (_, i) => { const a = (i / 21) * Math.PI * 2; return `<rect x="${w * 0.72 - 2}" y="${h * 0.26 - w * 0.25}" width="4" height="${w * 0.07}" rx="2" transform="rotate(${(a * 180) / Math.PI} ${w * 0.72} ${h * 0.26})"/>`; }).join("")}</g>
  <path d="M0 ${h * 0.5} L${w * 0.18} ${h * 0.36} L${w * 0.34} ${h * 0.46} L${w * 0.52} ${h * 0.31} L${w * 0.74} ${h * 0.47} L${w * 0.9} ${h * 0.38} L${w} ${h * 0.44} V${h} H0 Z" fill="#7b4a8f" opacity=".75"/>
  <path d="M0 ${h * 0.6} L${w * 0.24} ${h * 0.45} L${w * 0.44} ${h * 0.58} L${w * 0.66} ${h * 0.43} L${w} ${h * 0.6} V${h} H0 Z" fill="#3f6b4a"/>
  <path d="M${w * 0.42} ${h * 0.56} Q${w * 0.47} ${h * 0.75} ${w * 0.44} ${h} H${w * 0.56} Q${w * 0.53} ${h * 0.75} ${w * 0.58} ${h * 0.56} Z" fill="url(#wf)" opacity=".9"/>
  <path d="M0 ${h * 0.74} Q${w * 0.25} ${h * 0.68} ${w * 0.4} ${h * 0.76} L${w * 0.4} ${h} H0 Z M${w * 0.6} ${h * 0.76} Q${w * 0.8} ${h * 0.66} ${w} ${h * 0.72} V${h} H${w * 0.6} Z" fill="#24452f"/>
  </svg>`;
const thumbs = [["#ff9a5a", "#ffd27a"], ["#4f46e5", "#22d3ee"], ["#db2777", "#fbbf24"], ["#0f766e", "#a7f3d0"], ["#7c3aed", "#f472b6"], ["#1e3a8a", "#93c5fd"]];

/* ── Shots ── */
const CAP = (h, p) => `<header class="cap"><h1>${h}</h1><p>${p}</p></header>`;
const phone = (inner, extra = "") => `<div class="phone ${extra}"><div class="screen" dir="rtl">${inner}</div></div>`;

const shot1 = CAP("لایڤ بکە، دیاری وەربگرە", "ڕاستەوخۆ لەگەڵ هاوڕێ و فۆڵۆوەرەکانت") + phone(`
  <div class="bgfill">${person(PEOPLE.avan)}</div>
  ${roomHeader("avan", "ئاڤان", "24.8K")}
  <div class="seats"><span class="seat"><img src="${gift("tembur")}"/></span></div>
  ${hearts()}
  <div class="lower">
    ${banner("karwan", "کاروان", "rose", "گوڵ", 10)}
    ${chat([
      { join: 1, name: "بەفرین" },
      { who: "hemn", lv: 23, name: "هێمن", text: "سڵاو لە هەمووان، بەخێربێن!", top: 1 },
      { who: "shilan", lv: 14, name: "شیلان", text: "دەنگت زۆر خۆشە، گۆرانییەکی تر بڵێ" },
      { who: "karwan", lv: 31, name: "کاروان", gift: "daf", giftName: "دەف", n: 3 },
      { who: "diler", lv: 8, name: "دلێر", text: "لە هەولێرەوە سڵاو" },
    ])}
    ${bottomBar()}
  </div>`);

const pkSide = (k, name, wins, color) => `<div class="pkside">${person({ ...PEOPLE[k], w: 200, h: 360, scale: 0.6 })}<span class="pkwin" style="--c:${color}">WIN ×${wins}</span><span class="pkname">${name}</span></div>`;
const shot2 = CAP("PK: پاڵەوانێتی لایڤ", "دوو بۆ چوار هۆست، کێ زۆرترین دیاری وەردەگرێت؟") + phone(`
  <div class="bgfill dark"></div>
  ${roomHeader("hemn", "هێمن", "61.2K")}
  <div class="pk">
    <div class="pktimer">PK · 03:42</div>
    <div class="pkhalves">${pkSide("hemn", "هێمن", 4, "#fe2c55")}${pkSide("rozhan", "ڕۆژان", 2, "#22a6f2")}</div>
    <div class="pkbar"><span class="pkr" style="flex:58">12,450</span><span class="pkb" style="flex:42">9,870</span></div>
    <div class="pksup"><div>${av("karwan", 24, "#f5b30b")}${av("shilan", 24, "#c0c0c0")}${av("diler", 24, "#cd7f32")}</div><div>${av("bafrin", 24, "#f5b30b")}${av("nazdar", 24, "#c0c0c0")}${av("avan", 24, "#cd7f32")}</div></div>
    <div class="pkboost">دیاری یەکەم ×3 خاڵ · 18s</div>
  </div>
  <div class="lower">
    ${chat([
      { who: "karwan", lv: 31, name: "کاروان", gift: "klaw", giftName: "کڵاو", n: 5 },
      { who: "nazdar", lv: 19, name: "نازدار", text: "ڕۆژان بەردەوام بە! ئێمە لەگەڵتین" },
      { who: "diler", lv: 8, name: "دلێر", text: "یاری زۆر خۆشە" },
    ])}
    ${bottomBar()}
  </div>`);

const GIFTS = [["nergiz", "نێرگز", 1], ["tea", "چای کوردی", 5], ["mota", "مۆتا", 5], ["rose", "گوڵ", 10], ["pomegranate", "هەنار", 20], ["kew", "کەو", 49], ["klaw", "کڵاو", 79], ["daf", "دەف", 99], ["kiss_heart", "ماچی دڵ", 99], ["tembur", "تەمبوور", 149], ["heart_eyes", "چاوی دڵ", 149], ["cool_glasses", "چاویلکە", 199]];
const shot3 = CAP("دیاری جوانی کوردی", "نێرگز، چای کوردی، دەف، تەمبوور و زۆری تر") + phone(`
  <div class="bgfill dim">${person(PEOPLE.rozhan)}</div>
  ${roomHeader("rozhan", "ڕۆژان", "18.3K")}
  <div class="sheet">
    <div class="glevel">${av("diler", 34)}<div class="gl"><b>${lvl(12)} 3,240 کۆین بۆ لێڤڵی 13</b><span class="gbar"><i style="width:64%"></i></span></div></div>
    <div class="gto"><span>بۆ:</span>${av("rozhan", 22)}<b>ڕۆژان</b><em>⇄</em></div>
    <div class="ggrid">${GIFTS.map(([k, n, c], i) => `<div class="gt ${i === 7 ? "is-on" : ""}"><img src="${gift(k)}"/><b>${n}</b><small>${icon.coin} ${c}</small>${i === 7 ? `<span class="send">بنێرە</span>` : ""}</div>`).join("")}</div>
    <div class="gfoot"><span class="bal">${icon.coin} 8,450</span><span class="qty"><i class="on">×1</i><i>×10</i><i>×99</i></span></div>
  </div>`);

const shot4 = CAP("ڤیدیۆی کورت ببینە", "دیمەنە جوانەکانی کوردستان، گۆرانی و خۆشی") + phone(`
  <div class="bgfill">${mountains()}</div>
  <div class="ftabs"><span>هاوڕێیان</span><span>فۆڵۆوینگ</span><span class="on">بۆ تۆ</span></div>
  <div class="rail">
    <div class="ra">${av("bafrin", 46, "#fff")}<span class="plus">+</span></div>
    <div class="ri">${heart("#fe2c55", 34)}<small>48.2K</small></div>
    <div class="ri">${icon.comment}<small>1,204</small></div>
    <div class="ri">${icon.save}<small>3,310</small></div>
    <div class="ri">${icon.share.replace(/22/g, "30")}<small>986</small></div>
    <div class="disc">${av("bafrin", 30)}</div>
  </div>
  <div class="fmeta"><b>بەفرین ${icon.tick}</b><p>ئێوارەیەکی جوان لە گەلی عەلی بەگ <span>#کوردستان #سروشت</span></p><small>♪ دەنگی ئاو و باڵندە — بەفرین</small></div>
  <div class="tabbar"><span>${icon.home}<small>سەرەکی</small></span><span>${icon.search}<small>گەڕان</small></span><span class="plusbtn">+</span><span>${icon.inbox}<small>نامە</small></span><span>${icon.user}<small>پرۆفایل</small></span></div>`);

const tile = (n, c) => `<span class="tl" style="--c:${c}">${n}</span>`;
const TC = { k: "#1f2937", r: "#dc2626", y: "#d97706", b: "#2563eb" };
const shot5 = CAP("کۆنکان لەناو لایڤ", "لەگەڵ میوانەکانی سەر مایک یاری بکە و لێڤڵ کۆبکەرەوە") + phone(`
  <div class="bgfill dim">${person(PEOPLE.karwan)}</div>
  ${roomHeader("karwan", "کاروان", "9.6K")}
  <div class="kk">
    <div class="kkh"><b>کۆنکان</b><span>خولی 2 / 5</span></div>
    <div class="kkp">${[["karwan", "کاروان", 12, true], ["shilan", "شیلان", 7], ["hemn", "هێمن", 15], ["nazdar", "نازدار", 4]].map(([k, n, l, t]) => `<div class="kpl ${t ? "is-turn" : ""}">${av(k, 30)}<b>${n}</b><small>♠ ${l}</small></div>`).join("")}</div>
    <div class="kkt">
      <div class="melds"><div class="meld">${tile(7, TC.r)}${tile(8, TC.r)}${tile(9, TC.r)}</div><div class="meld">${tile(11, TC.b)}${tile(11, TC.k)}${tile(11, TC.y)}</div><div class="meld">${tile(3, TC.y)}${tile(4, TC.y)}${tile(5, TC.y)}${tile(6, TC.y)}</div></div>
      <div class="piles"><span class="deck">☀</span><span class="pile">${tile(12, TC.b)}</span></div>
    </div>
    <div class="kkhint">نۆرەی تۆیە: بەردێک هەڵبگرە</div>
    <div class="rack">${[[1, "k"], [2, "k"], [3, "k"], [5, "r"], [5, "b"], [5, "y"], [9, "b"], [10, "b"], [12, "r"], [13, "r"], [4, "k"], [6, "r"], [8, "y"], [13, "b"]].map(([n, c]) => tile(n, TC[c])).join("")}</div>
    <div class="kkbtns"><span class="g">گرووپ بدۆزەرەوە</span><span>دابنێ</span><span>فڕێی بدە</span></div>
  </div>`);

const shot6 = CAP("پرۆفایلی تایبەت بە خۆت", "وێنەی کەڤەر، بەستەرەکانت و ڤیدیۆکانت لە یەک شوێن") + phone(`
  <div class="pcover">${mountains(400, 140, ["#7c3aed", "#f472b6"])}</div>
  <div class="pbody">
    <div class="pav">${av("rozhan", 92, "#0b0b10")}</div>
    <div class="pid"><b>ڕۆژان ${icon.tick}</b><small>rozhan.k</small><span class="founder">★ دامەزرێنەر</span></div>
    <div class="pstats"><div><b>128</b><small>فۆڵۆوینگ</small></div><div><b>24.5K</b><small>فۆڵۆوەر</small></div><div><b>310K</b><small>لایک</small></div></div>
    <div class="pbtns"><span class="red">فۆڵۆو</span><span>🔔</span><span>${icon.share.replace(/#fff/, "#fff")}</span></div>
    <p class="pbio">گۆرانیبێژ و هونەرمەند لە سلێمانی. هەموو ئێوارەیەک لایڤم هەیە</p>
    <div class="psoc"><span class="kks">♠<i>12</i></span><span style="background:linear-gradient(45deg,#f9ce34,#ee2a7b,#6228d7)">IG</span><span style="background:#ff0000">▶</span><span style="background:#229ed9">✈</span></div>
    <div class="ptabs"><span class="on">ڤیدیۆکان</span><span>لایککراو</span></div>
    <div class="pgrid">${thumbs.map((t, i) => `<div class="pt">${mountains(130, 175, t)}<small>▷ ${["12.4K", "8,210", "41K", "3,905", "19K", "6,730"][i]}</small></div>`).join("")}</div>
  </div>`, "is-light");

const feature = `<div class="feature"><div class="fglow"></div><img class="flogo" src="${logo}"/><div class="ftext"><h1>Kurd Tik</h1><h2 dir="rtl">ڤیدیۆ و لایڤی کوردی</h2><p dir="rtl">لایڤ · PK · دیاری · کۆنکان</p></div>
  <div class="fphones"><div class="fp a">${person(PEOPLE.avan, )}</div><div class="fp b">${person(PEOPLE.hemn)}</div></div></div>`;

const css = `
@font-face{font-family:Vazir;src:url(${font("vazir.ttf")})}
@font-face{font-family:Jakarta;src:url(${font("jakarta.ttf")})}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#000;font-family:Jakarta,Vazir,sans-serif;color:#fff}
.shot{width:540px;height:960px;position:relative;overflow:hidden;background:radial-gradient(120% 70% at 50% 0%,#3a1030 0%,#14070f 55%,#0b0b10 100%)}
.shot::before{content:"";position:absolute;inset:-20% -30% auto;height:60%;background:radial-gradient(closest-side,rgba(254,44,85,.35),transparent);filter:blur(10px)}
.cap{position:relative;text-align:center;padding:58px 30px 0;direction:rtl;font-family:Vazir,Jakarta}
.cap h1{font-size:42px;font-weight:800;line-height:1.25;letter-spacing:-.2px}
.cap p{margin-top:10px;font-size:20px;color:rgba(255,255,255,.72);line-height:1.5}
.phone{position:absolute;left:50%;top:214px;width:404px;height:724px;transform:translateX(-50%);border-radius:48px;padding:10px;background:linear-gradient(160deg,#3b3b46,#16161c);box-shadow:0 30px 80px rgba(0,0,0,.6),inset 0 0 0 2px rgba(255,255,255,.08)}
.screen{position:relative;width:100%;height:100%;border-radius:38px;overflow:hidden;background:#0b0b10;font-family:Vazir,Jakarta}
.screen::after{content:"";position:absolute;top:10px;left:50%;width:96px;height:26px;margin-left:-48px;border-radius:20px;background:#000;z-index:30}
.bgfill{position:absolute;inset:0}.bgfill svg{width:100%;height:100%;display:block}
.bgfill.dark{background:linear-gradient(#1a0c18,#0b0b10)}
.bgfill.dim::after{content:"";position:absolute;inset:0;background:rgba(0,0,0,.35)}
.av{display:inline-block;border-radius:50%;overflow:hidden;flex:none;background:#333}.av svg{width:100%;height:100%;display:block}
.rhead{position:absolute;top:44px;inset-inline:10px;display:flex;justify-content:space-between;align-items:center;z-index:5}
.hpill{display:flex;align-items:center;gap:7px;padding:3px;padding-inline-end:4px;border-radius:30px;background:rgba(0,0,0,.35)}
.hname{display:flex;flex-direction:column;line-height:1.15}.hname b{font-size:13px}.hname small{font-size:10px;opacity:.85;display:flex;gap:3px;align-items:center}
.fol{width:28px;height:28px;border-radius:50%;background:#fe2c55;display:grid;place-items:center;font-weight:800;font-size:18px}
.rviewers{display:flex;align-items:center;gap:-4px}.rviewers .av{margin-inline-start:-6px;box-shadow:0 0 0 2px rgba(0,0,0,.4)}
.vc{margin-inline-start:6px;padding:4px 9px;border-radius:14px;background:rgba(0,0,0,.35);font-size:12px;font-weight:700;font-family:Jakarta}
.x{margin-inline-start:6px;display:grid;place-items:center}
.lower{position:absolute;bottom:0;inset-inline:0;padding:0 10px 14px;z-index:4;background:linear-gradient(transparent,rgba(0,0,0,.55) 40%)}
.chat{display:flex;flex-direction:column;gap:7px;margin-bottom:10px;max-width:84%}
.cl{display:flex;gap:7px;align-items:flex-start}
.cl>div{display:flex;flex-direction:column;gap:1px}
.cn{font-size:12px;color:rgba(255,255,255,.72);display:flex;align-items:center;gap:5px;font-weight:600}
.cm{font-size:14px;line-height:1.4;font-weight:500;text-shadow:0 1px 2px rgba(0,0,0,.5);display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.cm.muted{color:rgba(255,255,255,.7);font-size:13px}
.ci{width:22px;height:22px}
.is-q .jq{width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.16);display:grid;place-items:center}
.lv{display:inline-flex;align-items:center;gap:2px;height:16px;padding:0 6px 0 4px;border-radius:9px;font-size:10px;font-weight:800;color:#fff;font-family:Jakarta;direction:ltr}.lv i{font-style:normal;font-size:8px;opacity:.85}
.top{font-style:normal;font-size:9px;font-weight:800;padding:1px 5px;border-radius:6px;background:linear-gradient(90deg,#f5b30b,#ff8a00);color:#3a2200;font-family:Jakarta}
.rbar{display:flex;align-items:center;gap:7px}
.cin{flex:1;height:40px;border-radius:22px;background:rgba(255,255,255,.14);display:flex;align-items:center;padding:0 14px;font-size:13px;color:rgba(255,255,255,.6)}
.rb{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.14);display:grid;place-items:center}
.rb.is-gift{background:linear-gradient(135deg,#fe2c55,#ff5c8a)}
.gb{display:flex;align-items:center;gap:6px;margin-bottom:10px}
.gbp{display:flex;align-items:center;gap:7px;padding:3px;padding-inline-end:6px;border-radius:26px;background:linear-gradient(90deg,rgba(254,44,85,.85),rgba(255,92,138,.35))}
.gbp>div{display:flex;flex-direction:column;line-height:1.2}.gbp b{font-size:12.5px}.gbp small{font-size:11px;opacity:.9}
.gbp img{width:40px;height:40px;margin:-8px 0}
.gbn{font-family:Jakarta;font-style:italic;font-weight:800;font-size:24px;color:#ffd166;text-shadow:0 2px 0 #b3261e}
.hearts{position:absolute;right:10px;bottom:210px;width:60px;height:260px;z-index:3}.hearts span{position:absolute}
.seats{position:absolute;top:96px;inset-inline-start:12px;z-index:4}
.seat{display:none}
/* PK */
.pk{position:absolute;top:90px;inset-inline:0;z-index:3}
.pktimer{position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:4;padding:4px 12px;border-radius:14px;background:rgba(0,0,0,.55);font-family:Jakarta;font-weight:800;font-size:13px}
.pkhalves{display:flex;height:300px;direction:ltr}
.pkside{position:relative;flex:1;overflow:hidden}.pkside svg{width:100%;height:100%;display:block}
.pkwin{position:absolute;top:10px;left:8px;padding:2px 8px;border-radius:10px;background:rgba(0,0,0,.6);color:#ffd166;font-family:Jakarta;font-style:italic;font-weight:800;font-size:11px}
.pkside:last-child .pkwin{left:auto;right:8px}
.pkname{position:absolute;bottom:8px;left:8px;font-size:12px;font-weight:700;padding:2px 8px;border-radius:10px;background:rgba(0,0,0,.45)}
.pkside:last-child .pkname{left:auto;right:8px}
.pkbar{display:flex;height:22px;direction:ltr;font-family:Jakarta;font-weight:800;font-size:12px}
.pkr{background:linear-gradient(90deg,#fe2c55,#ff5c8a);display:flex;align-items:center;padding-left:10px}
.pkb{background:linear-gradient(90deg,#3bb4ff,#1d7cf2);display:flex;align-items:center;justify-content:flex-end;padding-right:10px}
.pksup{display:flex;justify-content:space-between;padding:8px 10px;direction:ltr}.pksup div{display:flex;gap:6px}
.pkboost{margin:2px auto 0;width:fit-content;padding:5px 12px;border-radius:14px;background:linear-gradient(90deg,#fe2c55,#a855f7);font-size:12px;font-weight:700}
/* gift sheet */
.sheet{position:absolute;bottom:0;inset-inline:0;height:452px;border-radius:22px 22px 0 0;background:#17171d;padding:14px 12px 16px;z-index:6}
.glevel{display:flex;gap:9px;align-items:center}.gl{flex:1}.gl b{font-size:12.5px;display:flex;gap:6px;align-items:center;font-weight:600}
.gbar{display:block;height:6px;border-radius:4px;background:rgba(255,255,255,.12);margin-top:6px;overflow:hidden}.gbar i{display:block;height:100%;background:linear-gradient(90deg,#14b8a6,#3b82f6)}
.gto{display:flex;align-items:center;gap:6px;margin:12px 0 8px;font-size:13px;width:fit-content;padding:4px 10px 4px 6px;border-radius:16px;background:rgba(255,255,255,.08)}.gto span{opacity:.6}.gto em{font-style:normal;opacity:.6}
.ggrid{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}
.gt{position:relative;display:flex;flex-direction:column;align-items:center;padding:6px 2px 8px;border-radius:12px;height:96px}
.gt img{width:52px;height:52px}.gt b{font-size:11.5px;font-weight:600;margin-top:2px;white-space:nowrap}.gt small{font-size:10.5px;color:rgba(255,255,255,.6);display:flex;align-items:center;gap:2px;font-family:Jakarta}
.gt.is-on{background:rgba(255,255,255,.1)}.send{position:absolute;bottom:0;inset-inline:0;height:26px;border-radius:0 0 12px 12px;background:#fe2c55;display:grid;place-items:center;font-size:12px;font-weight:700}
.gfoot{display:flex;justify-content:space-between;align-items:center;margin-top:10px}.bal{display:flex;gap:5px;align-items:center;font-family:Jakarta;font-weight:800}
.qty{display:flex;gap:4px;direction:ltr}.qty i{font-style:normal;font-family:Jakarta;font-size:12px;padding:5px 10px;border-radius:12px;background:rgba(255,255,255,.08)}.qty i.on{background:#fe2c55}
/* feed */
.ftabs{position:absolute;top:48px;inset-inline:0;display:flex;justify-content:center;gap:18px;font-size:15px;color:rgba(255,255,255,.7);z-index:4;font-weight:600}.ftabs .on{color:#fff;border-bottom:2px solid #fff;padding-bottom:4px}
.rail{position:absolute;inset-inline-end:10px;bottom:120px;display:flex;flex-direction:column;align-items:center;gap:16px;z-index:4}
.ra{position:relative;margin-bottom:6px}.plus{position:absolute;bottom:-8px;left:50%;margin-left:-10px;width:20px;height:20px;border-radius:50%;background:#fe2c55;display:grid;place-items:center;font-weight:800}
.ri{display:flex;flex-direction:column;align-items:center;gap:2px}.ri small{font-size:12px;font-weight:700;font-family:Jakarta;text-shadow:0 1px 2px #000}
.disc{width:44px;height:44px;border-radius:50%;background:#222;display:grid;place-items:center;border:7px solid #1b1b1b}
.fmeta{position:absolute;bottom:72px;inset-inline-start:12px;inset-inline-end:80px;z-index:4;text-shadow:0 1px 3px rgba(0,0,0,.6)}
.fmeta b{display:flex;align-items:center;gap:5px;font-size:16px}.fmeta p{font-size:14px;margin:4px 0;line-height:1.5}.fmeta p span{font-weight:700}.fmeta small{font-size:12px;opacity:.9}
.tabbar{position:absolute;bottom:0;inset-inline:0;height:62px;background:#000;display:flex;justify-content:space-around;align-items:center;z-index:5}.tabbar span{display:flex;flex-direction:column;align-items:center;gap:1px}.tabbar small{font-size:10px;opacity:.8}
.plusbtn{width:46px;height:30px;border-radius:9px;background:#fff;color:#000;font-weight:800;font-size:22px;display:grid!important;place-items:center;box-shadow:-3px 0 0 #22d3ee,3px 0 0 #fe2c55}
/* konkan */
.kk{position:absolute;bottom:0;inset-inline:0;height:540px;z-index:6;border-radius:22px 22px 0 0;padding:12px;background:radial-gradient(120% 80% at 50% 30%,#1c6b47,#0c3a26);box-shadow:inset 0 0 0 4px #6b4423,inset 0 0 0 6px #c9a14a}
.kkh{display:flex;justify-content:space-between;align-items:center;color:#f3d27a;font-weight:800;font-size:16px;padding:2px 6px}.kkh span{font-size:12px;padding:2px 8px;border-radius:10px;border:1px solid #c9a14a}
.kkp{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:10px 0}
.kpl{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px;border-radius:12px;background:rgba(10,10,10,.55);border:1px solid rgba(201,161,74,.4)}.kpl b{font-size:12px}.kpl small{font-size:10px;color:#f3d27a;font-family:Jakarta}
.kpl.is-turn{box-shadow:0 0 0 2px #f3d27a,0 0 14px rgba(243,210,122,.6)}
.kkt{display:flex;gap:8px;padding:10px;border-radius:14px;background:rgba(0,0,0,.25);outline:1px solid rgba(201,161,74,.6);outline-offset:-4px;direction:ltr}
.melds{flex:1;display:flex;flex-wrap:wrap;gap:8px}.meld{display:flex;gap:2px;padding:3px;border-radius:8px;background:rgba(0,0,0,.2)}
.piles{display:flex;flex-direction:column;gap:8px;align-items:center}
.deck{width:40px;height:54px;border-radius:7px;background:#0d4a31;border:2px solid #c9a14a;display:grid;place-items:center;color:#f3d27a;font-size:22px;box-shadow:3px 3px 0 #0a3a26,6px 6px 0 #082e1e}
.tl{width:28px;height:38px;border-radius:5px;background:linear-gradient(#fffdf5,#efe6cf);color:var(--c);display:grid;place-items:center;font-family:Jakarta;font-weight:800;font-size:15px;box-shadow:0 2px 0 #c8b88f,0 3px 4px rgba(0,0,0,.35)}
.pile .tl{width:40px;height:54px;font-size:20px}
.kkhint{text-align:center;color:#f3d27a;font-size:13px;margin:10px 0 8px;font-weight:600}
.rack{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;padding:8px;border-radius:10px;background:linear-gradient(#8a5a2f,#5e3a1c);box-shadow:inset 0 2px 0 #c9a14a;direction:ltr}.rack .tl{width:100%;height:44px;font-size:17px}
.kkbtns{display:flex;gap:6px;margin-top:10px}.kkbtns span{flex:1;text-align:center;padding:9px 0;border-radius:12px;background:rgba(0,0,0,.45);font-size:12.5px;font-weight:700;border:1px solid rgba(201,161,74,.4)}.kkbtns .g{background:linear-gradient(#f3d27a,#c9a14a);color:#3a2600}
/* profile */
.is-light .screen{background:#0f0f14}
.pcover{height:150px;position:relative}.pcover svg{width:100%;height:100%;display:block}
.pcover::after{content:"";position:absolute;inset:0;background:linear-gradient(transparent 60%,#0f0f14)}
.pbody{padding:0 16px;position:relative}
.pav{margin-top:-46px;position:relative;z-index:2}
.pid{margin-top:8px}.pid b{display:flex;align-items:center;gap:6px;font-size:20px}.pid small{color:rgba(255,255,255,.6);font-size:13px;font-family:Jakarta}
.founder{display:inline-block;margin-inline-start:8px;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;background:linear-gradient(90deg,#f5b30b,#ffd98a);color:#3a2600}
.pstats{display:flex;gap:26px;margin:14px 0}.pstats div{display:flex;flex-direction:column}.pstats b{font-size:17px;font-family:Jakarta}.pstats small{font-size:12px;color:rgba(255,255,255,.6)}
.pbtns{display:flex;gap:8px}.pbtns span{height:40px;min-width:44px;border-radius:10px;background:rgba(255,255,255,.1);display:grid;place-items:center;font-weight:700;font-size:14px}.pbtns .red{flex:0 0 46%;background:#fe2c55}
.pbio{font-size:13.5px;line-height:1.6;margin:12px 0 10px;color:rgba(255,255,255,.88)}
.psoc{display:flex;gap:8px}.psoc span{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;position:relative}
.kks{background:radial-gradient(#1c6b47,#0c3a26);box-shadow:inset 0 0 0 2px #c9a14a;color:#f3d27a}.kks i{position:absolute;bottom:-4px;right:-6px;font-style:normal;font-size:9px;padding:0 4px;border-radius:7px;background:#6366f1;color:#fff;font-family:Jakarta}
.ptabs{display:flex;justify-content:space-around;margin:16px -16px 0;border-bottom:1px solid rgba(255,255,255,.1);font-size:14px;color:rgba(255,255,255,.55)}.ptabs span{padding:9px 0}.ptabs .on{color:#fff;border-bottom:2px solid #fff}
.pgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;margin:2px -16px 0}.pt{position:relative;aspect-ratio:3/4}.pt svg{width:100%;height:100%;display:block}.pt small{position:absolute;bottom:4px;left:6px;font-size:11px;font-weight:700;font-family:Jakarta;direction:ltr}
/* feature graphic */
.feature{width:1024px;height:500px;position:relative;overflow:hidden;background:radial-gradient(90% 120% at 20% 50%,#4a1238,#16070f 60%,#0b0b10)}
.fglow{position:absolute;left:-120px;top:-80px;width:620px;height:620px;border-radius:50%;background:radial-gradient(closest-side,rgba(254,44,85,.45),transparent)}
.flogo{position:absolute;left:70px;top:150px;width:200px;height:200px;border-radius:44px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
.ftext{position:absolute;left:300px;top:140px}.ftext h1{font-size:76px;font-weight:800;letter-spacing:-1.5px;font-family:Jakarta}
.ftext h2{font-family:Vazir;font-size:38px;font-weight:800;margin-top:2px;text-align:left}.ftext p{font-family:Vazir;font-size:24px;color:rgba(255,255,255,.7);margin-top:10px;text-align:left}
.fphones{position:absolute;right:40px;top:40px;width:330px;height:460px}
.fp{position:absolute;width:190px;height:380px;border-radius:30px;overflow:hidden;border:6px solid #2a2a33;box-shadow:0 20px 50px rgba(0,0,0,.6)}.fp svg{width:100%;height:100%;display:block}
.fp.a{right:0;top:0;transform:rotate(6deg)}.fp.b{left:0;top:60px;transform:rotate(-6deg)}
`;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
${[shot1, shot2, shot3, shot4, shot5, shot6].map((s, i) => `<div class="shot" id="s${i + 1}">${s}</div>`).join("")}
${feature}
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 1000 }, deviceScaleFactor: 2 });
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
for (let i = 1; i <= 6; i++) await page.locator(`#s${i}`).screenshot({ path: resolve(out, `screenshot-${i}.png`) });
const fpage = await browser.newPage({ viewport: { width: 1100, height: 600 }, deviceScaleFactor: 1 });
await fpage.setContent(html, { waitUntil: "load" });
await fpage.evaluate(() => document.fonts.ready);
await fpage.locator(".feature").screenshot({ path: resolve(out, "feature-graphic.png") });
const ipage = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
await ipage.setContent(`<body style="margin:0;background:transparent"><img src="${logo}" style="width:512px;height:512px;display:block"></body>`);
await ipage.screenshot({ path: resolve(out, "icon-512.png"), omitBackground: true });
await browser.close();
// Google Play wants a 32-bit PNG icon: run
//   python3 -c "from PIL import Image as I; I.open('store/google-play/icon-512.png').convert('RGBA').save('store/google-play/icon-512.png')"
console.log("done");
