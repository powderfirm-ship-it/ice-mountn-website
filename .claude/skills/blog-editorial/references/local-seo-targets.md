# Local SEO Targets — what the blog is for

The blog exists to win **informational searches people in Los Angeles make before they book a TV install**, and to pass that authority to the pages that book jobs: `/services/*`, `/locations/<city>` and `/locations/<city>/<service>`. Every post links into at least one of them (gate-enforced) and lists its `services` and `cities` in frontmatter, which drives the "Ice Mount'n near you" block, the city-page "TV mounting guides for <city>" strip, and `spatialCoverage`/`about` schema.

## Topic clusters (seed — re-score every run, add what research finds)

| Cluster | Example queries (verify demand in Phase 3) | Service | Load-bearing sources |
|---|---|---|---|
| Renters & deposits | "can I mount a tv in my apartment california", "tv mounting holes security deposit" | standard-tv-mount | Civil Code 1950.5, DRE guide, Courts self-help |
| Earthquakes | "earthquake safe tv mount los angeles", "secure tv earthquake" | standard-tv-mount | LA County, Earthquake Country Alliance, CPSC |
| Who can do the job | "do I need a licensed contractor to mount a tv california", "handyman $1000 rule" | standard-tv-mount | CSLB bulletin #24-07 |
| Fireplaces | "tv above fireplace safe", "tv over fireplace heat" | over-fireplace-mount | Samsung support (Samsung only) + other brands' manuals |
| Samsung Frame | "samsung frame wall gap", "frame tv one connect box hide" | samsung-frame | Samsung pages/manuals |
| Hiding cables | "hide tv wires in wall california code", "in-wall power kit" | cable-concealment | needs a Tier-1 source — see Unverified table |
| Wall types in LA homes | "mount tv on plaster wall", "mount tv brick fireplace" | standard-tv-mount | manufacturer anchor/mount manuals |
| Soundbars | "mount soundbar under tv", "soundbar wall mount height" | soundbar-mounting | manufacturer manuals |
| Cost | "tv mounting cost los angeles" | all | **blocked until pricing is attested** |

## City selection
Use `cities` only when the post has something specific and sourced for that city (a city rule, a city agency page, an attested job pattern). Otherwise LA-wide (`cities: []`). Never mass-produce near-duplicate city posts — Google treats swapped-city-name pages as doorway pages.

## Scoring (Phase 4) — 0–3 each, max 15
local intent · search demand with weak competition (SERP proxy) · funnel fit (does it lead to a bookable service?) · **verifiability** (are the load-bearing claims on Tier-1 pages we can render?) · uniqueness (not already covered by a live post or a city page). Topics blocked on attestation score 0 on verifiability until Malik confirms.
