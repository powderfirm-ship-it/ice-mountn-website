// Minimal .env.local loader for the blog-editorial scripts (ported from Tack Tools Pro). No dotenv dependency
// so the scripts run identically under launchd, the desktop scheduled-task runner,
// and an interactive shell. Never prints values.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

// fileURLToPath, not URL.pathname: the checkout path can contain spaces ("Ice Mount'n").
export const REPO_ROOT = path.resolve(fileURLToPath(new URL('../../..', import.meta.url)))

export function loadEnv(file = path.join(REPO_ROOT, '.env.local')) {
  if (!fs.existsSync(file)) return
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq === -1) continue
    const key = line.slice(0, eq).trim()
    let val = line.slice(eq + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    if (!(key in process.env)) process.env[key] = val
  }
}

export function requireEnv(...keys) {
  loadEnv()
  const missing = keys.filter((k) => !process.env[k])
  if (missing.length) {
    console.error(`Missing env: ${missing.join(', ')} — add to .env.local`)
    process.exit(2)
  }
}

// Secrets the pipeline reads from Doppler (source of truth) when they are not
// already in the environment or .env.local. Read at run time so a rotation in
// Doppler needs no file edits; values are never printed or written to disk.
const DOPPLER_SECRETS = {
  BLOG_SLACK_BOT_TOKEN: { project: 'kanji-vault', config: 'prd', name: 'SLACK_BOT_TOKEN_ADMIN__ICE_MOUNTN' },
  BLOG_REVIEW_SECRET: { project: 'kanji-vault', config: 'prd', name: 'BLOG_REVIEW_SECRET__ICE_MOUNTN' },
  CLARITY_API_TOKEN: { project: 'kanji-vault', config: 'prd', name: 'CLARITY_API_TOKEN__ICE_MOUNTN' },
}

/** Env var → .env.local → Doppler CLI. Returns undefined when none has it. */
export function secret(key) {
  loadEnv()
  if (process.env[key]) return process.env[key]
  const ref = DOPPLER_SECRETS[key]
  if (!ref) return undefined
  try {
    const val = execFileSync('doppler', ['secrets', 'get', ref.name, '-p', ref.project, '-c', ref.config, '--plain'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 20_000,
    }).trim()
    if (val) process.env[key] = val
    return val || undefined
  } catch {
    return undefined
  }
}
