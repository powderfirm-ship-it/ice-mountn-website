#!/usr/bin/env node
// Move gate-passing drafts into src/content/blog/ with a publish date, so the
// weekly editorial pull request carries them as scheduled posts.
//
//   node scripts/blog/schedule-drafts.mjs <slug> [<slug> ...] [--min-days 5]
//
// For each slug, in order:
//   1. drafts/<slug>.md + drafts/<slug>.claims.json must both exist.
//   2. Pick the next open Tuesday or Thursday at least --min-days out (default 5,
//      so Malik has the week to review the PR) that no other post holds.
//   3. Rewrite `date:` and move the pair into src/content/blog/.
//   4. Re-run the fact gate on the NEW path. FAIL → move the pair back to
//      drafts/ (date restored) and report it; nothing half-moved is left behind.
//
// This never merges or deploys anything. Publishing is Malik approving the post;
// a merged post goes live at 00:00 UTC on its date (hourly ISR on /blog).
// publish-approved.mjs re-dates a post that is approved after its date.

import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { REPO_ROOT } from './lib/env.mjs'
import { choosePublishDate, todayUtc } from './lib/schedule.mjs'

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const BLOG = path.join(REPO_ROOT, 'src/content/blog')
const DRAFTS = path.join(BLOG, 'drafts')

const args = process.argv.slice(2)
const minDays = args.includes('--min-days') ? Number(args[args.indexOf('--min-days') + 1]) : 5
const slugs = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--min-days')

const dateOf = (md) => (md.match(/^date:\s*["']?(\d{4}-\d{2}-\d{2})["']?\s*$/m) || [])[1]
const taken = () =>
  fs.readdirSync(BLOG).filter((f) => f.endsWith('.md')).map((f) => dateOf(fs.readFileSync(path.join(BLOG, f), 'utf8'))).filter(Boolean)
const setDate = (md, d) => (/^date:.*$/m.test(md) ? md.replace(/^date:.*$/m, `date: "${d}"`) : md.replace(/^---\n/, `---\ndate: "${d}"\n`))

if (!slugs.length || slugs.some((s) => !SLUG_RE.test(s))) {
  console.error('usage: schedule-drafts.mjs <slug> [<slug> ...] [--min-days 5]')
  process.exit(2)
}

const earliest = new Date(Date.now() + minDays * 86400e3).toISOString().slice(0, 10)
const out = []
for (const slug of slugs) {
  const src = { md: path.join(DRAFTS, `${slug}.md`), claims: path.join(DRAFTS, `${slug}.claims.json`) }
  const dst = { md: path.join(BLOG, `${slug}.md`), claims: path.join(BLOG, `${slug}.claims.json`) }
  if (!fs.existsSync(src.md) || !fs.existsSync(src.claims)) {
    out.push({ slug, ok: false, reason: 'draft .md or .claims.json missing in drafts/' })
    continue
  }
  if (fs.existsSync(dst.md)) {
    out.push({ slug, ok: false, reason: `src/content/blog/${slug}.md already exists` })
    continue
  }
  const original = fs.readFileSync(src.md, 'utf8')
  const date = choosePublishDate({ date: undefined, today: earliest < todayUtc() ? todayUtc() : earliest, taken: taken() })
  fs.writeFileSync(dst.md, setDate(original, date))
  fs.renameSync(src.claims, dst.claims)
  fs.unlinkSync(src.md)

  const gate = spawnSync(process.execPath, [path.join(REPO_ROOT, 'scripts/blog/verify-draft.mjs'), dst.md], { cwd: REPO_ROOT, encoding: 'utf8' })
  const gateOut = `${gate.stdout ?? ''}${gate.stderr ?? ''}`
  if (gate.status !== 0) {
    fs.writeFileSync(src.md, original)
    fs.renameSync(dst.claims, src.claims)
    fs.unlinkSync(dst.md)
    out.push({ slug, ok: false, reason: 'gate FAIL on the scheduled path — left in drafts/', gate: gateOut.split('\n').filter((l) => l.startsWith('FAIL')) })
    continue
  }
  const rows = (gateOut.match(/ledger rows (\d+)/) || [, '?'])[1]
  const words = (gateOut.match(/words (\d+)/) || [, '?'])[1]
  out.push({ slug, ok: true, date, rows, words })
}

for (const r of out) {
  if (r.ok) console.log(`SCHEDULED  ${r.slug} → ${r.date} (gate PASS, ${r.words} words, ${r.rows} ledger rows)`)
  else console.log(`NOT SCHEDULED  ${r.slug}: ${r.reason}${r.gate ? '\n  ' + r.gate.join('\n  ') : ''}`)
}
process.exit(out.every((r) => r.ok) ? 0 : 1)
