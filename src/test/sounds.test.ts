import { describe, expect, it } from "vitest";
import {
  audioContentType,
  audioExtension,
  audioUploadPath,
  maxSoundStart,
  slidesLength,
  soundName,
  soundTime,
  titleFromFile,
} from "@/lib/sounds-schemas";
import { listArgs, listLinkSearch, startIndex, videoListSearch } from "@/lib/video-list";
import { fitRect } from "@/lib/photo-frame";

const ID = "8f2a7c1e-3b4d-4e5f-9a6b-7c8d9e0f1a2b";

describe("sound words", () => {
  it("names a song by its title and a post's sound by its creator", () => {
    expect(soundName({ kind: "song", title: " Ey Reqîb " }, "Original sound")).toBe("Ey Reqîb");
    expect(soundName({ kind: "original", title: "", owner_name: "Saman" }, "Original sound")).toBe(
      "Original sound · Saman",
    );
    expect(
      soundName(
        { kind: "original", title: "", owner: { name: "", username: "saman" } },
        "Original sound",
      ),
    ).toBe("Original sound · saman");
    expect(soundName({ kind: "upload", title: "" }, "Original sound")).toBe("Original sound");
  });

  it("writes lengths as 0:43", () => {
    expect(soundTime(43)).toBe("0:43");
    expect(soundTime(125.4)).toBe("2:05");
    expect(soundTime(null)).toBe("");
    expect(soundTime(-1)).toBe("");
  });

  it("names a phone song from its file", () => {
    expect(titleFromFile("02 - Ey Reqîb.mp3")).toBe("Ey Reqîb");
    expect(titleFromFile("my_new__song.m4a")).toBe("my new song");
  });
});

describe("songs from a phone", () => {
  it("are uploaded with a type the storage accepts", () => {
    expect(audioContentType("a.mp3", "")).toBe("audio/mpeg");
    expect(audioContentType("a.m4a", "audio/x-m4a")).toBe("audio/x-m4a");
    expect(audioContentType("voice.amr", "application/octet-stream")).toBe("audio/amr");
    expect(audioContentType("a.ogg", "audio/ogg; codecs=opus")).toBe("audio/ogg");
    expect(audioContentType("song", "")).toBe("audio/mpeg");
  });

  it("keep a known extension", () => {
    expect(audioExtension("a.MP3", "")).toBe("mp3");
    expect(audioExtension("blob", "audio/x-m4a")).toBe("m4a");
    expect(audioExtension("blob", "audio/ogg; codecs=opus")).toBe("ogg");
    expect(audioExtension("blob", "")).toBe("mp3");
  });

  it("may only come from the person's own folder", () => {
    expect(audioUploadPath.safeParse(`${ID}/sound-src-1.mp3`).success).toBe(true);
    expect(audioUploadPath.safeParse(`../${ID}/a.mp3`).success).toBe(false);
    expect(audioUploadPath.safeParse(`${ID}/a.exe`).success).toBe(false);
    expect(audioUploadPath.safeParse(`${ID}/x/a.mp3`).success).toBe(false);
  });
});

describe("sound timing", () => {
  it("knows how long a photo post lasts", () => {
    expect(slidesLength(1)).toBe(10);
    expect(slidesLength(1, 15)).toBe(15);
    expect(slidesLength(3)).toBe(8.6);
    expect(slidesLength(12)).toBe(32.9);
  });

  it("lets a sound start only where the clip still hears it", () => {
    expect(maxSoundStart(60, 15)).toBe(45);
    expect(maxSoundStart(10, 15)).toBe(0);
    expect(maxSoundStart(null, 15)).toBe(0);
    expect(maxSoundStart(60, 0.2)).toBe(59);
  });
});

describe("a grid's video list", () => {
  it("asks for exactly the grid's own feed", () => {
    expect(listArgs({ list: "user", target: ID })).toEqual({ mode: "user", target: ID });
    expect(listArgs({ list: "sound", target: ID })).toEqual({ mode: "sound", target: ID });
    expect(listArgs({ list: "user" })).toBeNull();
    expect(listArgs({ list: "hashtag", tag: "kurd" })).toEqual({ mode: "hashtag", tag: "kurd" });
    expect(listArgs({ list: "search" })).toBeNull();
    expect(listArgs({ list: "trending" })).toEqual({ mode: "trending" });
    expect(listArgs(undefined)).toBeNull();
  });

  it("puts only the needed parts in the link", () => {
    expect(listLinkSearch(undefined)).toEqual({});
    expect(listLinkSearch({ list: "user" })).toEqual({});
    expect(listLinkSearch({ list: "liked" })).toEqual({ list: "liked" });
    expect(listLinkSearch({ list: "search", q: "dance" })).toEqual({ list: "search", q: "dance" });
  });

  it("drops anything odd in the address", () => {
    expect(videoListSearch.parse({ list: "nope", target: "x" })).toEqual({
      list: undefined,
      target: undefined,
    });
    expect(startIndex(["a", "b"], "b")).toBe(1);
    expect(startIndex(["a"], undefined)).toBe(-1);
  });
});

describe("photo frames", () => {
  it("show the whole photo in the middle over a covering copy", () => {
    expect(fitRect(1080, 1080, "contain")).toEqual({ x: 0, y: 280, w: 720, h: 720 });
    expect(fitRect(1080, 1080, "cover")).toEqual({ x: -280, y: 0, w: 1280, h: 1280 });
    expect(fitRect(1080, 1920, "contain")).toEqual({ x: 0, y: 0, w: 720, h: 1280 });
  });
});
