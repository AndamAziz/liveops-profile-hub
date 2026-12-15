import { describe, expect, it } from "vitest";
import { coinsPolicy } from "@/lib/coins-policy";

describe("Coins & Gifts Policy", () => {
  const docs = (["en", "ckb", "ar"] as const).map((l) => coinsPolicy(l));

  it("has the same sections and points in every language", () => {
    const [en, ...rest] = docs;
    for (const doc of rest) {
      expect(doc.short.length).toBe(en!.short.length);
      expect(doc.sections.length).toBe(en!.sections.length);
      doc.sections.forEach((s, i) => {
        expect(s.list?.length ?? 0).toBe(en!.sections[i]!.list?.length ?? 0);
        expect(s.text?.length ?? 0).toBe(en!.sections[i]!.text?.length ?? 0);
      });
    }
  });

  it("states the rules the app really follows", () => {
    const en = JSON.stringify(docs[0]);
    expect(en).toContain("18");
    expect(en).toMatch(/Bought coins cannot be turned back into money/);
    expect(en).toMatch(/only coins you receive as gifts can be cashed out/);
    expect(en).toMatch(/checks your ID/);
    expect(en).toMatch(/coins come back to your wallet/);
    expect(en).toMatch(/approved reseller/);
    expect(en).toMatch(/minus the app's share/);
    expect(en).toMatch(/not refundable/);
  });
});
