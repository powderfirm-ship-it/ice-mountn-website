# Referrer Domain Classification

Used by the editorial skill's Phase 1 (Performance Review) to classify blog traffic sources (Clarity referrer dimension, or Search Console when connected).

## AI Search Engines

These domains indicate the visitor came from an AI-powered search or chat product:

- `chat.openai.com`
- `chatgpt.com`
- `perplexity.ai`
- `gemini.google.com`
- `claude.ai`
- `copilot.microsoft.com`
- `you.com`
- `poe.com`
- `phind.com`
- `kagi.com`

## Organic Search Engines

Traditional web search engines:

- `google.com` (and country variants: `google.co.uk`, `google.ca`, etc.)
- `bing.com`
- `duckduckgo.com`
- `yahoo.com`
- `baidu.com`
- `ecosia.org`
- `yandex.com`

**Note:** `gemini.google.com` is classified as AI Search, not organic. Regular `google.com` referrals are organic search.

## Social Platforms

- `reddit.com` (and `old.reddit.com`)
- `linkedin.com`
- `twitter.com`
- `x.com`
- `facebook.com`
- `threads.net`
- `instagram.com`
- `youtube.com`

## Direct Traffic

When `$referring_domain` is empty, null, or the site's own domain (`icemountn.com`), classify as **direct**.

## Maintaining This List

When a new AI search engine appears in PostHog referrer data during an editorial run, add it to the appropriate section above. The skill should flag unknown referrer domains with significant traffic (>5 visits/30d) for manual classification.
