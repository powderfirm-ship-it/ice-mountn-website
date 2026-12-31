// Pure helpers for scripts/blog/recheck-published.mjs (ported from Tack Tools Pro).
//
// verify-draft.mjs --json reports FAIL lines as plain strings. For a post that
// already passed the gate once, a FAIL now means different things, and they
// deserve different reactions:
//   drift       — a ledger quote is no longer on the live source page. The source
//                 changed; a human must re-read it and correct the post.
//   banned      — the post matches a banned-claim pattern added since it shipped.
//   unverified  — the source would not render. NOT evidence the claim is false
//                 (facts-and-citations.md iron rule 2); retry next week.
//   attest      — a first-party (attested://) row still awaiting Malik's confirmation.
//   format      — publish-time style rules (lengths, counts, image shape). Reported
//                 as a count, never escalated.
//   structure   — anything else.

export function classifyFailure(line) {
  if (/quote NOT found on live page/.test(line)) return 'drift'
  if (/could not render/.test(line)) return 'unverified'
  if (/^banned claim/.test(line)) return 'banned'
  if (/\(attested\) awaiting confirmation/.test(line)) return 'attest'
  if (/^(description is|tags must|image|faq has|body is|title is|\d+ (content )?H2 sections|no markdown table|date |no local link|cities|services)/.test(line)) return 'format'
  return 'structure'
}

export function sourceUrlOf(line) {
  const m = line.match(/(?:live page|render) (https?:\/\/\S+)/)
  return m ? m[1] : null
}

/**
 * @param {Array<{slug: string, date: string, fail: string[]}>} results
 * @param {string} today YYYY-MM-DD (UTC)
 */
export function summarize(results, today) {
  const posts = results.map((r) => {
    const byKind = { drift: [], banned: [], unverified: [], structure: [], attest: [], format: [] }
    for (const f of r.fail) byKind[classifyFailure(f)].push(f)
    const status =
      byKind.drift.length || byKind.banned.length || byKind.structure.length || byKind.attest.length
        ? 'action'
        : byKind.unverified.length
          ? 'unverified'
          : 'ok'
    return { ...r, live: r.date <= today, byKind, status }
  })
  return {
    posts,
    action: posts.filter((p) => p.status === 'action'),
    unverified: posts.filter((p) => p.status === 'unverified'),
    ok: posts.filter((p) => p.status === 'ok'),
  }
}
