import { describe, expect, it } from "vitest";
import { communityRequestSchema, adminCommunitySchema } from "@/lib/community-schemas";
import { cleanUsername, resellerDashboardSchema, resellerError } from "@/lib/reseller";

describe("reseller usernames", () => {
  it("cleans what people paste", () => {
    expect(cleanUsername("@KurdTik")).toBe("kurdtik");
    expect(cleanUsername("  ali_99 ")).toBe("ali_99");
    expect(cleanUsername("https://tik.andam.uk/@sara_k?x=1")).toBe("sara_k");
    expect(cleanUsername("@@ab")).toBe("");
    expect(cleanUsername("two words")).toBe("");
    expect(cleanUsername("")).toBe("");
  });
});

describe("reseller ops", () => {
  const key = "4d1c1d8e-8d2e-4c2a-9a4b-2f8e6b2a1c11";
  it("accepts a sale and refuses bad amounts", () => {
    expect(
      communityRequestSchema.safeParse({ op: "reseller_send", username: "@ali", amount: 500, key })
        .success,
    ).toBe(true);
    for (const amount of [0, -5, 1.5, 100_000_001])
      expect(
        communityRequestSchema.safeParse({ op: "reseller_send", username: "ali", amount, key })
          .success,
      ).toBe(false);
    expect(
      communityRequestSchema.safeParse({ op: "reseller_send", username: "a b", amount: 5, key })
        .success,
    ).toBe(false);
  });
  it("keeps admin reseller changes to admins' schema", () => {
    expect(
      adminCommunitySchema.safeParse({ op: "reseller_set", username: "kurdtik", active: true })
        .success,
    ).toBe(true);
    expect(communityRequestSchema.safeParse({ op: "reseller_set", username: "x" }).success).toBe(
      false,
    );
  });
  it("reads the dashboard and maps errors", () => {
    const d = resellerDashboardSchema.parse({
      balance: 5,
      unlimited: false,
      today: { count: 1, coins: 5, customers: 1 },
      total: { count: 1, coins: 5, customers: 1 },
      recent: [
        {
          id: "1",
          amount: 5,
          note: "",
          created_at: "2026-12-14T08:00:00Z",
          customer: {
            id: "c",
            username: "ali",
            name: "Ali",
            avatar_url: null,
            verified: false,
            level: 3,
          },
        },
      ],
    });
    expect(d.recent[0]!.customer.username).toBe("ali");
    expect(resellerError("Not enough coins")).toBe("You don't have enough coins.");
    expect(resellerError("User not found")).toBe("No account with that username.");
  });
});
