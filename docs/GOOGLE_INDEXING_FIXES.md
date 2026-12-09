# Google indexing: diagnosis and remedies

Branch `index-fix-google`, 9 December 2026. Based on the Search Console "Page indexing" report
(screenshot from the team) and a crawl of the live site as Googlebot: 1,473 pages fetched (every
sitemap page except the ESCO occupation pages, plus 60 of those) and the 4,191 unique internal links they hold.

The browser used for this check is signed in to a Google account without access to the property, so
the example URLs Google lists under each reason were not read. Each cause below is matched to the
reason it explains; check against Search Console's own examples before closing a fix.

## Status (9 December 2026)
Built on this branch: R1, R2, R3 and R5, plus `noindex, follow` on country admission pages that have no
UNESCO entry data or school structure (they were already left out of the sitemap). Checked on a local
production build: the link crawl finds no broken links (was 75); all 1,724 non-ESCO sitemap URLs and 300
sampled ESCO URLs return 200, are self-canonical and indexable; `/sitemap.xml` is now an index of
`/sitemaps/{core,careers,occupations-isco,occupations-esco,institutions}.xml`, so the address already
submitted in Search Console keeps working. R4 (Vercel setting) and R7 (Search Console) are for the team.

## The report at a glance

| Reason | Pages | Verdict |
|---|---:|---|
| Discovered - currently not indexed | 4,529 | Expected for a new domain with a 4,941-URL sitemap; fix crawl waste and signal priority |
| Alternate page with proper canonical tag | 253 | Working as designed; reduce the crawl it costs |
| Blocked due to other 4xx issue | 11 | Most likely the days the Vercel project was paused (402); validate |
| Crawled - currently not indexed | 7 | Quality call by Google; strengthen the pages it affects |
| Not found (404) | 6 | Real bugs: the site links to 75 URLs that return 404 |
| Page with redirect | 1 | Fine (http:// or www, or the temporary simulator redirect) |

## What the crawl found

### 1. Broken internal links: 75 URLs return 404 (causes "Not found")
- **40 planner links from `/pay-coverage`.** The coverage table links every country to `/paths/{code}`,
  but the planner only exists for countries in the career graph (e.g. `/paths/ax`, `/paths/aq`, `/paths/bv`).
  Source: `apps/web/src/components/pay/coverage-table.tsx:43`.
- **35 ESCO links from career, subject and occupation pages.** "Related occupations" link to the ESCO code
  that the official ESCO-O*NET crosswalk gives, but some of those codes are not in our ESCO snapshot
  (e.g. `/occupations/2230.2.2` from `/careers/rw/nurse`, linked from 38 pages). Source: the `escoByOnet`
  map in `packages/reference-data/src/subjects.ts:25`, used by `career-evidence.tsx` and `subjects/[slug]`.

### 2. A server error on malformed occupation URLs
`/occupations/%E0%A4` returns **500**: `decodeURIComponent` throws before `notFound()` runs
(`apps/web/src/app/occupations/[code]/page.tsx:23,28`). Google treats repeated 5xx as a reason to slow
crawling of the whole site. Other dynamic routes already return 404 for the same input.

### 3. About 1,580 planner URLs Google can crawl that only repeat other pages
- **1,370 query links** such as `/paths/ng?from=start&to=lecturer`, one from every career page.
  They canonicalise to `/paths/ng`, so Google files them under "Alternate page with proper canonical tag"
  after spending a crawl on each.
- **210 country planner pages** (`/paths/ru`, `/paths/tl`, ...) are linked from `/pay-coverage`. They are
  self-canonical, not in the sitemap, and almost identical apart from the country name.

### 4. The old Vercel address still serves the whole site
`careerproofglobal.vercel.app` answers 200 on every page instead of redirecting. Its canonical tags point
to careerproofglobal.com, so the risk is crawl waste, not duplicate indexing. `REDIRECT_FROM_HOSTS` in
`next.config.ts` handles this when set in Vercel, and is currently unset.

### 5. A very large sitemap for a new domain (causes most of "Discovered")
The sitemap lists 4,941 URLs in one file with no `lastmod`:

| Section | URLs |
|---|---:|
| ESCO occupation pages (`/occupations/{code}`) | 2,910 |
| Career pages, 11 locations x 81 careers, plus fields | 891 + 132 |
| ISCO group pages | 619 |
| Institutions, subjects, curricula, certifications, admissions, hubs | ~390 |

Google discovers all of them at once but crawls a new, low-authority domain slowly, so most wait under
"Discovered - currently not indexed". This is normal and clears with time and links, but the bulk of the
queue is the most templated part of the site (ESCO and ISCO pages) while the most useful pages (career
guides, admissions, curricula) have to wait their turn. One file also hides which sections are lagging.

### 6. Things that are working
- Every sitemap URL sampled returns 200, is self-canonical and has no `noindex`.
- Country career pages without local detail canonicalise to the global page (213 links): intended.
- http:// and www redirect permanently (308) to https://careerproofglobal.com/.
- No rate limiting or bot challenge hit Googlebot across about 3,500 requests.
- Pages respond in 0.6-0.9 s.

## Remedies

### R1. Fix the broken links (code; clears "Not found" and stops it growing)
1. Coverage table: link to `/paths/{code}` only for countries the planner supports; plain text otherwise.
2. `escoByOnet`: keep only ESCO codes present in the snapshot, so related-occupation links fall back to
   plain text instead of a 404.
3. Guard the guided-career ESCO link in `career-evidence.tsx:9` the same way.

### R2. Return 404, not 500, for malformed URLs (code)
Wrap `decodeURIComponent` in `/occupations/[code]` in a safe helper that returns `undefined`, then `notFound()`.

### R3. Stop spending crawl on planner variants (code)
1. `robots.ts`: disallow `/paths?` and `/paths/*?` so the 1,370 query links are not crawled. The base
   planner pages stay crawlable, and the links keep working for students.
2. Country planner pages: index only countries with official pay data or local detail; give the rest
   `noindex, follow` (or a canonical to `/paths`). Add the indexable ones to the sitemap.
3. `/simulator/programmes`: make the redirect permanent (308).

### R4. Redirect the old host (Vercel setting, no code)
Vercel > Project > Settings > Environment Variables: set `REDIRECT_FROM_HOSTS=careerproofglobal.vercel.app`
for Production and redeploy. Or in Settings > Domains, set `careerproofglobal.vercel.app` to redirect (308)
to `careerproofglobal.com`.

### R5. Split the sitemap and signal priority (code)
1. Use `generateSitemaps` to publish one sitemap per section: `core` (hubs, admissions, curricula,
   certifications, subjects), `careers`, `occupations-isco`, `occupations-esco`, `institutions`.
   Submit each in Search Console so indexing can be tracked section by section.
2. Add `lastmod` from the data snapshot dates (the `meta.retrieved` fields), not the build time, so it
   changes only when the data does.
3. Drop redirecting and utility URLs (e.g. `/simulator`) from the sitemap.

### R6. Raise the value of the templated pages Google is deferring (content and code, ongoing)
1. ESCO pages: lead with what we add (school subjects, preparation level, related careers, pay where
   known) rather than the ESCO description, and link each to its guided career or the planner.
2. Consider `noindex, follow` for ESCO pages that only repeat the ESCO description with no evidence,
   pay or guided career, and keep them out of the sitemap until they gain one.
3. Link the most important pages from the home page and hubs (top careers, admissions by country,
   curricula), so Google sees which pages matter most.

### R7. Search Console actions (the team, after the fixes deploy)
1. **Not found (404)** and **Blocked due to other 4xx**: open each, check the examples, then press
   **Validate fix**. If the 4xx examples are ordinary pages that load now, they date from the pause.
2. **Sitemaps**: submit the per-section sitemaps; remove the old single file once they are read.
3. **URL inspection > Request indexing** for the top 10-20 pages (home, `/paths`, `/careers/global`,
   `/admissions/uganda`, the most searched career guides). There is a daily quota.
4. Leave **Alternate page with proper canonical tag** alone: it is the correct outcome.
5. Earn links from trusted sites (Makerere University, schools, partners): the biggest single factor
   in how fast Google works through "Discovered".

## Order of work
1. R1, R2, R3 and R5 in one change on this branch, then deploy.
2. R4 in Vercel (five minutes, the team).
3. R7 after the deploy.
4. R6 over the following weeks, guided by the per-section sitemap reports.
