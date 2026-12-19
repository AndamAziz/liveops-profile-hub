import { describe, expect, it } from "vitest";
import { adminCommunitySchema } from "@/lib/community-schemas";
import { adminFounderSchema } from "@/lib/founders";
import { pushMessage } from "@/lib/push-text";

describe("founders are the owner's choice", () => {
  it("accepts adding or removing a founder by username only", () => {
    expect(adminCommunitySchema.safeParse({ op: "founders" }).success).toBe(true);
    expect(
      adminCommunitySchema.safeParse({ op: "founder_set", username: "@kurdtik", on: true }).success,
    ).toBe(true);
    expect(
      adminCommunitySchema.safeParse({ op: "founder_set", username: "a b", on: true }).success,
    ).toBe(false);
    expect(adminFounderSchema.parse({ id: "1", username: "kurdtik" }).avatar_url).toBeNull();
  });

  it("no longer promises the badge in the reset notices (only founders' 10,000 coins)", () => {
    for (const lang of ["en", "ckb", "ar"] as const)
      for (const kind of ["coin_reset_soon", "coin_reset_done"]) {
        const m = pushMessage(
          {
            id: "n",
            kind,
            title: "",
            body: "+10,000 coins · balance 10,000",
            actor_id: null,
            actor_name: null,
          },
          lang,
        );
        expect(JSON.stringify(m)).not.toMatch(/badge|نیشانە|شارة/i);
      }
  });
});
