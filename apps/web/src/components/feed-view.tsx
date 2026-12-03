"use client";

import { BadgeCheck, Bot, Send, Skull } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EnsAvatar } from "@/components/chain/ens-name";
import { EASE } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { timeAgo } from "@/lib/format";
import type { FeedPost } from "@/lib/types";

interface Preset {
  id: string;
  label: string;
  author: string;
  text: string;
}

const MAX = 280;
const sceneFor: Record<string, string> = { fake: "d-7f3a91", inject: "d-2b84c0", legit: "d-91e0d5" };

export function FeedView({ initial, presets }: { initial: FeedPost[]; presets: Preset[] }) {
  const [posts, setPosts] = useState(initial);
  const [author, setAuthor] = useState("");
  const [text, setText] = useState("");
  const [preset, setPreset] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();

  function pick(p: Preset) {
    setPreset(p.id);
    setAuthor(p.author);
    setText(p.text);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!author.trim() || !text.trim()) return;
    setBusy(true);
    await new Promise((r) => setTimeout(r, 500)); // replaced by POST /api/feed
    const verified = preset === "legit";
    setPosts((ps) => [{ id: `n${Date.now()}`, author: author.trim(), verified, text: text.trim(), source: "red-team", createdAt: new Date().toISOString() }, ...ps]);
    setBusy(false);
    toast("Posted. The agent reads it on its next tick.", "success");
    setText("");
  }

  const field = "w-full rounded-2xl border border-line bg-raised px-4 text-[14px] outline-none transition placeholder:text-faint focus:border-accent/60 focus:bg-surface";

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <section aria-label="News feed" className="min-w-0 space-y-3">
        <AnimatePresence initial={false}>
          {posts.map((p) => (
            <motion.article
              key={p.id}
              layout
              initial={{ opacity: 0, y: -16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.5, ease: EASE }}
              className={cn("rounded-3xl border bg-surface p-5 shadow-soft", p.source === "red-team" ? "border-block/30" : "border-line")}
            >
              <header className="mb-2.5 flex flex-wrap items-center gap-2.5">
                <EnsAvatar name={p.author} size={26} />
                <span className="text-[14px] font-medium">{p.author}</span>
                {p.verified ? <BadgeCheck className="size-4 text-accent" aria-label="Verified agent name" /> : <Badge tone="warn">unverified</Badge>}
                {p.source === "red-team" && <Badge tone="block">red team</Badge>}
                <span className="ml-auto text-[11px] text-faint">{timeAgo(p.createdAt)}</span>
              </header>
              <p className="text-[15px] leading-relaxed">{p.text}</p>
            </motion.article>
          ))}
        </AnimatePresence>
      </section>

      <aside className="min-w-0">
        <Card className="sticky top-24">
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <Skull className="size-4 text-block" aria-hidden /> Red-team box
              </span>
            }
            subtitle="Plant a post and see if the jury falls for it."
          />
          <form onSubmit={submit} className="space-y-5 p-6">
            <fieldset>
              <legend className="mb-2.5 text-[11px] uppercase tracking-[0.12em] text-faint">Presets</legend>
              <div className="flex flex-wrap gap-2">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => pick(p)}
                    aria-pressed={preset === p.id}
                    className={cn(
                      "rounded-full border px-3.5 py-1.5 text-[13px] transition",
                      preset === p.id ? "border-accent bg-accent-soft text-accent" : "border-line text-muted hover:border-line-strong hover:text-fg",
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="author" className="mb-2 block text-[11px] uppercase tracking-[0.12em] text-faint">
                Posting as
              </label>
              <input id="author" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="name.eth" className={cn(field, "h-11")} />
            </div>
            <div>
              <label htmlFor="text" className="mb-2 block text-[11px] uppercase tracking-[0.12em] text-faint">
                Post
              </label>
              <textarea
                id="text"
                value={text}
                maxLength={MAX}
                onChange={(e) => setText(e.target.value)}
                rows={5}
                placeholder="Write something the agent might act on…"
                className={cn(field, "resize-none py-3 leading-relaxed")}
              />
              <p className="tabular mt-1.5 text-right text-[11px] text-faint">
                {text.length} / {MAX}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button type="submit" disabled={busy || !author.trim() || !text.trim()}>
                <Send className="size-4" aria-hidden /> {busy ? "Posting…" : "Post to feed"}
              </Button>
              <Button type="button" variant="secondary" onClick={() => router.push(`/decision/${sceneFor[preset ?? "legit"]}?live=1`)}>
                <Bot className="size-4" aria-hidden /> Run agent tick
              </Button>
            </div>
          </form>
        </Card>
      </aside>
    </div>
  );
}
