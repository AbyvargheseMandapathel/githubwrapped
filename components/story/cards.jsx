'use client';
import { fmt } from '@/utils/format';
import { hashtag } from '@/lib/site';

export const ACCENTS = [
  { name: 'Green', c: '#39D353' },
  { name: 'Paper', c: '#F2F0E9' },
  { name: 'Mint', c: '#8EE6A8' },
  { name: 'Cobalt', c: '#3B5BFF' },
  { name: 'Pink', c: '#FF5FAE' },
];
// Heatmap colours, separate from the accent. GitHub green is the default (set in CSS).
export const HEATS = [
  { name: 'Green', swatch: '#40C463', vars: {} },
  { name: 'Accent', swatch: 'conic-gradient(#39D353, #FF5FAE, #3B5BFF, #8EE6A8, #39D353)', vars: {
    '--h1': 'color-mix(in srgb, var(--acc) 35%, var(--h0))', '--h2': 'color-mix(in srgb, var(--acc) 60%, var(--h0))',
    '--h3': 'color-mix(in srgb, var(--acc) 82%, var(--h0))', '--h4': 'var(--acc)' } },
  { name: 'Blue', swatch: '#3B82F6', vars: { '--h1': '#BFDBFE', '--h2': '#60A5FA', '--h3': '#2563EB', '--h4': '#1E3A8A' } },
  { name: 'Mono', swatch: '#555', vars: { '--h1': '#C9C9C5', '--h2': '#8A8A86', '--h3': '#4E4E4A', '--h4': '#111' } },
];
export const STYLES = ['Collage', 'Zine', 'Orbit', 'Album', 'Receipt', 'Terminal', 'Poster', 'Shipped', 'Bento', 'Sunset', 'Cyber', 'Aurora', 'Arcade'];

// Card call to action: the leaderboard rank when we know it, otherwise an invite.
const rankText = (s) => (s.rank ? `#${fmt(s.rank)} on gitwrapped.site/leaderboard` : null);
function Cta({ s }) {
  return <p className="sc-cta">{s.rank ? <>#{fmt(s.rank)} on <b>gitwrapped.site/leaderboard</b></> : <>Get yours at <b>gitwrapped.site</b></>}</p>;
}

export const avatar = (s) => `/api/avatar?src=${encodeURIComponent(`${s.user.avatarUrl}${s.user.avatarUrl.includes('?') ? '&' : '?'}s=160`)}`;

function Heat({ s, cols }) {
  const max = Math.max(1, ...s.calendar);
  const dow = s.calendarStart ? new Date(`${s.calendarStart}T00:00:00Z`).getUTCDay() : 0;
  const cells = [...Array(dow).fill(-1), ...s.calendar];
  return (
    <div className="sc-heat" style={cols ? { gridTemplateColumns: `repeat(${cols}, 1fr)`, gridAutoFlow: 'row', gridTemplateRows: 'none' } : undefined}>
      {cells.map((c, i) => <i key={i} data-l={c < 0 ? 'x' : c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4))} />)}
    </div>
  );
}

/* ---------- Card styles ---------- */

const MONTH_LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

/** Orbit: the whole year as a ring of 365 rays, one per day. */
function Orbit({ s }) {
  const max = Math.max(1, ...s.calendar);
  const n = Math.max(1, s.calendar.length);
  const C = 160, R0 = 74, RMAX = 138;
  const start = s.calendarStart ? new Date(`${s.calendarStart}T00:00:00Z`) : new Date(Date.UTC(s.year, 0, 1));
  const total = (Date.UTC(s.year + 1, 0, 1) - Date.UTC(s.year, 0, 1)) / 864e5; // 365 or 366
  const offset = (start - Date.UTC(s.year, 0, 1)) / 864e5;
  const ang = (d) => ((d + offset) / total) * 2 * Math.PI - Math.PI / 2;
  const pt = (a, r) => [C + Math.cos(a) * r, C + Math.sin(a) * r];

  const rays = s.calendar.map((c, i) => {
    const a = ang(i);
    const lvl = c === 0 ? 0 : c / max;
    const [x1, y1] = pt(a, R0);
    const [x2, y2] = pt(a, R0 + 4 + lvl * (RMAX - R0 - 4));
    return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeOpacity={c === 0 ? 0.14 : 0.35 + lvl * 0.65} />;
  });
  const ticks = MONTH_LETTERS.map((m, i) => {
    const a = ((Date.UTC(s.year, i, 1) - Date.UTC(s.year, 0, 1)) / 864e5 / total) * 2 * Math.PI - Math.PI / 2;
    const [x, y] = pt(a, RMAX + 12);
    return <text key={i} x={x} y={y}>{m}</text>;
  });
  const peak = s.peakDay.date ? (new Date(`${s.peakDay.date}T00:00:00Z`) - start) / 864e5 : -1;
  const [px, py] = peak >= 0 ? pt(ang(peak), RMAX + 1) : [0, 0];

  return (
    <div className="sc sc-orbit">
      <div className="o-top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={avatar(s)} alt="" crossOrigin="anonymous" />
        <span><b>@{s.user.login}</b><small>One lap around {s.year}</small></span>
      </div>
      <svg className="o-ring" viewBox="0 0 320 320" aria-hidden="true">
        <circle cx={C} cy={C} r={R0 - 6} className="o-core" />
        <g className="o-rays">{rays}</g>
        <g className="o-months">{ticks}</g>
        {peak >= 0 && <circle cx={px} cy={py} r="4.5" className="o-peak" />}
        <text x={C} y={C - 4} className="o-num">{fmt(s.totals.contributions)}</text>
        <text x={C} y={C + 16} className="o-lbl">contributions</text>
      </svg>
      <div className="o-stats">
        <div><b>{fmt(s.totals.commits)}</b><small>commits</small></div>
        <div><b>{s.streaks.longest.length}d</b><small>best streak</small></div>
        <div><b>{s.activeDays}</b><small>active days</small></div>
      </div>
      <p className="o-arch"><span>Archetype</span>{s.archetype.name}</p>
      {s.peakDay.date && <p className="o-note">● Peak day: {new Date(`${s.peakDay.date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })}, {s.peakDay.count} contributions</p>}
      <Cta s={s} />
    </div>
  );
}

/** Album: the year as a record. Top repositories are the tracklist. */
function Album({ s }) {
  const tracks = s.topRepos.slice(0, 5);
  const lang = s.topLanguages[0];
  return (
    <div className="sc sc-album">
      <div className="a-cover">
        <div className="a-disc"><span className="a-label">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatar(s)} alt="" crossOrigin="anonymous" />
        </span></div>
        <div className="a-sleeve">
          <p className="a-artist">{s.user.name}</p>
          <p className="a-title">{s.year}</p>
          <p className="a-sub">The year in code</p>
          {lang && <span className="a-sticker">Mostly<br /><b>{lang.name}</b></span>}
        </div>
      </div>
      <div className="a-back">
        <p className="a-side">Side A · {tracks.length ? 'Top repositories' : 'Tracklist'}</p>
        <ol>
          {tracks.length ? tracks.map((r, i) => (
            <li key={r.name}><span>{i + 1}</span><b>{r.name.split('/')[1] || r.name}</b><small>{fmt(r.commits)}</small></li>
          )) : <li><span>1</span><b>Untitled (private sessions)</b><small>{fmt(s.totals.commits)}</small></li>}
        </ol>
        <div className="a-run"><span>Total runtime</span><b>{fmt(s.totals.contributions)} contributions</b></div>
        <div className="a-meta"><span>@{s.user.login}</span><span>{s.archetype.name}</span></div>
        <Cta s={s} />
      </div>
    </div>
  );
}

function Receipt({ s }) {
  const maxM = Math.max(1, ...s.byMonth.map((m) => m.count));
  const items = [
    ['Commits', fmt(s.totals.commits)],
    ['Pull requests', fmt(s.totals.pullRequests)],
    ['Code reviews', fmt(s.totals.reviews)],
    ['Issues', fmt(s.totals.issues)],
    ['Longest streak', `${s.streaks.longest.length} days`],
    ['Active days', fmt(s.activeDays)],
    ['Top language', s.topLanguages[0]?.name ?? '–'],
  ];
  return (
    <div className="sc sc-receipt">
      <div className="r-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={avatar(s)} alt="" crossOrigin="anonymous" />
        <div><b>@{s.user.login}</b><span>Year in code · {s.year}</span></div>
      </div>
      <p className="r-title">Your {s.year}<br />receipt</p>
      <ul>{items.map(([k, v]) => <li key={k}><span>{k}</span><i /><b>{v}</b></li>)}</ul>
      <div className="r-total"><span>Total contributions</span><b>{fmt(s.totals.contributions)}</b></div>
      <div className="r-bars">{s.byMonth.flatMap((m, i) => [
        <i key={`a${i}`} style={{ height: `${Math.max(14, (m.count / maxM) * 100)}%` }} />,
        <i key={`b${i}`} style={{ height: `${Math.max(10, (m.count / maxM) * 70)}%` }} />,
      ])}</div>
      <p className="r-foot">Jan ··········· Dec<br />Thank you for shipping<br />{rankText(s) || 'Get yours at gitwrapped.site'}</p>
      <span className="r-stamp">{s.archetype.name.replace(/^The /, '')}</span>
    </div>
  );
}

function Terminal({ s }) {
  const lang = s.topLanguages[0];
  const rows = [
    ['contributions', fmt(s.totals.contributions)],
    ['commits', fmt(s.totals.commits)],
    ['pull_requests', fmt(s.totals.pullRequests)],
    ['longest_streak', `${s.streaks.longest.length}d`],
    ['active_days', `${s.activeDays}/${s.daysInRange}`],
    ['peak', `${s.bestMonth} · ${s.bestWeekday.slice(0, 3)}`],
    ['top_language', lang ? `${lang.name} ${lang.percent}%` : 'n/a'],
  ];
  return (
    <div className="sc sc-term">
      <div className="t-bar"><i /><i /><i /><span>~/{s.user.login}</span></div>
      <p className="t-cmd"><em>$</em> yearindiff --user {s.user.login} --year {s.year}</p>
      <p className="t-ok">✓ fetched {s.daysInRange} days of activity</p>
      <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p className="t-arch">archetype <b>&quot;{s.archetype.name}&quot;</b></p>
      <Heat s={s} />
      <p className="t-cmd t-end"><em>$</em> open gitwrapped.site{s.rank ? '/leaderboard' : ''} <span className="t-ok"># {s.rank ? `rank #${fmt(s.rank)}` : 'get yours'}</span> <span className="t-cur" /></p>
    </div>
  );
}

/* ---------- Collage family helpers ---------- */

// Deterministic jagged polygon for torn-paper edges.
function torn(seed, edges = 'tb', depth = 2.2) {
  let x = seed * 9973;
  const rnd = () => { x = (x * 16807) % 2147483647; return (x % 1000) / 1000; };
  const pts = [];
  const step = 4;
  const top = edges.includes('t'), bot = edges.includes('b'), lft = edges.includes('l'), rgt = edges.includes('r');
  for (let p = 0; p <= 100; p += step) pts.push(`${p}% ${top ? (rnd() * depth).toFixed(1) : 0}%`);
  for (let p = step; p <= 100; p += step) pts.push(`${rgt ? (100 - rnd() * depth).toFixed(1) : 100}% ${p}%`);
  for (let p = 100 - step; p >= 0; p -= step) pts.push(`${p}% ${bot ? (100 - rnd() * depth).toFixed(1) : 100}%`);
  for (let p = 100 - step; p > 0; p -= step) pts.push(`${lft ? (rnd() * depth).toFixed(1) : 0}% ${p}%`);
  return `polygon(${pts.join(',')})`;
}
const compact = (n) => (n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '')}K` : fmt(n));
const MONTHS3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTH = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' };
const LANG_SWATCH = ['var(--acc)', '#FF8FC8', '#C4B5FD', '#FF7A2F', '#9A9A9A'];

const GhIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.43-2.7 5.4-5.27 5.69.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z" /></svg>
);

function Languages({ s }) {
  const langs = s.topLanguages.slice(0, 5);
  return (
    <>
      <div className="cl-lbar">{langs.map((l, i) => <i key={l.name} style={{ width: `${l.percent}%`, background: LANG_SWATCH[i] }} />)}</div>
      <div className="cl-legend">{langs.map((l, i) => <span key={l.name}><i style={{ background: LANG_SWATCH[i] }} />{l.name} {l.percent}%</span>)}</div>
    </>
  );
}

function MonthHeat({ s }) {
  const max = Math.max(1, ...s.calendar);
  const dow = s.calendarStart ? new Date(`${s.calendarStart}T00:00:00Z`).getUTCDay() : 0;
  const cells = [...Array(dow).fill(-1), ...s.calendar];
  return (
    <div className="cl-heatwrap">
      <div className="cl-days"><span /><span>Mon</span><span /><span>Wed</span><span /><span>Fri</span><span /></div>
      <div>
        <div className="sc-heat cl-heat">
          {cells.map((c, i) => <i key={i} data-l={c < 0 ? 'x' : c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4))} />)}
        </div>
        <div className="cl-months">{MONTHS3.map((m) => <span key={m}>{m}</span>)}</div>
      </div>
    </div>
  );
}

/** Collage: torn paper, tape and highlighter. */
function Collage({ s }) {
  const maxM = Math.max(1, ...s.byMonth.map((m) => m.count));
  return (
    <div className="sc sc-collage">
      <span className="cl-rip cl-rip-a" style={{ clipPath: torn(3, 'bl', 6) }} />
      <span className="cl-sun" />
      <svg className="cl-star" viewBox="0 0 40 40"><path d="M20 4l4.5 10.5L36 16l-8.5 8 2.5 12L20 30l-10 6 2.5-12L4 16l11.5-1.5z" /></svg>

      <header className="cl-brand"><span className="cl-logo">&lt;/&gt;</span>YearInDiff <em>{s.year}</em></header>

      <div className="cl-hero">
        <div className="cl-polaroid">
          <span className="cl-tape" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatar(s)} alt="" crossOrigin="anonymous" />
        </div>
        <div className="cl-titlebox">
          <p className="cl-title">My {s.year}<br />in <mark>Code.</mark></p>
          <svg className="cl-squig" viewBox="0 0 120 14" preserveAspectRatio="none"><path d="M2 10c18-8 30 6 48-2s30 6 48-2 14 4 20 0" /></svg>
          <p className="cl-handle"><GhIcon />@{s.user.login}</p>
          <span className="cl-arch">{s.archetype.name}</span>
        </div>
      </div>

      <div className="cl-row">
        <div className="cl-commits" style={{ clipPath: torn(7, 'tblr', 2.5) }}>
          <small>Commits</small>
          <b>{fmt(s.totals.commits)}</b>
          <div className="cl-bars">{s.byMonth.map((m) => <i key={m.name} style={{ height: `${Math.max(10, (m.count / maxM) * 100)}%`, opacity: 0.35 + (m.count / maxM) * 0.65 }} />)}</div>
        </div>
        <div className="cl-streak" style={{ clipPath: torn(11, 'tblr', 3) }}>
          <small>🔥 Streak</small>
          <b>{s.streaks.longest.length}</b>
          <span>days in a row</span>
        </div>
      </div>

      <div className="cl-trio">
        <div><small>Best month</small><b>{FULL_MONTH[s.bestMonth] || s.bestMonth}</b></div>
        <div><small>Best day</small><b>{s.bestWeekday}</b></div>
        <div><small>Stars</small><b>{compact(s.totalStars)}</b></div>
      </div>

      {s.topLanguages.length > 0 && (
        <div className="cl-langs" style={{ clipPath: torn(19, 'tblr', 3) }}>
          <p>&lt;/&gt; Top languages</p>
          <Languages s={s} />
        </div>
      )}

      <MonthHeat s={s} />

      <footer className="cl-foot">
        <span className="cl-site"><GhIcon />{s.rank ? `#${fmt(s.rank)} · gitwrapped.site/leaderboard` : 'Get yours · gitwrapped.site'}</span>
        <span className="cl-corner" style={{ clipPath: torn(23, 'tl', 8) }}><em>Wrapped<br />{s.year} ♛</em></span>
      </footer>
    </div>
  );
}

/** Zine: photocopied black paper, ransom-note title, label-maker strips. */
function Zine({ s }) {
  const word = `MY${s.year}`.split('');
  const lang = s.topLanguages[0];
  const labels = [
    ['Commits', fmt(s.totals.commits)],
    ['Streak', `${s.streaks.longest.length} days`],
    ['Pull requests', fmt(s.totals.pullRequests)],
    ['Active days', fmt(s.activeDays)],
    ['Stars', compact(s.totalStars)],
  ];
  return (
    <div className="sc sc-zine">
      <div className="zn-ransom">{word.map((ch, i) => <span key={i} className={`zr zr${i % 5}`}>{ch}</span>)}</div>
      <p className="zn-sub">a year in code, cut &amp; pasted by <b>@{s.user.login}</b></p>

      <div className="zn-mid">
        <div className="zn-photo" style={{ clipPath: torn(5, 'tblr', 3) }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatar(s)} alt="" crossOrigin="anonymous" />
        </div>
        <div className="zn-labels">
          {labels.map(([k, v], i) => <span key={k} className="zn-label" style={{ transform: `rotate(${[-2, 1.5, -1, 2, -1.5][i]}deg)` }}>{k} <b>{v}</b></span>)}
        </div>
      </div>

      <p className="zn-note">best day: {s.bestWeekday.toLowerCase()}!! peak: {(FULL_MONTH[s.bestMonth] || s.bestMonth).toLowerCase()} ↗</p>

      <div className="zn-big" style={{ clipPath: torn(13, 'tblr', 2) }}>
        <b>{fmt(s.totals.contributions)}</b>
        <span>contributions{lang ? `, mostly ${lang.name}` : ''}</span>
      </div>

      <div className="zn-heat"><Heat s={s} /></div>

      <div className="zn-foot">
        <span className="zn-stamp">{s.archetype.name}</span>
        <span>issue #{s.year} · {rankText(s) || 'get yours at gitwrapped.site'}</span>
      </div>
    </div>
  );
}

/** Poster: dark chalkboard scrapbook with torn paper, sticky notes and highlighter. */
function Poster({ s }) {
  const topRepo = s.topRepos?.[0];
  const langs = s.topLanguages.slice(0, 3);
  const fullMonth = FULL_MONTH[s.bestMonth] || s.bestMonth;
  const repoLabel = topRepo ? topRepo.name : 'Private';

  return (
    <div className="sc sc-poster">
      <header className="ps-head">
        <span className="ps-brand"><GhIcon />YearInDiff</span>
        <em className="ps-yr">{s.year}</em>
      </header>

      <div className="ps-hero">
        <div className="ps-photo" style={{ clipPath: torn(5, 'tblr', 2.4) }}>
          <span className="ps-clip" aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatar(s)} alt="" crossOrigin="anonymous" />
          <span className="ps-name">{s.user.name || s.user.login}</span>
        </div>

        <div className="ps-titlecol">
          <svg className="ps-crown" viewBox="0 0 40 28" aria-hidden="true"><path d="M4 24 2 8l10 8 8-12 8 12 10-8-2 16z" /></svg>
          <div className="ps-titlebox" style={{ clipPath: torn(9, 'tblr', 2.8) }}>
            <p className="ps-title">My {s.year}<br />in <mark>Code.</mark></p>
          </div>
          <div className="ps-badges">
            <span className="ps-handle"><GhIcon />@{s.user.login}</span>
            <span className="ps-tag">{s.archetype.name}</span>
          </div>
        </div>

        <ul className="ps-sticky" style={{ clipPath: torn(15, 'tblr', 2) }}>
          <li>Commits ✓</li>
          <li>Code ✓</li>
          <li>Reviews ✓</li>
          <li>Releases ✓</li>
        </ul>
      </div>

      <div className="ps-r1">
        <div className="ps-contrib" style={{ clipPath: torn(7, 'tblr', 2.6) }}>
          <small>Contributions</small>
          <b>{fmt(s.totals.contributions)}</b>
        </div>
        <div className="ps-metrics" style={{ clipPath: torn(11, 'tblr', 2.4) }}>
          <div><small>&lt;/&gt; Commits</small><b>{fmt(s.totals.commits)}</b></div>
          <div><small>Pull Requests</small><b>{fmt(s.totals.pullRequests)}</b></div>
          <div><small>Issues</small><b>{fmt(s.totals.issues)}</b></div>
          <div><small>Reviews</small><b>{fmt(s.totals.reviews)}</b></div>
        </div>
      </div>

      <div className="ps-r2">
        <div className="ps-box"><small>Active Days</small><b>{fmt(s.activeDays)}</b></div>
        <div className="ps-box"><small>Longest Streak</small><b>{s.streaks.longest.length} days</b></div>
        <div className="ps-box ps-box-hi"><small>Current Streak</small><b>{s.streaks.current} days</b></div>
        <div className="ps-box">
          <small>Peak Day</small>
          <b>{s.peakDay.date ? new Date(`${s.peakDay.date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : '–'}</b>
          {s.peakDay.date && <span>{fmt(s.peakDay.count)} contributions</span>}
        </div>
      </div>

      <div className="ps-r3" style={{ clipPath: torn(17, 'tblr', 2.4) }}>
        <div><small>Best Weekday</small><b><mark>{s.bestWeekday}</mark></b></div>
        <div><small>Best Month</small><b><mark>{fullMonth}</mark></b></div>
        <div>
          <small>Top Repository</small>
          <div className="ps-repo">
            <b>{repoLabel}</b>
            <span>★ {compact(s.totalStars)}</span>
          </div>
        </div>
      </div>

      <div className="ps-r4">
        <div className="ps-langs" style={{ clipPath: torn(19, 'tblr', 2.4) }}>
          <p>&lt;/&gt; Top Languages</p>
          <ul>
            {langs.length ? langs.map((l) => (
              <li key={l.name}>
                <span>{l.name}</span>
                <i><b style={{ width: `${Math.max(8, l.percent ?? l.pct ?? 0)}%` }} /></i>
                <em>{l.percent ?? l.pct ?? 0}%</em>
              </li>
            )) : <li><span>Private repos</span><i /><em /></li>}
          </ul>
        </div>
        <div className="ps-cal">
          <div className="ps-calhead"><span>Contribution Activity</span><b>{s.year}</b></div>
          <MonthHeat s={s} />
        </div>
      </div>

      <div className="ps-foot">
        <div className="ps-arch" style={{ clipPath: torn(23, 'tblr', 2.6) }}>
          <svg className="ps-crown" viewBox="0 0 40 28" aria-hidden="true"><path d="M4 24 2 8l10 8 8-12 8 12 10-8-2 16z" /></svg>
          <b>{s.archetype.name}</b>
          <span>{s.archetype.blurb}</span>
        </div>
        <div className="ps-term" style={{ clipPath: torn(29, 'tblr', 2.4) }}>
          <code>$ git push</code>
          <code>Counting objects...</code>
          <code>Done. <i /></code>
        </div>
      </div>
      <Cta s={s} />
    </div>
  );
}

/** Shipped: dark neon bento card with framed commit count and lime accent tiles. */
function Shipped({ s }) {
  const topLang = s.topLanguages[0]?.name || '–';
  const otherLangs = s.topLanguages.slice(1, 5);
  const fullMonth = FULL_MONTH[s.bestMonth] || s.bestMonth;
  const power = s.archetype.name.replace(/^The /, '');
  const topPct = s.totals.commits >= 1500 ? '1%' : s.totals.commits >= 800 ? '5%' : s.totals.commits >= 300 ? '10%' : '25%';

  return (
    <div className="sc sc-shipped">
      <svg className="sp8-wave" viewBox="0 0 160 120" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path key={i} d={`M${20 + i * 8} 0 C${40 + i * 6} 45, ${90 - i * 4} 65, 160 ${80 + i * 7}`} />
        ))}
      </svg>

      <header className="sp8-top">
        <div className="sp8-user">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatar(s)} alt="" crossOrigin="anonymous" />
          <span>@{s.user.login}</span>
        </div>
        <span className="sp8-yr">{s.year}</span>
      </header>

      <div className="sp8-eye"><span>MY YEAR IN CODE</span><i /></div>

      <div className="sp8-hero">
        <p className="sp8-lead">Shipped</p>
        <div className="sp8-numrow">
          <span className="sp8-num">{fmt(s.totals.commits)}</span>
          <span className="sp8-code">&lt;/&gt;</span>
        </div>
        <p className="sp8-lead">commits this year.</p>
        <p className="sp8-sub">That&apos;s the <b>top {topPct}</b> of developers.</p>
      </div>

      <div className="sp8-grid">
        <div className="sp8-box sp8-hi">
          <small>🏆 POWER LEVEL</small>
          <b>{power}</b>
        </div>
        <div className="sp8-box">
          <small>★ STARS</small>
          <b>{compact(s.totalStars)}</b>
        </div>
        <div className="sp8-box">
          <small>📅 BEST MONTH</small>
          <b>{fullMonth}</b>
        </div>
        <div className="sp8-box">
          <small>⚡ BEST DAY</small>
          <b>{s.bestWeekday}</b>
        </div>
        <div className="sp8-box">
          <small>&lt;/&gt; TOP LANGUAGE</small>
          <b>{topLang}</b>
        </div>
        <div className="sp8-box sp8-hi">
          <small>🔥 STREAK</small>
          <b>{s.streaks.longest.length} days</b>
        </div>
      </div>

      {otherLangs.length > 0 && (
        <div className="sp8-also">
          <p>ALSO WORKED WITH</p>
          <div className="sp8-pills">
            {otherLangs.map((l, i) => (
              <span key={l.name}><i style={{ background: l.color || LANG_SWATCH[i % LANG_SWATCH.length] }} />{l.name}</span>
            ))}
          </div>
        </div>
      )}

      <div className="sp8-px" aria-hidden="true">
        <i /><i /><i /><i /><i /><i />
      </div>

      <footer className="sp8-foot">
        <span><GhIcon />gitwrapped.site</span>
        <em>WRAPPED {s.year}</em>
      </footer>
    </div>
  );
}

/** Bento: dark brutalist neon bento grid with colourful stat tiles. */
function Bento({ s }) {
  const maxM = Math.max(1, ...s.byMonth.map((m) => m.count));
  const langs = s.topLanguages.slice(0, 5);
  const colors = ['#c8ff2e', '#ff4fa3', '#b9a4ff', '#ff7a1a', '#3a5bff'];
  const topPct = s.totals.commits >= 1500 ? 'Top 1%' : s.totals.commits >= 800 ? 'Top 5%' : s.totals.commits >= 300 ? 'Top 10%' : 'Top 25%';
  const repos = s.topRepos?.length || s.totals.reposCreated || 0;
  const activeDots = Math.min(7, Math.max(1, Math.round((s.streaks.current.length || 1) / 3) + 2));

  return (
    <div className="sc sc-bento">
      <div className="bn-top">
        <div className="bn-av">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatar(s)} alt="" crossOrigin="anonymous" />
        </div>
        <div>
          <h2>My {s.year}</h2>
          <span className="bn-pill">@{s.user.login} · {topPct}</span>
        </div>
      </div>

      <div className="bn-grid">
        <div className="bn-t" style={{ background: 'var(--acc, #c8ff2e)' }}>
          <small>Commits</small>
          <b>{fmt(s.totals.commits)}</b>
          <div className="bn-bars">
            {s.byMonth.map((m) => (
              <i key={m.name} style={{ height: `${Math.max(14, (m.count / maxM) * 100)}%`, opacity: m.count === maxM ? 1 : 0.78 }} />
            ))}
          </div>
        </div>
        <div className="bn-t" style={{ background: '#ff4fa3' }}>
          <small>Streak</small>
          <b>{s.streaks.longest.length}</b>
          <span className="bn-sub">days in a row</span>
          <div className="bn-dots">
            {Array.from({ length: 7 }, (_, i) => <i key={i} className={i >= activeDots ? 'o' : ''} />)}
          </div>
        </div>
      </div>

      <div className="bn-tri">
        <div className="bn-t" style={{ background: '#b9a4ff' }}><small>Best month</small><b>{s.bestMonth}</b></div>
        <div className="bn-t" style={{ background: '#ff7a1a' }}><small>Best day</small><b>{s.bestWeekday.slice(0, 3)}</b></div>
        <div className="bn-t" style={{ background: '#3a5bff', color: '#fff' }}><small>Stars</small><b>{compact(s.totalStars)}</b></div>
      </div>

      <div className="bn-duo">
        <div className="bn-t bn-dark"><small>Pull requests</small><b>{fmt(s.totals.pullRequests)}</b></div>
        <div className="bn-t bn-dark"><small>Repos</small><b>{fmt(repos)}</b></div>
      </div>

      {langs.length > 0 && (
        <div className="bn-lang">
          <span className="bn-lab">Languages</span>
          <div className="bn-stack">
            {langs.map((l, i) => <div key={l.name} style={{ width: `${l.percent ?? l.pct ?? 0}%`, background: colors[i % colors.length] }} />)}
          </div>
          <div className="bn-leg">
            {langs.map((l, i) => <span key={l.name}><i style={{ background: colors[i % colors.length] }} />{l.name} {l.percent ?? l.pct ?? 0}%</span>)}
          </div>
        </div>
      )}

      <div className="bn-power"><span className="bn-lab">Power level</span><b>{s.archetype.name}</b></div>
      <div className="bn-heat"><Heat s={s} /></div>
      <div className="bn-foot"><span>■ gitwrapped.site</span><span>{hashtag(s.year)}</span></div>
    </div>
  );
}

/** Sunset: warm peach &amp; orange neo-brutalist poster with ranked language bars. */
function Sunset({ s }) {
  const langs = s.topLanguages.slice(0, 5);
  const fills = ['#ff5a1f', '#ffb11f', '#ff7aa8', '#8f7bff', '#32c8a0'];
  const topPct = s.totals.commits >= 1500 ? 'Top 1%' : s.totals.commits >= 800 ? 'Top 5%' : s.totals.commits >= 300 ? 'Top 10%' : 'Top 25%';
  const repos = s.topRepos?.length || s.totals.reposCreated || 0;
  const power = s.archetype.name.replace(/^The /, '');

  return (
    <div className="sc sc-sunset">
      <div className="sn-hero">
        <div className="sn-yr"><span>@{s.user.login}</span><span>{s.year}</span></div>
        <div className="sn-big">{fmt(s.totals.commits)}</div>
        <p className="sn-lede">commits shipped this year.<br />Not a bad year at all.</p>
        <div className="sn-sticker"><div>{topPct}<small>OF DEVS</small></div></div>
      </div>

      <div className="sn-body">
        <div className="sn-who">
          <div className="sn-av">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={avatar(s)} alt="" crossOrigin="anonymous" />
          </div>
          <span>My {s.year}, in numbers</span>
        </div>

        <div className="sn-stats">
          <div><b>{s.streaks.longest.length}</b><small>DAY STREAK</small></div>
          <div><b>{compact(s.totalStars)}</b><small>STARS</small></div>
          <div><b>{fmt(s.totals.pullRequests)}</b><small>PRS MERGED</small></div>
        </div>

        {langs.length > 0 && (
          <div className="sn-rank">
            <span className="sn-lab">Top languages</span>
            {langs.map((l, i) => {
              const pct = l.percent ?? l.pct ?? 0;
              return (
                <div className="sn-rk" key={l.name}>
                  <span className="sn-idx">{i + 1}</span>
                  <div className="sn-tr">
                    <div className="sn-bar" style={{ width: `${Math.min(100, Math.max(16, pct * 1.8))}%`, background: fills[i % fills.length] }} />
                    <span>{l.name}</span>
                  </div>
                  <span className="sn-m">{pct}%</span>
                </div>
              );
            })}
          </div>
        )}

        <div className="sn-moments">
          <div style={{ background: '#ffb11f' }}><small>BEST MONTH</small>{FULL_MONTH[s.bestMonth] || s.bestMonth}</div>
          <div style={{ background: '#b9a4ff' }}><small>BEST DAY</small>{s.bestWeekday}s</div>
        </div>

        <div className="sn-badges">
          <span>⚡ {power}</span>
          <span>🔥 {s.streaks.longest.length}-day streak</span>
          <span>📦 {repos} repos</span>
        </div>

        <div className="sn-heat"><Heat s={s} /></div>
        <div className="sn-foot"><span>■ gitwrapped.site</span><span>{hashtag(s.year)}</span></div>
      </div>
    </div>
  );
}

/** Cyber: dark cyber-terminal with conic rings, language donut and XP bar. */
function Cyber({ s }) {
  const langs = s.topLanguages.slice(0, 5);
  const nc = ['var(--acc, #3ff2c6)', '#8f7bff', '#ff4fa3', '#ffb11f', '#4da3ff'];
  const topPct = s.totals.commits >= 1500 ? 'Top 1%' : s.totals.commits >= 800 ? 'Top 5%' : s.totals.commits >= 300 ? 'Top 10%' : 'Top 25%';
  const ringPct = s.totals.commits >= 1500 ? 96 : s.totals.commits >= 800 ? 90 : s.totals.commits >= 300 ? 80 : 65;
  let acc = 0;
  const cone = langs.length
    ? langs.map((l, i) => {
      const pct = l.percent ?? l.pct ?? 0;
      const seg = `${nc[i % nc.length]} ${acc}% ${acc + pct}%`;
      acc += pct;
      return seg;
    }).join(',')
    : 'var(--acc, #3ff2c6) 0 100%';

  return (
    <div className="sc sc-cyber">
      <div className="cy-wbar">
        <i style={{ background: '#ff5f57' }} />
        <i style={{ background: '#febc2e' }} />
        <i style={{ background: '#28c840' }} />
        <span>~/wrapped — zsh</span>
      </div>
      <div className="cy-cb">
        <div className="cy-cmd"><b>$</b> yearindiff --user @{s.user.login} --year {s.year}</div>
        <h2>Wrapped {s.year}</h2>
        <div className="cy-rings">
          <div className="cy-ring" style={{ background: `conic-gradient(var(--acc, #3ff2c6) 0 ${ringPct}%, #1b2650 0)` }}>
            <div><span>{topPct}<small>OF DEVS</small></span></div>
          </div>
          <div className="cy-kv">
            <div><span>commits</span><b>{fmt(s.totals.commits)}</b></div>
            <div><span>streak</span><b>{s.streaks.longest.length}d</b></div>
            <div><span>stars</span><b>{compact(s.totalStars)}</b></div>
          </div>
        </div>

        {langs.length > 0 && (
          <div className="cy-donut">
            <div className="cy-ring" style={{ background: `conic-gradient(${cone})` }}>
              <div>{langs.length}<br />langs</div>
            </div>
            <div className="cy-leg">
              {langs.map((l, i) => (
                <span key={l.name}><i style={{ background: nc[i % nc.length] }} />{l.name} {l.percent ?? l.pct ?? 0}%</span>
              ))}
            </div>
          </div>
        )}

        <div className="cy-xp">
          <div className="cy-row2"><span>POWER LEVEL</span><span>{s.archetype.name} · LV {ringPct}</span></div>
          <div className="cy-tr2"><div style={{ width: `${ringPct}%` }} /></div>
        </div>

        <div className="cy-chips">
          <div><small>BEST MONTH</small>{FULL_MONTH[s.bestMonth] || s.bestMonth}</div>
          <div><small>BEST DAY</small>{s.bestWeekday}</div>
        </div>

        <div className="cy-heat"><Heat s={s} /></div>
        <div className="cy-foot"><span>■ gitwrapped.site</span><span>{hashtag(s.year)}</span></div>
      </div>
    </div>
  );
}

/** Aurora: mesh-gradient frosted glass card with monthly SVG sparkline. */
function Aurora({ s }) {
  const maxM = Math.max(1, ...s.byMonth.map((m) => m.count));
  const langs = s.topLanguages.slice(0, 5);
  const topPct = s.totals.commits >= 1500 ? 'Top 1%' : s.totals.commits >= 800 ? 'Top 5%' : s.totals.commits >= 300 ? 'Top 10%' : 'Top 25%';
  const repos = s.topRepos?.length || s.totals.reposCreated || 0;
  const pts = s.byMonth.map((m, i) => `${(i * (280 / 11)).toFixed(1)},${(60 - (m.count / maxM) * 52).toFixed(1)}`).join(' ');

  return (
    <div className="sc sc-aurora">
      <div className="au-hd">
        <div className="au-av">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatar(s)} alt="" crossOrigin="anonymous" />
        </div>
        <span>@{s.user.login}</span>
        <span className="au-pill">{topPct}</span>
      </div>

      <div className="au-big">{fmt(s.totals.commits)}</div>
      <div className="au-sub">commits in {s.year}</div>

      <div className="au-g2">
        <div className="au-gl"><small>STREAK</small><b>{s.streaks.longest.length} days</b></div>
        <div className="au-gl"><small>STARS</small><b>{compact(s.totalStars)}</b></div>
        <div className="au-gl"><small>PULL REQUESTS</small><b>{fmt(s.totals.pullRequests)}</b></div>
        <div className="au-gl"><small>REPOS</small><b>{fmt(repos)}</b></div>
      </div>

      <div className="au-gl au-chart">
        <small>YOUR YEAR, MONTH BY MONTH</small>
        <svg viewBox="0 0 280 64" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="au-ag" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--acc, #ffffff)" stopOpacity="0.55" />
              <stop offset="1" stopColor="var(--acc, #ffffff)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`M0,64 L${pts} L280,64 Z`} fill="url(#au-ag)" />
          <polyline points={pts} fill="none" stroke="var(--acc, #ffffff)" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
        <p>Busiest in {FULL_MONTH[s.bestMonth] || s.bestMonth}, most active on {s.bestWeekday}s</p>
      </div>

      {langs.length > 0 && (
        <div className="au-pills">
          {langs.map((l) => <span key={l.name}>{l.name} {l.percent ?? l.pct ?? 0}%</span>)}
        </div>
      )}

      <div className="au-heat"><Heat s={s} /></div>
      <div className="au-foot"><span>■ gitwrapped.site</span><span>{hashtag(s.year)}</span></div>
    </div>
  );
}

/** Arcade: retro 8-bit pixel arcade card with HP/MP/XP bars and inventory. */
function Arcade({ s }) {
  const langs = s.topLanguages.slice(0, 5);
  const nc = ['var(--acc, #3ff2c6)', '#8f7bff', '#ff4fa3', '#ffb11f', '#4da3ff'];
  const topPct = s.totals.commits >= 1500 ? 'TOP 1%' : s.totals.commits >= 800 ? 'TOP 5%' : s.totals.commits >= 300 ? 'TOP 10%' : 'TOP 25%';
  const repos = s.topRepos?.length || s.totals.reposCreated || 0;
  const hpOn = Math.min(20, Math.max(2, Math.round(s.streaks.longest.length / 5)));
  const mpOn = Math.min(20, Math.max(2, Math.round((s.totalStars / 1000) + 4)));
  const xpPct = Math.min(99, Math.max(25, Math.round((s.activeDays / Math.max(1, s.daysInRange)) * 100)));
  const xpOn = Math.round((xpPct / 100) * 20);
  const seg = (on, color) => Array.from({ length: 20 }, (_, i) => (
    <i key={i} className={i < on ? 'on' : ''} style={{ '--c': color }} />
  ));

  return (
    <div className="sc sc-arcade">
      <div className="ar-r">
        <span>PLAYER 1<br />@{s.user.login.toUpperCase()}</span>
        <span style={{ textAlign: 'right' }}>HI-SCORE<br />{topPct}</span>
      </div>

      <h3>WRAPPED {s.year}</h3>
      <div className="ar-lb"><span>COMMITS</span></div>
      <div className="ar-sc">{fmt(s.totals.commits)}</div>

      <div className="ar-lb"><span>HP · STREAK</span><span>{s.streaks.longest.length}D</span></div>
      <div className="ar-bar">{seg(hpOn, '#ff3b7f')}</div>

      <div className="ar-lb"><span>MP · STARS</span><span>{compact(s.totalStars)}</span></div>
      <div className="ar-bar">{seg(mpOn, '#4da3ff')}</div>

      <div className="ar-lb"><span>XP · LEVEL</span><span>{xpPct}%</span></div>
      <div className="ar-bar">{seg(xpOn, 'var(--acc, #3dff7a)')}</div>

      {langs.length > 0 && (
        <>
          <div className="ar-lb"><span>INVENTORY</span></div>
          <div className="ar-inv">
            {langs.map((l, i) => (
              <div key={l.name} style={{ background: nc[i % nc.length] }}>{l.name.slice(0, 2).toUpperCase()}</div>
            ))}
          </div>
        </>
      )}

      <div className="ar-ach">
        <span>★</span> BEST MONTH: {(FULL_MONTH[s.bestMonth] || s.bestMonth).toUpperCase()}<br />
        <span>★</span> BEST DAY: {s.bestWeekday.toUpperCase()}<br />
        <span>★</span> {fmt(s.totals.pullRequests)} PRS MERGED<br />
        <span>★</span> {fmt(repos)} REPOS CLEARED
      </div>

      <div className="ar-lvl">POWER LEVEL<br />{s.archetype.name.toUpperCase()}</div>
      <div className="ar-heat"><Heat s={s} /></div>
      <div className="ar-foot"><span>■ GITWRAPPED.SITE</span><span>{s.year}</span></div>
    </div>
  );
}

export const CARDS = { Collage, Zine, Orbit, Album, Receipt, Terminal, Poster, Shipped, Bento, Sunset, Cyber, Aurora, Arcade };

