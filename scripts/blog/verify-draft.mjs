#!/usr/bin/env node
// Mechanical quality + fact gate for Ice Mount'n blog posts. Ported from Tack
// Tools Pro. The LLM writes; this script decides whether a post may be shown to
// Malik, and the weekly re-check runs it again on every live post.
//
// A post passes only if:
//   1. Frontmatter parses and has every required field in the right shape,
//      including the local-SEO fields (`services`, `cities`) and a real image.
//   2. Structure: word range, ≥3 content H2, ≥1 markdown table, 4–6 FAQ pairs,
//      a `## Sources` section with external links, and ≥1 body link into a
//      /services/ or /locations/ page (the local-SEO reason the post exists).
//   3. No forbidden terms (brand-compliance.md).
//   4. No banned-claim pattern (references/banned-claims.json). A pattern with
//      `allow_if_attested: "<topic>"` is lifted only when the ledger carries a
//      confirmed attested:// row with that topic.
//   5. Every numeric token (%, $, °F, ×, sizes, durations) matches a Claims
//      Ledger figure or references/allowed-figures.json. Unmatched numbers FAIL:
//      no number without a source row.
//   6. Every Claims Ledger row has url + quote, the url is listed in Sources,
//      and the quote is on the RENDERED page (scripts/blog/fetch-rendered.mjs).
//
// Ledger sidecar: <post>.claims.json next to the .md. Schema in
// .claude/skills/blog-editorial/references/facts-and-citations.md.
//
// Usage: node scripts/blog/verify-draft.mjs <post.md> [--no-fetch] [--json] [--unverified-ok]
//
// --unverified-ok (CI only): a source that will not load (bot wall, HTTP 4xx/5xx,
// timeout) becomes a WARN instead of a FAIL. Some government sites block cloud
// runners' IPs; iron rule 2 says that is UNVERIFIED, not false. A quote missing
// from a page that DID load still fails. The weekly run on the Kanji Mac uses
// the strict default.
// Exit 0 = PASS, 1 = FAIL, 2 = usage/config error.

import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { REPO_ROOT } from './lib/env.mjs'
import { renderUrl, pageContains, normalizeText, closeBrowser } from './fetch-rendered.mjs'

const require = createRequire(path.join(REPO_ROOT, 'package.json'))
const matter = require('gray-matter')

const REF_DIR = path.join(REPO_ROOT, '.claude/skills/blog-editorial/references')
const BANNED = JSON.parse(fs.readFileSync(path.join(REF_DIR, 'banned-claims.json'), 'utf8')).patterns
const ALLOWED = JSON.parse(fs.readFileSync(path.join(REF_DIR, 'allowed-figures.json'), 'utf8')).figures
const BLOG_DIR = path.join(REPO_ROOT, 'src/content/blog')

// brand-compliance.md "Forbidden terms" — inline so a missing reference file
// cannot silently disable the check.
const FORBIDDEN_TERMS = [
  'Anthropic', 'Claude', 'ChatGPT', 'OpenAI', 'as an AI', 'language model',
  'Tack Tools', 'Zapier', 'n8n', 'Housecall Pro', 'Thumbtack lead',
  'lowest price', 'cheapest', 'guaranteed', '#1', 'number one', 'best in LA', 'best in Los Angeles',
]

// Valid slugs, read from the site's own registries so a typo cannot pass.
function readSlugs(file, re) {
  const src = fs.readFileSync(path.join(REPO_ROOT, file), 'utf8')
  return new Set([...src.matchAll(re)].map((m) => m[1]))
}
const CITY_SLUGS = readSlugs('src/data/cities.ts', /^\s{2}"([a-z0-9-]+)":\s*\{/gm)
const SERVICE_SLUGS = readSlugs('src/data/services.ts', /^\s{2}"([a-z0-9-]+)":\s*\{/gm)

const MIN_WORDS = 1100
const MAX_WORDS = 2400
const MIN_H2 = 3
const MIN_FAQ = 4
const MAX_FAQ = 6

const results = { pass: [], warn: [], fail: [] }
const pass = (m) => results.pass.push(m)
const warn = (m) => results.warn.push(m)
const fail = (m) => results.fail.push(m)

function extractNumericTokens(text) {
  const t = normalizeText(text)
  const tokens = new Set()
  const add = (m) => tokens.add(m.replace(/\s+/g, ' ').trim())
  for (const m of t.match(/\$\s?\d[\d,]*(?:\.\d+)?(?:\s?[KkMm]\b)?(?:\s?(?:\/|per)\s?(?:hr|hour|mo|month|year|yr|job|tv|ft|foot))?/g) || []) add(m)
  for (const m of t.match(/\d+(?:\.\d+)?\s?%/g) || []) add(m)
  for (const m of t.match(/\b\d+(?:\.\d+)?\s?°\s?[FC]\b|\b\d+(?:\.\d+)?\s?degrees(?: Fahrenheit| Celsius)?/g) || []) add(m)
  for (const m of t.match(/\b\d+(?:\.\d+)?\s?(?:×|x|X)\s?\d+(?:\.\d+)?(?:\s?mm)?\b/g) || []) add(m) // VESA patterns 400 x 400
  for (const m of t.match(/\b\d+(?:\.\d+)?\s?(?:×|x|X|times)\b(?!\s?\d)/g) || []) add(m)
  for (const m of t.match(/\b\d+(?:\.\d+)?[\s-]?(?:mm|cm|lbs?|pounds|kg|inches|inch|in\.|feet|foot|ft)\b/g) || []) add(m)
  for (const m of t.match(/\b\d+(?:\.\d+)?"(?=[\s.,;:)]|$)/g) || []) add(m)
  for (const m of t.match(/\b\d[\d,]*\s(?:deaths|fatalities|injuries|children|people|reports|homes|earthquakes)\b/gi) || []) add(m)
  for (const m of t.match(/\b(?:\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)[- ](?:business[- ]|calendar[- ])?(?:second|minute|hour|day|week|month|year)s?\b/gi) || []) add(m)
  return [...tokens]
}

function figureMatches(token, figures) {
  const norm = (s) =>
    normalizeText(s)
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/×/g, 'x')
      .replace(/(\d)k\b/g, '$1,000')
      .replace(/-/g, '')
      .replace(/degrees?fahrenheit/g, '°f').replace(/degrees?celsius/g, '°c')
      .replace(/pounds\b/g, 'lb').replace(/lbs\b/g, 'lb').replace(/inches\b/g, 'in').replace(/inch\b/g, 'in').replace(/in\.$/, 'in').replace(/"$/, 'in')
      .replace(/\bone\b/g, '1').replace(/\btwo\b/g, '2').replace(/\bthree\b/g, '3').replace(/\bfour\b/g, '4').replace(/\bfive\b/g, '5')
      .replace(/\bsix\b/g, '6').replace(/\bseven\b/g, '7').replace(/\beight\b/g, '8').replace(/\bnine\b/g, '9').replace(/\bten\b/g, '10')
      .replace(/(second|minute|hour|day|week|month|year)s\b/g, '$1')
      .replace(/(\d+)times/g, '$1x')
  const tk = norm(token)
  return figures.some((f) => {
    const nf = norm(f)
    return nf === tk || nf.includes(tk) || tk.includes(nf)
  })
}

async function main() {
  const args = process.argv.slice(2)
  const file = args.find((a) => !a.startsWith('--'))
  if (!file) {
    console.error('usage: verify-draft.mjs <post.md> [--no-fetch] [--json]')
    process.exit(2)
  }
  const noFetch = args.includes('--no-fetch')
  const asJson = args.includes('--json')
  const unverifiedOk = args.includes('--unverified-ok')
  const abs = path.resolve(file)
  const isDraft = abs.includes(`${path.sep}drafts${path.sep}`)
  const raw = fs.readFileSync(abs, 'utf8')

  // 1. Frontmatter
  let data, content
  try {
    ;({ data, content } = matter(raw))
    pass('frontmatter parses (gray-matter)')
  } catch (e) {
    fail(`frontmatter does not parse: ${e.message}`)
    return finish(asJson)
  }
  for (const k of ['title', 'description', 'date', 'author', 'tags', 'image', 'imageAlt', 'faq', 'services', 'cities']) {
    if (data[k] === undefined || data[k] === '') fail(`frontmatter missing "${k}"`)
  }
  // The layout appends " | Ice Mount'n" (14 chars) to every title.
  if (data.title && data.title.length > 52) warn(`title is ${data.title.length} chars (+14 for " | Ice Mount'n" — over ~65 truncates in search results)`)
  if (data.description && (data.description.length < 110 || data.description.length > 160)) {
    ;(data.description.length > 160 ? fail : warn)(`description is ${data.description.length} chars (want 120–160)`)
  }
  if (data.date instanceof Date) fail('date must be a quoted "YYYY-MM-DD" string (unquoted YAML dates become Date objects)')
  else if (isDraft && data.date === 'TBD') warn('date is TBD — schedule-drafts.mjs sets it')
  else if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(String(data.date))) fail(`date "${data.date}" is not YYYY-MM-DD`)
  if (typeof data.date === 'string' && isDraft && data.date < new Date().toISOString().slice(0, 10)) warn(`date ${data.date} is in the past — schedule-drafts.mjs will re-date it`)
  if (data.author && data.author !== 'Malik Townsend') warn(`author is "${data.author}"`)
  if (!Array.isArray(data.tags) || data.tags.length < 2 || data.tags.length > 4) fail(`tags must be an array of 2–4 (got ${Array.isArray(data.tags) ? data.tags.length : typeof data.tags})`)

  // Local SEO fields — slugs must exist in the site's registries.
  if (!Array.isArray(data.services) || data.services.length < 1) fail('services must list ≥1 service slug from src/data/services.ts')
  else {
    const bad = data.services.filter((s) => !SERVICE_SLUGS.has(s))
    bad.length ? fail(`services has unknown slug(s): ${bad.join(', ')}`) : pass(`services: ${data.services.join(', ')}`)
  }
  if (!Array.isArray(data.cities)) fail('cities must be an array of city slugs from src/data/cities.ts (may be [] for an LA-wide post)')
  else {
    const bad = data.cities.filter((c) => !CITY_SLUGS.has(c))
    if (bad.length) fail(`cities has unknown slug(s): ${bad.join(', ')}`)
    else if (!data.cities.length) warn('cities is empty — fine for an LA-wide post, but city-specific posts earn local links')
    else pass(`cities: ${data.cities.join(', ')}`)
  }

  // Image: one of our own job photos (preferred) or an Unsplash photo.
  if (data.image) {
    const img = String(data.image)
    if (img.startsWith('/')) {
      if (!fs.existsSync(path.join(REPO_ROOT, 'public', img))) fail(`image ${img} does not exist under public/`)
      else pass(`image ${img} exists`)
    } else if (!/^https:\/\/images\.unsplash\.com\/photo-[\w-]+\?w=1200&q=80$/.test(img)) {
      fail('image must be a /images/... path under public/ or an Unsplash URL ending in ?w=1200&q=80')
    }
    const others = fs.existsSync(BLOG_DIR) ? fs.readdirSync(BLOG_DIR).filter((f) => f.endsWith('.md') && path.join(BLOG_DIR, f) !== abs) : []
    const dup = others.find((f) => (fs.readFileSync(path.join(BLOG_DIR, f), 'utf8').match(/^image:\s*"?([^"\n]+)"?/m) || [])[1]?.trim() === img)
    if (dup) warn(`image is already the hero of ${dup} — pick a different photo if one fits`)
  }
  if (data.imageAlt && String(data.imageAlt).length < 15) warn('imageAlt is very short — describe the photo')

  const faq = Array.isArray(data.faq) ? data.faq : []
  if (faq.length < MIN_FAQ || faq.length > MAX_FAQ) fail(`faq has ${faq.length} entries (want ${MIN_FAQ}–${MAX_FAQ})`)
  if (faq.some((f) => !f?.question || !f?.answer)) fail('every faq entry needs question + answer')
  if (faq.some((f) => f?.question && !/\?$/.test(f.question.trim()))) warn('a faq question does not end with "?"')

  // 2. Structure
  const [bodyNoSources, sourcesSection] = content.split(/^## Sources\s*$/m)
  const words = bodyNoSources.split(/\s+/).filter(Boolean).length
  if (words < MIN_WORDS) fail(`body is ${words} words (<${MIN_WORDS})`)
  else if (words > MAX_WORDS) warn(`body is ${words} words (>${MAX_WORDS})`)
  else pass(`word count ${words}`)
  const h2s = (content.match(/^## .+$/gm) || []).map((h) => h.slice(3).trim())
  const contentH2s = h2s.filter((h) => !/^(faq|frequently asked questions|sources)$/i.test(h))
  if (contentH2s.length < MIN_H2) fail(`${contentH2s.length} content H2 sections (<${MIN_H2})`)
  else pass(`${contentH2s.length} H2 sections`)
  if (h2s.some((h) => /^(faq|frequently asked questions)$/i.test(h))) fail('body has an FAQ H2 — the FAQ renders from frontmatter; remove it from the body')
  if (/^# /m.test(content)) fail('body has an H1 — the page renders the title as the only H1')
  const hasTable = /^\|.+\|\s*$/m.test(content) && /^\|\s*:?-{3,}/m.test(content)
  hasTable ? pass('markdown table present') : fail('no markdown table (required)')
  if (!sourcesSection) fail('missing "## Sources" section')
  else {
    const links = [...sourcesSection.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => m[1])
    links.length ? pass(`Sources section lists ${links.length} sources`) : fail('Sources section lists no external sources')
  }
  const localLinks = (bodyNoSources.match(/\]\(\/(?:services|locations|same-day-tv-mounting)[\w/-]*\)/g) || []).length
  localLinks ? pass(`${localLinks} link(s) into service/location pages`) : fail('no local link: the body must link to at least one /services/… or /locations/… page')
  const blogLinks = (bodyNoSources.match(/\]\(\/blog\/[\w-]+\)/g) || []).length
  if (!blogLinks) warn('no internal /blog/ links (fine while the blog is young)')

  // 3. Forbidden terms
  const searchable = content + '\n' + faq.map((f) => `${f.question} ${f.answer}`).join('\n') + '\n' + (data.description ?? '') + '\n' + (data.title ?? '')
  for (const term of FORBIDDEN_TERMS) {
    const re = new RegExp(`(^|[^\\w/])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`, 'i')
    const m = searchable.match(re)
    if (m) fail(`forbidden term "${term}" (brand-compliance.md) near: …${searchable.slice(Math.max(0, m.index - 40), m.index + 60).replace(/\s+/g, ' ')}…`)
  }
  if (!results.fail.some((f) => f.startsWith('forbidden term'))) pass('no forbidden terms')

  // Ledger (read early: attested topics can lift a banned pattern)
  const ledgerPath = abs.replace(/\.md$/, '.claims.json')
  let ledger = null
  if (fs.existsSync(ledgerPath)) {
    try {
      ledger = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'))
    } catch (e) {
      fail(`claims ledger does not parse: ${e.message}`)
    }
  } else fail(`no Claims Ledger at ${path.relative(REPO_ROOT, ledgerPath)} — every post needs one`)
  const claims = ledger?.claims ?? []
  const attestedTopics = new Set(
    claims.filter((c) => String(c.url).startsWith('attested://') && /^\d{4}-\d{2}-\d{2}$/.test(String(c.attested))).map((c) => c.topic).filter(Boolean),
  )

  // 4. Banned claims
  let bannedHits = 0
  for (const { pattern, reason, allow_if_attested } of BANNED) {
    if (allow_if_attested && attestedTopics.has(allow_if_attested)) continue
    const m = searchable.match(new RegExp(pattern, 'i'))
    if (m) {
      bannedHits++
      fail(`banned claim /${pattern}/ — ${reason} — near: …${searchable.slice(Math.max(0, m.index - 60), m.index + m[0].length + 40).replace(/\s+/g, ' ')}…`)
    }
  }
  if (!bannedHits) pass('no banned-claim patterns')

  // 5. Numeric sweep
  const ledgerFigures = claims.flatMap((c) => [c.figure, ...(Array.isArray(c.figures) ? c.figures : [])]).filter(Boolean)
  const tokens = extractNumericTokens(searchable.replace(/\]\([^)]*\)/g, ']')) // ignore numbers inside URLs
  const unmatched = tokens.filter((t) => !figureMatches(t, [...ledgerFigures, ...ALLOWED]))
  if (unmatched.length) fail(`numeric tokens with no ledger row or allow-list entry: ${unmatched.map((u) => `"${u}"`).join(', ')}`)
  else pass(`all ${tokens.length} numeric tokens map to the ledger or allow-list`)

  // 6. Ledger rows against live pages
  if (ledger) {
    if (!claims.length) fail('claims ledger is empty')
    const sourceLinks = sourcesSection ? [...sourcesSection.matchAll(/\((https?:\/\/[^)\s]+)\)/g)].map((m) => m[1].replace(/\/$/, '')) : []
    const byUrl = new Map()
    for (const c of claims) {
      if (!c.id || !c.claim || !c.url) {
        fail(`ledger row ${c.id ?? '(no id)'} needs id, claim, url`)
        continue
      }
      // Internal business data (e.g. job records): the SQL/export that produced
      // it, the raw result and a sample size. Aggregates only, n ≥ 20.
      if (c.url.startsWith('internal://')) {
        if (!c.query || !c.result) fail(`ledger ${c.id} (internal) needs "query" and "result"`)
        if (!(Number(c.n) >= 20)) fail(`ledger ${c.id} (internal) needs "n" >= 20 (got ${c.n ?? 'none'})`)
        if (!c.range) warn(`ledger ${c.id} (internal) has no "range" (date window)`)
        if (!/Ice Mount'?n (internal|job) data/i.test(sourcesSection || '')) fail(`ledger ${c.id} (internal) — Sources must include an "Ice Mount'n job data" line with n and date range`)
        continue
      }
      // First-party facts only Malik can vouch for (prices, licence, insurance,
      // job counts). An agent may create the row but must leave "PENDING";
      // a pending row FAILS so nothing unconfirmed ships as if it were sourced.
      if (c.url.startsWith('attested://')) {
        if (!c.statement || !c.attested_by) fail(`ledger ${c.id} (attested) needs "statement" and "attested_by"`)
        else if (!c.attested || c.attested === 'PENDING') fail(`ledger ${c.id} (attested) awaiting confirmation by ${c.attested_by}: "${String(c.statement).slice(0, 120)}"`)
        else if (!/^\d{4}-\d{2}-\d{2}$/.test(String(c.attested))) fail(`ledger ${c.id} (attested) "attested" must be a YYYY-MM-DD date or "PENDING"`)
        continue
      }
      if (!c.quote) {
        fail(`ledger row ${c.id} needs a verbatim "quote" from the source page`)
        continue
      }
      if (c.quote.length > 220) warn(`ledger ${c.id} quote is ${c.quote.length} chars (keep ≤ 200)`)
      if (c.figure && !figureMatches(c.figure, tokens) && !normalizeText(searchable).toLowerCase().includes(normalizeText(c.figure).toLowerCase()))
        warn(`ledger ${c.id} figure "${c.figure}" does not appear in the post (unused row?)`)
      if (!sourceLinks.includes(c.url.replace(/\/$/, ''))) fail(`ledger ${c.id} url is not listed in the Sources section: ${c.url}`)
      if (/icemountn\.com\/blog\//.test(c.url)) fail(`ledger ${c.id} cites our own blog — circular source`)
      if (!byUrl.has(c.url)) byUrl.set(c.url, [])
      byUrl.get(c.url).push(c)
    }
    if (noFetch) warn('--no-fetch: ledger quotes NOT verified against live pages')
    else {
      for (const [url, rows] of byUrl) {
        const rec = await renderUrl(url)
        if (!rec.ok || (rec.status && rec.status >= 400)) {
          for (const c of rows) (unverifiedOk ? warn : fail)(`ledger ${c.id}: could not render ${url} (${rec.error ?? `HTTP ${rec.status}`}) — cannot verify; do NOT treat as false, retry or find another primary source`)
          continue
        }
        if (rec.warning) warn(`${url}: ${rec.warning}`)
        for (const c of rows) {
          if (pageContains(rec, c.quote)) pass(`ledger ${c.id} quote found on ${new URL(url).hostname}`)
          else fail(`ledger ${c.id}: quote NOT found on live page ${url} — "${c.quote.slice(0, 80)}"`)
        }
      }
    }
  }

  await closeBrowser()
  finish(asJson, { file: path.relative(REPO_ROOT, abs), words, h2: contentH2s.length, faq: faq.length, claims: claims.length })
}

function finish(asJson, meta = {}) {
  const ok = results.fail.length === 0
  if (asJson) {
    console.log(JSON.stringify({ ok, ...meta, ...results }, null, 2))
  } else {
    console.log(`# verify-draft — ${meta.file ?? ''} — ${ok ? 'PASS' : 'FAIL'}`)
    if (meta.words) console.log(`words ${meta.words} · H2 ${meta.h2} · FAQ ${meta.faq} · ledger rows ${meta.claims}`)
    for (const m of results.fail) console.log(`FAIL  ${m}`)
    for (const m of results.warn) console.log(`WARN  ${m}`)
    for (const m of results.pass) console.log(`ok    ${m}`)
  }
  process.exit(ok ? 0 : 1)
}

main().catch(async (e) => {
  await closeBrowser().catch(() => {})
  console.error(e)
  process.exit(2)
})
