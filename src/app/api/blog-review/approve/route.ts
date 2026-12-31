import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { BLOG_SLUG_RE, reviewCookieName, verifyBlogReviewToken } from '@/lib/blog-review-token'
import { dispatchPublish, loadReview } from '@/lib/github-blog'

/**
 * POST /api/blog-review/approve — the Approve button on /blog-review/{slug}.
 * Fields: `slug`, and `sha`, the branch commit the page showed. Authorised by
 * the signed token in the post's cookie, which only covers that one post.
 *
 * Approval is for the text Malik read: if the branch has moved since, it asks
 * for another look instead of publishing something unseen. The publishing itself
 * (re-check facts, commit, report to Slack) is .github/workflows/blog-publish.yml.
 *
 * Always a 303 back to the page, so a refresh never submits again.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null)
  const slug = form?.get('slug')
  const sha = form?.get('sha')
  if (typeof slug !== 'string' || !BLOG_SLUG_RE.test(slug)) {
    return NextResponse.json({ error: 'bad request' }, { status: 400 })
  }
  const token = verifyBlogReviewToken((await cookies()).get(reviewCookieName(slug))?.value)
  if (!token || token.slug !== slug) {
    return NextResponse.json({ error: 'invalid or expired review link' }, { status: 401 })
  }

  const back = (notice?: string) =>
    NextResponse.redirect(new URL(`/blog-review/${slug}${notice ? `?notice=${notice}` : ''}`, request.url), 303)

  const review = await loadReview(token)
  if (review.state === 'error') return back('failed')
  if (review.state !== 'pending') return back() // the page says approved or removed
  if (review.sha !== sha) return back('changed')
  return back((await dispatchPublish(token, review.sha)) ? 'approved' : 'failed')
}
