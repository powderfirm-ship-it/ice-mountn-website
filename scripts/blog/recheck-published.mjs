#!/usr/bin/env node
// Weekly re-verification of every published or scheduled post's Claims Ledger.
// Ported from Tack Tools Pro. Run by .github/workflows/blog-ledger-recheck.yml
// (Mondays) and safe to run by hand:
//
//   node scripts/blog/recheck-published.mjs [--only <slug>] [--markdown <file>]
//
// Why: the gate runs when a draft is written and again when it is scheduled,
// but sources keep changing after a post is live — manufacturers rewrite
// support pages, agencies update guides, statutes are amended. This re-renders
// every ledger source and reports, per post:
//   🚨 drift / banned / structure / attest — needs a human
//   ⚠️ unverified — a source would not render; NOT evidence of falsity (iron
//      rule 2), retried next week, never "corrected" on this basis
// It never edits a post. --markdown writes the report for a GitHub issue.
// Exit 1 when any post needs action, so the workflow run shows red.

import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { REPO_ROOT, loadEnv } from './lib/env.mjs'
import { summarize, sourceUrlOf } from './lib/recheck.mjs'

const BLOG = path.join(REPO_ROOT, 'src/content/blog')
const SITE = 'https://www.icemountn.com/blog'
const args = process.argv.slice(2)
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null
const mdOut = args.includes('--markdown') ? args[args.indexOf('--markdown') + 1] : null

const dateOf = (md) => (md.match(/^date:\s*["']?(\d{4}-\d{2}-\d{2})["']?\s*$/m) || [, ''])[1]

function checkPost(slug) {
  const mdPath = path.join(BLOG, `${slug}.md`)
  const res = spawnSync(process.execPath, [path.join(REPO_ROOT, 'scripts/blog/verify-draft.mjs'), mdPath, '--json'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
  let fail = []
  try {
    fail = JSON.parse(res.stdout).fail ?? []
  } catch {
    fail = [`verify-draft produced no JSON (exit ${res.status}): ${(res.stderr || '').slice(0, 200)}`]
  }
  return { slug, date: dateOf(fs.readFileSync(mdPath, 'utf8')), fail }
}

function postLines(p) {
  const when = p.live ? `live since ${p.date}` : `scheduled ${p.date}`
  const items = []
  for (const f of p.byKind.drift) items.push(`- source changed: ${f.replace(/^ledger /, '')}`)
  for (const f of p.byKind.banned) items.push(`- banned claim: ${f.split(' — ').slice(1).join(' — ') || f}`)
  for (const f of p.byKind.structure) items.push(`- ${f}`)
  for (const f of p.byKind.attest) items.push(`- needs Malik's confirmation: ${f.split('awaiting confirmation by ')[1] ?? f}`)
  for (const f of p.byKind.unverified) items.push(`- could not render ${sourceUrlOf(f) ?? ''} (unverified — retry next week, not evidence of a false claim)`)
  return [`### [${p.slug}](${SITE}/${p.slug}) — ${when}`, ...items].join('\n')
}

loadEnv()
if (!fs.existsSync(BLOG)) {
  console.log('no src/content/blog — nothing to check')
  process.exit(0)
}
const slugs = fs
  .readdirSync(BLOG)
  .filter((f) => f.endsWith('.claims.json'))
  .map((f) => f.replace(/\.claims\.json$/, ''))
  .filter((s) => fs.existsSync(path.join(BLOG, `${s}.md`)))
  .filter((s) => !only || s === only)
  .sort()
const withoutLedger = fs.readdirSync(BLOG).filter((f) => f.endsWith('.md') && !fs.existsSync(path.join(BLOG, f.replace(/\.md$/, '.claims.json')))).length

const results = []
for (const slug of slugs) {
  const r = checkPost(slug)
  console.log(`${r.fail.length ? 'FAIL' : 'PASS'}  ${slug}${r.fail.length ? `\n  ${r.fail.join('\n  ')}` : ''}`)
  results.push(r)
}
const s = summarize(results, new Date().toISOString().slice(0, 10))

const headline = s.action.length
  ? `🚨 Blog source check — ${s.action.length} post${s.action.length === 1 ? '' : 's'} need${s.action.length === 1 ? 's' : ''} a look`
  : s.unverified.length
    ? `⚠️ Blog source check — all current, ${s.unverified.length} source${s.unverified.length === 1 ? '' : 's'} could not be loaded`
    : `✅ Blog source check — all ${s.ok.length} posts still match their sources`
const report = [
  `## ${headline}`,
  '',
  ...s.action.map(postLines),
  ...s.unverified.map(postLines),
  '',
  `_${results.length} posts with a Claims Ledger re-rendered · ${withoutLedger} posts have no ledger and are not checked · ${s.posts.filter((p) => p.byKind.format.length).length} posts have style-only issues (not escalated) · a failed load is never treated as a false claim · nothing is edited automatically._`,
].join('\n')
console.log(`\n${report}`)
if (mdOut) fs.writeFileSync(mdOut, report)

if (process.env.BLOG_SLACK_WEBHOOK_URL && (s.action.length || s.unverified.length)) {
  const res = await fetch(process.env.BLOG_SLACK_WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: `*${headline}*\n${report.slice(0, 2800)}` }) })
  console.log(res.ok ? 'posted to Slack' : `Slack webhook failed: ${res.status}`)
}
process.exit(s.action.length ? 1 : 0)
