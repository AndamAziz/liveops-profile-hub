import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

vi.mock("@/lib/videos.functions", () => ({ videos: vi.fn() }));

import { videos } from "@/lib/videos.functions";
import { SoundPicker } from "@/components/kt/sound-picker";
import { SoundPill, SoundVolumes } from "@/components/kt/sound-volumes";
import type { SoundChoice, SoundItem } from "@/lib/sounds-schemas";

const song: SoundItem = {
  id: "8f2a7c1e-3b4d-4e5f-9a6b-7c8d9e0f1a2b",
  kind: "song",
  title: "Ey Reqîb",
  artist: "Kurdish choir",
  owner: null,
  audio_url: "https://example.test/song.m4a",
  cover_url: null,
  source_video_id: null,
  duration: 75,
  uses: 1200,
  saved: false,
};
const original: SoundItem = {
  ...song,
  id: "1b2c3d4e-5f60-4718-8a9b-0c1d2e3f4a5b",
  kind: "original",
  title: "",
  artist: "",
  owner: {
    id: "2b2c3d4e-5f60-4718-8a9b-0c1d2e3f4a5b",
    name: "",
    username: "saman",
    avatar_url: null,
  },
  duration: 12,
  uses: 0,
};

const calls: { op: string; tab?: string; save?: boolean }[] = [];

beforeEach(() => {
  calls.length = 0;
  (videos as unknown as Mock).mockImplementation(
    async ({ data }: { data: { op: string; tab?: string; save?: boolean } }) => {
      calls.push(data);
      if (data.op === "sounds")
        return { sounds: data.tab === "saved" ? [] : [song, original], hasMore: false };
      if (data.op === "sound_save") return { saved: data.save };
      throw new Error("unexpected");
    },
  );
  window.HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  window.HTMLMediaElement.prototype.pause = vi.fn();
});

function Picker({ onPick }: { onPick: (c: SoundChoice) => void }) {
  const [value, setValue] = useState<SoundChoice | null>(null);
  return (
    <SoundPicker
      selfId="u1"
      value={value}
      clipSeconds={15}
      onChange={(c) => {
        setValue(c);
        onPick(c);
      }}
    />
  );
}

function renderPicker() {
  const onPick = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Picker onPick={onPick} />
    </QueryClientProvider>,
  );
  return onPick;
}

describe("Sound picker", () => {
  it("lists sounds with their creator, uses and length, For you first", async () => {
    renderPicker();
    expect(await screen.findByText("Ey Reqîb")).toBeTruthy();
    expect(screen.getByText("Kurdish choir · 1.2K videos · 1:15")).toBeTruthy();
    // A post's sound is named after its creator (the username when the name is empty).
    expect(screen.getByText("Original sound · saman")).toBeTruthy();
    expect(calls[0]).toMatchObject({ op: "sounds", tab: "for_you" });
    expect(screen.getByRole("tab", { name: "For you" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Add a song from your phone")).toBeTruthy();
  });

  it("chooses and plays a sound on tap, then offers where it starts and Save", async () => {
    const onPick = renderPicker();
    fireEvent.click(await screen.findByText("Ey Reqîb"));
    expect(onPick).toHaveBeenCalledWith({ sound: song, startMs: 0 });
    expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Choose where it starts" }));
    const slider = screen.getByRole("slider");
    // A 75s song under a 15s clip may start at most at 1:00.
    expect(slider.getAttribute("max")).toBe("60");
    fireEvent.change(slider, { target: { value: "30" } });
    expect(onPick).toHaveBeenLastCalledWith({ sound: song, startMs: 30_000 });
    expect(screen.getByText(/Starts at/).textContent).toContain("0:30");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
    });
    expect(calls.some((c) => c.op === "sound_save" && c.save === true)).toBe(true);
    expect(screen.getByRole("button", { name: "Saved" })).toBeTruthy();
  });

  it("shows a quiet note on an empty tab", async () => {
    renderPicker();
    await screen.findByText("Ey Reqîb");
    fireEvent.click(screen.getByRole("tab", { name: "Saved" }));
    expect(await screen.findByText("Sounds you save show here")).toBeTruthy();
  });
});

describe("Sound pill and volumes", () => {
  it("shows Add sound, or the chosen sound with a way to take it off", () => {
    const onOpen = vi.fn();
    const onClear = vi.fn();
    const { rerender } = render(<SoundPill choice={null} onOpen={onOpen} onClear={onClear} />);
    fireEvent.click(screen.getByText("Add sound"));
    expect(onOpen).toHaveBeenCalled();
    rerender(<SoundPill choice={{ sound: song, startMs: 0 }} onOpen={onOpen} onClear={onClear} />);
    expect(screen.getByText("Ey Reqîb")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remove sound" }));
    expect(onClear).toHaveBeenCalled();
  });

  it("sets both volumes from 0 to 200%", () => {
    const onChange = vi.fn();
    render(<SoundVolumes value={{ original: 0.5, added: 1 }} onChange={onChange} showOriginal />);
    expect(screen.getByText("50%")).toBeTruthy();
    const [orig, added] = screen.getAllByRole("slider");
    expect(added!.getAttribute("max")).toBe("200");
    fireEvent.change(orig!, { target: { value: "0" } });
    expect(onChange).toHaveBeenCalledWith({ original: 0, added: 1 });
  });
});
