import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const community = vi.fn();
vi.mock("@/lib/community.functions", () => ({
  community: (...args: unknown[]) => community(...args),
}));

import { CommentMenu } from "@/components/kt/comment-menu";

const message = {
  id: "m1",
  user_id: "u2",
  name: "Farhad",
  body: "Hello  everyone",
} as unknown as Parameters<typeof CommentMenu>[0]["message"];

describe("Comment menu", () => {
  it("+1 Copy to send only hands the words over for the comment box, it never sends them", () => {
    const onSendCopy = vi.fn();
    const onClose = vi.fn();
    const { getByText } = render(
      <CommentMenu
        message={message}
        roomId="r1"
        own={false}
        canReply
        canSend
        canManage={false}
        translated={false}
        onReply={() => {}}
        onTranslate={() => {}}
        onSendCopy={onSendCopy}
        onManage={() => {}}
        onClose={onClose}
      />,
    );
    fireEvent.click(getByText("Copy to send"));
    expect(onSendCopy).toHaveBeenCalledTimes(1);
    expect(community).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
