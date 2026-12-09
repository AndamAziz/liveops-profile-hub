import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Users, Radio, Search, RefreshCw, ArrowLeft, ArrowRight } from "lucide-react";
import { directoryQuery } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import { UserShell } from "./user-shell";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { LevelBadge } from "./level-badge";
import { ProfilePreview } from "./profile-preview";

export function CommunityHome() {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [feed, setFeed] = useState<"recommended" | "popular" | "following" | "pk">("recommended");
  const [person, setPerson] = useState<string | null>(null);
  const query = useSuspenseQuery(directoryQuery(search, feed, page));
  function submit(e: FormEvent) {
    e.preventDefault();
    setPage(0);
    setSearch(q);
  }
  return (
    <UserShell>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
        <h1 className="text-3xl font-semibold">Kurd Tik</h1>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("Try again")}
          title={t("Try again")}
          onClick={() => query.refetch()}
        >
          <RefreshCw />
        </Button>
      </div>
      <form onSubmit={submit} className="flex gap-2 mb-6">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={80}
          aria-label={t("Search")}
          placeholder={t("Search")}
        />
        <Button type="submit" size="icon" aria-label={t("Search")}>
          <Search />
        </Button>
      </form>
      <div className="flex gap-2 flex-wrap border-b border-border pb-4 mb-7">
        {(
          [
            ["recommended", "For you"],
            ["popular", "Popular"],
            ["following", "Following"],
            ["pk", "PK Battles"],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            variant={feed === key ? "default" : "ghost"}
            aria-pressed={feed === key}
            onClick={() => {
              setFeed(key);
              setPage(0);
            }}
          >
            {t(label)}
          </Button>
        ))}
      </div>
      <h2 className="text-lg font-medium mb-4">{t("Live rooms")}</h2>
      {query.data.rooms.length === 0 ? (
        <div className="empty-broadcast">
          <Radio size={36} />
          <p>{t("No broadcasts right now")}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {query.data.rooms.map((r) => (
            <article key={r.id} className="border border-border rounded-lg overflow-hidden bg-card">
              <Button
                asChild
                variant="ghost"
                className="w-full h-auto p-5 flex-col items-start whitespace-normal"
              >
                <Link to="/room/$roomId" params={{ roomId: r.id }}>
                  {r.avatar_url && (
                    <img src={r.avatar_url} alt="" className="w-full aspect-video object-cover" />
                  )}
                  <span className="flex items-center gap-2">
                    <Radio size={14} /> LIVE · {r.viewer_count}
                  </span>
                  <strong>{r.title}</strong>
                  <span className="flex items-center gap-2">
                    {r.display_name}
                    <LevelBadge level={r.level} userId={r.host_id} />
                  </span>
                </Link>
              </Button>
            </article>
          ))}
        </div>
      )}
      <section className="border-t border-border mt-8 pt-6">
        <h2 className="text-lg font-medium mb-4">{t("People")}</h2>
        {query.data.profiles.length === 0 && (
          <p className="text-muted-foreground">{t("No results")}</p>
        )}
        <div className="grid sm:grid-cols-2 gap-3">
          {query.data.profiles
            .filter((p) => p.id !== query.data.self.id)
            .map((p) => (
              <Button
                key={p.id}
                variant="outline"
                className="h-auto p-4 justify-start whitespace-normal"
                onClick={() => setPerson(p.id)}
              >
                <span className="user-avatar">
                  {p.avatar_url ? (
                    <img
                      src={p.avatar_url}
                      alt=""
                      className="w-full h-full object-cover rounded-md"
                    />
                  ) : (
                    <Users size={18} />
                  )}
                </span>
                <span className="min-w-0 text-start">
                  <span className="flex items-center gap-2 break-words">
                    {p.display_name || p.username}
                    <LevelBadge level={p.level} userId={p.id} />
                  </span>
                  <span className="text-xs text-muted-foreground" dir="ltr">
                    @{p.username}
                  </span>
                </span>
              </Button>
            ))}
        </div>
      </section>
      <div className="flex justify-end gap-2 mt-5">
        <Button
          variant="ghost"
          size="icon"
          title={t("Previous")}
          aria-label={t("Previous")}
          disabled={page === 0}
          onClick={() => setPage(page - 1)}
        >
          <ArrowLeft />
        </Button>
        <span className="py-2">{page + 1}</span>
        <Button
          variant="ghost"
          size="icon"
          title={t("Next")}
          aria-label={t("Next")}
          disabled={query.data.profiles.length < 25 && query.data.rooms.length < 25}
          onClick={() => setPage(page + 1)}
        >
          <ArrowRight />
        </Button>
      </div>
      <ProfilePreview id={person} onClose={() => setPerson(null)} />
    </UserShell>
  );
}
