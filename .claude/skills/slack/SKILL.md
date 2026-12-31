---
name: slack
description: Ice Mount'n Slack workspace — channel registry (what logs where), bot identities, tokens in Doppler, and how to post, create channels or change the layout. Use before posting to Ice Mount'n Slack, wiring a new feed, or changing channels.
---

# Ice Mount'n Slack

Structured like the Tack Tools Pro workspace: **one job per channel**, every automated feed posts to exactly one place, and lead messages always name their source in the footer.

## Workspace

| Key | Value |
|---|---|
| Workspace | Ice Mount'n (`icemountn.slack.com`), team `T0762HZGPQB` |
| Owner | Malik Townsend — `U075W2QANNA` |
| Kanji (agent, full access) | app `A0D1AHS0ZHP`, bot user `U0D232ZJCCQ`, bot id `B0D12EXEW9Z`, 74 scopes, Socket Mode — tokens `SLACK_BOT_TOKEN_KANJI__ICE_MOUNTN` / `SLACK_APP_TOKEN_KANJI__ICE_MOUNTN` |
| Admin (feeds bot) | app `A0ADEDZ66RH`, bot user `U0ADQDX9PB6` — token `SLACK_BOT_TOKEN_ADMIN__ICE_MOUNTN`; posts the blog run and the n8n lead feed (n8n credential "Ice Mount'n Admin") |
| App configuration token | `SLACK_CONFIG_ACCESS_TOKEN__ICE_MOUNTN` (12 h) / `SLACK_CONFIG_REFRESH_TOKEN__ICE_MOUNTN` — rotate with `tooling.tokens.rotate` and save BOTH new values (each rotation invalidates the old pair) |

All tokens live in Doppler `kanji-vault/prd`. Read them at run time (`doppler secrets get … --plain`); never echo or commit them. This repo is public.

## Channel registry

| Channel | ID | Private | What posts here | Poster |
|---|---|---|---|---|
| #general | C076FBJCJ3T | no | Announcements: weekly brief, milestones, "new blog post is live" | — |
| #leads | C0D0TBM2BBR | no | Every new lead, one message each; **footer = lead source** (Thumbtack, website booking, Yelp, phone…) | n8n "Thumbtack - Lead Intake" (inactive; posts here by ID with a Thumbtack footer) — live sources still to wire |
| #schedule | C08R13R87RU | no | Jobs booked / rescheduled / completed | — |
| #income | C07EHDNSSLU | no | Money in | — |
| #invoices | C07F6QM2Q5Q | no | Invoices sent / paid | — |
| #estimates | C07E8E41GTG | no | Estimates sent / approved / declined | — |
| #expenses | C07E0G9UKL7 | no | Money out | — |
| #blog | C0D1CCYAUSY | no | Weekly blog run: 📖 Read & approve link per post, ✅/❌ publish result after approval, go-live notices, source checks | `scripts/blog/notify-slack.mjs` (weekly run), `scripts/blog/publish-approved.mjs` (GitHub Actions) — both Admin |
| #alerts | C0D18GDKUP4 | yes | Page-me only: site down, webhook failures, blog source drift, missed weekly run | (to wire) |
| #analytics | C0D13D3FRK7 | no | Weekly traffic digest, bookings by source, ads | (to wire) |
| #marketing | C0D13D2UUN9 | no | Ads/SEO discussion, questions for Kanji | humans + Kanji |
| #reviews | C0D1CCXEX8U | no | New Thumbtack / Google / Yelp reviews | (to wire) |
| #support | C0D16NR783G | yes | Customer emails/messages needing a reply | (to wire) |
| #social | C0D23370AFJ | no | IG/FB drafts for approval | (to wire) |

Archived 2026-12-30: #taskrabbit, #random, #thumbtack (C08UN3DHUSX — the prototype lead feed from the Tack Tools Pro build; its last post was 2026-03-12).

## Rules

1. **Post by channel ID, never by name** — names and channels change (#thumbtack was retired for #leads).
2. **Lead messages end with a context-block footer naming the source**: `Lead source: *Thumbtack*` / `*Website booking*` / `*Yelp*` / `*Phone*`, plus the system that posted it.
3. **Invite Malik (`U075W2QANNA`) to every channel you create**, and invite the posting bot to private channels (public ones work through `chat:write.public`).
4. New feed → pick the channel from the registry; if none fits, propose one to Malik before creating it, then add it here.
5. No customer PII in channel names, purposes, or this file.

## API quick reference (bot token in `Authorization: Bearer`)

- Post: `chat.postMessage` `{channel: "<ID>", text, attachments:[{color, blocks}]}`
- Create: `conversations.create` `{name, is_private}` → `conversations.setPurpose` → `conversations.invite` `{users: "U075W2QANNA"}`
- Archive: `conversations.archive` (join first). Deleting a channel is only possible in Slack's UI.
- Rename: `conversations.rename` works only for the channel's creator or a workspace admin — bots get `not_authorized` on channels Malik created.
