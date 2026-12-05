// Server-only helpers shared by the API route handlers.
import { createHash } from 'node:crypto';
import { cmd, pipe } from './kv.js';
import { hasDb, ready, sql } from './db.js';
import { getStatsMany, StatsError } from './stats.js';

const MIN = 60 * 1000;
const NOT_FOUND = { notFound: true };

// Survive hot reloads in dev by keeping state on globalThis.
const g = globalThis.__wrapped ??= {};
g.cache ??= null;       // key -> { at, data } (data may be NOT_FOUND)
g.inflight ??= new Map(); // key -> Promise, so identical lookups share one GitHub call

/** How long a result stays fresh: the current year keeps changing, past years barely do. */
export function freshMs(year) {
  return year === new Date().getUTCFullYear() ? 15 * MIN : 24 * 60 * MIN;
}
const STALE_MS = 7 * 24 * 60 * MIN; // served if GitHub is down or rate-limited
const NOT_FOUND_MS = 10 * MIN;
const MAX_ENTRIES = 2000;

export function parseQuery(url) {
  const { searchParams } = new URL(url);
  const username = (searchParams.get('username') || '').trim().replace(/^@/, '');
  if (!validLogin(username)) throw new StatsError('Invalid username', 400);
  return { username, year: parseYear(searchParams.get('year')) };
}

export const validLogin = (u) => /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/.test(u);

export function parseYear(raw) {
  const thisYear = new Date().getUTCFullYear();
  const year = Number(raw || thisYear);
  if (!Number.isInteger(year) || year < 2008 || year > thisYear) throw new StatsError('Invalid year', 400);
  return year;
}

/* Stats cache: a small in-memory copy per server, backed by Redis so every server shares it. */
const rkey = (key) => `stats:${key}`;

function cache() {
  return (g.cache ??= new Map());
}

function remember(key, entry) {
  const c = cache();
  c.delete(key); // re-insert so Map order is least-recently-written first
  c.set(key, entry);
  while (c.size > MAX_ENTRIES) c.delete(c.keys().next().value);
}

function put(key, data) {
  const entry = { at: Date.now(), data };
  remember(key, entry);
  const ttl = data === NOT_FOUND ? NOT_FOUND_MS : STALE_MS;
  cmd('SET', rkey(key), JSON.stringify(entry), 'PX', ttl).catch((e) => console.error('Could not save stats:', e.message));
}

// Fill the in-memory copy from Redis for keys this server has not seen (one round trip).
async function loadKeys(keys) {
  const c = cache();
  const missing = [...new Set(keys)].filter((k) => !c.has(k));
  if (!missing.length) return;
  try {
    const rows = await cmd('MGET', ...missing.map(rkey));
    rows.forEach((raw, i) => {
      if (!raw) return;
      const e = JSON.parse(raw);
      if (e.data?.notFound) e.data = NOT_FOUND;
      remember(missing[i], e);
    });
  } catch (e) { console.error('Redis read failed, using GitHub:', e.message); }
}

function token() {
  const t = process.env.GITHUB_TOKEN;
  if (!t) throw new StatsError('Server is missing GITHUB_TOKEN', 500);
  return t;
}

// Bump the version when the stats shape or archetypes change, so old cached results are not served.
const keyOf = (u, year) => `v3:${u.toLowerCase()}:${year}`;
const BATCH = 3; // users per GraphQL request; big batches of busy users time out on GitHub's side

// One GraphQL request for the chunk; if GitHub times out (502), retry each user alone.
async function fetchChunk(logins, year) {
  try {
    return await getStatsMany(token(), logins, year);
  } catch (e) {
    if (logins.length === 1 || !(e instanceof StatsError) || e.status !== 502) throw e;
    return Promise.all(logins.map((l) => getStatsMany(token(), [l], year).then(([d]) => d)));
  }
}

/**
 * Stats for many users at once. Cached users cost nothing; the rest share as few
 * GitHub requests as possible. Returns an array aligned with `usernames`
 * of stats objects, or StatsError instances for users that failed.
 */
/**
 * Options:
 *   freshMs: override how long a result counts as fresh.
 *   swr:     serve any saved copy (up to 7 days) at once and refresh it in the background.
 */
export async function cachedStatsMany(usernames, year, opts = {}) {
  await loadKeys(usernames.map((u) => keyOf(u, year)));
  const c = cache();
  const now = Date.now();
  const out = new Array(usernames.length);
  const waits = [];
  const toFetch = [];
  const stale = []; // served from the saved copy; refreshed after we answer

  usernames.forEach((u, i) => {
    const key = keyOf(u, year);
    const hit = c.get(key);
    const ttl = hit?.data === NOT_FOUND ? NOT_FOUND_MS : (opts.freshMs ?? freshMs(year));
    if (hit && now - hit.at < ttl) out[i] = hit.data;
    else if (opts.swr && hit && hit.data !== NOT_FOUND && now - hit.at < STALE_MS) {
      out[i] = hit.data;
      if (!g.inflight.has(key)) stale.push(u);
    }
    else if (g.inflight.has(key)) waits.push(g.inflight.get(key).then((d) => { out[i] = d; }, (e) => { out[i] = staleOr(key, e); }));
    else if (!toFetch.some((t) => t.key === key)) toFetch.push({ u, key, idx: [i] });
    else toFetch.find((t) => t.key === key).idx.push(i);
  });

  for (let s = 0; s < toFetch.length; s += BATCH) {
    const chunk = toFetch.slice(s, s + BATCH);
    const p = fetchChunk(chunk.map((t) => t.u), year);
    chunk.forEach((t, j) => {
      const one = p.then((list) => {
        const d = list[j] ?? NOT_FOUND;
        put(t.key, d);
        return d;
      });
      one.catch(() => {}).finally(() => g.inflight.delete(t.key));
      g.inflight.set(t.key, one);
      waits.push(one.then(
        (d) => t.idx.forEach((i) => { out[i] = d; }),
        (e) => t.idx.forEach((i) => { out[i] = staleOr(t.key, e); }),
      ));
    });
  }

  await Promise.all(waits);
  if (stale.length) cachedStatsMany(stale, year, { freshMs: 0 }).catch(() => {});
  return out.map((d) => (d === NOT_FOUND ? new StatsError('User not found', 404) : d));
}

// On a GitHub failure, an older copy is better than an error.
function staleOr(key, err) {
  const hit = cache().get(key);
  if (hit && hit.data !== NOT_FOUND && Date.now() - hit.at < STALE_MS) return hit.data;
  return err instanceof StatsError ? err : new StatsError('GitHub did not respond', 502);
}

export async function cachedStats(username, year) {
  const [d] = await cachedStatsMany([username], year);
  if (d instanceof Error) throw d;
  return d;
}

/** Cache-Control for a stats response: browsers and CDNs can reuse it while it is fresh. */
export function cacheHeaders(year) {
  const s = Math.floor(freshMs(year) / 1000);
  return {
    'Cache-Control': `public, max-age=${Math.min(s, 600)}, s-maxage=${s}, stale-while-revalidate=${s * 4}`,
    'Access-Control-Allow-Origin': '*',
  };
}

export function errorResponse(err) {
  const status = err instanceof StatsError ? err.status : 500;
  if (status >= 500) console.error(err);
  const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
  if (status === 429) headers['Retry-After'] = '120';
  // Never send internal error text (database, Redis, GitHub details) to the browser.
  const message = status >= 500 && !(err instanceof StatsError) ? 'Something went wrong. Try again in a minute.' : err.message;
  return Response.json({ error: message }, { status, headers });
}

/* Developer wall, stored in Redis:
 *   wall:logins  set of everyone who unwrapped (the count)
 *   wall:users   hash login -> best totals seen
 *   wall:latest  sorted set login -> time, trimmed to the newest 20
 *   wall:hour    sorted set login -> time, trimmed to the last hour (live count)
 *   wall:info    hash login -> { login, avatarUrl, year } for the latest list
 *   wall:streak  sorted set login -> longest streak
 *   wall:contributions / wall:commits  running totals
 */
const WALL_TTL = 3000; // each server reuses its read for 3s, so polling costs little

export async function getWall() {
  if (g.wallMemo && Date.now() - g.wallMemo.at < WALL_TTL) return withPending(g.wallMemo.data);
  const hourAgo = Date.now() - 60 * 60 * 1000;
  const [count, latestRaw, contributions, commits, best, lastHour, lastHourOld] = await pipe([
    ['SCARD', 'wall:logins'],
    ['ZREVRANGE', 'wall:latest', 0, 19, 'WITHSCORES'],
    ['GET', 'wall:contributions'],
    ['GET', 'wall:commits'],
    ['ZREVRANGE', 'wall:streak', 0, 0, 'WITHSCORES'],
    ['ZCOUNT', 'wall:hour', hourAgo, '+inf'],
    ['ZCOUNT', 'wall:latest', hourAgo, '+inf'], // covers the first hour after wall:hour was added
  ]);
  const ids = []; const at = [];
  for (let i = 0; i < latestRaw.length; i += 2) { ids.push(latestRaw[i]); at.push(Number(latestRaw[i + 1])); }
  const [info, bestUser] = await pipe([
    ids.length ? ['HMGET', 'wall:info', ...ids] : ['GET', 'wall:none'],
    best.length ? ['HGET', 'wall:users', best[0]] : ['GET', 'wall:none'],
  ]);
  const latest = ids.map((id, i) => ({ ...(JSON.parse((info || [])[i] || 'null') || { login: id, avatarUrl: `https://github.com/${id}.png` }), at: at[i] }));
  const data = {
    count: Number(count) || 0,
    lastHour: Math.max(Number(lastHour) || 0, Number(lastHourOld) || 0),
    latest,
    totals: {
      contributions: Number(contributions) || 0,
      commits: Number(commits) || 0,
      longestStreak: best.length ? { days: Number(best[1]), login: JSON.parse(bestUser || '{}').login || best[0] } : null,
    },
  };
  g.wallMemo = { at: Date.now(), data };
  return withPending(data);
}

// Lookups running right now on this server (cleared when GitHub answers).
function withPending(data) {
  g.pending ??= new Map();
  const unwrapping = [...g.pending.values()]
    .filter((p) => Date.now() - p.since < 60_000)
    .map((p) => ({ login: p.login, avatarUrl: `https://github.com/${p.login}.png`, pending: true }));
  return { ...data, unwrapping };
}

/** ETag for a wall response: changes whenever its content does. */
export const etagOf = (body) => `W/"${createHash('sha1').update(JSON.stringify(body)).digest('base64url').slice(0, 16)}"`;

/* Lookups in progress, for the "Unwrapping…" state on the wall */
g.pending ??= new Map();
export function markPending(login) {
  g.pending.set(login.toLowerCase(), { login, since: Date.now() });
}
export function clearPending(login) {
  g.pending?.delete(login.toLowerCase());
}

export async function recordUnwrap(stats) {
  const { user } = stats;
  const key = user.login.toLowerCase();
  const now = Date.now();
  const mine = { contributions: stats.totals.contributions, commits: stats.totals.commits, streak: stats.streaks.longest.length };
  try {
    const [prevRaw] = await pipe([['HGET', 'wall:users', key]]);
    const prev = prevRaw ? JSON.parse(prevRaw) : null;
    const cmds = [
      ['SADD', 'wall:logins', key],
      ['ZADD', 'wall:latest', now, key],
      ['HSET', 'wall:info', key, JSON.stringify({ login: user.login, avatarUrl: user.avatarUrl, year: stats.year })],
      ['ZREMRANGEBYRANK', 'wall:latest', 0, -21],
      // Everyone from the last hour, for the live count (wall:latest stops at 20).
      ['ZADD', 'wall:hour', now, key],
      ['ZREMRANGEBYSCORE', 'wall:hour', '-inf', now - 60 * 60 * 1000],
    ];
    // Keep each person's biggest year so the totals count everyone once.
    if (!prev || mine.contributions >= prev.contributions) {
      cmds.push(
        ['HSET', 'wall:users', key, JSON.stringify({ login: user.login, ...mine })],
        ['INCRBY', 'wall:contributions', mine.contributions - (prev?.contributions || 0)],
        ['INCRBY', 'wall:commits', mine.commits - (prev?.commits || 0)],
      );
    }
    if (!prev || mine.streak > (prev.streak || 0)) cmds.push(['ZADD', 'wall:streak', mine.streak, key]);
    await pipe(cmds);
    g.wallMemo = null;
    if (hasDb()) {
      await ready();
      await sql()`insert into profiles (login_key, login, years) values (${key}, ${user.login}, ${[stats.year]})
        on conflict (login_key) do update set login = excluded.login, last_seen = now(),
          years = (select array(select distinct unnest(profiles.years || excluded.years) order by 1))`;
    }
  } catch (e) { console.error('Could not record unwrap:', e.message); }
}
