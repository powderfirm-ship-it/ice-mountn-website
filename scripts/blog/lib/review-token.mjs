// Signs the "Read & approve" link in the weekly Slack post. Format MUST match
// src/lib/blog-review-token.ts, which verifies it on the site:
// `<base64url JSON {slug, ref, exp}>.<base64url HMAC-SHA256>`.
import crypto from 'node:crypto'

export const REVIEW_TOKEN_TTL_MS = 14 * 24 * 60 * 60 * 1000

export function signReviewToken({ slug, ref }, key, now = Date.now()) {
  const encoded = Buffer.from(JSON.stringify({ slug, ref, exp: now + REVIEW_TOKEN_TTL_MS })).toString('base64url')
  return `${encoded}.${crypto.createHmac('sha256', key).update(encoded).digest('base64url')}`
}

export function reviewUrl(post, key, base = 'https://www.icemountn.com') {
  return `${base}/api/blog-review/open?t=${encodeURIComponent(signReviewToken(post, key))}`
}
