import { cachedStatsMany, errorResponse, parseYear, validLogin } from '@/lib/server';
import { rateLimit } from '@/lib/guard';
import { StatsError } from '@/lib/stats';

export const dynamic = 'force-dynamic';

const MAX = 20;

// GET /api/batch?usernames=a,b,c&year=2026
// Stats for up to 20 users, fetched from GitHub in as few requests as possible.
// Lookups here never appear on the live wall.
export async function GET(req) {
  try {
    const limited = await rateLimit(req, 'batch', 10, 60);
    if (limited) return limited;
    const q = new URL(req.url).searchParams;
    const year = parseYear(q.get('year'));
    const names = [...new Set((q.get('usernames') || '').split(',').map((u) => u.trim().replace(/^@/, '')).filter(Boolean))];
    if (!names.length) throw new StatsError('Pass usernames=a,b,c', 400);
    if (names.length > MAX) throw new StatsError(`At most ${MAX} usernames per request`, 400);
    const bad = names.find((u) => !validLogin(u));
    if (bad) throw new StatsError(`Invalid username: ${bad}`, 400);

    // Featured profiles: fresh per year (15 min for the current one), and an older saved copy is served instantly while it refreshes.
    const results = await cachedStatsMany(names, year, { swr: true });
    const body = {};
    names.forEach((u, i) => {
      const r = results[i];
      body[u] = r instanceof Error ? { error: r.message, status: r.status } : r;
    });
    return Response.json({ year, results: body }, {
      headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800', 'Access-Control-Allow-Origin': '*' },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
