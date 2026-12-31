#!/usr/bin/env node
// Exa web search for the blog-editorial skill (Phases 2 and 3).
//
// Why Exa and not WebSearch: WebSearch has no date filter and no domain
// allow-list beyond a handful, which makes "what did competitors publish in
// the last 7 days" and "what ranks for keyword X today" noisy. Exa supports
// startPublishedDate + includeDomains and costs ~$0.005–0.01 per query.
// EXA_API_KEY lives in .env.local. Results are CANDIDATES for the Claims
// Ledger, never verified facts — verification always goes through
// fetch-rendered.mjs against the primary page.
//
// Usage:
//   node scripts/blog/exa-search.mjs "query" [--days 7] [--n 10] [--domains a.com,b.com]
//                                    [--exclude x.com] [--highlights] [--json]

import { loadEnv } from './lib/env.mjs'

function arg(name, dflt) {
  const i = process.argv.indexOf(name)
  return i === -1 ? dflt : process.argv[i + 1]
}

async function main() {
  loadEnv()
  if (!process.env.EXA_API_KEY) {
    // Optional for Ice Mount'n: without a key the skill falls back to WebSearch.
    console.error('EXA_API_KEY not set in .env.local: use WebSearch for this step instead (results are candidates either way).')
    process.exit(3)
  }
  const FLAGS_WITH_VALUE = new Set(['--days', '--n', '--domains', '--exclude'])
  const argv = process.argv.slice(2)
  const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && FLAGS_WITH_VALUE.has(argv[i - 1])))
  const q = positional[0]
  if (!q) {
    console.error('usage: exa-search.mjs "query" [--days N] [--n N] [--domains a,b] [--exclude a,b] [--highlights] [--json]')
    process.exit(2)
  }
  const days = Number(arg('--days', 0))
  const n = Number(arg('--n', 10))
  const domains = arg('--domains', '')
  const exclude = arg('--exclude', '')
  const body = { query: q, type: 'auto', numResults: Math.min(n, 25) }
  if (days > 0) body.startPublishedDate = new Date(Date.now() - days * 86400e3).toISOString()
  if (domains) body.includeDomains = domains.split(',').map((s) => s.trim()).filter(Boolean)
  if (exclude) body.excludeDomains = exclude.split(',').map((s) => s.trim()).filter(Boolean)
  if (process.argv.includes('--highlights')) body.contents = { highlights: { maxCharacters: 300, numSentences: 2 } }

  const res = await fetch('https://api.exa.ai/search', {
    method: 'POST',
    headers: { 'x-api-key': process.env.EXA_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok || data.error) {
    console.error('Exa error:', data.error || res.status)
    process.exit(1)
  }
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(data.results, null, 2))
    return
  }
  console.log(`# Exa: "${q}"${days ? ` (last ${days}d)` : ''} — ${data.results.length} results, cost $${data.costDollars?.total ?? '?'}`)
  for (const r of data.results) {
    console.log(`- ${(r.publishedDate || '').slice(0, 10) || '????-??-??'} | ${r.title || '(untitled)'}\n  ${r.url}`)
    if (r.highlights?.length) console.log(`  > ${r.highlights[0].replace(/\s+/g, ' ').slice(0, 300)}`)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
