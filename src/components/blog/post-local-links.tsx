import Link from 'next/link'
import { MapPin, Wrench } from 'lucide-react'
import { ALL_CITIES } from '@/data/cities'
import { SERVICES, type ServiceSlug } from '@/data/services'

// Location-service pages that exist for every city (see src/app/sitemap.xml/route.ts).
const CITY_SERVICE_SLUGS = new Set<ServiceSlug>([
  'standard-tv-mount',
  'over-fireplace-mount',
  'cable-concealment',
  'soundbar-mounting',
  'samsung-frame',
])

// The local-SEO half of a post: every post links into the city and service
// pages it is about, so blog authority flows to the pages that book jobs.
export function PostLocalLinks({ cities, services }: { cities: string[]; services: ServiceSlug[] }) {
  const cityData = cities.map((c) => ALL_CITIES[c]).filter(Boolean)
  const serviceData = services.map((s) => ({ slug: s, ...SERVICES[s] }))
  if (!cityData.length && !serviceData.length) return null

  const combos = cityData.flatMap((c) =>
    serviceData
      .filter((s) => CITY_SERVICE_SLUGS.has(s.slug))
      .map((s) => ({ href: `/locations/${c.slug}/${s.slug}`, label: `${s.title} in ${c.name}` })),
  )

  return (
    <aside aria-labelledby="local-links-heading" className="mt-14 rounded-xl border border-gray-200 bg-gray-50 p-6">
      <h2 id="local-links-heading" className="text-lg font-semibold text-gray-900 mb-4">
        Ice Mount&apos;n near you
      </h2>
      <div className="grid gap-6 sm:grid-cols-2">
        {serviceData.length > 0 && (
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-gray-500 mb-2">
              <Wrench className="h-4 w-4" aria-hidden /> Services
            </p>
            <ul className="space-y-1.5">
              {serviceData.map((s) => (
                <li key={s.slug}>
                  <Link href={s.canonicalPath} className="text-blue-700 hover:underline underline-offset-2">
                    {s.h1}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {cityData.length > 0 && (
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-gray-500 mb-2">
              <MapPin className="h-4 w-4" aria-hidden /> Service areas
            </p>
            <ul className="space-y-1.5">
              {cityData.map((c) => (
                <li key={c.slug}>
                  <Link href={`/locations/${c.slug}`} className="text-blue-700 hover:underline underline-offset-2">
                    TV mounting in {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {combos.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-2">
          {combos.slice(0, 8).map((c) => (
            <li key={c.href}>
              <Link
                href={c.href}
                className="inline-block rounded-full border border-gray-300 bg-white px-3 py-1 text-sm text-gray-700 hover:border-blue-600 hover:text-blue-700"
              >
                {c.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}
