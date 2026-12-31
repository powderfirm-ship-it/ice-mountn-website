#!/usr/bin/env node
// Render a URL in headless Chromium (or extract a PDF's text) and return what a
// human would read. Ported from Tack Tools Pro.
//
// Why this exists: many primary sources (manufacturer support pages, state
// code sites, government pages) are JavaScript-rendered. Plain HTTP fetches —
// curl, WebFetch, search snippets — can return an empty shell. Tack Tools once
// saw an empty shell for a live policy page and "corrected" a TRUE claim into a
// false one. Absence of evidence from a broken fetch is not evidence of absence.
// Every verification read in the blog-editorial skill goes through this script.
//
// PDFs (installation manuals, spec sheets) are downloaded and their text layer
// extracted with unpdf — Chromium would only trigger a download for them.
//
// Usage:
//   node scripts/blog/fetch-rendered.mjs <url> [<url> ...]        # text to stdout
//   node scripts/blog/fetch-rendered.mjs --json <url> [...]        # JSON array
//   node scripts/blog/fetch-rendered.mjs --grep "phrase" <url>
//   node scripts/blog/fetch-rendered.mjs --no-cache <url>
//   node scripts/blog/fetch-rendered.mjs --selftest
//
// Results are cached for 6h under $TMPDIR/icemountn-blog-render-cache.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { REPO_ROOT } from './lib/env.mjs'

const require = createRequire(path.join(REPO_ROOT, 'package.json'))
const CACHE_DIR = path.join(os.tmpdir(), 'icemountn-blog-render-cache')
const CACHE_TTL_MS = 6 * 60 * 60 * 1000
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
const NAV_TIMEOUT_MS = 45_000
const HYDRATE_TIMEOUT_MS = 30_000
const MIN_TEXT_CHARS = 1500

// Selftest: a JavaScript-heavy Tier-1 page the fact base leans on, plus a phrase
// that must be on it. If this fails, the gate would silently degrade to
// "unverifiable" — so the weekly run aborts instead. Keep in step with the
// verified table in .claude/skills/blog-editorial/references/facts-and-citations.md.
// Samsung's US support article keeps its answer inside collapsed accordions,
// so this also proves the hidden-section capture works.
const SELFTEST = {
  url: 'https://www.samsung.com/us/support/answer/ANS10006945/',
  phrase: 'Samsung TVs should never exceed 104',
}

let browserPromise = null
async function getBrowser() {
  if (!browserPromise) {
    const { chromium } = require('playwright')
    browserPromise = chromium.launch()
  }
  return browserPromise
}

export async function closeBrowser() {
  if (browserPromise) {
    const b = await browserPromise
    await b.close()
    browserPromise = null
  }
}

function cachePath(url) {
  return path.join(CACHE_DIR, crypto.createHash('sha1').update(url).digest('hex') + '.json')
}

function readCache(url) {
  try {
    const p = cachePath(url)
    const st = fs.statSync(p)
    if (Date.now() - st.mtimeMs > CACHE_TTL_MS) return null
    return JSON.parse(fs.readFileSync(p, 'utf8'))
  } catch {
    return null
  }
}

function writeCache(url, rec) {
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true })
    fs.writeFileSync(cachePath(url), JSON.stringify(rec))
  } catch {
    /* cache is best-effort */
  }
}

/** Normalise whitespace, typographic quotes and dashes so substring checks are robust. */
export function normalizeText(s) {
  return (s || '')
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[–—‑]/g, '-')
    .replace(/[\u00a0\u2009\u202f]/g, ' ')
    .replace(/\u00ad/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

async function renderPdf(url, t0) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const buf = new Uint8Array(await res.arrayBuffer())
  const { extractText, getDocumentProxy } = await import(require.resolve('unpdf'))
  const pdf = await getDocumentProxy(buf)
  const { text } = await extractText(pdf, { mergePages: true })
  return { ok: true, url, finalUrl: res.url, status: res.status, title: path.basename(new URL(res.url).pathname), chars: text.length, text, kind: 'pdf', ms: Date.now() - t0 }
}

/**
 * Render one URL. Returns { ok, url, finalUrl, status, title, chars, text, fetchedAt, fromCache }.
 * Never throws — a failure comes back as { ok:false, error } so a verify run
 * can report it per claim instead of aborting.
 */
export async function renderUrl(url, { noCache = false } = {}) {
  if (!noCache) {
    const hit = readCache(url)
    if (hit) return { ...hit, fromCache: true }
  }
  const t0 = Date.now()
  let page
  try {
    let rec
    if (/\.pdf(?:$|[?#])/i.test(url)) {
      rec = await renderPdf(url, t0)
    } else {
      const browser = await getBrowser()
      page = await browser.newPage({ userAgent: UA })
      let resp
      try {
        resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT_MS })
      } catch (e) {
        // A URL without .pdf that serves a PDF makes Chromium start a download.
        if (/download is starting/i.test(e.message)) rec = await renderPdf(url, t0)
        else throw e
      }
      if (!rec) {
        // Wait for hydration: poll text length rather than networkidle, which
        // never fires on pages that keep polling.
        await page
          .waitForFunction((min) => document.body && document.body.innerText.length > min, MIN_TEXT_CHARS, { timeout: HYDRATE_TIMEOUT_MS })
          .catch(() => {})
        // innerText = what is visible now. hiddenText = text in collapsed
        // accordions / tabs (display:none) that a reader can expand: support
        // articles put the whole answer behind collapsed sections. Scripts,
        // styles and templates are stripped so code never "matches" a quote.
        const { text, hiddenText, title } = await page.evaluate(() => {
          const clone = document.body.cloneNode(true)
          clone.querySelectorAll('script,style,noscript,template,svg,iframe').forEach((n) => n.remove())
          return { text: document.body.innerText, hiddenText: clone.textContent || '', title: document.title }
        })
        rec = { ok: true, url, finalUrl: page.url(), status: resp?.status() ?? null, title, chars: text.length, text, hiddenText, kind: 'html', ms: Date.now() - t0 }
      }
    }
    rec.fetchedAt = new Date().toISOString()
    rec.fromCache = false
    if (rec.status && rec.status >= 400) rec.warning = `HTTP ${rec.status} — treat as UNVERIFIED, not as evidence`
    else if (rec.chars < 400) rec.warning = 'very little text — likely a JS shell, 404, or bot wall'
    if (!rec.warning) writeCache(url, rec)
    return rec
  } catch (e) {
    return { ok: false, url, error: e.message, ms: Date.now() - t0, fetchedAt: new Date().toISOString() }
  } finally {
    if (page) await page.close().catch(() => {})
  }
}

/** Case-insensitive, quote-normalised substring check against rendered text. */
export function pageContains(rec, quote) {
  if (!rec?.ok) return false
  const q = normalizeText(quote).toLowerCase()
  return normalizeText(rec.text).toLowerCase().includes(q) || normalizeText(rec.hiddenText).toLowerCase().includes(q)
}

async function main() {
  const args = process.argv.slice(2)
  if (args.includes('--selftest')) {
    const rec = await renderUrl(SELFTEST.url, { noCache: true })
    await closeBrowser()
    const ok = rec.ok && pageContains(rec, SELFTEST.phrase)
    console.log(ok ? `SELFTEST OK (${rec.chars} chars in ${rec.ms}ms)` : `SELFTEST FAILED: ${JSON.stringify({ ...rec, text: rec.text?.slice(0, 200) }).slice(0, 400)}`)
    process.exit(ok ? 0 : 1)
  }
  const json = args.includes('--json')
  const noCache = args.includes('--no-cache')
  const grepIdx = args.indexOf('--grep')
  const grep = grepIdx !== -1 ? args[grepIdx + 1] : null
  const urls = args.filter((a, i) => !a.startsWith('--') && !(grepIdx !== -1 && i === grepIdx + 1))
  if (!urls.length) {
    console.error('usage: fetch-rendered.mjs [--json] [--no-cache] [--grep "phrase"] <url> [...]')
    process.exit(2)
  }
  const out = []
  for (const u of urls) {
    const rec = await renderUrl(u, { noCache })
    out.push(rec)
    if (json) continue
    if (!rec.ok) {
      console.log(`### ${u}\nFETCH FAILED: ${rec.error}\n`)
      continue
    }
    console.log(`### ${u} | ${rec.kind} | status ${rec.status} | ${rec.chars} chars | ${rec.fromCache ? 'cache' : rec.ms + 'ms'}${rec.warning ? ' | WARNING: ' + rec.warning : ''}`)
    if (grep) {
      const norm = normalizeText(rec.text) + ' ⟦collapsed sections⟧ ' + normalizeText(rec.hiddenText)
      const re = new RegExp(`.{0,160}${normalizeText(grep).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}.{0,160}`, 'gi')
      const hits = norm.match(re) || []
      console.log(hits.length ? hits.map((h) => `  … ${h} …`).join('\n') : '  (no match)')
    } else {
      console.log(rec.text)
    }
    console.log()
  }
  if (json) console.log(JSON.stringify(out, null, 2))
  await closeBrowser()
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  main().catch((e) => {
    console.error(e)
    process.exit(1)
  })
}
