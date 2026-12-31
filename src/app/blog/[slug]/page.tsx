import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, CalendarDays, Clock } from 'lucide-react'
import { SiteLayout } from '@/components/site-layout'
import JsonLd from '@/components/seo/JsonLd'
import { PostBody } from '@/components/blog/post-body'
import { PostCta } from '@/components/blog/post-cta'
import { PostLocalLinks } from '@/components/blog/post-local-links'
import { getAllPosts, getPostBySlug, getRelatedPosts, isFuturePost } from '@/lib/blog'
import { ALL_CITIES } from '@/data/cities'
import { SERVICES } from '@/data/services'
import { canonical } from '@/lib/seo'

// Future-dated posts pre-render as 404; hourly ISR flips them live on their date.
export const revalidate = 3600

const ORG_ID = 'https://www.icemountn.com/#organization'

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }))
}

const absImage = (src?: string) => (src ? (/^https?:\/\//.test(src) ? src : canonical(src)) : undefined)

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const post = getPostBySlug(slug)
  if (!post || isFuturePost(post.date)) return {}
  const url = canonical(`/blog/${slug}`)
  const image = absImage(post.image)
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      title: post.title,
      description: post.description,
      url,
      publishedTime: post.date,
      modifiedTime: post.updated ?? post.date,
      authors: [post.author],
      images: image ? [{ url: image, alt: post.imageAlt ?? post.title }] : undefined,
    },
    twitter: { card: 'summary_large_image', title: post.title, description: post.description, images: image ? [image] : undefined },
  }
}

const fmt = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = getPostBySlug(slug)
  if (!post || isFuturePost(post.date)) notFound()

  const url = canonical(`/blog/${slug}`)
  const related = getRelatedPosts(post)
  const places = post.cities.map((c) => ALL_CITIES[c]?.name).filter(Boolean) as string[]

  return (
    <SiteLayout>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          '@id': `${url}#article`,
          headline: post.title,
          description: post.description,
          datePublished: post.date,
          dateModified: post.updated ?? post.date,
          inLanguage: 'en-US',
          url,
          mainEntityOfPage: url,
          image: absImage(post.image),
          author: { '@type': 'Person', name: post.author, worksFor: { '@id': ORG_ID } },
          publisher: { '@id': ORG_ID },
          keywords: post.tags.join(', '),
          about: post.services.map((s) => ({ '@type': 'Service', name: SERVICES[s].h1, url: canonical(SERVICES[s].canonicalPath), provider: { '@id': ORG_ID } })),
          spatialCoverage: places.length
            ? places.map((name) => ({ '@type': 'City', name, containedInPlace: { '@type': 'AdministrativeArea', name: 'Los Angeles County, CA' } }))
            : { '@type': 'AdministrativeArea', name: 'Los Angeles County, CA' },
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: canonical('/') },
            { '@type': 'ListItem', position: 2, name: 'Blog', item: canonical('/blog') },
            { '@type': 'ListItem', position: 3, name: post.title, item: url },
          ],
        }}
      />
      {post.faq && post.faq.length > 0 && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: post.faq.map((q) => ({ '@type': 'Question', name: q.question, acceptedAnswer: { '@type': 'Answer', text: q.answer } })),
          }}
        />
      )}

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
            <Image src={post.image} alt={post.imageAlt ?? post.title} fill priority className="object-cover" sizes="(max-width: 768px) 100vw, 768px" />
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
    </SiteLayout>
  )
}
