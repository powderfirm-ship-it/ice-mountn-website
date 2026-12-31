import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { SiteLayout } from '@/components/site-layout'
import JsonLd from '@/components/seo/JsonLd'
import { PostArticle } from '@/components/blog/post-article'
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

      <PostArticle post={post} related={related} />
    </SiteLayout>
  )
}
