# Sindh Jobs – Deployment, GitHub Sync & Automation Guide

## 1. GitHub Synchronization (`hafiznaveedaziz23-stack/sindh_jobs`)

From your local terminal or AI Studio exported repository:

```bash
git init
git add .
git commit -m "Initial production release of Sindh Jobs portal"
git branch -M main
git remote add origin https://github.com/hafiznaveedaziz23-stack/sindh_jobs.git
git push -u origin main
```

GitHub Actions workflows included in `.github/workflows/`:
- `deploy-netlify.yml`: Runs `npm run lint`, `npm test`, `npm run build`, and deploys `dist/` to Netlify on every push to `main`.
- `daily-scan.yml`: Runs daily at `23:00 UTC` (`04:00 AM Asia/Karachi`) as a backup cron trigger.

## 2. Environment Variables (Secrets)

Configure these in **AI Studio Settings -> Secrets**, **GitHub Repository Secrets**, and **Netlify Site Configuration -> Environment Variables** (never commit real secrets):

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Primary Gemini API key for server-side ad extraction & verification |
| `GEMINI_API_KEYS` | Optional | Comma-separated backup Gemini API keys for automatic rotation |
| `ADMIN_PASSCODE` | Recommended | Server-side admin passcode (overrides first-run claimed password) |
| `SESSION_SECRET` | Recommended | Random 32+ char string for HMAC session signing |
| `APP_URL` | Yes (prod) | Public URL (e.g. `https://sindhjobs.pk` or Netlify URL) for SEO & cron |
| `NETLIFY_CRON_SECRET` | Yes (cron) | Bearer token authorizing `/api/automation/cron` |
| `NETLIFY_AUTH_TOKEN` | CI/CD | Personal access token from Netlify User Settings -> Applications |
| `NETLIFY_SITE_ID` | CI/CD | API ID from Netlify Site Settings -> General |

## 3. Netlify & Custom Domain Setup

1. Sign in to **Netlify** -> **Add new site** -> **Import an existing project** -> choose **GitHub** and authorize `hafiznaveedaziz23-stack/sindh_jobs`.
2. Build settings are auto-detected from `netlify.toml` (`npm run build`, publish directory `dist`, functions directory `netlify/functions`).
3. Scheduled Function `netlify/functions/daily-scan.mts` is configured for `0 23 * * *` (04:00 AM Pakistan Standard Time).
4. Note on persistent SQLite + Express server: `server.ts` runs the full Express API, SQLite database (`data/sindh_jobs.db`), and `node-cron` 4:00 AM PKT scheduler on any Node container/VPS/Cloud Run host. When connecting a custom domain later, point your domain DNS (`A` / `CNAME`) in Netlify **Domain management** and update `APP_URL`.
