<div align="center">

# 🎁 Git Wrapped

**Your year on GitHub, unwrapped.**

An animated, story-style recap of your contributions, streaks, languages and developer archetype, with share cards, head-to-head battles and an SVG card for your README.

**[gitwrapped.site](https://gitwrapped.site)** · [Try it with torvalds](https://gitwrapped.site/u/torvalds) · [Report a bug](https://github.com/AbyvargheseMandapathel/githubwrapped/issues)

[![CI](https://github.com/AbyvargheseMandapathel/githubwrapped/actions/workflows/ci.yml/badge.svg)](https://github.com/AbyvargheseMandapathel/githubwrapped/actions/workflows/ci.yml) ![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js) ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![Postgres](https://img.shields.io/badge/Postgres-17-336791?logo=postgresql&logoColor=white) ![Redis](https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white) ![License: MIT](https://img.shields.io/badge/license-MIT-green)

[![Git Wrapped share card for torvalds](docs/preview.png)](https://gitwrapped.site/u/torvalds)

</div>

---

## Features

- 🎬 **Story mode.** Full-screen animated slides you tap or swipe through, like Instagram stories.
- 📊 **Detailed stats.** Contributions, commits, PRs, reviews, streaks, busiest day, weekly rhythm, monthly trend, top languages and top repositories.
- 🧬 **Developer archetype.** *The On-Call Hero*, *The Staff Engineer*, *The Side-Project Founder* and more.
- ⚔️ **Head-to-head.** Compare two developers and share the result as an image.
- 🖼️ **Share cards.** PNG cards for X, LinkedIn and WhatsApp, plus an SVG card you can embed in your README.
- 🔎 **Public profile pages.** `/u/<username>` pages that search engines can index, for this year and past years.
- 👥 **Developer wall.** A live count and the avatars of everyone who has unwrapped.
- 🌗 **Dark and light themes.**
- 💸 **Sponsor slots.** Eight story slides that brands can sponsor, paid through Dodo Payments and approved by hand.

## Add the card to your README

```md
[![My GitHub Wrapped](https://gitwrapped.site/api/card.svg?username=YOUR_USERNAME)](https://gitwrapped.site/u/YOUR_USERNAME)
```

Add `&year=2025` to show a past year.

---

## Quick start

You need **Node.js 20.9+** and a GitHub token.

```bash
git clone https://github.com/AbyvargheseMandapathel/githubwrapped.git
cd githubwrapped
npm install
cp .env.example .env.local   # then set GITHUB_TOKEN
npm run dev
```

Open http://localhost:3000. Check the setup at http://localhost:3000/api/health. It should show `{"ok":true,"token":true}`.

Only `GITHUB_TOKEN` is required. Without `DATABASE_URL` and `REDIS_URL`, everything is kept in memory, which is fine for local development.

**Getting a token:** go to [github.com/settings/tokens/new](https://github.com/settings/tokens/new), create a classic token with the `public_repo` and `read:user` scopes, and paste it into `.env.local`.

---

## API

All endpoints are `GET` and rate-limited per IP.

| Endpoint | Returns |
|---|---|
| `/api/stats?username=octocat&year=2026` | All stats as JSON |
| `/api/card.svg?username=octocat` | A 1200×630 SVG card |
| `/api/og?username=octocat` | A PNG share image |
| `/api/vs?a=octocat&b=torvalds` | A PNG head-to-head card |
| `/api/batch?usernames=a,b,c` | Stats for up to 20 users in one call |
| `/api/wall` | The count and latest avatars on the developer wall |
| `/api/health` | `{ ok, token }` |

`year` is optional on every endpoint (2008 to now) and defaults to the current year.

Errors look like `{ "error": "message" }`. The statuses are `400` for bad input, `404` for an unknown user, `429` when rate-limited, and `502` when GitHub fails.

---

## Architecture

```
Cloudflare → Next.js (Docker) ─┬─ Redis     stats cache, developer wall, rate limits
                               ├─ Postgres  sponsor slots, payments ledger, webhook events, profiles (sitemap)
                               └─ GitHub GraphQL API (one query per user per year)
```

- **One GitHub call per user.** Results are cached in memory and in Redis: 15 minutes for the current year, 24 hours for past years. When many people request the same user at once, the server makes a single GitHub call. If GitHub fails, the server returns a copy up to 7 days old.
- **Money lives in Postgres.** Slot changes run in a transaction with a row lock, so two buyers can never get the same slide. Webhooks are idempotent: a repeated delivery is skipped. Every payment, approval and refund is added to `payment_ledger`.
- **Tables are created automatically** on first use. There is no migration step.
- **Security.** Strict security headers and a CSP, signed admin links, verified webhook signatures, and per-IP rate limits. Secrets are only read on the server.

### Project layout

```
app/
  page.js             landing page and story
  u/[username]/       public profile pages
  sponsor/            sponsor slots page
  sitemap.js          sitemap built from the profiles table
  api/                stats, card.svg, og, vs, batch, wall, health, online, sponsor/*
components/           Hero, Story, HeadToHead, ShareStudio, Wall, Sponsors, ...
lib/
  stats.js            GitHub query and the stats math
  server.js           validation, caching, developer wall
  slots.js            sponsor slots, Dodo Payments, refunds, emails
  db.js / kv.js       Postgres and Redis clients (each falls back to memory)
  guard.js            rate limits
deploy/               docker-compose, Caddyfile, backup scripts
```

---

## Configuration

Every variable is listed with a comment in [.env.example](.env.example).

| Variable | Needed for |
|---|---|
| `GITHUB_TOKEN` | **Required.** GitHub API access |
| `SITE_URL` | Canonical links, share images, emails (default `https://gitwrapped.site`) |
| `DATABASE_URL` | Postgres: sponsor slots, payments, sitemap profiles |
| `REDIS_URL` | Redis: cache, developer wall, rate limits |
| `DODO_API_KEY`, `DODO_PRODUCT_ID`, `DODO_WEBHOOK_SECRET`, `DODO_ENV` | Sponsor payments |
| `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_EMAIL`, `REVIEW_SECRET` | Sponsor emails and approve/reject links |
| `UMAMI_URL`, `UMAMI_WEBSITE_ID`, `UMAMI_USERNAME`, `UMAMI_PASSWORD` | Optional "devs online now" badge |

---

## Deploy

**With the Dockerfile** (Coolify, Railway, Fly.io or plain Docker):

```bash
docker build -t gitwrapped .
docker run -p 3000:3000 --env-file .env gitwrapped
```

The image runs as a non-root user and has a health check on `/api/health`. Put Postgres and Redis on the same private network, and don't expose their ports.

**With Docker Compose**, which includes Caddy for HTTPS, Postgres, Redis and backups: see [deploy/docker-compose.yml](deploy/docker-compose.yml) and [deploy/backup.sh](deploy/backup.sh).

---

## Sponsor slots

Each season has 8 story slides that brands can sponsor. Slots are sold first come, first served. The first costs $99, each next one costs $100 more, and tax is added at checkout.

1. A buyer fills in the form on `/sponsor`. The server holds the next open slot for 15 minutes and opens a [Dodo Payments](https://dodopayments.com) checkout.
2. When the payment succeeds, the slot goes into review. The admin gets an email with signed **Approve** and **Reject** links, and a backup of the slot.
3. **Approve** puts the sponsor live. **Reject** refunds 90% of the price and reopens the slot. If the payment method only allows full refunds, the admin can refund in full instead. With no decision, the sponsor goes live automatically after 48 hours.

Dodo setup:
- Create a one-time **Pay What You Want** product.
- Add a webhook to `/api/sponsor/webhook`.
- Give the API key these permissions: Payments Read, Refunds Write, Customers Write and Checkout Sessions Write.

---

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

To report a security issue, see [SECURITY.md](SECURITY.md). Please don't open a public issue for it.

## Credits

Inspired by [gabriel-pineda/git-wrapped-api](https://github.com/gabriel-pineda/git-wrapped-api), and rewritten from scratch with a new design and more stats.

## License

[MIT](LICENSE) © 2026 Aby Varghese

<!-- openbot-details -->
## Detailed overview

- **Main language:** JavaScript
- **Key dependencies:** @use-gesture/react, html-to-image, ioredis, mp4-muxer, next, postgres, react, react-dom
- **Last updated:** 2026-12-13
- **License:** MIT License

### Project structure

- `.dockerignore`
- `.env.example`
- `.github/`
- `.gitignore`
- `AGENTS.md`
- `CONTRIBUTING.md`
- `Dockerfile`
- `LICENSE`
- `SECURITY.md`
- `app/`
- `components/`
- `deploy/`
- `docs/`
- `hooks/`
- `jsconfig.json`
- `lib/`
- `next.config.mjs`
- `package-lock.json`
- `package.json`
- `public/`
- `utils/`

### Getting started

```bash
npm install
npm start
```
