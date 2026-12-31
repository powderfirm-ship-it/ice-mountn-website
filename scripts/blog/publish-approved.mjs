#!/usr/bin/env node
// Publish one approved post from the weekly editorial branch to main. Run by
// .github/workflows/blog-publish.yml when Malik taps Approve on
// /blog-review/{slug}.
//
//   node scripts/blog/publish-approved.mjs <slug> --branch blog/editorial-YYYY-MM-DD --sha <commit> [--dry-run]
//
// Needs a clean checkout with full history; it moves HEAD to origin/main, so
// run it by hand only in a throwaway clone. --dry-run stops before the push and
// prints the Slack message instead of sending it.
//
// What it does, each attempt from a fresh origin/main:
//   1. Post already on main → nothing to do (double tap). Branch moved past the
//      approved commit → stop: Malik has not read what is there now.
//   2. Copy ONLY that post, its ledger and its photos from the approved commit,
//      plus the run's bookkeeping (backlog, reports, source references). Code on
//      the branch is never copied or run; other posts stay unpublished.
//   3. Re-date to the next open Tue/Thu if the date has passed or is taken.
//   4. Re-run the fact gate. FAIL → nothing is committed.
//   5. Commit and push to main. If main moved meanwhile, start again from 1.
//   6. Once every post of the run is on main, close the PR and delete the branch.
// Every outcome is reported to Slack #blog.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { REPO_ROOT, secret } from './lib/env.mjs'
import { choosePublishDate, todayUtc } from './lib/schedule.mjs'

const BLOG = 'src/content/blog'
const BOOKKEEPING = ['docs/blog-backlog.md', 'docs/blog-citation-tracking.md', 'docs/blog-editorial-runs', '.claude/skills/blog-editorial/references', `${BLOG}/drafts`]
const MAX_ATTEMPTS = 4

const argv = process.argv.slice(2)
const flag = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined)
const slug = argv[0]
const branch = flag('--branch')
const sha = flag('--sha')
const dry = argv.includes('--dry-run')

const abs = (p) => path.join(REPO_ROOT, p)
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: REPO_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024, ...opts })
const git = (...a) => run('git', a).trim()
const lines = (s) => s.split('\n').filter(Boolean)

/** File contents at a commit as a Buffer, or null when absent. Only regular files (no symlinks). */
function fileAt(rev, p) {
  const entry = git('ls-tree', rev, '--', p)
  if (!entry) return null
  if (!/^100(644|755) blob /.test(entry)) throw new Error(`${p} is not a regular file on ${rev}`)
  return run('git', ['show', `${rev}:${p}`], { encoding: 'buffer' })
}

function write(p, buf) {
  fs.mkdirSync(path.dirname(abs(p)), { recursive: true })
  fs.writeFileSync(abs(p), buf)
  git('add', '--', p)
}

const dateOf = (md) => (md.match(/^date:\s*["']?(\d{4}-\d{2}-\d{2})["']?\s*$/m) || [])[1]
const titleOf = (md) => (md.match(/^title:\s*(["']?)(.+?)\1\s*$/m) || [, , slug])[2]

/** Bring one bookkeeping file over; when both sides edited the same lines, main wins. */
function mergeBookkeeping(p, base) {
  const theirs = fileAt(sha, p)
  const ours = fileAt('HEAD', p)
  if (!theirs || (ours && ours.equals(theirs))) return
  const before = fileAt(base, p)
  if (!ours || (before && ours.equals(before))) return write(p, theirs)

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-merge-'))
  const files = { ours, before: before ?? Buffer.alloc(0), theirs }
  for (const [name, buf] of Object.entries(files)) fs.writeFileSync(path.join(tmp, name), buf)
  const merged = run('git', ['merge-file', '-p', '--ours', path.join(tmp, 'ours'), path.join(tmp, 'before'), path.join(tmp, 'theirs')], { encoding: 'buffer' })
  if (p.endsWith('.json')) {
    try {
      JSON.parse(merged.toString())
    } catch {
      console.log(`kept main's ${p}: the merged file is not valid JSON`)
      return
    }
  }
  write(p, merged)
}

/** Posts the editorial branch adds that main does not have yet. */
function unpublishedPosts(base) {
  return lines(git('diff', '--name-only', '--no-renames', '--diff-filter=A', base, sha, '--', BLOG))
    .map((p) => (p.match(/^src\/content\/blog\/([a-z0-9-]+)\.md$/) || [])[1])
    .filter((s) => s && !git('ls-tree', 'HEAD', '--', `${BLOG}/${s}.md`))
}

async function slack(text, color, body = []) {
  const token = dry ? null : secret('BLOG_SLACK_BOT_TOKEN')
  const channel = JSON.parse(fs.readFileSync(abs('.claude/skills/blog-editorial/references/notify.json'), 'utf8')).slack_channel
  if (!token) return console.log(`[Slack not sent${dry ? ': dry run' : ': no token'}]\n${text}\n${body.join('\n')}`)
  const blocks = body.length ? [{ type: 'section', text: { type: 'mrkdwn', text: body.join('\n').slice(0, 2900) } }] : []
  const out = await fetch('https://slack.com/api/chat.postMessage', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ channel, text, attachments: [{ color, blocks }], unfurl_links: false }),
    signal: AbortSignal.timeout(15_000),
  }).then((r) => r.json())
  if (!out.ok) return console.error(`Slack error: ${out.error}`)
  // Tells the workflow's failure step that Slack already has the reason.
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'reported=true\n')
}

async function stop(title, reason) {
  await slack(`❌ *Approved, but not published:* ${title}`, '#DC3545', reason)
  process.exitCode = 1
}

function laTime(date) {
  return new Date(`${date}T00:00:00Z`).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric' })
}

/** One try from a fresh main. Returns the outcome, or null when main moved and it must start again. */
async function attempt() {
  git('fetch', '-q', '--prune', 'origin')
  git('checkout', '-q', '--force', '--detach', 'origin/main')
  const md = `${BLOG}/${slug}.md`
  if (fileAt('HEAD', md)) {
    console.log(`${slug} is already on main. Nothing to do.`)
    return { done: true }
  }

  const head = lines(git('for-each-ref', '--format=%(objectname)', `refs/remotes/origin/${branch}`))[0]
  if (!head) return { done: true, stop: ['The weekly pull request branch no longer exists. Nothing was published.'] }
  if (head !== sha) return { done: true, stop: ['The post was edited after you approved it. Open it again from Slack, read the latest version, and approve that.'] }

  const source = fileAt(sha, md)?.toString()
  const ledger = fileAt(sha, `${BLOG}/${slug}.claims.json`)
  if (!source || !ledger) return { done: true, stop: ['The post or its fact ledger is missing from the pull request.'] }
  const title = titleOf(source)

  const base = git('merge-base', 'HEAD', sha)
  for (const p of lines(git('diff', '--name-only', '--no-renames', '--diff-filter=AM', base, sha, '--', ...BOOKKEEPING))) mergeBookkeeping(p, base)
  // A post that began as a blocked draft must not stay in drafts/ too.
  for (const ext of ['md', 'claims.json']) {
    const draft = `${BLOG}/drafts/${slug}.${ext}`
    if (fileAt('HEAD', draft)) git('rm', '-q', '--', draft)
  }

  const taken = fs.readdirSync(abs(BLOG)).filter((f) => f.endsWith('.md')).map((f) => dateOf(fs.readFileSync(abs(`${BLOG}/${f}`), 'utf8'))).filter(Boolean)
  const planned = dateOf(source)
  const date = choosePublishDate({ date: planned, today: todayUtc(), taken })
  if (!planned) return { done: true, title, stop: ['The post has no valid date.'] }
  write(md, date === planned ? source : source.replace(/^date:.*$/m, `date: "${date}"`))
  write(`${BLOG}/${slug}.claims.json`, ledger)
  for (const img of new Set(source.match(/\/images\/[\w./-]+\.(?:webp|jpe?g|png|avif)/g) ?? [])) {
    const buf = img.includes('..') ? null : fileAt(sha, `public${img}`)
    if (buf) write(`public${img}`, buf) // missing images are caught by the gate
  }

  // --unverified-ok: some government sites block GitHub's servers. The strict
  // check already passed on the Kanji Mac before the post was offered for review.
  const gate = spawnSync(process.execPath, [abs('scripts/blog/verify-draft.mjs'), abs(md), '--json', '--unverified-ok'], { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
  let report
  try {
    report = JSON.parse(gate.stdout)
  } catch {
    return { done: true, title, stop: ['The fact check crashed. Details are in the GitHub Actions log.'], log: gate.stderr }
  }
  console.log(JSON.stringify(report, null, 2))
  if (gate.status !== 0 || !report.ok) {
    return { done: true, title, stop: ['The last fact check failed. A source page may have changed since the post was written:', ...report.fail.slice(0, 6).map((f) => `• ${f.slice(0, 280)}`)] }
  }
  const unread = report.warn.filter((w) => w.includes('could not render')).length

  const redated = date === planned ? '' : ` (moved from ${planned}: that date had passed or was taken)`
  const message = `content(blog): publish ${slug} for ${date}\n\nApproved on the review page at ${sha.slice(0, 7)} (${branch}). Fact gate re-run: PASS, ${report.claims} ledger rows${unread ? `, ${unread} not re-read (source blocks GitHub)` : ''}.${redated ? `\nRe-dated${redated}.` : ''}`
  git('commit', '-q', `--author=${git('log', '-1', '--format=%an <%ae>', sha)}`, '-m', message)

  if (!dry) {
    try {
      git('push', '-q', 'origin', 'HEAD:main')
    } catch (e) {
      console.log(`push to main refused, starting again from the new main: ${String(e.stderr ?? e.message).slice(0, 300)}`)
      return null
    }
  }
  return { done: true, title, date, redated, unread, rows: report.claims, remaining: unpublishedPosts(base) }
}

/** Every post of the run is on main: close the pull request and remove its branch. */
function finishRun() {
  if (dry) return console.log('[dry run] would close the PR and delete the branch')
  try {
    const pr = run('gh', ['pr', 'list', '--head', branch, '--state', 'open', '--json', 'number', '--jq', '.[0].number // empty']).trim()
    if (pr) run('gh', ['pr', 'close', pr, '--comment', 'Every post in this run was approved on the review page and is now on `main`. Nothing left to merge.'])
    git('push', '-q', `--force-with-lease=${branch}:${sha}`, 'origin', `:refs/heads/${branch}`)
  } catch (e) {
    console.error(`could not close the pull request: ${e.stderr ?? e.message}`) // cosmetic: the post is published
  }
}

async function main() {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug ?? '') || !/^blog\/editorial-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(branch ?? '') || !/^[0-9a-f]{40}$/.test(sha ?? '')) {
    console.error('usage: publish-approved.mjs <slug> --branch blog/editorial-… --sha <40-hex commit> [--dry-run]')
    process.exit(2)
  }
  if (git('status', '--porcelain')) {
    console.error('The checkout has uncommitted changes. Run this in a clean clone.')
    process.exit(2)
  }

  let r = null
  for (let i = 0; i < MAX_ATTEMPTS && !r; i++) r = await attempt()
  if (!r) return stop(slug, ['GitHub refused the update to the site several times. Open the post again from Slack and approve it once more.'])
  if (r.log) console.error(r.log)
  if (r.stop) return stop(r.title ?? slug, r.stop)
  if (!r.date) return

  await slack(`✅ *Approved and scheduled:* ${r.title}`, '#2eb67d', [
    `Goes live *${laTime(r.date)}* Los Angeles time${r.redated}: https://www.icemountn.com/blog/${slug}`,
    `Facts checked again: ${r.rows} sourced claims, no problems found${r.unread ? ` (${r.unread} could not be re-read from GitHub; they passed on the weekly run)` : ''}.`,
    r.remaining.length ? `Still waiting for you: ${r.remaining.length} more post${r.remaining.length === 1 ? '' : 's'} from this week.` : 'That was the last post from this week.',
  ])
  if (!r.remaining.length) finishRun()
}

main().catch(async (e) => {
  console.error(e.stderr?.toString() || e)
  await stop(slug, ['The publish job crashed. Details are in the GitHub Actions log.']).catch(() => {})
  process.exit(1)
})
