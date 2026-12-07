import { hashtag } from '@/lib/site';
import { ImageResponse } from 'next/og';
import { cachedStatsMany, parseYear, validLogin } from '@/lib/server';
import { rateLimit } from '@/lib/guard';
import { GREEN, Mark, OG_SIZE } from '@/lib/og';

export const dynamic = 'force-dynamic';

const fmt = (n) => n.toLocaleString('en-US');
const ROWS = [
  ['Contributions', (s) => s.totals.contributions],
  ['Commits', (s) => s.totals.commits],
  ['Longest streak', (s) => s.streaks.longest.length, ' d'],
  ['Active days', (s) => s.activeDays],
  ['Stars', (s) => s.totalStars],
  ['Pull requests', (s) => s.totals.pullRequests],
];

// GET /api/vs?a=alice&b=bob[&year=2026]: the head-to-head share card (1200x630 PNG).
export async function GET(req) {
  const limited = await rateLimit(req, 'vs', 30, 60);
  if (limited) return limited;
  const q = new URL(req.url).searchParams;
  const a = q.get('a') || '', b = q.get('b') || '';
  let year;
  try { year = parseYear(q.get('year')); } catch { year = new Date().getUTCFullYear(); }
  if (!validLogin(a) || !validLogin(b)) return Response.redirect(new URL('/opengraph-image', req.url), 302);

  const [sa, sb] = await cachedStatsMany([a, b], year);
  if (sa instanceof Error || sb instanceof Error) return Response.redirect(new URL('/opengraph-image', req.url), 302);

  let wa = 0, wb = 0;
  const rows = ROWS.map(([label, f, unit = '']) => {
    const x = f(sa), y = f(sb);
    if (x > y) wa++; else if (y > x) wb++;
    const m = Math.max(1, x, y);
    return { label, x, y, unit, px: x / m, py: y / m };
  });
  const winner = wa === wb ? null : wa > wb ? sa : sb;
  const verdict = winner ? `@${winner.user.login} wins ${Math.max(wa, wb)}–${Math.min(wa, wb)}` : `It's a ${wa}–${wb} draw`;
  const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

  const Player = ({ s, win, right }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexDirection: right ? 'row-reverse' : 'row', width: 400 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${s.user.avatarUrl}${s.user.avatarUrl.includes("?") ? "&" : "?"}s=168`} width={84} height={84} alt="" style={{ borderRadius: 24, border: `4px solid ${win ? GREEN : '#2A2A2A'}` }} />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: right ? 'flex-end' : 'flex-start' }}>
        <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: -1, color: win ? GREEN : '#F5F5F2' }}>{`@${clip(s.user.login, 18)}`}</div>
        <div style={{ fontSize: 19, color: '#8A8A86' }}>{s.archetype.name}</div>
      </div>
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', padding: '44px 56px', background: '#050505', color: '#F5F5F2' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 22, fontWeight: 800 }}><Mark size={38} />YearInDiff</div>
          <div style={{ display: 'flex', fontSize: 18, letterSpacing: 4, color: '#8A8A86' }}>{`HEAD TO HEAD · ${year}`}</div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 30 }}>
          <Player s={sa} win={winner === sa} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 84, height: 84, borderRadius: 42, background: GREEN, color: '#000', fontSize: 30, fontWeight: 900 }}>VS</div>
          <Player s={sb} win={winner === sb} right />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 30 }}>
          {rows.map((r) => (
            <div key={r.label} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ display: 'flex', width: 130, justifyContent: 'flex-end', fontSize: 22, fontWeight: 800, color: r.x > r.y ? '#F5F5F2' : '#6E6E6A' }}>{`${fmt(r.x)}${r.unit}`}</div>
              <div style={{ display: 'flex', flex: 1, justifyContent: 'flex-end', height: 12, borderRadius: 6, background: '#1A1A1A' }}>
                <div style={{ display: 'flex', width: `${Math.max(2, r.px * 100)}%`, height: 12, borderRadius: 6, background: r.x >= r.y ? GREEN : '#3A3A3A' }} />
              </div>
              <div style={{ display: 'flex', width: 170, justifyContent: 'center', fontSize: 17, color: '#8A8A86' }}>{r.label}</div>
              <div style={{ display: 'flex', flex: 1, height: 12, borderRadius: 6, background: '#1A1A1A' }}>
                <div style={{ display: 'flex', width: `${Math.max(2, r.py * 100)}%`, height: 12, borderRadius: 6, background: r.y >= r.x ? GREEN : '#3A3A3A' }} />
              </div>
              <div style={{ display: 'flex', width: 130, fontSize: 22, fontWeight: 800, color: r.y > r.x ? '#F5F5F2' : '#6E6E6A' }}>{`${fmt(r.y)}${r.unit}`}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto' }}>
          <div style={{ display: 'flex', padding: '12px 24px', borderRadius: 999, background: GREEN, color: '#000', fontSize: 26, fontWeight: 900 }}>{verdict}</div>
          <div style={{ display: 'flex', fontSize: 20, color: '#8A8A86' }}>{`gitwrapped.site · who wins yours? · ${hashtag(year)}`}</div>
        </div>
      </div>
    ),
    { ...OG_SIZE, headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' } },
  );
}
