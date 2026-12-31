// Publish-date rule for a gated draft (blog-editorial SKILL.md, Phase 7; ported from Tack Tools Pro):
// keep the draft's own date if it is today-or-later (UTC) and no other post
// already holds it; otherwise move it to the next open Tuesday or Thursday.
// Dates are UTC `YYYY-MM-DD` strings — the site's date gate compares UTC dates.

const PUBLISH_WEEKDAYS = new Set([2, 4]) // Tue, Thu

const toDate = (s) => new Date(`${s}T00:00:00Z`)
const toStr = (d) => d.toISOString().slice(0, 10)

export function todayUtc(now = new Date()) {
  return toStr(now)
}

/**
 * @param {object} p
 * @param {string|undefined} p.date   the draft's frontmatter date
 * @param {string} p.today            today, UTC, YYYY-MM-DD
 * @param {Iterable<string>} p.taken  dates already held by other posts
 * @returns {string} the date to publish on
 */
export function choosePublishDate({ date, today, taken }) {
  const takenSet = new Set(taken)
  const valid = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
  if (valid && date >= today && !takenSet.has(date)) return date

  const start = valid && date > today ? toDate(date) : toDate(today)
  const d = new Date(start)
  for (let i = 0; i < 366; i++) {
    const s = toStr(d)
    if (PUBLISH_WEEKDAYS.has(d.getUTCDay()) && s >= today && !takenSet.has(s)) return s
    d.setUTCDate(d.getUTCDate() + 1)
  }
  throw new Error('no open publish date in the next year')
}
