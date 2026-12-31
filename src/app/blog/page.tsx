import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { SiteLayout } from '@/components/site-layout'
import JsonLd from '@/components/seo/JsonLd'
import { getPublishedPosts } from '@/lib/blog'
import { canonical } from '@/lib/seo'

// Date-gated: a post whose date has arrived appears within the hour, no redeploy.
export const revalidate = 3600

const DESCRIPTION =
  "Straight answers on TV mounting in Los Angeles: walls, studs, earthquakes, renters' rules, fireplaces, Samsung Frame installs and hiding cables, from the Ice Mount'n crew."

export const metadata: Metadata = {
  title: 'TV Mounting Blog — Los Angeles Guides',
  description: DESCRIPTION,
  alternates: { canonical: canonical('/blog') },
  openGraph: { type: 'website', title: "TV Mounting Blog | Ice Mount'n", description: DESCRIPTION, url: canonical('/blog') },
}

const fmt = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })

export default function BlogIndexPage() {
  const posts = getPublishedPosts()

  return (
    <SiteLayout>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Blog',
          '@id': `${canonical('/blog')}#blog`,
          name: "Ice Mount'n TV Mounting Blog",
          description: DESCRIPTION,
          url: canonical('/blog'),
          publisher: { '@id': 'https://www.icemountn.com/#organization' },
          blogPost: posts.slice(0, 20).map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: canonical(`/blog/${p.slug}`), datePublished: p.date })),
        }}
      />
      <section className="bg-gradient-to-br from-gray-50 to-white">
        <div className="mx-auto max-w-5xl px-4 pb-10 pt-14 text-center sm:px-6">
          <h1 className="text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">TV Mounting Guides for Los Angeles</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-gray-600">{DESCRIPTION}</p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
        {posts.length === 0 ? (
          <p className="py-12 text-center text-gray-500">Our first guides are on the way. Check back soon.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post, i) => (
              <li key={post.slug}>
                <Link
                  href={`/blog/${post.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white transition-shadow hover:shadow-md"
                >
                  {post.image && (
                    <div className="relative aspect-[16/10] bg-gray-100">
                      <Image
                        src={post.image}
                        alt={post.imageAlt ?? post.title}
                        fill
                        priority={i < 3}
                        className="object-cover"
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    <h2 className="text-lg font-bold leading-snug text-gray-900 group-hover:text-blue-700">{post.title}</h2>
                    <p className="mt-2 line-clamp-3 flex-1 text-sm text-gray-600">{post.description}</p>
                    <p className="mt-4 text-xs text-gray-500">
                      <time dateTime={post.date}>{fmt(post.date)}</time> · {post.readingTime}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </SiteLayout>
  )
}
