import type { BlogReviewToken } from '@/lib/blog-review-token'

/**
 * GitHub access for the blog approval page. Posts waiting for approval live on
 * the weekly pull request's branch, so the deployed site does not contain them;
 * the review page reads them from the repository at request time.
 *
 * GITHUB_BLOG_TOKEN: fine-grained token for this repository only — Contents:
 * read, Actions: read and write. It cannot push; publishing is done by the
 * blog-publish workflow it starts.
 */

const REPO = 'powderfirm-ship-it/ice-mountn-website'
const API = `https://api.github.com/repos/${REPO}`
const PUBLISH_WORKFLOW = 'blog-publish.yml'
const TIMEOUT_MS = 10_000

function gh(path: string, init: RequestInit & { accept?: string } = {}): Promise<Response> {
  const { accept = 'application/vnd.github+json', ...rest } = init
  return fetch(`${API}${path}`, {
    ...rest,
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_BLOG_TOKEN}`,
      Accept: accept,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'icemountn-blog-review',
    },
  })
}

const postAt = (slug: string, ref: string) =>
  gh(`/contents/src/content/blog/${slug}.md?ref=${encodeURIComponent(ref)}`, { accept: 'application/vnd.github.raw+json' })

export type ReviewState =
  /** Waiting for approval; `sha` is the exact branch commit `markdown` was read from. */
  | { state: 'pending'; sha: string; markdown: string }
  /** Already on main: approved, live on its date. */
  | { state: 'published'; markdown: string }
  /** Not on main and no longer on the branch: rejected or removed. */
  | { state: 'gone' }
  | { state: 'error'; detail: string }

export async function loadReview({ slug, ref }: BlogReviewToken): Promise<ReviewState> {
  if (!process.env.GITHUB_BLOG_TOKEN) return { state: 'error', detail: 'The GitHub token is not set on the server.' }
  try {
    const [onMain, head] = await Promise.all([postAt(slug, 'main'), gh(`/git/ref/heads/${ref}`)])
    if (onMain.ok) return { state: 'published', markdown: await onMain.text() }
    if (onMain.status !== 404) return { state: 'error', detail: `GitHub answered ${onMain.status}.` }
    if (head.status === 404) return { state: 'gone' }
    if (!head.ok) return { state: 'error', detail: `GitHub answered ${head.status}.` }

    const sha = ((await head.json()) as { object: { sha: string } }).object.sha
    const draft = await postAt(slug, sha)
    if (draft.status === 404) return { state: 'gone' }
    if (!draft.ok) return { state: 'error', detail: `GitHub answered ${draft.status}.` }
    return { state: 'pending', sha, markdown: await draft.text() }
  } catch (e) {
    console.error('[blog-review] load failed', slug, e)
    return { state: 'error', detail: 'GitHub did not answer in time.' }
  }
}

/** Start the publish workflow on main. GitHub answers 2xx once it is queued. */
export async function dispatchPublish({ slug, ref }: BlogReviewToken, sha: string): Promise<boolean> {
  try {
    const res = await gh(`/actions/workflows/${PUBLISH_WORKFLOW}/dispatches`, {
      method: 'POST',
      body: JSON.stringify({ ref: 'main', inputs: { slug, branch: ref, sha } }),
    })
    if (!res.ok) console.error('[blog-review] dispatch failed', slug, res.status)
    return res.ok
  } catch (e) {
    console.error('[blog-review] dispatch failed', slug, e)
    return false
  }
}

/** Point the post's /images/… paths at the branch commit: a new photo is not on the site yet. */
export function withBranchImages(markdown: string, sha: string): string {
  const raw = `https://raw.githubusercontent.com/${REPO}/${sha}/public/images/`
  return markdown.replace(/^(image:\s*["']?)\/images\//m, `$1${raw}`).replace(/(!\[[^\]]*\]\()\/images\//g, `$1${raw}`)
}
