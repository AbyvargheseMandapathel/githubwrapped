import { renderCard } from '@/lib/card';
import { rankOf } from '@/lib/leaderboard';
import { rateLimit } from '@/lib/guard';
import { cacheHeaders, cachedStats, errorResponse, parseQuery } from '@/lib/server';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const limited = await rateLimit(req, 'card', 60, 60);
    if (limited) return limited;
    const { username, year } = parseQuery(req.url);
    const theme = new URL(req.url).searchParams.get('theme') || 'bento';
    const [stats, rank] = await Promise.all([cachedStats(username, year), rankOf(year, username)]);
    return new Response(renderCard(stats, rank, theme), {
      headers: {
        'Content-Type': 'image/svg+xml',
        ...cacheHeaders(year),
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
