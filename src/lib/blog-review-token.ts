import crypto from 'crypto'

/**
 * Signed links for approving a blog post from Slack (ported from Tack Tools Pro).
 *
 * The weekly editorial run (scripts/blog/notify-slack.mjs, on the Kanji Mac)
 * signs one token per post for the "Read & approve" button. The button opens
 * /api/blog-review/open, which moves the token into an httpOnly cookie and
 * redirects to /blog-review/{slug}. The token is never in the page's own URL,
 * so Clarity, GA4 and the Meta Pixel (loaded on every page) never see it.
 *
 * A token names one post on one editorial branch and an expiry; it authorises
 * publishing that post and nothing else. Format `<base64url JSON>.<base64url
 * HMAC-SHA256>` MUST match scripts/blog/lib/review-token.mjs, which signs it.
 *
 * Secret: BLOG_REVIEW_SECRET (Vercel production + Doppler kanji-vault/prd).
 */

export type BlogReviewToken = { slug: string; ref: string; exp: number }

export const BLOG_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
/** Only branches the weekly run creates. */
export const EDITORIAL_REF_RE = /^blog\/editorial-[a-z0-9]+(?:-[a-z0-9]+)*$/

export const reviewCookieName = (slug: string) => `im_review_${slug}`

/** The payload, or null for a bad signature, expired token, or malformed field. */
export function verifyBlogReviewToken(token: string | null | undefined): BlogReviewToken | null {
  const key = process.env.BLOG_REVIEW_SECRET
  if (!key || !token) return null

  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [encoded, sig] = parts

  const expected = crypto.createHmac('sha256', key).update(encoded).digest()
  const given = Buffer.from(sig, 'base64url')
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null

  try {
    const p = JSON.parse(Buffer.from(encoded, 'base64url').toString()) as BlogReviewToken
    if (typeof p.slug !== 'string' || !BLOG_SLUG_RE.test(p.slug)) return null
    if (typeof p.ref !== 'string' || !EDITORIAL_REF_RE.test(p.ref)) return null
    if (typeof p.exp !== 'number' || p.exp < Date.now()) return null
    return p
  } catch {
    return null
  }
}
