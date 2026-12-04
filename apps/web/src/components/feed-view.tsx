"use client";

import { Bot, Send } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EASE } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelHead } from "@/components/ui/panel";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { timeAgo } from "@/lib/format";
import type { FeedPost } from "@/lib/types";

import { runAgent } from "@/lib/run-agent";
import type { FeedPreset } from "@/lib/feed-presets";

type Preset = FeedPreset;

const MAX = 280;

export function FeedView({ initial, presets }: { initial: FeedPost[]; presets: Preset[] }) {
  const [posts, setPosts] = useState(initial);
  const [author, setAuthor] = useState("");
  const [text, setText] = useState("");
  const [preset, setPreset] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [lastPost, setLastPost] = useState<string | null>(null);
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
    try {
      const res = await fetch("/api/feed", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ author: author.trim(), text: text.trim(), preset: preset ?? undefined }) });
      const data = (await res.json()) as { id?: string; issues?: { message: string }[] };
      if (!res.ok || !data.id) return toast(data.issues?.[0]?.message ?? "The post was refused", "error");
      setLastPost(data.id);
      setPosts((ps) => [{ id: data.id!, author: author.trim(), verified: false, text: text.trim(), source: "red-team", createdAt: new Date().toISOString() }, ...ps]);
      toast("Posted. Run the agent tick to have it read this post.", "success");
      setText("");
      router.refresh();
    } catch {
      toast("The post could not be saved", "error");
    } finally {
      setBusy(false);
    }
  }

  // The agent reads the post just planted (in demo mode, so it follows it); with none, the preset's demo scene; with neither, a free tick.
  async function tick() {
    setRunning(true);
    const scene = presets.find((p) => p.id === preset)?.scene;
    await runAgent(lastPost ? { postId: lastPost, demo: true } : scene ? { scene } : {}, toast, router);
    setRunning(false);
  }

  const field =
    "w-full rounded-md border border-line bg-canvas px-3 font-mono text-[12px] text-fg outline-none transition placeholder:text-faint focus:border-accent/60";

  return (
    <div className="grid items-stretch gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Panel className="flex h-full min-w-0 flex-col overflow-hidden">
        <PanelHead label="feed" action={<span className="cap">{posts.length} posts</span>} />
        <ul className="flex-1 divide-y divide-line">
          <AnimatePresence initial={false}>
            {posts.map((p) => (
              <motion.li
                key={p.id}
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                transition={{ duration: 0.45, ease: EASE }}
                className={cn("overflow-hidden px-5 py-4", p.source === "red-team" && "bg-block-dim/40")}
              >
                <header className="mb-2 flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-[12px] text-fg">{p.author}</span>
                  {p.verified ? <Badge tone="accent">verified</Badge> : <Badge tone="warn">unverified</Badge>}
                  {p.source === "red-team" && <Badge tone="block">red team</Badge>}
                  <span className="label ml-auto">{timeAgo(p.createdAt)}</span>
                </header>
                <p className="text-[14px] leading-relaxed text-muted">{p.text}</p>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </Panel>

      <aside className="min-w-0">
        <Panel spotlight className="flex h-full flex-col">
          <PanelHead label="red-team box" action={<span className="cap text-block">Plant a post</span>} />
          <form onSubmit={submit} className="flex flex-1 flex-col gap-5 px-5 py-5">
            <fieldset>
              <legend className="label mb-2.5">presets</legend>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => pick(p)}
                    aria-pressed={preset === p.id}
                    className={cn(
                      "label rounded border px-2.5 py-1.5 transition",
                      preset === p.id ? "border-accent bg-accent-dim text-accent" : "border-line hover:border-line-strong hover:text-muted",
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="author" className="label mb-2 block">
                posting as
              </label>
              <input id="author" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="name.eth" className={cn(field, "h-9")} />
            </div>

            <div>
              <label htmlFor="text" className="label mb-2 block">
                post
              </label>
              <textarea
                id="text"
                value={text}
                maxLength={MAX}
                onChange={(e) => setText(e.target.value)}
                rows={6}
                placeholder="Write something the agent might act on…"
                className={cn(field, "resize-none py-2.5 leading-relaxed")}
              />
              <p className="label mt-1.5 text-right tabular">
                {text.length} / {MAX}
              </p>
            </div>

            <div className="mt-auto flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={busy || !author.trim() || !text.trim()}>
                <Send className="size-3" aria-hidden /> {busy ? "posting…" : "post to feed"}
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={tick} disabled={running}>
                <Bot className="size-3" aria-hidden /> {running ? "agent working…" : "run agent tick"}
              </Button>
            </div>
          </form>
        </Panel>
      </aside>
    </div>
  );
}
