import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DocBlocks, Inline } from "@/components/docs/doc-blocks";
import { DocMobileNav } from "@/components/docs/doc-mobile-nav";
import { DocNav } from "@/components/docs/doc-nav";
import { DocToc } from "@/components/docs/doc-toc";
import { DOCS, findDoc, neighbours } from "@/lib/docs";

export function generateStaticParams() {
  return [{ slug: [] }, ...DOCS.map((d) => ({ slug: [d.slug] }))];
}

export async function generateMetadata({ params }: { params: Promise<{ slug?: string[] }> }): Promise<Metadata> {
  const { slug } = await params;
  const doc = findDoc(slug?.[0] ?? "introduction");
  return { title: doc ? `${doc.title} · Docs` : "Docs" };
}

export default async function DocsPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params;
  if (slug && slug.length > 1) notFound();
  const doc = findDoc(slug?.[0] ?? "introduction");
  if (!doc) notFound();
  const { prev, next } = neighbours(doc.slug);
  const toc = doc.blocks.filter((b) => b.t === "h2").map((b) => ({ id: (b as { id: string }).id, text: (b as { text: string }).text }));

  return (
    <div className="mx-auto grid w-full max-w-[84rem] gap-10 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_13rem]">
      <aside className="hidden lg:block">
        <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pb-10 pr-2">
          <DocNav />
        </div>
      </aside>

      <article className="min-w-0 pb-10">
        <DocMobileNav title={doc.title} />
        <p className="text-[13px] text-faint">
          <Link href="/docs" className="hover:text-fg">Docs</Link> <span aria-hidden>/</span> {doc.section}
        </p>
        <h1 className="mt-3 text-[clamp(1.9rem,4vw,2.5rem)] font-medium leading-[1.1] tracking-[-0.04em]">{doc.title}</h1>
        <p className="mt-4 max-w-2xl text-[1.1rem] leading-relaxed text-muted"><Inline text={doc.lead} /></p>
        <div className="mt-8 max-w-[44rem] border-t border-line pt-8">
          <DocBlocks blocks={doc.blocks} />
        </div>

        <nav aria-label="Pagination" className="mt-14 grid max-w-[44rem] gap-3 border-t border-line pt-8 sm:grid-cols-2">
          {prev ? (
            <Link href={`/docs/${prev.slug}`} className="group rounded-xl border border-line bg-white p-4 transition hover:border-line-strong">
              <span className="flex items-center gap-1.5 text-[12px] text-faint"><ArrowLeft className="size-3" aria-hidden /> Previous</span>
              <span className="mt-1 block text-[14px] font-medium">{prev.title}</span>
            </Link>
          ) : <span />}
          {next && (
            <Link href={`/docs/${next.slug}`} className="group rounded-xl border border-line bg-white p-4 text-right transition hover:border-line-strong sm:col-start-2">
              <span className="flex items-center justify-end gap-1.5 text-[12px] text-faint">Next <ArrowRight className="size-3" aria-hidden /></span>
              <span className="mt-1 block text-[14px] font-medium">{next.title}</span>
            </Link>
          )}
        </nav>
      </article>

      <aside className="hidden xl:block">
        <div className="sticky top-20 pb-10">
          <DocToc items={toc} />
        </div>
      </aside>
    </div>
  );
}
