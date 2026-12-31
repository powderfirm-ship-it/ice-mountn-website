# Facts and Citations — Mandatory for Every Ice Mount'n Blog Post

Every figure, rule, safety statement and attribution in a post must trace to a primary source **whose live, rendered page contains it verbatim**, or to a first-party fact Malik has confirmed. This file is the human-readable half of the fact gate; the machine-readable half is [`banned-claims.json`](banned-claims.json), [`allowed-figures.json`](allowed-figures.json) and [`attested-facts.json`](attested-facts.json), enforced by `scripts/blog/verify-draft.mjs`. Edit both halves together.

This system is ported from the Tack Tools Pro blog engine, which was rebuilt after two incidents worth knowing:

- **Fabricated stats shipped** (2026-06): drafts cited marketing blogs citing each other; an audit found ~10 false claims in 21 posts.
- **A true claim was "corrected" into a false one** (2026-09): a JavaScript-rendered help page came back empty to a plain fetch, and the sweep declared a live policy "retired". Two posts carried the false correction for three months.

For a TV-mounting business the stakes are physical, not just reputational: a wrong weight rating, heat limit or wall-anchor claim can put a TV on someone's floor. The rules below close the holes both incidents went through.

---

## Iron rules

1. **No number without a ledger row.** Every %, $, °F, ×, measurement, weight and duration in a post maps to a Claims Ledger row (`<slug>.claims.json`) whose `quote` is on the live rendered page, or to `allowed-figures.json` (TV screen sizes only). `verify-draft.mjs` fails the post otherwise.
2. **Absence of evidence is not evidence of absence.** A claim is FALSE only when a primary source *contradicts* it. If a page will not render (timeout, 404, bot wall), the claim is UNVERIFIED: drop it, log it in the run report, retry next run. Never write "no longer", "was removed" or "can't be confirmed" about a rule because a page would not load.
3. **Render, don't fetch.** Verification reads go through `node scripts/blog/fetch-rendered.mjs <url>` (headless Chromium; PDFs via their text layer; collapsed accordion text included). WebSearch, WebFetch, curl and Exa are for discovery only. Samsung's support articles, for example, keep their whole answer inside collapsed sections.
4. **Quote verbatim, ≤ 200 characters.** Copied from the rendered text, not paraphrased. The verifier normalises whitespace, curly quotes and dashes, nothing else.
5. **Our own pages are not sources.** Not the blog, not the service or city pages (`src/data/cities.ts` contains unverified local trivia — e.g. it lists "Pacific Palisades" as a Glendale neighborhood). Nor are competitor blogs, forums, YouTube, LLM output, or search-result summaries.
6. **First-party claims need Malik.** Prices, licence, insurance, warranty, same-day rules, hours, job counts and "how long an install takes" are facts only Malik can vouch for: `attested://malik-townsend` rows, confirmed in a session, mirrored in `attested-facts.json`.
7. **Safety and legal topics: say what the source says, then stop.** We are installers, not lawyers or engineers. Quote the statute, agency or manufacturer, link it, and tell the reader to check their lease, their TV's manual or their landlord. Never generalise a manufacturer's statement to all brands.
8. **When unsure, drop the sentence.** One fewer sentence costs nothing.

---

## Verified source table (rendered 2026-12-30 — re-verify every run; do not trust this table blindly)

| Topic | Exact wording on the live page | Source (tier) |
|---|---|---|
| California minor-work licence threshold | "increases the minor work license exemption from $500 to $1,000, but there is a catch: the work cannot require a permit, and the unlicensed person cannot employ anyone for the project." · effective "Starting January 1, 2025" | [CSLB Industry Bulletin #24-07 (PDF)](https://www.cslb.ca.gov/Resources/IndustryBulletins/2024/AB%202622%20Implementation.FINAL.pdf) (1) |
| …when a licence is required regardless of price | "if the minor work is subject to a permit requirement of any kind, or if the unlicensed person hires one or more workers to assist or perform the work, a license is required - even if the project is less than $1,000." | same (1) |
| …advertising by unlicensed people | "Unlicensed individuals can now advertise for work up to $1,000 (from $500) provided they disclose in the advertisement that they are not licensed." | same (1) |
| Deposit deductions — statute | "The repair of damages to the premises, exclusive of ordinary wear and tear, caused by the tenant or by a guest or licensee of the tenant." | [Cal. Civil Code § 1950.5](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1950.5) (1) |
| Deposit deductions — holes in walls | "a large number of holes in the walls or ceiling that require filling with plaster, or that otherwise require patching and repainting, could justify withholding the cost of repainting" | [CA DRE, *California Tenants* guide, 2026 edition (PDF)](https://www.dre.ca.gov/Publications/ResourceGuidebook/2026_Landlord_Tenant_Guide.pdf) (1) |
| Deposit deductions — plain-language | "Repairing damage, other than normal wear and tear, caused by the tenant and the tenant's guests" | [California Courts Self-Help: security deposits](https://selfhelp.courts.ca.gov/guide-security-deposits-california) (1) |
| Earthquake prep — LA County | "Secure televisions, monitors, bookcases or other items that hang on walls." | [Ready LA County: Earthquakes](https://ready.lacounty.gov/earthquakes/) (1) |
| Earthquake prep — statewide | "Secure computers and TVs with special straps." | [Earthquake Country Alliance, Step 1: Secure Your Space](https://www.earthquakecountry.org/step1/) (1) |
| TV tip-overs — CPSC 2022 report | "since 2000, there have been 581 tip-over fatalities involving furniture, TVs, or appliances, of which 472 were children (81%, ages 17 years and younger)" · "71% of all child fatalities involved a television" | [CPSC news release, 2022](https://www.cpsc.gov/Newsroom/News-Releases/2022/CPSC-Injury-and-Fatality-Report-Shows-Despite-Some-Progress-Need-for-TV-and-Furniture-Tip-Over-Prevention-Remains-Strong) (1) — always say "CPSC's 2022 report"; newer CPSC annual reports exist, so check for a fresher figure before using this one |
| Over-fireplace — Samsung | "We do not recommend mounting your TV over a fireplace." · "Samsung TVs should never exceed 104°F." · "light a fire and check the temperature first" · "ash could accumulate on the TV and its vents" | [Samsung US: Things to consider before mounting your Samsung TV](https://www.samsung.com/us/support/answer/ANS10006945/) (1, Samsung TVs only) |
| Drywall without a stud — Samsung | "If you don't attach the mount to a stud, you can use drywall anchors (toggle bolts), but you need to make sure the wall can hold the weight of the TV." | same (1, Samsung only) |
| Frame wall gap — Samsung | "Samsung conventional wall mounts leave a TV-to-wall gap of 25 mm or more" · "3 mm with Samsung The Frame Y21/Y22 43" - 85"" · "Actual distance from wall to TV may vary based on wall type" | [Samsung Canada: Slim Fit Wall Mount WMN-B50EB](https://www.samsung.com/ca/tv-accessories/slim-fit-wall-mount-wmn-b50eb-za/) (1 — note the model years; newer Frames may differ) |
| TV power cord inside a wall — SANUS | "Do not install power supply cord 03 within wall cavity." · "ONLY intended for use on 15 ampere branch circuits." · "Maximum Distance: 6 feet Maximum Height: 5 feet" | [SANUS BSA-IWP701 manual (PDF)](https://www.sanus.com/assets/products/bsa-iwp701/documents/BSA_IWP701_IM_230421.pdf) (1, that kit only) |
| …in-wall kits use a separate rated cable | "RISK OF FIRE - DO NOT install power supply cord within the wall cavity." · "Junction Box with Pre-Wired Outlet and 6ft In-wall Rated Cable" | [SANUS SA-IWBIWP1 manual (PDF)](https://sanus.com/assets/products/sa-iwbiwp1/documents/SA_IWBIWP1_IM_241015.pdf) (1, that kit only) |
| …flexible cords concealed in walls | "flexible cords and cables shall not be used: … (5) where concealed behind building walls, ceilings, or floors" | [Cal. Title 8 § 2500.8](https://www.dir.ca.gov/Title8/2500_8.html) (1, **workplaces only** — say so). NEC 400.12 itself: [EC&M summary, 2017 edition](https://www.ecmweb.com/national-electrical-code/qa/article/20902690/code-qa-portable-cords) (3, context) |
| Electrical permit — City of LA | "Any time you alter, repair, add, relocate, or modify existing electrical wiring, you will need an electrical permit." | [LADBS FAQ](https://dbs.lacity.gov/node/2516) (1); rule text [LAMC 93.0201](https://codelibrary.amlegal.com/codes/los_angeles/latest/lamc/0-0-0-183903), exceptions [LAMC 93.0202](https://codelibrary.amlegal.com/codes/los_angeles/latest/lamc/0-0-0-183915) (1). City of LA only; never say "no permit needed" |
| Electrical permit — LA County areas | "You need an electrical permit for electrical work you plan to do on your property, including the installation, alteration, reconstruction or repair of any electrical wiring, devices, appliances, apparatus, or equipment" | [LA County Public Works](https://permits.lacounty.gov/?p=1178) (1) |
| Earthquake prep — City of LA | "Ensure your TV is properly mounted and secured into the wall" · "Avoid hanging anything above your head as it can fall and cause injuries" | [LA City EMD, 2022 ShakeOut newsletter (PDF)](https://emergency.lacity.gov/sites/g/files/wph1791/files/2022-11/2022%20The%20Great%20ShakeOut%20Newsletter.pdf) (1 — say "2022") |
| Earthquake prep — TVs specifically | "When possible, securing a TV to a wall with a mounting kit (available where TVs are sold or online) is perhaps the best choice. Carefully follow the manufacturer’s instructions." | [Earthquake Country Alliance: Televisions](https://www.earthquakecountry.org/step1/televisions/) (1) |
| Northridge injuries | "55% of the injuries during this earthquake were caused by falling furniture or objects." (ECA citing a UCLA study; not TVs specifically) | [ECA Step 1](https://www.earthquakecountry.org/step1/) (1) |
| TV and furniture tip-overs — CPSC 2026 release | "From 2020-2022, CPSC estimates that U.S. emergency departments treated an average of 17,800 injuries" (all tip-overs) | [CPSC, February 2026](https://www.cpsc.gov/Newsroom/News-Releases/2026/CPSC-Urges-Fans-Anchor-TVs-and-Furniture-Before-Super-Bowl-LX) (1 — newer than the 2022 row above; do not add or compare the two) |
| Wall mount and drywall — SANUS | "DO NOT INSTALL INTO DRYWALL ALONE — DRYWALL ALONE WILL NOT HOLD THE WEIGHT OF YOUR TV" · "The wall must be capable of supporting five times the weight of the TV and mount combined" | [SANUS VLF828 manual (PDF)](https://www.sanus.com/assets/products/vlf828/documents/VLF828_IM_240926.pdf) (1, that mount only) |

### Unverified — retry, do not use yet

| Wanted claim | Why it's not in the table | Try next |
|---|---|---|
| NEC 400.12 / California Electrical Code 400.12, verbatim code text | NFPA viewer needs a login; UpCodes shows only an AI summary (not a source). SANUS manuals, Title 8 and the EC&M summary now cover the point (table above) | CA Building Standards Commission or a city page that quotes 400.12 |
| Wall studs are typically 16 inches on center | No rendered code or agency source yet | ICC model code page (IRC R602.3) if it renders; a manufacturer mount manual stating stud spacing |
| VESA hole patterns (e.g. 200 x 200, 400 x 400) | VESA's FDMI overview did not list the patterns in search results | Render the FDMI overview PDF; a TV spec sheet listing its VESA pattern |
| California Real Estate DRE HTML guide (gb10_movingout) | `ERR_ADDRESS_UNREACHABLE` on 2026-12-30 — unverified, NOT false | Use the 2026 PDF edition above |
| Whether a plug-in in-wall power kit needs an LA City electrical permit | LAMC 93.0201/93.0202 rendered, but neither names these kits — ask, do not infer | An LADBS bulletin or written answer |
| HDMI cable in-wall ratings (CL2/CL3) | Only seen in retailer Q&A, not a source | A cable maker's spec page or UL page |
| "Always use seismic-rated mounts" (FLASH fact sheet, 2025) | Rendered fine, but we have no standard for what a consumer "seismic-rated" TV mount is and the phrase is banned about us | FEMA E-74 or a mount maker's published seismic rating |

---

## Banned claims — do not use

Mirrors `banned-claims.json`; the JSON is what the verifier runs.

| Banned claim | Why | Use instead |
|---|---|---|
| "We're licensed / licensed & insured / licensed electricians" (about us) | First-party claims with no confirmation on file. The site makes them; the blog may not until Malik attests (`attested-facts.json`). | Attest, or leave it out. General licensing talk is fine. **Attested 2026-12-30:** electrical (we refer clients to licensed, insured electricians they hire directly; never "our electricians") and insurance ("Ice Mount'n is insured"). Licence is still unconfirmed. |
| "Earthquake-proof", "seismic-rated/certified" | No mount is earthquake-proof; we hold no certification to cite. | "Secure the TV" — LA County and Earthquake Country Alliance wording. |
| "100% damage-free", "no holes" (for a wall mount) | Mounting puts screws in the wall. | Describe the method and the patch-up. |
| "Won't affect your deposit" | Depends on lease and landlord; DRE says many holes "could justify withholding the cost of repainting". | Quote § 1950.5 / DRE and tell readers to check their lease. |
| "Landlords can't charge for holes" | § 1950.5 allows deductions for damage beyond ordinary wear and tear. | Quote the statute. |
| "No permit needed" (blanket) | Depends on the work; the CSLB exemption itself requires no-permit work. | "Most simple mounts don't involve permitted work; adding a new outlet is different — ask your city." (only with a source for the second half) |
| "Safe to mount above any fireplace" / "Samsung recommends it" | Contradicted by Samsung's support article. | The 104°F heat check, attributed to Samsung, for Samsung TVs. |
| "Studies show", "experts agree", "industry data shows" | Handwave. | Name the source or drop it. |
| "Best / #1 / cheapest TV mounting in LA" | Unverifiable superlative. | Specifics a reader can check. |

---

## Required attribution forms

**CSLB minor-work rule:**
> Since January 1, 2025, California lets an unlicensed person take a job under $1,000 in labor and materials only if the work needs no permit and they hire no one to help, per the [Contractors State License Board](https://www.cslb.ca.gov/Resources/IndustryBulletins/2024/AB%202622%20Implementation.FINAL.pdf).

**Deposits:**
> California law lets a landlord deduct from a deposit for "damages to the premises, exclusive of ordinary wear and tear" ([Civil Code § 1950.5](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1950.5)). The state's tenant guide says a large number of holes that need patching and repainting "could justify withholding the cost of repainting" ([DRE, 2026](https://www.dre.ca.gov/Publications/ResourceGuidebook/2026_Landlord_Tenant_Guide.pdf)). Check your lease.

**Fireplaces (Samsung only):**
> Samsung's own support article says it does "not recommend mounting your TV over a fireplace" and that its TVs "should never exceed 104°F" ([Samsung](https://www.samsung.com/us/support/answer/ANS10006945/)). Other brands publish their own limits — check your manual.

**Tip-overs:**
> The U.S. Consumer Product Safety Commission's 2022 report counted 581 tip-over deaths involving furniture, TVs or appliances since 2000, 472 of them children ([CPSC](https://www.cpsc.gov/…)).

**Ice Mount'n first-party facts:**
> Only through an attested row. Sources line: "Ice Mount'n — confirmed by Malik Townsend, YYYY-MM-DD" (no link needed; `attested://` rows are exempt from the Sources-link rule).

**Ice Mount'n job data** (if a job export is ever available):
> "Based on N Ice Mount'n jobs between [start] and [end]." Aggregates only, n ≥ 20, no addresses or customer names.

---

## Claims Ledger format

One JSON file per post, next to it: `<slug>.claims.json`. It moves with the post.

```json
{
  "topic": "tv-above-fireplace-los-angeles",
  "built": "2026-12-30",
  "claims": [
    {
      "id": "c1",
      "claim": "Samsung does not recommend mounting a TV over a fireplace",
      "figure": "104°F",
      "url": "https://www.samsung.com/us/support/answer/ANS10006945/",
      "quote": "Samsung TVs should never exceed 104°F.",
      "tier": 1,
      "verified": "2026-12-30"
    },
    {
      "id": "c9",
      "topic": "pricing",
      "claim": "Ice Mount'n's over-fireplace starting price",
      "figure": "$X",
      "url": "attested://malik-townsend",
      "statement": "Over-fireplace mounting starts at $X for TVs up to 65 inches, mount not included.",
      "attested_by": "Malik Townsend",
      "attested": "PENDING"
    }
  ]
}
```

Field rules: `figure` is the exact string that appears in the post (use `figures: [...]` when one quote supports several numbers); `quote` is verbatim from the rendered page; every `https` `url` must be linked in the post's `## Sources`; `attested` stays `"PENDING"` until Malik confirms, and a pending row fails the gate.

---

## Verification workflow (per claim)

1. **Discover** a Tier-1/2 source (table below) — WebSearch, `scripts/blog/exa-search.mjs` if `EXA_API_KEY` is set, or the verified table above.
2. **Render** — `node scripts/blog/fetch-rendered.mjs --grep "<figure or phrase>" <url>`. Under 400 chars, an HTTP error, or a failed load = UNVERIFIED; retry once with `--no-cache`, then find another source or drop the claim.
3. **Copy the quote** verbatim into the ledger.
4. **Gate** — `node scripts/blog/verify-draft.mjs <post.md>` renders every ledger URL and fails any quote not on the page.
5. **Log** unverifiable claims in the run report for the next run.

## What counts as a source

| Tier | Examples | Use |
|---|---|---|
| **1 — Authoritative** | California statutes (leginfo), CSLB, DRE, CA Courts self-help, LA County / LA City agencies, CPSC, a manufacturer's own support article or installation manual for its own product | Preferred. |
| **2 — Operator-confirmed** | Manufacturer spec sheets on retailer pages that reproduce the manufacturer's data, trade associations (e.g. VESA), Malik-attested first-party facts, Ice Mount'n job data (n ≥ 20) | Label the source type in the sentence. |
| **3 — Secondary** | Consumer Reports, established trade press | Context only; cross-check numbers against Tier 1. |
| **Not a source** | Competitor installer blogs, Reddit/Nextdoor/Yelp threads, YouTube, retailer Q&A answers, search-result AI summaries, LLM output, our own pages | Never. |
