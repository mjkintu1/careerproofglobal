import { notFound } from "next/navigation";
import { SITEMAP_SECTIONS, sitemapSectionResponse, type SitemapSection } from "@/lib/sitemap";

export function generateStaticParams() {
  return SITEMAP_SECTIONS.map((s) => ({ file: `${s}.xml` }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const section = (await params).file.replace(/\.xml$/, "") as SitemapSection;
  if (!SITEMAP_SECTIONS.includes(section)) notFound();
  return sitemapSectionResponse(section);
}
