import { beforeEach, describe, expect, it, vi } from "vitest";

const upload = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload,
        getPublicUrl: (path: string) => ({
          data: {
            publicUrl: `https://x.supabase.co/storage/v1/object/public/profile-avatars/${path}`,
          },
        }),
      }),
    },
  },
}));
const shrinkPhoto = vi.fn();
vi.mock("@/lib/live-background", async () => {
  class BackgroundError extends Error {}
  return { BackgroundError, shrinkPhoto: (...a: unknown[]) => shrinkPhoto(...a) };
});

import { avatarErrorKey, uploadAvatar } from "@/lib/avatar-upload";
import { BackgroundError } from "@/lib/live-background";

describe("uploadAvatar", () => {
  beforeEach(() => {
    upload.mockReset();
    shrinkPhoto.mockReset();
  });

  it("shrinks a big phone photo first and uploads it into the person's own folder", async () => {
    const big = new File([new Uint8Array(6 * 1024 * 1024)], "IMG_0001.HEIC", {
      type: "image/heic",
    });
    shrinkPhoto.mockResolvedValue(new Blob([new Uint8Array(90_000)], { type: "image/webp" }));
    upload.mockResolvedValue({ error: null });
    const url = await uploadAvatar("user-1", big);
    expect(shrinkPhoto).toHaveBeenCalledWith(big, 720);
    const [path, blob, opts] = upload.mock.calls[0]!;
    expect(path).toMatch(/^user-1\/[0-9a-f-]+\.webp$/);
    expect((blob as Blob).size).toBe(90_000);
    expect(opts.contentType).toBe("image/webp");
    expect(url).toContain(`/profile-avatars/${path}`);
  });

  it("tries once more when the upload fails, then explains the failure", async () => {
    shrinkPhoto.mockResolvedValue(new Blob(["x"], { type: "image/jpeg" }));
    upload
      .mockResolvedValueOnce({ error: new Error("net") })
      .mockResolvedValueOnce({ error: null });
    await expect(uploadAvatar("u", new File(["x"], "a.jpg"))).resolves.toMatch(/\.jpg$/);
    upload.mockResolvedValue({ error: new Error("net") });
    const e = await uploadAvatar("u", new File(["x"], "a.jpg")).catch((x) => x);
    expect(avatarErrorKey(e)).toBe("Upload failed. Check your connection and try again.");
  });

  it("passes on the reason for a picture that cannot be read", async () => {
    shrinkPhoto.mockRejectedValue(
      new BackgroundError("This picture type is not supported. Choose a JPG or PNG photo."),
    );
    const e = await uploadAvatar("u", new File(["x"], "a.xyz")).catch((x) => x);
    expect(avatarErrorKey(e)).toMatch(/not supported/);
    expect(upload).not.toHaveBeenCalled();
    expect(avatarErrorKey(new Error("boom"))).toBe("Try again");
  });
});
