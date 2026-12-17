import { hashtag } from './site.js';
// Renders a 1200x630 shareable SVG card (works as an og:image or README embed).
// Bento layout in the site's style: black base, lime / pink / violet / orange / blue tiles.
// SVGs loaded through <img> cannot fetch web fonts, so the type uses widely installed fallbacks.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => n.toLocaleString('en-US');
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const short = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : fmt(n));

const THEMES = {
  bento: {
    bg: '#050505', fg: '#F5F5F2', sub: '#8A8A86', foot: '#6E6E6A', accent: '#39D353', accentInk: '#000',
    dot: '#FFFFFF', dotOp: '.06',
    panel: '#121212', panelStroke: '#262626', legend: '#CFCFCB', emptyBar: '#262626',
    tiles: ['#39D353', '#FF5FAE', '#B794F6', '#FF7A1A', '#3B5BFF'], tile5Ink: '#FFFFFF',
    heat: ['#1A1A1A', '#0E4429', '#006D32', '#26A641', '#39D353'],
  },
  sunset: {
    bg: '#140907', fg: '#FFF6EE', sub: '#C49F8E', foot: '#A68373', accent: '#FF6B35', accentInk: '#000',
    dot: '#FFB11F', dotOp: '.08',
    panel: '#22100B', panelStroke: '#3D1E15', legend: '#F5D6C3', emptyBar: '#3D1E15',
    tiles: ['#FF6B35', '#FFB11F', '#FF7AA8', '#FDBA74', '#E11D48'], tile5Ink: '#FFFFFF',
    heat: ['#29130D', '#612512', '#9E3814', '#E05319', '#FFB11F'],
  },
  cyber: {
    bg: '#060B1E', fg: '#F0F6FF', sub: '#7F93C4', foot: '#6378AD', accent: '#22D3EE', accentInk: '#04131A',
    dot: '#22D3EE', dotOp: '.08',
    panel: '#0D1530', panelStroke: '#1E2D59', legend: '#C9D6F5', emptyBar: '#1E2D59',
    tiles: ['#22D3EE', '#F472B6', '#818CF8', '#34D399', '#3B82F6'], tile5Ink: '#FFFFFF',
    heat: ['#0F1836', '#103A5C', '#0E6B8A', '#14A3B8', '#22D3EE'],
  },
  paper: {
    bg: '#F4F1EA', fg: '#111111', sub: '#6B675D', foot: '#78746A', accent: '#2DA44E', accentInk: '#FFFFFF',
    dot: '#111111', dotOp: '.06',
    panel: '#FFFFFF', panelStroke: '#DDD8CD', legend: '#33312C', emptyBar: '#E5E0D5',
    tiles: ['#39D353', '#FF8FC8', '#C4B5FD', '#FFA14A', '#111111'], tile5Ink: '#FFFFFF',
    heat: ['#E4E0D6', '#9BE9A8', '#40C463', '#30A14E', '#216E39'],
  },
};

export const CARD_THEMES = [...Object.keys(THEMES), 'ledger', 'cobalt', 'terminal'];

function numSize(str, maxW, baseSize) {
  const len = String(str).length;
  return Math.min(baseSize, Math.round((maxW / Math.max(1, len)) * 1.45));
}

function renderLedger(s, rank) {
  const contribs = fmt(s.totals.contributions);
  const cSize = numSize(contribs, 540, 220);
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const best3 = s.bestWeekday.slice(0, 3);
  const langs = s.topLanguages.slice(0, 4);
  let lx = 704;
  const langBar = langs.map((l) => {
    const w = Math.max(6, (l.percent / 100) * 440);
    const r = `<rect x="${lx.toFixed(1)}" y="504" width="${(w - 3).toFixed(1)}" height="12" rx="4" fill="${l.color}"/>`;
    lx += w;
    return r;
  }).join('');
  const dayPills = days.map((d, i) => {
    const on = d === best3;
    const x = 704 + i * 63;
    return `<rect x="${x}" y="398" width="56" height="32" rx="8" fill="${on ? '#111418' : '#E5E8EE'}"/>
    <text x="${x + 28}" y="419" text-anchor="middle" class="m" fill="${on ? '#F4F5F7' : '#5B6470'}" style="font-size:12px;letter-spacing:0">${d}</text>`;
  }).join('');
  const archW = Math.min(480, s.archetype.name.length * 10.5);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs><style>
    .h { font-family: 'Archivo Black', 'Arial Black', 'Helvetica Neue', Arial, sans-serif; font-weight: 900; letter-spacing: -2px; }
    .b { font-family: 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; }
    .m { font-family: 'JetBrains Mono', Consolas, Menlo, monospace; font-size: 14px; font-weight: 600; }
  </style></defs>
  <rect width="1200" height="630" fill="#F4F5F7"/>
  <rect x="56" y="40" width="32" height="32" rx="8" fill="#111418"/>
  <text x="72" y="61" text-anchor="middle" class="m" fill="#F4F5F7" style="font-size:13px">&lt;/&gt;</text>
  <text x="100" y="63" class="b" fill="#111418" style="font-size:19px;font-weight:800">YearInDiff</text>
  <text x="1144" y="62" text-anchor="end" class="m" fill="#5B6470">@${esc(clip(s.user.login, 24))} · github.com/${esc(clip(s.user.login, 20))} · ${s.year}</text>

  <text x="56" y="168" class="b" fill="#5B6470" style="font-size:22px;font-weight:600">My ${s.year} in code</text>
  <text x="52" y="${184 + cSize * 0.85}" class="h" fill="#111418" style="font-size:${cSize}px;letter-spacing:-6px">${esc(contribs)}</text>
  <text x="56" y="468" class="b" fill="#111418" style="font-size:26px;font-weight:700">contributions across ${s.activeDays} active days</text>
  <text x="56" y="514" class="b" fill="#111418" style="font-size:19px;font-weight:700">${esc(s.archetype.name)}</text>
  <rect x="56" y="524" width="${archW}" height="3.5" fill="#D63A25"/>
  <text x="56" y="588" class="m" fill="#5B6470" style="font-size:13px">${rank ? `#${fmt(rank)} on gitwrapped.site/leaderboard` : 'gitwrapped.site'} · ${hashtag(s.year)}</text>

  <text x="704" y="152" class="m" fill="#5B6470">Commits</text>
  <text x="1144" y="156" text-anchor="end" class="h" fill="#111418" style="font-size:38px">${esc(short(s.totals.commits))}</text>
  <line x1="704" y1="178" x2="1144" y2="178" stroke="#D5D9DF"/>

  <text x="704" y="232" class="m" fill="#5B6470">Streak</text>
  <text x="1144" y="236" text-anchor="end" class="h" fill="#111418" style="font-size:38px">${s.streaks.longest.length}d</text>
  <line x1="704" y1="258" x2="1144" y2="258" stroke="#D5D9DF"/>

  <text x="704" y="312" class="m" fill="#5B6470">Stars</text>
  <text x="1144" y="316" text-anchor="end" class="h" fill="#111418" style="font-size:38px">${esc(short(s.totalStars))}</text>
  <line x1="704" y1="338" x2="1144" y2="338" stroke="#D5D9DF"/>

  <text x="704" y="380" class="m" fill="#5B6470">Best day</text>
  ${dayPills}
  <line x1="704" y1="452" x2="1144" y2="452" stroke="#D5D9DF"/>

  <text x="704" y="486" class="m" fill="#5B6470">Top language: ${esc(langs[0]?.name || '—')}</text>
  ${langBar || '<rect x="704" y="504" width="440" height="12" rx="4" fill="#E5E8EE"/>'}
  <text x="704" y="546" class="m" fill="#5B6470" style="font-size:12.5px">${langs.map((l) => `${esc(l.name)} ${l.percent}%`).join('  ·  ')}</text>
</svg>`;
}

function renderCobalt(s, rank) {
  const contribs = fmt(s.totals.contributions);
  const cSize = numSize(contribs, 620, 230);
  const arch = s.archetype.name;
  const pillW = Math.round(arch.length * 11 + 38);
  const langs = s.topLanguages.slice(0, 4);
  const chipBg = ['#FFE14D', '#FF6B35', '#FFFFFF', '#0B1233'];
  const chipFg = ['#0B1233', '#0B1233', '#0B1233', '#FFFFFF'];
  let cx = 756;
  const langChips = langs.map((l, i) => {
    const label = `${l.name} ${l.percent}%`;
    const w = Math.round(label.length * 8.5 + 22);
    if (cx + w > 1156) return '';
    const res = `<rect x="${cx}" y="520" width="${w}" height="32" rx="16" fill="${chipBg[i % 4]}"/>
    <text x="${cx + w / 2}" y="541" text-anchor="middle" class="b" fill="${chipFg[i % 4]}" style="font-size:13px;font-weight:800">${esc(label)}</text>`;
    cx += w + 8;
    return res;
  }).join('');
  const rows = [
    ['Streak', `${s.streaks.longest.length} days`],
    ['Commits', short(s.totals.commits)],
    ['Best day', s.bestWeekday.slice(0, 3)],
    ['Stars', short(s.totalStars)],
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs><style>
    .h { font-family: 'Archivo Black', 'Arial Black', 'Helvetica Neue', Arial, sans-serif; font-weight: 900; letter-spacing: -2px; }
    .b { font-family: 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; }
    .m { font-family: 'JetBrains Mono', Consolas, Menlo, monospace; font-size: 14px; font-weight: 600; }
  </style></defs>
  <rect width="1200" height="630" fill="#1F3DFF"/>
  <rect x="44" y="34" width="34" height="34" rx="8" fill="#FFE14D"/>
  <text x="61" y="56" text-anchor="middle" class="m" fill="#0B1233" style="font-size:13px">&lt;/&gt;</text>
  <text x="90" y="58" class="b" fill="#FFFFFF" style="font-size:21px;font-weight:800">YearInDiff</text>
  <text x="1156" y="56" text-anchor="end" class="m" fill="#DCE3FF">@${esc(clip(s.user.login, 24))} · github.com/${esc(clip(s.user.login, 20))} · ${s.year}</text>
  <line x1="44" y1="84" x2="1156" y2="84" stroke="#FFFFFF" stroke-width="2"/>

  <text x="40" y="${150 + cSize * 0.85}" class="h" fill="#FFE14D" style="font-size:${cSize}px;letter-spacing:-7px">${esc(contribs)}</text>
  <text x="44" y="424" class="b" fill="#FFFFFF" style="font-size:32px;font-weight:800">contributions in ${s.year}</text>
  <rect x="44" y="448" width="${pillW}" height="38" rx="19" fill="#FFFFFF"/>
  <text x="${44 + pillW / 2}" y="473" text-anchor="middle" class="b" fill="#0B1233" style="font-size:16px;font-weight:800">${esc(arch)}</text>
  <text x="44" y="586" class="m" fill="#DCE3FF" style="font-size:13px">${s.activeDays} active days · ${rank ? `#${fmt(rank)} on leaderboard` : 'gitwrapped.site'} · ${hashtag(s.year)}</text>

  ${rows.map(([k, v], i) => {
    const y = 154 + i * 88;
    return `<text x="756" y="${y}" class="m" fill="#DCE3FF">${esc(k)}</text>
    <text x="1156" y="${y + 8}" text-anchor="end" class="h" fill="#FFFFFF" style="font-size:44px">${esc(v)}</text>
    <line x1="756" y1="${y + 30}" x2="1156" y2="${y + 30}" stroke="#6F86FF"/>`;
  }).join('')}
  <text x="756" y="502" class="m" fill="#DCE3FF" style="font-size:13px">Top languages</text>
  ${langChips}
</svg>`;
}

function renderTerminal(s, rank) {
  const contribs = fmt(s.totals.contributions);
  const cSize = numSize(contribs, 290, 128);
  const langs = s.topLanguages.slice(0, 4);
  const lColors = ['#FFB547', '#FF7AA8', '#6FE3F2', '#8DF0B8'];
  const stats = [
    ['contributions', contribs],
    ['commits', short(s.totals.commits)],
    ['streak', `${s.streaks.longest.length} days`],
    ['best day', s.bestWeekday.slice(0, 3)],
    ['stars', short(s.totalStars)],
    ['active days', `${s.activeDays} (${s.bestMonth} peak)`],
  ];
  const bar = (pct) => {
    const n = Math.max(1, Math.round((pct / 100) * 18));
    return '█'.repeat(n) + '░'.repeat(18 - n);
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs><style>
    .h { font-family: 'Archivo Black', 'Arial Black', 'Helvetica Neue', Arial, sans-serif; font-weight: 900; letter-spacing: -2px; }
    .m { font-family: 'JetBrains Mono', Consolas, Menlo, monospace; font-size: 15px; font-weight: 600; }
  </style></defs>
  <rect width="1200" height="630" fill="#0C0A12"/>
  <rect x="26" y="26" width="1148" height="578" rx="18" fill="#15121E" stroke="#2B2640" stroke-width="1.5"/>
  <path d="M26 44a18 18 0 0 1 18-18h1112a18 18 0 0 1 18 18v28H26V44Z" fill="#1E1A2B"/>
  <line x1="26" y1="72" x2="1174" y2="72" stroke="#2B2640"/>
  <circle cx="52" cy="49" r="6.5" fill="#FF6B6B"/>
  <circle cx="74" cy="49" r="6.5" fill="#FFD166"/>
  <circle cx="96" cy="49" r="6.5" fill="#6BE08E"/>
  <text x="122" y="54" class="m" fill="#9A92B2" style="font-size:13px">yearindiff — ${s.year} · github.com/${esc(clip(s.user.login, 24))}</text>

  <text x="56" y="114" class="m" fill="#8DF0B8">$ <tspan fill="#E8E4F2">yearindiff --year ${s.year} --user @${esc(clip(s.user.login, 24))}</tspan></text>
  <text x="56" y="148" class="m" fill="#FFB547">commit 7f3a9c2 <tspan fill="#9A92B2">(</tspan><tspan fill="#6FE3F2">HEAD -&gt; main</tspan><tspan fill="#9A92B2">, tag: ${s.year})</tspan></text>
  <text x="56" y="176" class="m" fill="#9A92B2">Author: @${esc(clip(s.user.login, 28))} &lt;github.com/${esc(clip(s.user.login, 22))}&gt;</text>
  <text x="72" y="206" class="m" fill="#FF7AA8" style="font-weight:800">${esc(s.archetype.name)}</text>

  ${stats.map(([k, v], i) => {
    const y = 248 + i * 28;
    const dots = '.'.repeat(Math.max(2, 18 - k.length));
    return `<text x="56" y="${y}" class="m" fill="#9A92B2">${esc(k)} ${dots} <tspan fill="#E8E4F2" font-weight="800">${esc(v)}</tspan></text>`;
  }).join('')}

  ${langs.map((l, i) => {
    const y = 438 + i * 28;
    return `<text x="56" y="${y}" class="m" fill="#E8E4F2">${esc(clip(l.name, 11).padEnd(11, ' '))} <tspan fill="#9A92B2">${String(l.percent).padStart(2, ' ')}% </tspan><tspan fill="${lColors[i % 4]}">${bar(l.percent)}</tspan></text>`;
  }).join('')}

  <line x1="810" y1="72" x2="810" y2="604" stroke="#2B2640"/>
  <text x="842" y="122" class="m" fill="#9A92B2" style="font-size:14px">total contributions</text>
  <text x="838" y="${260 + cSize * 0.45}" class="h" fill="#FFB547" style="font-size:${cSize}px;letter-spacing:-4px">${esc(contribs)}</text>
  <text x="842" y="544" class="m" fill="#9A92B2" style="font-size:13px">${rank ? `#${fmt(rank)} on leaderboard` : 'gitwrapped.site'}</text>
  <text x="842" y="572" class="m" fill="#8DF0B8" style="font-size:13px">${hashtag(s.year)}</text>
</svg>`;
}

function tile(x, y, w, h, fill, label, value, opts = {}) {
  const ink = opts.ink || '#000';
  const size = opts.size || 64;
  return `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="26" fill="${fill}"/>
  <text x="${x + 24}" y="${y + 40}" class="m" fill="${ink}" opacity=".7">${esc(label)}</text>
  <text x="${x + 22}" y="${y + h - (opts.sub ? 46 : 26)}" class="h" fill="${ink}" style="font-size:${size}px">${esc(value)}</text>
  ${opts.sub ? `<text x="${x + 24}" y="${y + h - 20}" class="b" fill="${ink}" style="font-size:18px;font-weight:700">${esc(opts.sub)}</text>` : ''}`;
}

export function renderCard(s, rank = null, themeName = 'bento') {
  if (themeName === 'ledger') return renderLedger(s, rank);
  if (themeName === 'cobalt') return renderCobalt(s, rank);
  if (themeName === 'terminal') return renderTerminal(s, rank);
  const t = THEMES[themeName] || THEMES.bento;
  // Contribution grid, bottom left
  const startDow = s.calendarStart ? new Date(`${s.calendarStart}T00:00:00Z`).getUTCDay() : 0;
  const max = Math.max(1, ...s.calendar);
  const cell = 6.2, step = 7.2, gx = 48, gy = 478;
  const cells = s.calendar.map((c, i) => {
    const idx = i + startDow;
    const l = c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4));
    return `<rect x="${(gx + Math.floor(idx / 7) * step).toFixed(1)}" y="${(gy + (idx % 7) * step).toFixed(1)}" width="${cell}" height="${cell}" rx="1.4" fill="${t.heat[l]}"/>`;
  }).join('');

  // Monthly bars inside the contributions tile
  const mMax = Math.max(1, ...s.byMonth.map((m) => m.count));
  const top = s.byMonth.findIndex((m) => m.count === mMax);
  const bars = s.byMonth.map((m, i) => {
    const h = Math.max(3, (m.count / mMax) * 54);
    return `<rect x="${688 + i * 13}" y="${(122 - h).toFixed(1)}" width="9" height="${h.toFixed(1)}" rx="2.5" fill="#000" opacity="${i === top ? 1 : 0.3}"/>`;
  }).join('');

  // Languages bar and legend
  let lx = 484;
  const langs = s.topLanguages.slice(0, 5);
  const span = 644;
  const langBar = langs.map((l) => {
    const w = Math.max(4, (l.percent / 100) * span);
    const r = `<rect x="${lx.toFixed(1)}" y="512" width="${(w - 3).toFixed(1)}" height="16" rx="5" fill="${l.color}"/>`;
    lx += w;
    return r;
  }).join('');
  let gxL = 484;
  const legend = langs.map((l) => {
    const label = `${l.name} ${l.percent}%`;
    const r = `<rect x="${gxL}" y="548" width="12" height="12" rx="3" fill="${l.color}"/><text x="${gxL + 18}" y="559" class="m" fill="${t.legend}" style="font-size:14px">${esc(label)}</text>`;
    gxL += 30 + label.length * 8.6;
    return gxL > 1140 ? '' : r;
  }).join('');

  const arch = s.archetype.name;
  const pillW = Math.round(arch.length * 12.5 + 40);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs><style>
    .h { font-family: 'Archivo Black', 'Arial Black', 'Helvetica Neue', Arial, sans-serif; font-weight: 900; letter-spacing: -2px; }
    .b { font-family: 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; }
    .m { font-family: 'JetBrains Mono', Consolas, Menlo, monospace; font-size: 15px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; }
  </style>
  <pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="${t.dot}" opacity="${t.dotOp}"/></pattern>
  </defs>
  <rect width="1200" height="630" fill="${t.bg}"/>
  <rect width="1200" height="630" fill="url(#dots)"/>

  <!-- Left: who -->
  <rect x="48" y="48" width="48" height="48" rx="13" fill="${t.accent}"/>
  <text x="72" y="79" text-anchor="middle" class="m" fill="${t.accentInk}" style="font-size:16px;letter-spacing:0">&lt;/&gt;</text>
  <text x="110" y="80" class="h" fill="${t.fg}" style="font-size:24px;letter-spacing:-.5px">YearInDiff</text>
  <text x="44" y="250" class="h" fill="${t.fg}" style="font-size:128px;letter-spacing:-7px">My</text>
  <text x="44" y="362" class="h" fill="${t.accent}" style="font-size:128px;letter-spacing:-7px">${s.year}</text>
  <text x="50" y="404" class="m" fill="${t.sub}" style="font-size:17px;letter-spacing:.5px;text-transform:none">@${esc(clip(s.user.login, 30))}</text>
  <rect x="48" y="422" width="${pillW}" height="34" rx="17" fill="none" stroke="${t.fg}" stroke-width="2"/>
  <text x="${48 + pillW / 2}" y="445" text-anchor="middle" class="b" fill="${t.fg}" style="font-size:17px;font-weight:700">${esc(arch)}</text>
  ${cells}
  <text x="50" y="584" class="m" fill="${t.foot}" style="font-size:13px">${s.activeDays} active days · ${esc(s.bestMonth)} peak</text>
  <text x="50" y="612" class="m" fill="${t.accent}" style="font-size:14px">${rank ? `#${fmt(rank)} on gitwrapped.site/leaderboard` : 'Get yours → gitwrapped.site'}  ·  ${hashtag(s.year)}</text>
  <text x="1152" y="612" text-anchor="end" class="m" fill="${t.foot}" style="font-size:13px">Sponsored by TrendingDevTools · trendingdevtools.online</text>

  <!-- Right: bento -->
  ${tile(460, 48, 400, 220, t.tiles[0], 'Contributions', fmt(s.totals.contributions), { size: 76 })}
  ${bars}
  ${tile(876, 48, 276, 220, t.tiles[1], 'Streak', String(s.streaks.longest.length), { size: 84, sub: 'days in a row' })}
  ${tile(460, 284, 220, 150, t.tiles[2], 'Commits', short(s.totals.commits), { size: 50 })}
  ${tile(696, 284, 220, 150, t.tiles[3], 'Best day', s.bestWeekday.slice(0, 3), { size: 50 })}
  ${tile(932, 284, 220, 150, t.tiles[4], 'Stars', short(s.totalStars), { size: 50, ink: t.tile5Ink })}

  <rect x="460" y="450" width="692" height="132" rx="26" fill="${t.panel}" stroke="${t.panelStroke}" stroke-width="1.5"/>
  <text x="484" y="492" class="m" fill="${t.sub}">Languages</text>
  <text x="1128" y="494" text-anchor="end" class="h" fill="${t.fg}" style="font-size:24px;letter-spacing:-.5px">${esc(langs[0]?.name || '—')}</text>
  ${langBar || `<rect x="484" y="512" width="644" height="16" rx="5" fill="${t.emptyBar}"/>`}
  ${legend}
</svg>`;
}
