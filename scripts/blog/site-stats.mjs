#!/usr/bin/env node
// Phase 1 (performance) for the Ice Mount'n blog: blog pageviews by URL and
// referrer from Microsoft Clarity's Data Export API. Optional — without
// CLARITY_API_TOKEN in .env.local it exits 3 and the run report says
// "performance: not measured" instead of guessing.
//
// Clarity caps Data Export at 10 calls per project per day; this makes two.
//
//   node scripts/blog/site-stats.mjs [--days 3]     # Clarity allows 1–3 days
//
// Generate the token in Clarity: Settings → Data Export → Generate new API token.

import { loadEnv } from './lib/env.mjs'

loadEnv()
const token = process.env.CLARITY_API_TOKEN
if (!token) {
  console.error('CLARITY_API_TOKEN not set in .env.local — skip Phase 1 and write "performance: not measured" in the report.')
  process.exit(3)
}
const days = Math.min(3, Math.max(1, Number(process.argv[process.argv.indexOf('--days') + 1]) || 3))

async function q(dimension) {
  const url = `https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays=${days}&dimension1=${dimension}`
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new Error(`Clarity ${dimension}: HTTP ${res.status} ${await res.text()}`)
  return res.json()
}

const rowsOf = (data, metric, key) =>
  (data.find((m) => m.metricName === metric)?.information ?? []).map((r) => ({ key: r[key], sessions: Number(r.sessionsCount ?? 0) }))

const byUrl = rowsOf(await q('URL'), 'Traffic', 'Url').filter((r) => /\/blog(\/|$)/.test(r.key ?? ''))
const byRef = rowsOf(await q('Referrer'), 'Traffic', 'Referrer')

console.log(`# Blog traffic — Clarity, last ${days} day(s)`)
console.log('| URL | sessions |\n|---|---|')
for (const r of byUrl.sort((a, b) => b.sessions - a.sessions)) console.log(`| ${r.key} | ${r.sessions} |`)
if (!byUrl.length) console.log('| (no /blog sessions) | 0 |')
console.log('\n| Referrer (site-wide) | sessions |\n|---|---|')
for (const r of byRef.sort((a, b) => b.sessions - a.sessions).slice(0, 15)) console.log(`| ${r.key || '(direct)'} | ${r.sessions} |`)
