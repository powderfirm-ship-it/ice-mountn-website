# Brand Compliance — Ice Mount'n Blog

## Name and contact
- Brand: **Ice Mount'n** (straight apostrophe in markdown is fine). Not "Ice Mountain", not "ICE MOUNTN".
- Phone: (323) 863-8146. Site: www.icemountn.com. Booking happens through the site's Book Online button — posts don't need their own booking links; the page renders the CTA.

## Voice
- Written as the crew that does the work: plain, specific, calm. Short sentences. No hype words ("elite", "ultimate", "game-changer", "seamless", "hassle-free").
- Lead with the answer. Then the why, with the source. Then what to do.
- Local means *true* local detail with a source (an LA County page, a city rule) — never invented landmarks, neighborhoods, building names or "we just did a job at…". Do not reuse `src/data/cities.ts` trivia as fact; it is unverified.
- Experience claims ("we see a lot of plaster walls in Silver Lake") are first-party: only with an attested row.

## Forbidden terms (verify-draft.mjs FORBIDDEN_TERMS)
- AI/tool names: Anthropic, Claude, ChatGPT, OpenAI, "as an AI", "language model".
- Internal tools and partners: Tack Tools, Zapier, n8n, Housecall Pro, "Thumbtack lead".
- Unverifiable sales language: "lowest price", "cheapest", "guaranteed", "#1", "number one", "best in LA / Los Angeles".

## First-party claims (need attested rows — see attested-facts.json)
Licence, insurance, electrical work, prices, same-day cut-off, hours, warranty, job counts, ratings, install durations. The website currently makes several of these claims; the blog does not repeat them until Malik confirms. When he confirms one, write the date into `attested-facts.json` and use the same `statement` in the ledger row.

## Services and their pages (link these)
| Slug | Page | Use for |
|---|---|---|
| `standard-tv-mount` | /services/standard-tv-mount | general wall mounting, drywall, studs, sizes |
| `over-fireplace-mount` | /services/over-fireplace-mount | fireplaces, heat, height, pull-down mounts |
| `cable-concealment` | /services/cable-concealment | hiding wires, in-wall kits |
| `soundbar-mounting` | /services/soundbar-mounting | soundbars, speakers |
| `samsung-frame` | /services/samsung-frame | The Frame, One Connect, Art Mode |
| `same-day-tv-mounting` | /same-day-tv-mounting | urgency topics only |
City pages: `/locations/<city-slug>`; city × service pages: `/locations/<city-slug>/<service-slug>` (not for `same-day-tv-mounting`).

## Competitors
Never name a competitor's price or quality unless it is on their own public page with a ledger row. Never disparage.
