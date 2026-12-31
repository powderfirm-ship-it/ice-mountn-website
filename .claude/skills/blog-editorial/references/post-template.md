# Blog Post Template — Ice Mount'n

> **Every post ships as a pair:** `<slug>.md` + `<slug>.claims.json` (the Claims Ledger — schema in [`facts-and-citations.md`](./facts-and-citations.md)). `node scripts/blog/verify-draft.mjs <slug>.md` fails any number with no ledger row and any ledger quote that is not on the live rendered source page. **Write the ledger first, then the prose.**

## Frontmatter

```yaml
---
title: "TV Above a Fireplace in LA: The Heat Check First"   # ≤ 52 chars; layout appends " | Ice Mount'n"
description: "120–160 chars. Primary keyword + Los Angeles (or the city) + the concrete answer."
date: "YYYY-MM-DD"            # quoted. Set by scripts/blog/schedule-drafts.mjs (Tue/Thu)
author: "Malik Townsend"
tags:                         # 2–4, lowercase, reuse existing tags
  - over-fireplace
  - safety
services:                     # ≥1 slug from src/data/services.ts — drives local links + schema
  - over-fireplace-mount
cities:                       # slugs from src/data/cities.ts; [] for an LA-wide post
  - pasadena
  - glendale
image: "/images/blog/example.webp"   # professional-looking 16:9 photo; stock is fine — look at it first
imageAlt: "TV mounted above a stone fireplace in a Los Angeles living room"  # describe what is actually in the photo
faq:                          # 4–6; questions people actually type; answers self-contained, sourced
  - question: "Is it safe to mount a TV above a fireplace?"
    answer: "Direct 2–4 sentence answer with the source named."
---
```

### Field rules
- **title**: keyword first, place name if the post is local. No clickbait, no superlatives.
- **services / cities**: only slugs that exist. City-specific posts must actually be about something true and specific to that city (sourced) — never swap a city name into generic copy. If nothing is city-specific, use `cities: []` and say "Los Angeles".
- **image**: quality first — a sharp, well-lit landscape photo of a mounted TV. It does not have to be our own work (Malik, 2026-12-30). Use a gallery photo from `public/images/gallery/` only if it looks professional; otherwise a free-licence stock photo: download from Pexels, crop to 16:9, save as webp in `public/images/blog/`, and list its Pexels URL in the run report (Unsplash `https://images.unsplash.com/photo-…?w=1200&q=80` also passes the gate). Never present a stock photo as our job. Open the file to check it matches `imageAlt`, and avoid reusing another post's hero.
- **faq**: no FAQ section in the body — the page renders it from frontmatter and emits FAQPage schema.

## Body structure

```markdown
[2–3 sentence opening: the question the reader has, answered plainly. No preamble.]

## H2: The short answer / what the rule actually says
[Quote the source. Link it inline.]

## H2: How it plays out in a Los Angeles home
[Practical, specific: wall types, apartments vs houses, HOAs, earthquakes — every factual sentence mapped to a ledger row or framed as "in our experience" only if Malik has attested that experience.]

| Option | What it involves | Good for |
|---|---|---|
| … | … | … |

## H2: What to do / checklist

## H2: When to call a pro
[Link to the matching service page, e.g. [over-fireplace mounting](/services/over-fireplace-mount), and to a city page if relevant, e.g. [TV mounting in Pasadena](/locations/pasadena).]

## Sources

- [Exact page title — publisher](https://primary-source-url)
- Ice Mount'n — confirmed by Malik Townsend, YYYY-MM-DD   ← only if the post uses attested rows
```

## Quality gates (enforced by verify-draft.mjs)

- 1,100–2,400 words in the body (excluding Sources)
- ≥ 3 content H2 sections, no H1, no FAQ H2
- ≥ 1 markdown table
- 4–6 FAQ pairs
- ≥ 1 link into a `/services/…`, `/locations/…` or `/same-day-tv-mounting` page — the local-SEO reason the post exists
- `## Sources` linking every ledger URL
- No forbidden terms, no banned claims, every number on the ledger or allow-list

Soft (warnings): internal `/blog/` link once there are related posts; title length; image reuse.
