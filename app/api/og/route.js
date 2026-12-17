import { hashtag } from '@/lib/site';
import { ImageResponse } from 'next/og';
import { cachedStats, parseQuery } from '@/lib/server';
import { rateLimit } from '@/lib/guard';
import { GREEN, Mark, OG_SIZE } from '@/lib/og';

export const dynamic = 'force-dynamic';

const fmt = (n) => n.toLocaleString('en-US');

// GET /api/og?username=octocat&year=2026: the share image for one person's Wrapped link.
export async function GET(req) {
  const limited = await rateLimit(req, 'og', 60, 60);
  if (limited) return limited;
  let s = null;
  try {
    const { username, year } = parseQuery(req.url);
    s = await cachedStats(username, year);
  } catch { /* fall through to the generic image */ }
  if (!s) return Response.redirect(new URL('/opengraph-image', req.url), 302);

  // Same design as /api/card.svg (lib/card.js), drawn as a PNG: WhatsApp and most link
  // previews ignore SVG og:images.
  const short = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : fmt(n));
  const clip = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
  const HEAT = ['#1A1A1A', '#0E4429', '#006D32', '#26A641', '#39D353'];
  const max = Math.max(1, ...s.calendar);
  const dow = s.calendarStart ? new Date(`${s.calendarStart}T00:00:00Z`).getUTCDay() : 0;
  const cells = s.calendar.map((c, i) => {
    const idx = i + dow;
    const l = c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4));
    return <div key={i} style={{ position: 'absolute', left: 48 + Math.floor(idx / 7) * 7.2, top: 478 + (idx % 7) * 7.2, width: 6.2, height: 6.2, borderRadius: 1.4, background: HEAT[l] }} />;
  });
  const mMax = Math.max(1, ...s.byMonth.map((m) => m.count));
  const topM = s.byMonth.findIndex((m) => m.count === mMax);
  const bars = s.byMonth.map((m, i) => {
    const h = Math.max(3, (m.count / mMax) * 54);
    return <div key={i} style={{ position: 'absolute', left: 688 + i * 13, top: 122 - h, width: 9, height: h, borderRadius: 2.5, background: '#000', opacity: i === topM ? 1 : 0.3 }} />;
  });
  const langs = s.topLanguages.slice(0, 5);
  const A = (x, y, extra = {}) => ({ position: 'absolute', left: x, top: y, display: 'flex', ...extra });
  const tile = (x, y, w, h, bg, label, value, size, opts = {}) => {
    const ink = opts.ink || '#000';
    return (
      <div key={label} style={A(x, y, { width: w, height: h, borderRadius: 26, background: bg, color: ink, flexDirection: 'column', justifyContent: 'space-between', padding: '24px 22px 20px' })}>
        <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: 1.5, opacity: 0.7, textTransform: 'uppercase' }}>{label}</div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: size, fontWeight: 900, letterSpacing: -2, lineHeight: 1 }}>{value}</div>
          {opts.sub && <div style={{ fontSize: 18, fontWeight: 700, marginTop: 6 }}>{opts.sub}</div>}
        </div>
      </div>
    );
  };

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: '#050505', color: '#F5F5F2' }}>
        <div style={A(48, 48, { alignItems: 'center', gap: 14 })}><Mark size={48} /><div style={{ fontSize: 24, fontWeight: 900 }}>YearInDiff</div></div>
        <div style={A(44, 140, { fontSize: 128, fontWeight: 900, letterSpacing: -7, lineHeight: 1 })}>My</div>
        <div style={A(44, 252, { fontSize: 128, fontWeight: 900, letterSpacing: -7, lineHeight: 1, color: GREEN })}>{String(s.year)}</div>
        <div style={A(50, 386, { fontSize: 17, color: '#8A8A86' })}>{`@${clip(s.user.login, 30)}`}</div>
        <div style={A(48, 422, { height: 34, padding: '0 20px', borderRadius: 17, border: '2px solid #F5F5F2', alignItems: 'center', fontSize: 17, fontWeight: 700 })}>{s.archetype.name}</div>
        {cells}
        <div style={A(50, 570, { fontSize: 13, fontWeight: 700, letterSpacing: 1.5, color: '#6E6E6A', textTransform: 'uppercase' })}>{`${s.activeDays} active days · ${s.bestMonth} peak`}</div>
        <div style={A(50, 596, { fontSize: 15, fontWeight: 700, color: GREEN })}>{`gitwrapped.site · ${hashtag(s.year)}`}</div>
        <div style={A(460, 596, { width: 692, justifyContent: 'flex-end', fontSize: 14, fontWeight: 600, color: '#8A8A86' })}>Sponsored by TrendingDevTools · trendingdevtools.online</div>

        {tile(460, 48, 400, 220, GREEN, 'Contributions', fmt(s.totals.contributions), 76)}
        {bars}
        {tile(876, 48, 276, 220, '#FF5FAE', 'Streak', String(s.streaks.longest.length), 84, { sub: 'days in a row' })}
        {tile(460, 284, 220, 150, '#B794F6', 'Commits', short(s.totals.commits), 50)}
        {tile(696, 284, 220, 150, '#FF7A1A', 'Best day', s.bestWeekday.slice(0, 3), 50)}
        {tile(932, 284, 220, 150, '#3B5BFF', 'Stars', short(s.totalStars), 50, { ink: '#FFFFFF' })}

        <div style={A(460, 450, { width: 692, height: 132, borderRadius: 26, background: '#121212', border: '1.5px solid #262626', flexDirection: 'column', padding: '24px 24px 0' })}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: 1.5, color: '#8A8A86', textTransform: 'uppercase' }}>Languages</div>
            <div style={{ fontSize: 24, fontWeight: 900 }}>{langs[0]?.name || '—'}</div>
          </div>
          <div style={{ display: 'flex', gap: 3, marginTop: 12, height: 16 }}>
            {langs.length ? langs.map((l) => <div key={l.name} style={{ flexGrow: l.percent, flexBasis: 0, minWidth: 4, height: 16, borderRadius: 5, background: l.color || '#888' }} />) : <div style={{ flex: 1, background: '#262626', borderRadius: 5 }} />}
          </div>
          <div style={{ display: 'flex', gap: 18, marginTop: 18 }}>
            {langs.slice(0, 4).map((l) => (
              <div key={l.name} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, color: '#CFCFCB', textTransform: 'uppercase' }}>
                <div style={{ width: 12, height: 12, borderRadius: 3, background: l.color || '#888' }} />{`${l.name} ${l.percent}%`}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' } },
  );
}
