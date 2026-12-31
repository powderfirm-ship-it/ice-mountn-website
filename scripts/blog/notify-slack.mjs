#!/usr/bin/env node
// Post the weekly editorial run to the Ice Mount'n Slack workspace: one
// "📖 Read & approve" button per post. It opens a signed, single-post link to
// /blog-review/<slug> on the live site, where Malik reads the post and taps
// Approve; blog-publish.yml then publishes that post. No GitHub or Vercel login.
//
//   node scripts/blog/notify-slack.mjs <report.md> --pr <url|number|branch> [--dry-run]
//
// Token: BLOG_SLACK_BOT_TOKEN (env / .env.local / Doppler kanji-vault/prd
// SLACK_BOT_TOKEN_ADMIN__ICE_MOUNTN). Channel: BLOG_SLACK_CHANNEL or
// references/notify.json "slack_channel". The bot has chat:write.public, so it
// can post in any public channel without being invited.
//
// Links are signed with BLOG_REVIEW_SECRET (Doppler kanji-vault/prd
// BLOG_REVIEW_SECRET__ICE_MOUNTN; the same value is in Vercel production) and
// last 14 days. Re-run this script to send fresh ones. Without the secret the
// message falls back to a pull request button. --dry-run redacts the links.

import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { REPO_ROOT, secret } from './lib/env.mjs'
import { reviewUrl } from './lib/review-token.mjs'

const GREEN = '#2eb67d'
const YELLOW = '#f2c744'
const RED = '#DC3545'

const args = process.argv.slice(2)
const flag = (name, dflt) => (args.includes(name) ? args[args.indexOf(name) + 1] : dflt)
const dry = args.includes('--dry-run')
const reportPath = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--pr')
const prArg = flag('--pr')

if (!reportPath || !fs.existsSync(reportPath)) {
  console.error('usage: notify-slack.mjs <docs/blog-editorial-runs/YYYY-MM-DD.md> --pr <url|number> [--dry-run]')
  process.exit(2)
}

const gh = (...a) => execFileSync('gh', a, { cwd: REPO_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const clean = (t) => t.replace(/\*\*/g, '').replace(/`/g, '').replace(/\s+/g, ' ').trim()
const clip = (t, n) => (t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t)

function section(md, heading) {
  const m = md.match(new RegExp(`^## ${heading}[^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm'))
  return m ? m[1].trim() : ''
}

function bullets(md, heading, n = 4) {
  return section(md, heading)
    .split('\n')
    .filter((l) => l.startsWith('- '))
    .slice(0, n)
    .map((l) => clip(clean(l.slice(2)), 200))
    .filter((l) => !/^none\b/i.test(l))
}

/** Rows of the "Posts scheduled in this PR" table. */
export function postRows(md) {
  return section(md, 'Posts scheduled in this PR')
    .split('\n')
    .filter((l) => l.startsWith('|') && !/^\|\s*-/.test(l) && !/^\|\s*Post\s*\|/i.test(l))
    .map((l) => l.split('|').map((c) => c.trim()).filter(Boolean))
    .filter((c) => c.length >= 5)
    .map((c) => {
      const raw = clean(c[0])
      const m = raw.match(/([a-z0-9]+(?:-[a-z0-9]+)*)\.md\b/)
      const slug = m ? m[1] : null
      const title = (m ? raw.slice(raw.indexOf(m[0]) + m[0].length) : raw).replace(/^[\s:—–-]+/, '').replace(/\*/g, '').trim() || slug
      return { slug, title, words: c[1], live: c[2], rows: (c[3].match(/^\d+/) || [c[3]])[0], pass: /PASS/.test(c[4]) }
    })
}

function prInfo(arg) {
  if (!arg) return null
  const json = JSON.parse(gh('pr', 'view', String(arg), '--json', 'number,url,title,headRefName'))
  return json
}

async function main() {
  const md = fs.readFileSync(reportPath, 'utf8')
  const title = (md.match(/^# (.+)$/m) || [, path.basename(reportPath)])[1]
  const skipped = /\(SKIPPED\)/i.test(title)
  const posts = postRows(md)
  const pr = prInfo(prArg)
  const key = pr && posts.length ? secret('BLOG_REVIEW_SECRET') : undefined
  if (pr && posts.length && !key) console.error('No BLOG_REVIEW_SECRET (env, .env.local or Doppler): sending a pull request button instead of approve links')

  const sourceChange = section(md, 'Source change detected')
  const changed = sourceChange && !/^none\b/i.test(clean(sourceChange))
  const color = skipped ? RED : posts.length ? (changed ? YELLOW : GREEN) : YELLOW
  const headline = skipped
    ? '⏭️ *Blog run skipped at preflight*'
    : posts.length
      ? `📝 *Blog: ${posts.length} post${posts.length === 1 ? '' : 's'} ready for you to approve*`
      : '⚠️ *Blog run finished with no posts this week*'

  const blocks = []
  if (posts.length) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: posts
          .map((p) => `${p.pass ? '✅' : '❌'} *${p.title}*\ngoes live ${p.live} · ${p.words} words · ${p.rows} fact-checked sources · gate ${p.pass ? 'PASS' : 'FAIL'}`)
          .join('\n\n'),
      },
    })
    const buttons = []
    for (const p of posts.filter((x) => x.slug && x.pass).slice(0, 4)) {
      if (key) buttons.push({ type: 'button', style: 'primary', text: { type: 'plain_text', text: clip(`📖 Read & approve: ${p.title}`, 75) }, url: reviewUrl({ slug: p.slug, ref: pr.headRefName }, key) })
    }
    if (pr && !buttons.length) buttons.push({ type: 'button', text: { type: 'plain_text', text: 'Open the pull request' }, url: pr.url })
    if (buttons.length) blocks.push({ type: 'actions', elements: buttons })
  } else {
    const why = clip(clean(section(md, 'Blocked / deferred') || section(md, 'Why') || ''), 600)
    blocks.push({ type: 'section', text: { type: 'mrkdwn', text: why || '_See the run report._' } })
    if (pr) blocks.push({ type: 'actions', elements: [{ type: 'button', text: { type: 'plain_text', text: 'Open the run report PR' }, url: pr.url }] })
  }

  const blocked = bullets(md, 'Blocked / deferred', 3)
  if (posts.length && blocked.length) blocks.push({ type: 'section', text: { type: 'mrkdwn', text: `*Blocked / deferred*\n${blocked.map((b) => `• ${b}`).join('\n')}` } })
  const attest = bullets(md, 'Blocked on attestation', 4)
  if (attest.length) blocks.push({ type: 'section', text: { type: 'mrkdwn', text: `*Waiting on your confirmation*\n${attest.map((b) => `• ${b}`).join('\n')}` } })
  if (changed) blocks.push({ type: 'section', text: { type: 'mrkdwn', text: `🚨 *A source changed*\n${clip(clean(sourceChange), 500)}` } })

  const ctx = [
    key ? 'Each button opens one post; the Approve button is at the bottom of the page. Skip a post and it stays unpublished. Links last 14 days.' : null,
    posts.length ? 'An approved post goes live at 00:00 UTC on its date (4–5pm the day before in LA).' : null,
    `Report: ${path.relative(REPO_ROOT, path.resolve(reportPath))}`,
  ].filter(Boolean)
  blocks.push({ type: 'context', elements: [{ type: 'mrkdwn', text: ctx.join(' · ') }] })

  const channel = process.env.BLOG_SLACK_CHANNEL || readChannel()
  const payload = { channel, text: headline, attachments: [{ color, blocks }], unfurl_links: false, unfurl_media: false }

  if (dry) {
    console.log(JSON.stringify(payload, null, 2).replace(/(blog-review\/open\?t=)[^"]+/g, '$1<signed>')) // a printed link would be a working one
    return
  }
  if (!channel) {
    console.error('No channel: set BLOG_SLACK_CHANNEL or "slack_channel" in .claude/skills/blog-editorial/references/notify.json')
    process.exit(2)
  }
  const token = secret('BLOG_SLACK_BOT_TOKEN')
  if (!token) {
    console.error('No Slack bot token (env, .env.local or Doppler kanji-vault/prd SLACK_BOT_TOKEN_ADMIN__ICE_MOUNTN)')
    process.exit(2)
  }
  payload.channel = await resolveChannel(channel, token)
  const res = await fetch('https://slack.com/api/chat.postMessage', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  })
  const out = await res.json()
  console.log(out.ok ? `posted to Slack (${channel}, ts ${out.ts})` : `Slack error: ${out.error}`)
  process.exit(out.ok ? 0 : 1)
}

/** Channel IDs pass through; a name ("blog" / "#blog") is looked up among public channels. */
async function resolveChannel(channel, token) {
  if (/^[CG][A-Z0-9]{8,}$/.test(channel)) return channel
  const name = channel.replace(/^#/, '')
  let cursor = ''
  do {
    const r = await fetch(`https://slack.com/api/conversations.list?types=public_channel&exclude_archived=true&limit=200${cursor ? `&cursor=${cursor}` : ''}`, {
      headers: { Authorization: `Bearer ${token}` },
    }).then((x) => x.json())
    if (!r.ok) throw new Error(`conversations.list: ${r.error}`)
    const hit = r.channels.find((c) => c.name === name)
    if (hit) return hit.id
    cursor = r.response_metadata?.next_cursor || ''
  } while (cursor)
  console.error(`Slack channel #${name} not found in the Ice Mount'n workspace — create it as a PUBLIC channel (the bot posts via chat:write.public).`)
  process.exit(2)
}

function readChannel() {
  try {
    return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '.claude/skills/blog-editorial/references/notify.json'), 'utf8')).slack_channel || ''
  } catch {
    return ''
  }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  main().catch((e) => {
    console.error(e)
    process.exit(1)
  })
}
