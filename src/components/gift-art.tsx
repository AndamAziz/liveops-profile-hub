// Original line illustrations, drawn for Kurd Tik; no external gift artwork.
const paths: Record<string, React.ReactNode> = {
  rose: <><path d="M32 43c-12-5-15-16-7-23 4-4 10-3 12 1 5-3 11 0 10 6-1 8-8 13-15 16Z"/><path d="M25 24c2 7 10 10 17 3M32 43v15m0-8c-6 0-9-3-10-7 6-1 10 2 10 7"/></>,
  daf: <><circle cx="32" cy="32" r="21"/><circle cx="32" cy="32" r="17"/><path d="m19 16 3 4m20-4-3 4m9 12h-5M17 32h-5m10 12-3 4m23-4 3 4m-15-5 6-11-10-7"/></>,
  fire: <><path d="M32 8c3 10 16 14 16 30a16 16 0 0 1-32 0c0-9 5-16 11-21-1 8 1 11 5 13 4-7 3-15 0-22Z"/><path d="M33 35c-2 6-9 9-8 15a7 7 0 0 0 14 0c0-5-5-8-6-15Z"/></>,
  pomegranate: <><path d="m26 14-3-7 9 4 9-4-3 7v5c18 4 19 32 1 37-23 7-35-25-13-37Z"/><path d="M32 24v25m-8-21 16 16m-19-8h23"/><circle cx="26" cy="42" r="2"/><circle cx="38" cy="30" r="2"/></>,
  eagle: <><path d="M32 28c-5-12-16-12-25-16l7 17 12 8-7 12 13-6 13 6-7-12 12-8 7-17c-9 4-20 4-25 16Z"/><path d="m14 20 12 9m24-9-12 9m-8 0 4-6 5 4-5 3v13"/></>,
  dress: <><path d="m22 9 10 6 10-6 11 15-9 5-4-8-2 11 13 24H13l13-24-2-11-4 8-9-5 11-15Z"/><path d="M26 32h12M24 38h16m-8-22v16m-6 8-5 14m17-14 5 14"/><circle cx="32" cy="35" r="2"/></>,
  dance: <><circle cx="16" cy="15" r="4"/><circle cx="32" cy="12" r="4"/><circle cx="48" cy="15" r="4"/><path d="m5 29 11-6 16 4 16-4 11 6M16 23v16l-8 14m8-14 8 10m8-22v13l-7 15m7-15 8 11m8-28v16l-5 14m5-14 8 10"/></>,
  sun_flag: <><path d="M13 59V8m0 3c13-7 22 8 38 0v34c-16 8-25-8-38 0"/><circle cx="33" cy="27" r="7"/><path d="M33 16v-4m0 30v-4m11-11h4m-30 0h4m3-8-3-3m19 22 3 3m-3-22 3-3m-19 22-3 3"/></>,
  castle: <><path d="M9 56V26h12v30m22 0V26h12v30M8 26V15h5v5h4v-5h5v11m20 0V15h5v5h4v-5h5v11M21 32h22v24H21m8 0V45a3 3 0 0 1 6 0v11M7 56h50M25 32l7-16 7 16"/><path d="M15 34v6m34-6v6m-20-3h6"/></>,
  gift: <><path d="M13 28h38v28H13zM9 20h46v8H9zM32 20v36"/><path d="M32 20c-18 0-17-17-7-12 4 2 7 12 7 12Zm0 0c18 0 17-17 7-12-4 2-7 12-7 12Z"/></>,
};
export function GiftArt({ artKey, rarity }: { artKey: string; rarity: string }) {
  return <span className={`gift-art rarity-${rarity}`}><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[artKey] ?? paths['gift']}</svg></span>;
}