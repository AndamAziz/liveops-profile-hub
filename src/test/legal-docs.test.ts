import { afterEach, describe, expect, it } from "vitest";
import { LEGAL_CONTACT, legalDoc, type LegalKind } from "@/lib/legal-docs";
import { isPlayApp } from "@/lib/store-build";

const KINDS: LegalKind[] = ["privacy", "terms", "delete", "safety"];

describe("legal pages", () => {
  it("have the same sections and points in every language", () => {
    for (const kind of KINDS) {
      const [en, ...rest] = (["en", "ckb", "ar"] as const).map((l) => legalDoc(kind, l));
      for (const doc of rest) {
        expect(doc.short.length).toBe(en!.short.length);
        expect(doc.sections.length).toBe(en!.sections.length);
        doc.sections.forEach((s, i) => {
          expect(s.list?.length ?? 0).toBe(en!.sections[i]!.list?.length ?? 0);
          expect(s.text?.length ?? 0).toBe(en!.sections[i]!.text?.length ?? 0);
        });
        expect(JSON.stringify(doc)).toContain(LEGAL_CONTACT);
      }
    }
  });

  it("say what Google Play asks for", () => {
    const privacy = JSON.stringify(legalDoc("privacy", "en"));
    expect(privacy).toMatch(/do not sell/);
    expect(privacy).toMatch(/never uploaded/);
    const del = JSON.stringify(legalDoc("delete", "en"));
    expect(del).toMatch(/Delete account/);
    expect(del).toMatch(/What is kept/);
    const safety = JSON.stringify(legalDoc("safety", "en"));
    expect(safety).toMatch(/zero tolerance/);
    expect(safety).toMatch(/report/i);
  });

  it("say that pictures and comments are checked", () => {
    expect(JSON.stringify(legalDoc("privacy", "en"))).toMatch(
      /checked automatically on our own server/,
    );
    expect(JSON.stringify(legalDoc("terms", "en"))).toMatch(/refused before they are posted/);
  });

  it("set the music rules and say what happens to sounds", () => {
    const terms = JSON.stringify(legalDoc("terms", "en"));
    expect(terms).toMatch(/right to use/);
    expect(terms).toMatch(/sound of your public videos/);
    expect(JSON.stringify(legalDoc("delete", "en"))).toMatch(/sounds, with their files/);
  });
});

describe("Google Play build marker", () => {
  afterEach(() => document.documentElement.classList.remove("kt-play"));
  it("is off on the web and on when the Play app marks the page", () => {
    expect(isPlayApp()).toBe(false);
    document.documentElement.classList.add("kt-play");
    expect(isPlayApp()).toBe(true);
  });
});
