import { useState, type FormEvent } from "react";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Pencil, Eye, EyeOff, Coins, Check, Save, LoaderCircle } from "lucide-react";
import { giftsQuery } from "@/lib/admin-queries";
import { saveGift, setGiftVisibility } from "@/lib/admin-data.functions";
import { artworkKeys, giftEditSchema, rarities, type ListInput } from "@/lib/phase2-schemas";
import type { z } from "zod";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { GiftArt } from "./gift-art";
import { AdminHeading, ListToolbar, Pagination } from "./admin-list";

type GiftValues = z.infer<typeof giftEditSchema>;
const blank: GiftValues = {
  name: "",
  coin_cost: 1,
  rarity: "common",
  art_key: "gift",
  animation_type: "small",
  active: true,
};
const artworkLabels: Record<string, string> = {
  gift: "Gift box",
  rose: "Rose petal",
  daf: "Daf drum",
  fire: "Newroz fire",
  pomegranate: "Pomegranate",
  eagle: "Mountain eagle",
  dress: "Kurdish dress",
  dance: "Govend dance",
  sun_flag: "Kurdistan sun flag",
  castle: "Erbil Citadel",
  nergiz: "Nêrgiz flower",
  tea: "Kurdish tea",
  mota: "Mota ice cream",
  kew: "Kew partridge",
  waterfall: "Gelî Elî Beg waterfall",
  halgurd: "Halgurd mountain",
  lalish: "Lalish",
  peshmerga: "Peshmerga",
  klaw: "Klaw & jamana",
  tembur: "Tembûr",
  newroz: "Newroz mountain fire",
};
export function GiftsPage({
  input,
  onSearch,
}: {
  input: ListInput;
  onSearch: (input: ListInput) => void;
}) {
  const { data } = useSuspenseQuery(giftsQuery(input));
  const queryClient = useQueryClient();
  const save = useServerFn(saveGift);
  const visibility = useServerFn(setGiftVisibility);
  const [editor, setEditor] = useState<GiftValues | null>(null);
  const [busy, setBusy] = useState(false);
  const [changing, setChanging] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = giftEditSchema.safeParse(editor);
    if (!parsed.success) {
      setError("Enter a name and a whole coin price between 1 and 1,000,000.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await save({ data: parsed.data });
      await queryClient.invalidateQueries({ queryKey: ["admin-gifts"] });
      setEditor(null);
      setNotice("Gift saved.");
    } catch {
      setError("Unable to save this gift. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function toggle(id: string, active: boolean) {
    setChanging(id);
    setError("");
    setNotice("");
    try {
      await visibility({ data: { id, active } });
      await queryClient.invalidateQueries({ queryKey: ["admin-gifts"] });
      setNotice(active ? "Gift is visible." : "Gift hidden from the catalog.");
    } catch {
      setError("Unable to change visibility. Please try again.");
    } finally {
      setChanging(null);
    }
  }
  return (
    <main className="workspace operational-workspace">
      <AdminHeading
        title="Gift catalog"
        subtitle="A little culture. A meaningful connection."
        action={
          <Button
            onClick={() => {
              setEditor({ ...blank });
              setError("");
              setNotice("");
            }}
          >
            <Plus size={16} />
            Add gift
          </Button>
        }
      />
      <ListToolbar input={input} onSearch={onSearch} count={data.count} label="gifts" />
      {error && !editor && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="form-notice" role="status">
          <Check size={14} />
          {notice}
        </p>
      )}
      <div className="gift-grid">
        {data.rows.map((gift) => (
          <article className={`gift-card ${gift.active ? "" : "gift-hidden"}`} key={gift.id}>
            <div className="gift-card-top">
              <span className={`rarity-label rarity-${gift.rarity}`}>{gift.rarity}</span>
              <span className={`visibility-label ${gift.active ? "is-visible" : ""}`}>
                {gift.active ? "Visible" : "Hidden"}
              </span>
            </div>
            <GiftArt artKey={gift.art_key} rarity={gift.rarity} />
            <div className="gift-card-bottom">
              <div>
                <h2>{gift.name}</h2>
                <span className="coin-price">
                  <Coins size={14} />
                  {gift.coin_cost.toLocaleString()} <span>coins</span>
                </span>
              </div>
              <div className="gift-actions">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${gift.name}`}
                  title="Edit gift"
                  onClick={() => {
                    setEditor({
                      id: gift.id,
                      name: gift.name,
                      coin_cost: gift.coin_cost,
                      rarity: gift.rarity as GiftValues["rarity"],
                      art_key: gift.art_key as GiftValues["art_key"],
                      animation_type: gift.animation_type as GiftValues["animation_type"],
                      active: gift.active,
                    });
                    setError("");
                  }}
                >
                  <Pencil size={15} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${gift.active ? "Hide" : "Show"} ${gift.name}`}
                  title={gift.active ? "Hide gift" : "Show gift"}
                  disabled={changing !== null}
                  onClick={() => toggle(gift.id, !gift.active)}
                >
                  {changing === gift.id ? (
                    <LoaderCircle className="spinner" />
                  ) : gift.active ? (
                    <Eye size={15} />
                  ) : (
                    <EyeOff size={15} />
                  )}
                </Button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {data.rows.length === 0 && <div className="no-results">No gifts found.</div>}
      <Pagination input={input} count={data.count} onChange={onSearch} />
      <Dialog
        open={editor !== null}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setEditor(null);
            setError("");
          }
        }}
      >
        <DialogContent className="gift-editor">
          <DialogHeader>
            <DialogTitle>{editor?.id ? "Edit gift" : "Add gift"}</DialogTitle>
            <DialogDescription>Kurd Tik gift catalog</DialogDescription>
          </DialogHeader>
          {editor && (
            <form onSubmit={submit}>
              <div className="editor-preview">
                <GiftArt artKey={editor.art_key} rarity={editor.rarity} />
              </div>
              <label htmlFor="gift-name">Gift name</label>
              <input
                className="editor-input"
                id="gift-name"
                maxLength={80}
                value={editor.name}
                required
                onChange={(e) => setEditor({ ...editor, name: e.target.value })}
              />
              <div className="editor-pair">
                <div>
                  <label htmlFor="gift-price">Coin price</label>
                  <input
                    className="editor-input"
                    id="gift-price"
                    type="number"
                    min={1}
                    max={1000000}
                    step={1}
                    value={editor.coin_cost}
                    onChange={(e) => setEditor({ ...editor, coin_cost: Number(e.target.value) })}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="gift-rarity">Rarity</label>
                  <Select
                    value={editor.rarity}
                    onValueChange={(value) => {
                      const rarity = rarities.find((r) => r === value);
                      if (rarity) setEditor({ ...editor, rarity });
                    }}
                  >
                    <SelectTrigger id="gift-rarity">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {rarities.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r[0]?.toUpperCase()}
                          {r.slice(1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <label htmlFor="gift-artwork">Artwork</label>
              <Select
                value={editor.art_key}
                onValueChange={(value) => {
                  const art_key = artworkKeys.find((k) => k === value);
                  if (art_key) setEditor({ ...editor, art_key });
                }}
              >
                <SelectTrigger id="gift-artwork">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {artworkKeys.map((k) => (
                    <SelectItem key={k} value={k}>
                      {artworkLabels[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <label htmlFor="gift-animation">Animation</label>
              <Select
                value={editor.animation_type}
                onValueChange={(value) => {
                  const animation_type = (["small", "medium", "fullscreen"] as const).find(
                    (a) => a === value,
                  );
                  if (animation_type) setEditor({ ...editor, animation_type });
                }}
              >
                <SelectTrigger id="gift-animation">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["small", "medium", "fullscreen"].map((a) => (
                    <SelectItem key={a} value={a}>
                      {a}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <label className="editor-checkbox">
                <input
                  type="checkbox"
                  checked={editor.active}
                  onChange={(e) => setEditor({ ...editor, active: e.target.checked })}
                />
                Visible in catalog
              </label>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <div className="editor-footer">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setEditor(null);
                    setError("");
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? <LoaderCircle className="spinner" /> : <Save size={15} />}Save gift
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
