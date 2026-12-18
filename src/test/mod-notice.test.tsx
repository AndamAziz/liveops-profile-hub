import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ModChatLine, ModNoticeBar } from "@/components/kt/mod-notice";
import { modSignal } from "@/lib/live-signals";
import {
  MOD_KINDS,
  MOD_TEXT,
  appNotice,
  controlNotice,
  modNotice,
  modParts,
  modTone,
  queueModNotice,
  seatNotice,
} from "@/lib/mod-notice";
import { liveEventNames } from "@/lib/phase3-schemas";

const at = "2026-12-18T10:00:00.000Z";
const payload = {
  kind: "seat_kick",
  staff: false,
  actorId: "a1",
  actorName: "Saman",
  actorAvatar: null,
  targetId: "t1",
  targetName: "Snow",
  targetAvatar: null,
  minutes: null,
};

describe("moderation notices", () => {
  it("has a sentence for every kind and listens for the event", () => {
    for (const k of MOD_KINDS) expect(MOD_TEXT[k]).toContain("{a}");
    expect(liveEventNames).toContain("mod_action");
  });

  it("maps room, seat and admin actions to notices", () => {
    expect(controlNotice("mute", true)).toBe("chat_mute");
    expect(controlNotice("block", true)).toBe("block");
    expect(controlNotice("hide_message", true)).toBe("comment_hidden");
    expect(controlNotice("moderator_add", true)).toBe("admin_add");
    expect(controlNotice("comments", false)).toBe("comments_off");
    expect(controlNotice("comments", true)).toBe("comments_on");
    expect(controlNotice("pin_message", true)).toBeNull();
    expect(seatNotice("kick")).toBe("seat_kick");
    expect(seatNotice("mute")).toBe("mic_mute");
    expect(seatNotice("approve")).toBeNull();
    expect(appNotice("ban")).toBe("app_ban");
    expect(appNotice("warn")).toBeNull();
  });

  it("colours removals red, mutes amber, undos green and the team blue", () => {
    expect(modTone("block", false)).toBe("red");
    expect(modTone("seat_kick", false)).toBe("red");
    expect(modTone("chat_mute", false)).toBe("amber");
    expect(modTone("unblock", false)).toBe("green");
    expect(modTone("block", true)).toBe("staff");
  });

  it("keeps the names in the language's own order", () => {
    expect(modParts("{t}ی {a} · {m}", 10)).toEqual([
      { who: "t" },
      { text: "ی " },
      { who: "a" },
      { text: " · 10" },
    ]);
  });

  it("reads the event and the signal", () => {
    const n = modNotice("5", payload, at);
    expect(n?.kind).toBe("seat_kick");
    expect(n?.targetName).toBe("Snow");
    expect(n?.at).toBe(Date.parse(at));
    expect(modNotice("6", { kind: "nope" }, at)).toBeNull();
    const s = modSignal({ ...payload, liveEventId: 9, createdAt: at, serverTime: at });
    expect(s?.id).toBe(9);
    expect(s?.event_type).toBe("mod_action");
  });

  it("queues each notice once and at most five", () => {
    const n = modNotice("1", payload, at)!;
    let q = queueModNotice([], n);
    q = queueModNotice(q, n);
    expect(q).toHaveLength(1);
    for (let i = 2; i < 10; i++) q = queueModNotice(q, { ...n, id: String(i) });
    expect(q).toHaveLength(5);
    expect(q[0]?.id).toBe("5");
  });

  it("shows who did it to whom, and hides the admin's own name", () => {
    const n = modNotice("1", payload, at)!;
    const { container, unmount } = render(<ModNoticeBar notice={n} />);
    expect(container.querySelector(".kt-mod-notice.is-red")).toBeTruthy();
    expect(container.textContent).toContain("Saman");
    expect(container.textContent).toContain("off the mic");
    expect(container.textContent).toContain("Snow");
    unmount();
    const staff = modNotice("2", { ...payload, kind: "app_ban", staff: true, actorName: "" }, at)!;
    const line = render(<ModChatLine notice={staff} />);
    expect(line.container.querySelector(".is-staff")).toBeTruthy();
    expect(line.container.textContent).toContain("Kurd Tik admin");
    expect(line.container.textContent).toContain("banned");
  });
});
