// Minimal .env.local loader for the blog-editorial scripts (ported from Tack Tools Pro). No dotenv dependency
// so the scripts run identically under launchd, the desktop scheduled-task runner,
// and an interactive shell. Never prints values.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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
