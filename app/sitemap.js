import { cmd } from '@/lib/kv';
import { SITE as site } from '@/lib/site';
import { hasDb, ready, sql } from '@/lib/db';

// Built on each request (one indexed query), so new profiles show up at once and the build,
// which has no database, never bakes in an empty list. Lists the home page, the sponsor page and every developer
// who has unwrapped: from Postgres (permanent) when DATABASE_URL is set, otherwise from Redis.
// Google allows 50,000 URLs per sitemap; the most recently active profiles come first.
export const dynamic = 'force-dynamic';
const MAX_PROFILES = 49000;
const THIS_YEAR = new Date().getUTCFullYear();

async function profiles() {
  if (hasDb()) {
    await ready();
    const rows = await sql()`select login, years, last_seen from profiles order by last_seen desc limit ${MAX_PROFILES}`;
    return rows.map((r) => ({ login: r.login, years: r.years, at: r.last_seen }));
  }
  const keys = await cmd('SRANDMEMBER', 'wall:logins', MAX_PROFILES);
  const info = keys.length ? await cmd('HMGET', 'wall:users', ...keys) : [];
  return keys.map((k, i) => ({ login: info[i] ? JSON.parse(info[i]).login : k, years: [THIS_YEAR], at: new Date() }));
}

export default async function sitemap() {
  const now = new Date();
  const pages = [
    { url: `${site}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${site}/sponsor`, lastModified: now, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${site}/leaderboard`, lastModified: now, changeFrequency: 'hourly', priority: 0.8 },
    { url: `${site}/wall`, lastModified: now, changeFrequency: 'hourly', priority: 0.6 },
    { url: `${site}/examples`, lastModified: now, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${site}/github-wrapped-2026`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
  ];
  try {
    for (const p of await profiles()) {
      pages.push({ url: `${site}/u/${p.login}`, lastModified: p.at, changeFrequency: 'weekly', priority: 0.7 });
      // Past years get their own page too (still under the 50k cap overall).
      for (const y of p.years || []) {
        if (y !== THIS_YEAR && pages.length < 50000) pages.push({ url: `${site}/u/${p.login}?y=${y}`, lastModified: p.at, changeFrequency: 'yearly', priority: 0.4 });
      }
      if (pages.length >= 50000) break;
    }
  } catch (e) {
    console.error('Sitemap: could not read profiles', e.message);
  }
  return pages;
}
