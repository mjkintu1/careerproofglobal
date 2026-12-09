import { certifications, curricula, educationStructure, escoOccupations, iscedMapping, iscoGroups, institutionCounts } from "@careerproof/reference-data";
import { careerGraphData } from "@careerproof/sample-data";
import { canonicalLocation, GLOBAL, locationCodes } from "@/lib/careers";
import { SITE_URL } from "@/lib/site";
import { subjects } from "@/lib/subjects";
import { countryOptions, plannerIndexable } from "@/components/paths/paths-page";

/**
 * When each section's content last changed, for <lastmod>. Google trusts lastmod only while it is
 * accurate, so these are content dates, not build times: bump a section's date when its data or
 * pages change. ESCO and ISCO follow the ESCO snapshot (packages/reference-data/src/snapshots).
 */
const UPDATED = {
  core: "2026-12-09",
  careers: "2026-12-09",
  "occupations-isco": "2026-11-09",
  "occupations-esco": "2026-11-09",
  institutions: "2026-11-26",
} as const;

export type SitemapSection = keyof typeof UPDATED;
export const SITEMAP_SECTIONS = Object.keys(UPDATED) as SitemapSection[];
export interface SitemapEntry { path: string; priority: number }

const e = (path: string, priority = 0.5): SitemapEntry => ({ path, priority });

/** Only canonical, indexable URLs: country career pages without local detail canonicalise to the global page. */
function entries(section: SitemapSection): SitemapEntry[] {
  switch (section) {
    case "core": {
      const planners = countryOptions(careerGraphData.locations).filter((c) => plannerIndexable(c.code));
      return [
        e("/", 1), e("/paths", 0.9), e("/careers/global", 0.9),
        e("/occupations", 0.8), e("/subjects", 0.8), e("/institutions", 0.8), e("/admissions", 0.8),
        e("/admissions/calculators", 0.8), e("/admissions/calculators/ucas-tariff", 0.7),
        e("/admissions/uganda", 0.8), e("/admissions/kenya", 0.7),
        e("/curricula", 0.8), e("/certifications", 0.8), e("/cv-builder", 0.8), e("/negotiate-salary", 0.8),
        e("/job-market", 0.7), e("/faqs", 0.6), e("/pay-coverage", 0.6), e("/grow", 0.6),
        e("/disclaimer", 0.3), e("/privacy", 0.3), e("/terms", 0.3), e("/cookies", 0.3), e("/data-licences", 0.3),
        ...planners.map((c) => e(`/paths/${c.code.toLowerCase()}`, 0.7)),
        ...subjects.map((s) => e(`/subjects/${s.slug}`, 0.6)),
        ...certifications.map((c) => e(`/certifications/${c.slug}`, 0.6)),
        ...curricula.map((c) => e(`/curricula/${c.slug}`, 0.7)),
        ...careerGraphData.locations
          .filter((l) => !["UG", "KE"].includes(l.code) && (iscedMapping(l.code) || educationStructure(l.code)))
          .map((l) => e(`/admissions/${l.code.toLowerCase()}`, 0.6)),
      ];
    }
    case "careers": {
      const localities = locationCodes.filter((l) => canonicalLocation(l) === l);
      return [
        ...localities.filter((l) => l !== GLOBAL).map((l) => e(`/careers/${l}`, 0.6)),
        ...localities.flatMap((l) => careerGraphData.occupations.map((o) => e(`/careers/${l}/${o.slug}`, l === GLOBAL ? 0.8 : 0.6))),
        ...localities.flatMap((l) => careerGraphData.clusters.map((c) => e(`/careers/${l}/field/${c.slug}`, 0.6))),
      ];
    }
    case "occupations-isco":
      return iscoGroups.map((g) => e(`/occupations/isco/${g.code}`, 0.5));
    case "occupations-esco":
      return escoOccupations.map((o) => e(`/occupations/${o.code}`, 0.5));
    case "institutions":
      return Object.keys(institutionCounts).map((cc) => e(`/institutions/${cc.toLowerCase()}`, 0.5));
  }
}

const xml = (body: string) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`, { headers: { "Content-Type": "application/xml; charset=utf-8" } });

/** /sitemap.xml: an index of the section sitemaps, so each section's indexing shows separately in Search Console. */
export function sitemapIndexResponse(): Response {
  const items = SITEMAP_SECTIONS.map((s) => `<sitemap><loc>${SITE_URL}/sitemaps/${s}.xml</loc><lastmod>${UPDATED[s]}</lastmod></sitemap>`);
  return xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items.join("\n")}\n</sitemapindex>`);
}

/** /sitemaps/{section}.xml. Paths are generated from our own data and never contain characters needing escapes. */
export function sitemapSectionResponse(section: SitemapSection): Response {
  const items = entries(section).map((x) => `<url><loc>${SITE_URL}${x.path}</loc><lastmod>${UPDATED[section]}</lastmod><priority>${x.priority}</priority></url>`);
  return xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items.join("\n")}\n</urlset>`);
}
