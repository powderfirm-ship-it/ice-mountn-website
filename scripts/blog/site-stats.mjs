#!/usr/bin/env node
// Phase 1 (performance) for the Ice Mount'n blog: site sessions, blog page
// visits and referrers from Microsoft Clarity's Data Export API. Optional —
// without a token (env, .env.local or Doppler) it exits 3 and the run report says
// "performance: not measured" instead of guessing.
//
// One API call per run (Clarity caps Data Export at 10 calls per project per day).
//
//   node scripts/blog/site-stats.mjs [--days 3]     # Clarity allows 1–3 days
//
// Generate the token in Clarity: Settings → Data Export → Generate new API token.

import { secret } from './lib/env.mjs'

// CLARITY_API_TOKEN from env/.env.local, else Doppler kanji-vault/prd CLARITY_API_TOKEN__ICE_MOUNTN.
const token = secret('CLARITY_API_TOKEN')
if (!token) {
  console.error('No Clarity token (env, .env.local or Doppler) — skip Phase 1 and write "performance: not measured" in the report.')
  process.exit(3)
}
const days = Math.min(3, Math.max(1, Number(process.argv[process.argv.indexOf('--days') + 1]) || 3))

// One call: the default response already carries PopularPages (url, visitsCount),
// ReferrerUrl (name, sessionsCount) and Traffic totals. Clarity caps Data
// Export at 10 calls per project per day.
const res = await fetch(`https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays=${days}`, {
  headers: { Authorization: `Bearer ${token}` },
})
if (!res.ok) {
  console.error(`Clarity: HTTP ${res.status} ${await res.text()}`)
  process.exit(1)
}
const data = await res.json()
const metric = (name) => data.find((m) => m.metricName === name)?.information ?? []

const traffic = metric('Traffic')[0] ?? {}
const pages = metric('PopularPages').map((r) => ({ url: r.url, visits: Number(r.visitsCount ?? 0) }))
const blog = pages.filter((p) => /\/blog(\/|$|\?)/.test(p.url ?? ''))
const refs = metric('ReferrerUrl').map((r) => ({ name: r.name, sessions: Number(r.sessionsCount ?? 0) }))

console.log(`# Site traffic — Clarity, last ${days} day(s)`)
console.log(`Sessions ${traffic.totalSessionCount ?? 0} (bots excluded; ${traffic.totalBotSessionCount ?? 0} bot sessions) · users ${traffic.distinctUserCount ?? 0}\n`)
console.log('| Blog page | visits |\n|---|---|')
for (const r of blog.sort((a, b) => b.visits - a.visits)) console.log(`| ${r.url} | ${r.visits} |`)
if (!blog.length) console.log('| (no /blog page in Clarity\'s popular pages) | 0 |')
console.log('\n| Referrer (site-wide) | sessions |\n|---|---|')
for (const r of refs.sort((a, b) => b.sessions - a.sessions).slice(0, 15)) console.log(`| ${r.name || '(direct)'} | ${r.sessions} |`)
console.log('\n_Clarity lists only its top pages; a blog post missing here has few or no visits, not necessarily zero._')
