import Link from 'next/link'
import { getPostsForCity } from '@/lib/blog'

// "From the blog" strip on /locations/[city]. Renders nothing until a live post
// names this city in its `cities` frontmatter, so city pages are unchanged until
// there is something local to link to.
export function CityBlogLinks({ citySlug, cityName }: { citySlug: string; cityName: string }) {
  const posts = getPostsForCity(citySlug)
  if (!posts.length) return null
  return (
    <section aria-labelledby="city-blog-heading" className="bg-white">
      <div className="container mx-auto px-4 py-12">
        <h2 id="city-blog-heading" className="text-2xl font-bold text-gray-900">
          TV mounting guides for {cityName}
        </h2>
        <ul className="mt-5 grid gap-4 md:grid-cols-3">
          {posts.map((p) => (
            <li key={p.slug} className="rounded-xl border border-gray-200 p-5">
              <Link href={`/blog/${p.slug}`} className="font-semibold text-blue-700 hover:underline underline-offset-2">
                {p.title}
              </Link>
              <p className="mt-2 line-clamp-3 text-sm text-gray-600">{p.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
