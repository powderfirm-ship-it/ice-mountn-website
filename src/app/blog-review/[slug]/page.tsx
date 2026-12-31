import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { SiteLayout } from '@/components/site-layout'
import { PostArticle } from '@/components/blog/post-article'
import { parsePost } from '@/lib/blog'
import { reviewCookieName, verifyBlogReviewToken } from '@/lib/blog-review-token'
import { loadReview, withBranchImages } from '@/lib/github-blog'

/**
 * /blog-review/{slug} — read a scheduled post as it will look live, and approve
 * it. Reached from the "Read & approve" button in Slack #blog, which sets the
 * signed cookie (see /api/blog-review/open). Viewing changes nothing; only the
 * Approve form's POST does.
 */
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Review post',
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: null },
  referrer: 'same-origin',
}

const NOTICES: Record<string, { ok: boolean; text: string }> = {
  approved: { ok: true, text: 'Approved. The facts are being checked one last time, then the post is scheduled. Slack #blog will confirm in about 5 minutes.' },
  changed: { ok: false, text: 'This post was edited after you opened it, so nothing was published. The latest version is below: read it and approve again.' },
  failed: { ok: false, text: 'The approval could not be sent. Nothing was published. Try again in a minute.' },
}

const day = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })

function Message({ title, text }: { title: string; text: string }) {
  return (
    <SiteLayout>
      <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        <p className="mt-4 text-gray-600">{text}</p>
      </div>
    </SiteLayout>
  )
}

export default async function BlogReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ notice?: string }>
}) {
  const { slug } = await params
  const notice = NOTICES[(await searchParams).notice ?? '']
  const token = verifyBlogReviewToken((await cookies()).get(reviewCookieName(slug))?.value)

  if (!token || token.slug !== slug) {
    return <Message title="This review link is invalid or has expired." text="Open the post again from its “Read & approve” button in Slack #blog. Links last 14 days." />
  }

  const review = await loadReview(token)
  if (review.state === 'error') return <Message title="Could not load this post." text={`${review.detail} Try again in a minute.`} />
  if (review.state === 'gone') return <Message title="This post is no longer waiting for review." text="It was removed from the weekly run. Nothing was published." />

  const pending = review.state === 'pending'
  const post = parsePost(slug, pending ? withBranchImages(review.markdown, review.sha) : review.markdown)
  const approved = !pending || notice === NOTICES.approved

  return (
    <SiteLayout>
      {notice && pending && (
        <p
          role="status"
          className={`mx-auto mt-6 max-w-3xl rounded-xl border px-4 py-3 text-sm ${notice.ok ? 'border-green-300 bg-green-50 text-green-900' : 'border-red-300 bg-red-50 text-red-900'}`}
        >
          {notice.text}
        </p>
      )}

      <PostArticle post={post} unoptimizedImage={pending} />

      {/* Fixed to the bottom: the site header already sticks to the top. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white shadow-lg">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <p className="text-sm text-gray-600">
            <span className="font-semibold text-gray-900">{pending ? 'Not published' : 'Approved'}</span> · {pending ? 'scheduled for' : 'goes live'} {day(post.date)}
          </p>
          {approved ? (
            <span className="text-sm font-semibold text-green-700">Approved ✓</span>
          ) : (
            <form method="POST" action="/api/blog-review/approve">
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="sha" value={review.sha} />
              <button type="submit" className="rounded-md bg-green-700 px-5 py-2.5 font-semibold text-white hover:bg-green-800">
                Approve
              </button>
            </form>
          )}
        </div>
      </div>
    </SiteLayout>
  )
}
