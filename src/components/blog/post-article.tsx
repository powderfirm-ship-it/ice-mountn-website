import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, CalendarDays, Clock } from 'lucide-react'
import { PostBody } from '@/components/blog/post-body'
import { PostCta } from '@/components/blog/post-cta'
import { PostLocalLinks } from '@/components/blog/post-local-links'
import type { BlogPost, BlogPostMeta } from '@/lib/blog'

const fmt = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })

/**
 * The visible article. Shared by /blog/[slug] and /blog-review/[slug] so the
 * page Malik approves is the page that goes live. `unoptimizedImage` is for the
 * review page, whose photo still sits on the pull request branch on GitHub.
 */
export function PostArticle({
  post,
  related = [],
  unoptimizedImage = false,
}: {
  post: BlogPost
  related?: BlogPostMeta[]
  unoptimizedImage?: boolean
}) {
  return (
  <article className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:px-6">
    <Link href="/blog" className="mb-8 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900">
      <ArrowLeft className="h-4 w-4" aria-hidden /> All articles
    </Link>

    <header>
      <h1 className="text-balance text-3xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">{post.title}</h1>
      <p className="mt-4 text-lg text-gray-600">{post.description}</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-gray-500">
        <span className="font-semibold text-gray-900">{post.author}</span>
        <span className="flex items-center gap-1.5">
          <CalendarDays className="h-4 w-4" aria-hidden />
          <time dateTime={post.date}>{fmt(post.date)}</time>
          {post.updated && post.updated !== post.date && <span>· updated {fmt(post.updated)}</span>}
        </span>
        <span className="flex items-center gap-1.5">
          <Clock className="h-4 w-4" aria-hidden /> {post.readingTime}
        </span>
      </div>
    </header>

    {post.image && (
      <div className="relative mt-8 aspect-video w-full overflow-hidden rounded-2xl bg-gray-100">
        <Image
          src={post.image}
          alt={post.imageAlt ?? post.title}
          fill
          priority
          unoptimized={unoptimizedImage}
          className="object-cover"
          sizes="(max-width: 768px) 100vw, 768px"
        />
      </div>
    )}

    <PostBody content={post.content} />

    {post.faq && post.faq.length > 0 && (
      <section aria-labelledby="faq-heading" className="mt-14">
        <h2 id="faq-heading" className="text-2xl font-bold text-gray-900 sm:text-3xl">Frequently asked questions</h2>
        <dl className="mt-6 divide-y divide-gray-200 border-y border-gray-200">
          {post.faq.map((q) => (
            <div key={q.question} className="py-5">
              <dt className="font-semibold text-gray-900">{q.question}</dt>
              <dd className="mt-2 leading-relaxed text-gray-700">{q.answer}</dd>
            </div>
          ))}
        </dl>
      </section>
    )}

    <PostLocalLinks cities={post.cities} services={post.services} />
    <PostCta />

    {related.length > 0 && (
      <nav aria-labelledby="related-heading" className="mt-14">
        <h2 id="related-heading" className="text-lg font-semibold text-gray-900">Keep reading</h2>
        <ul className="mt-3 space-y-2">
          {related.map((r) => (
            <li key={r.slug}>
              <Link href={`/blog/${r.slug}`} className="text-blue-700 hover:underline underline-offset-2">
                {r.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    )}
  </article>
  )
}
