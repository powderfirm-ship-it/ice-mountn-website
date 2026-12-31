import { NextResponse } from 'next/server'
import { reviewCookieName, verifyBlogReviewToken } from '@/lib/blog-review-token'

/**
 * GET /api/blog-review/open?t={token} — the Slack "Read & approve" button.
 * Moves the token into an httpOnly cookie and redirects to the clean review URL.
 * It publishes nothing, so Slack's link previews can fetch it safely.
 */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get('t')
  const payload = verifyBlogReviewToken(token)
  // No cookie on a bad link: the review page explains that it is invalid or expired.
  const res = NextResponse.redirect(new URL(`/blog-review/${payload?.slug ?? 'expired'}`, request.url), 303)
  res.headers.set('Cache-Control', 'no-store')
  res.headers.set('Referrer-Policy', 'no-referrer')
  if (payload && token) {
    res.cookies.set(reviewCookieName(payload.slug), token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax', // sent when arriving from Slack, never on another site's POST
      path: '/',
      expires: new Date(payload.exp),
    })
  }
  return res
}
