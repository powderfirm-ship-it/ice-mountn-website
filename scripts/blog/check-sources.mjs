#!/usr/bin/env node
// Phase 2 tripwire: re-render every source in the verified-source table and
// report any quote that is no longer on its page. Sources change silently —
// a manufacturer rewrites a support article, an agency publishes a new guide.
//
//   node scripts/blog/check-sources.mjs [--no-cache]
//
// Output per source: OK / CHANGED (page loads, quote gone — a human must
// re-read the page and update facts-and-citations.md, verified-sources.json and
// any post that cites the old wording) / UNVERIFIED (page did not load — NOT
// evidence of a change; retry next run). Exit 1 if anything CHANGED.

import fs from 'node:fs'
import path from 'node:path'
import { REPO_ROOT } from './lib/env.mjs'
import { renderUrl, pageContains, closeBrowser } from './fetch-rendered.mjs'

const file = path.join(REPO_ROOT, '.claude/skills/blog-editorial/references/verified-sources.json')
const { sources, rendered } = JSON.parse(fs.readFileSync(file, 'utf8'))
const noCache = process.argv.includes('--no-cache')

let changed = 0
let unverified = 0
console.log(`# Verified-source check (table last confirmed ${rendered})`)
for (const s of sources) {
  const rec = await renderUrl(s.url, { noCache })
  if (!rec.ok || (rec.status && rec.status >= 400) || rec.chars < 400) {
    unverified++
    console.log(`UNVERIFIED  ${s.topic} — ${rec.error ?? rec.warning ?? `HTTP ${rec.status}`} — ${s.url}`)
    continue
  }
  const missing = s.quotes.filter((q) => !pageContains(rec, q))
  if (missing.length) {
    changed++
    console.log(`CHANGED     ${s.topic} — ${s.url}\n${missing.map((q) => `            missing: "${q.slice(0, 120)}"`).join('\n')}`)
  } else console.log(`OK          ${s.topic} (${s.quotes.length} quote${s.quotes.length === 1 ? '' : 's'})`)
}
await closeBrowser()
console.log(`\n${sources.length} sources · ${changed} changed · ${unverified} unverified`)
process.exit(changed ? 1 : 0)
