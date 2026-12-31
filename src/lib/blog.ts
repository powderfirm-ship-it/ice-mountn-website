import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import readingTime from 'reading-time'
import { ALL_CITIES } from '@/data/cities'
import { SERVICES, type ServiceSlug } from '@/data/services'

// Blog content engine — ported from Tack Tools Pro (src/lib/blog.ts there).
//
// Posts are markdown files in src/content/blog/. A post is live once its
// frontmatter `date` (YYYY-MM-DD, UTC) is today or earlier; future-dated posts
// are pre-rendered but return 404 until their day, and the hourly ISR on the
// blog routes flips them live without a redeploy.
//
// src/content/blog/drafts/ is never read (readdirSync is flat), and the
// `.claims.json` fact ledgers that sit next to each post are ignored by the
// `.md` filter.
//
// Review on preview deployments: on a Vercel *preview* (the weekly editorial
// PR), future-dated posts render normally so Malik can read them exactly as
// they will publish. Production never shows them early, except on the signed
// /blog-review/[slug] page where he approves them.

const BLOG_DIR = path.join(process.cwd(), 'src/content/blog')

export const BLOG_AUTHOR = 'Malik Townsend'

export type BlogFaq = { question: string; answer: string }

export type BlogPost = {
  slug: string
  title: string
  description: string
  date: string
  updated?: string
  author: string
  tags: string[]
  image?: string
  imageAlt?: string
  /** City slugs from src/data/cities.ts this post is about (local SEO cross-links). */
  cities: string[]
  /** Service slugs from src/data/services.ts this post is about. */
  services: ServiceSlug[]
  readingTime: string
  content: string
  faq?: BlogFaq[]
}

export type BlogPostMeta = Omit<BlogPost, 'content' | 'faq'>

const SHOW_FUTURE = process.env.VERCEL_ENV === 'preview' || process.env.BLOG_SHOW_FUTURE === '1'

export function todayUtc(now = new Date()): string {
  return now.toISOString().slice(0, 10)
}

function normDate(d: unknown): string {
  if (d instanceof Date) return d.toISOString().slice(0, 10)
  return typeof d === 'string' ? d.trim() : ''
}

function validCities(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((c): c is string => typeof c === 'string' && c in ALL_CITIES) : []
}

function validServices(v: unknown): ServiceSlug[] {
  return Array.isArray(v) ? v.filter((s): s is ServiceSlug => typeof s === 'string' && s in SERVICES) : []
}

/** Post markdown → BlogPost. Also used by /blog-review, which reads an unmerged post from GitHub. */
export function parsePost(slug: string, markdown: string): BlogPost {
  const { data, content } = matter(markdown)
  return {
    slug,
    title: data.title ?? '',
    description: data.description ?? '',
    date: normDate(data.date),
    updated: normDate(data.updated) || undefined,
    author: data.author ?? BLOG_AUTHOR,
    tags: Array.isArray(data.tags) ? data.tags : [],
    image: data.image,
    imageAlt: data.imageAlt,
    cities: validCities(data.cities),
    services: validServices(data.services),
    readingTime: readingTime(content).text,
    content,
    faq: Array.isArray(data.faq) ? data.faq : undefined,
  }
}

function readPost(slug: string): BlogPost | null {
  const filePath = path.join(BLOG_DIR, `${slug}.md`)
  if (!fs.existsSync(filePath)) return null
  return parsePost(slug, fs.readFileSync(filePath, 'utf-8'))
}

function toMeta(p: BlogPost): BlogPostMeta {
  const { content: _c, faq: _f, ...meta } = p
  return meta
}

/** Every post, live or scheduled, newest first. Used by generateStaticParams. */
export function getAllPosts(): BlogPostMeta[] {
  if (!fs.existsSync(BLOG_DIR)) return []
  return fs
    .readdirSync(BLOG_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((f) => readPost(f.replace(/\.md$/, '')))
    .filter((p): p is BlogPost => p !== null)
    .map(toMeta)
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function isFuturePost(date: string | undefined): boolean {
  if (!date) return true
  if (SHOW_FUTURE) return false
  return date > todayUtc()
}

/** Posts visible on this deployment (date-gated on production). */
export function getPublishedPosts(): BlogPostMeta[] {
  return getAllPosts().filter((p) => !isFuturePost(p.date))
}

export function getPostBySlug(slug: string): BlogPost | null {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null
  return readPost(slug)
}

/** Live posts that share a city, service or tag with the given post. */
export function getRelatedPosts(post: BlogPostMeta, limit = 3): BlogPostMeta[] {
  const score = (p: BlogPostMeta) =>
    p.cities.filter((c) => post.cities.includes(c)).length * 3 +
    p.services.filter((s) => post.services.includes(s)).length * 2 +
    p.tags.filter((t) => post.tags.includes(t)).length
  return getPublishedPosts()
    .filter((p) => p.slug !== post.slug)
    .map((p) => ({ p, s: score(p) }))
    .filter(({ s }) => s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map(({ p }) => p)
}

/** Live posts that mention a city — for linking back from /locations/[city]. */
export function getPostsForCity(citySlug: string, limit = 3): BlogPostMeta[] {
  return getPublishedPosts()
    .filter((p) => p.cities.includes(citySlug))
    .slice(0, limit)
}
