'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Count, Grow } from '@/components/ui/Count';
import { fmt } from '@/utils/format';
import ShareStudio from '@/components/story/ShareStudio';
import { useStorySponsors } from '@/hooks/useStorySponsors';
import { BEATS, TRACKS, createStoryMusic, saveBeat, savedBeat } from '@/components/story/storyMusic';
import { computeScore, SCORE_PARTS } from '@/lib/score';

// Each slide has its own colour. The chrome (bars, avatar, close) follows `dark`.
const PALETTES = {
  ink: { cls: 'p-ink', dark: true },
  lime: { cls: 'p-lime', dark: false },
  paper: { cls: 'p-paper', dark: false },
  pink: { cls: 'p-pink', dark: false },
  violet: { cls: 'p-violet', dark: false },
};

const day = (d, o) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
const short = (d) => day(d, { month: 'short', day: 'numeric' });

function verdict(c) {
  if (c > 2000) return 'Your grid barely has a blank square left.';
  if (c > 800) return 'You showed up again and again.';
  if (c > 200) return 'A solid year of building things.';
  if (c > 0) return 'Every commit counts, and these ones especially.';
  return 'A quiet year in public. Plenty of squares to fill next year.';
}

/** Giant number that shrinks as it gets longer, so 7 digits still fit. */
function Mega({ n, unit }) {
  const len = fmt(n).length;
  const size = len <= 3 ? 1 : len <= 5 ? 0.78 : len <= 6 ? 0.66 : 0.56;
  return (
    <div className="sy-mega in" style={{ '--k': size }}>
      <Count to={n} />{unit && <small>{unit}</small>}
    </div>
  );
}

/** Small "presented by" card at the bottom of numbered slides. */
function SlideSponsor({ n, list }) {
  if (!list) return null;
  const sp = list[n - 1];
  if (sp === undefined) return null;
  const stop = (e) => e.stopPropagation();
  return sp ? (
    <a className="sy-spon" href={sp.url} target="_blank" rel="noopener noreferrer sponsored" onPointerDown={stop} onPointerUp={stop}>
      <small>Presented by</small>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {sp.logo ? <img src={sp.logo} alt={sp.name} /> : <b>{sp.name}</b>}
      {sp.tagline && <span>{sp.tagline}</span>}
      <i aria-hidden="true">↗</i>
    </a>
  ) : (
    <a className="sy-spon open" href="/sponsor" onPointerDown={stop} onPointerUp={stop}>
      <small>Slide {String(n).padStart(2, '0')} sponsor</small>
      <b>Your brand here</b>
      <i aria-hidden="true">→</i>
    </a>
  );
}

function Eyebrow({ n, children }) {
  return <p className="sy-eye in"><b>{String(n).padStart(2, '0')}</b>{children}</p>;
}

function Bars({ data, unit }) {
  const max = Math.max(1, ...data.map((a) => a.count));
  const top = data.findIndex((a) => a.count === max);
  return (
    <div className="sy-chart in">
      {data.map((a, i) => (
        <div key={a.name} className={i === top ? 'top' : ''}>
          {i === top && <em>{fmt(a.count)}{unit}</em>}
          <Grow as="s" prop="height" value={Math.max(4, (a.count / max) * 100)} />
          <small>{a.name.slice(0, 3)}</small>
        </div>
      ))}
    </div>
  );
}

function Heat({ s }) {
  const max = Math.max(1, ...s.calendar);
  const dow = s.calendarStart ? new Date(`${s.calendarStart}T00:00:00Z`).getUTCDay() : 0;
  return (
    <div className="sy-heat in">
      {Array.from({ length: dow }, (_, i) => <i key={`p${i}`} data-l="x" />)}
      {s.calendar.map((c, i) => (
        <i key={i} data-l={c ? Math.min(4, Math.ceil((c / max) * 4)) : 0} style={{ animationDelay: `${Math.floor(i / 7) * 12}ms` }} />
      ))}
    </div>
  );
}

/** Score out of 100 (computed here) and leaderboard rank (fetched; featured profiles have none). */
function ScoreSlide({ s }) {
  const { total, parts } = computeScore(s);
  const [rank, setRank] = useState(undefined); // undefined = loading, null = not ranked
  useEffect(() => {
    let off = false;
    fetch(`/api/leaderboard?year=${s.year}&login=${encodeURIComponent(s.user.login)}`)
      .then((r) => r.json())
      .then((r) => { if (!off) setRank(r.me ? { rank: r.me.rank, count: r.count } : null); })
      .catch(() => { if (!off) setRank(null); });
    return () => { off = true; };
  }, [s.year, s.user.login]);
  const top = rank && rank.count > 1 ? Math.max(1, Math.ceil((rank.rank / rank.count) * 100)) : null;
  return (
    <>
      <p className="sy-lead in">Your Git Wrapped score</p>
      <Mega n={Math.round(total)} unit="/100" />
      <div className="sy-chips in">
        {rank === undefined && <span>Finding your rank…</span>}
        {rank && <span>#{fmt(rank.rank)} of {fmt(rank.count)} on the leaderboard</span>}
        {top && top <= 50 && <span>Top {top}%</span>}
      </div>
      <ul className="sy-score in">
        {SCORE_PARTS.map((p) => (
          <li key={p.key}><span>{p.label}</span><b>{Math.round(parts[p.key])}<small>/{p.max}</small></b></li>
        ))}
      </ul>
      <p className="sy-hint in">Next: make your card →</p>
    </>
  );
}

function slides(s) {
  const st = s.streaks.longest;
  const first = s.user.name.split(' ')[0];
  const lang = s.topLanguages[0];
  const t = s.totals;
  const parts = [
    ['Commits', t.commits, 'c1'], ['Pull requests', t.pullRequests, 'c2'],
    ['Issues', t.issues, 'c3'], ['Reviews', t.reviews, 'c4'],
  ];
  const partSum = parts.reduce((a, p) => a + p[1], 0) || 1;
  const monthTop = s.byMonth.reduce((a, m) => (m.count > a.count ? m : a), s.byMonth[0]);

  return [
    ['ink', <>
      <p className="sy-brand in">Git Wrapped <span>{s.year}</span></p>
      <div className="sy-polaroid in">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={s.user.avatarUrl} alt="" />
        <span>@{s.user.login}</span>
      </div>
      <h2 className="sy-title in">Hi {first}.<br />Your <mark>{s.year}</mark>,<br />wrapped.</h2>
      <p className="sy-note in">On GitHub since {s.user.memberSince}. Tap to see what this year looked like.</p>
      <p className="sy-hint in">Tap or swipe →</p>
    </>],
    ['lime', <>
      <Eyebrow n={1}>The total</Eyebrow>
      <p className="sy-lead in">This year you made</p>
      <Mega n={t.contributions} />
      <p className="sy-hand in">contributions</p>
      <p className="sy-note in">{verdict(t.contributions)}</p>
    </>],
    ['paper', <>
      <Eyebrow n={2}>The breakdown</Eyebrow>
      <h2 className="sy-head in">How you showed up</h2>
      <div className="sy-split in">
        {parts.map(([label, n, c]) => <Grow key={label} as="i" prop="width" value={(n / partSum) * 100} className={c} />)}
      </div>
      <div className="sy-tiles in">
        {parts.map(([label, n, c]) => (
          <div className={`sy-tile ${c}`} key={label}><b><Count to={n} /></b><span>{label}</span></div>
        ))}
      </div>
      {s.linesAdded > 0 && (
        <div className="sy-chips in">
          <span>+<Count to={s.linesAdded} /> lines added</span>
          <span>−{fmt(s.linesDeleted)} removed</span>
          <span>across {s.prSampled === 100 ? '100+' : fmt(s.prSampled)} pull {s.prSampled === 1 ? 'request' : 'requests'}</span>
        </div>
      )}
    </>],
    ['ink', <>
      <Eyebrow n={3}>The grid</Eyebrow>
      <h2 className="sy-head in"><mark>{s.activeDays}</mark> days<br />in the green</h2>
      <Heat s={s} />
      {s.peakDay.date && (
        <div className="sy-sticker in">
          <small>Biggest day</small>
          <b>{day(s.peakDay.date, { month: 'long', day: 'numeric' })}</b>
          <span>{fmt(s.peakDay.count)} contributions</span>
        </div>
      )}
    </>],
    ['pink', <>
      <Eyebrow n={4}>The streak</Eyebrow>
      <p className="sy-lead in">Your longest run</p>
      <Mega n={st.length} unit="days" />
      <p className="sy-hand in">in a row, no breaks</p>
      <div className="sy-chips in">
        {st.start && <span>{short(st.start)} → {short(st.end)}</span>}
        <span>{s.streaks.current > 1 ? `${s.streaks.current}-day run right now` : 'Next streak starts today'}</span>
      </div>
    </>],
    ['violet', <>
      <Eyebrow n={5}>The rhythm</Eyebrow>
      <h2 className="sy-head in">{s.bestWeekday}s were your day</h2>
      <Bars data={s.byWeekday} />
      <p className="sy-note in"><b>{Math.round(s.weekendShare * 100)}%</b> of your work happened on weekends.</p>
    </>],
    ['paper', <>
      <Eyebrow n={6}>The peak</Eyebrow>
      <h2 className="sy-head in">You peaked in <mark>{s.bestMonth}</mark></h2>
      <Bars data={s.byMonth} />
      <p className="sy-note in">{fmt(monthTop.count)} contributions in {s.bestMonth} alone.</p>
    </>],
    ['ink', <>
      <Eyebrow n={7}>The languages</Eyebrow>
      <h2 className="sy-head in">{lang ? <>Mostly <mark>{lang.name}</mark></> : 'No languages yet'}</h2>
      <div className="sy-stack in">
        {s.topLanguages.map((l) => <Grow key={l.name} as="i" prop="width" value={l.percent} style={{ background: l.color }} />)}
      </div>
      <ol className="sy-langs in">
        {s.topLanguages.map((l) => (
          <li key={l.name}><i style={{ background: l.color }} /><span>{l.name}</span><b>{l.percent}%</b></li>
        ))}
      </ol>
    </>],
    ['lime', <>
      <Eyebrow n={8}>The repos</Eyebrow>
      <h2 className="sy-head in">Where you spent the year</h2>
      <ol className="sy-repos in">
        {s.topRepos.length ? s.topRepos.map((r, i) => (
          <li key={r.name}>
            <b>{i + 1}</b>
            <div>
              <span>{r.name.split('/')[1] || r.name}</span>
              <small>{r.name.split('/')[0]} · {fmt(r.commits)} commits · ★ {fmt(r.stars)}</small>
            </div>
          </li>
        )) : <p className="sy-note">No commits to public repositories this year.</p>}
      </ol>
    </>],
    ['ink', <>
      <Eyebrow n={9}>The verdict</Eyebrow>
      <p className="sy-lead in">Your developer archetype</p>
      <div className="sy-arch in">
        <small>{s.year} · @{s.user.login}</small>
        <b>{s.archetype.name}</b>
        <span>{s.archetype.blurb}</span>
        <em>Certified</em>
      </div>
      <p className="sy-hint in">Next: your score →</p>
    </>],
    ['lime', <>
      <Eyebrow n={10}>The score</Eyebrow>
      <ScoreSlide s={s} />
    </>],
    null, // final screen: ShareStudio
  ];
}

const DURATION = 6500;

export default function Story({ stats, onClose }) {
  const all = slides(stats);
  const last = all.length - 1;
  const [nav, setNav] = useState({ cur: 0, dir: 1 });
  const { cur, dir } = nav;
  const [paused, setPaused] = useState(false);
  const onShare = cur === last; // the story is over: the share screen is quiet
  const sponsors = useStorySponsors();
  const closeRef = useRef(null);
  const press = useRef(null); // { x, y, t } of the current pointer press
  const music = useRef(null);
  const [muted, setMuted] = useState(() => typeof localStorage !== 'undefined' && localStorage.getItem('story-muted') === '1');
  const [beat, setBeat] = useState(savedBeat);
  const go = useCallback((i) => {
    setNav((prev) => {
      const next = Math.max(0, Math.min(i, last));
      if (next === prev.cur) return prev;
      return { cur: next, dir: next > prev.cur ? 1 : -1 };
    });
  }, [last]);

  // Keyboard, scroll lock, focus, pause while the tab is hidden
  useEffect(() => {
    closeRef.current?.focus();
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setNav((prev) => ({ cur: Math.min(prev.cur + 1, last), dir: 1 }));
      }
      if (e.key === 'ArrowLeft') {
        setNav((prev) => ({ cur: Math.max(prev.cur - 1, 0), dir: -1 }));
      }
      if (e.key === 'Escape') onClose();
    };
    const onVis = () => setPaused(document.hidden);
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVis);
      document.body.style.overflow = '';
    };
  }, [last, onClose]);

  // Original synthesized background track (no copyright). Opening the story is a tap, so browsers allow sound.
  // Switching beats starts the new one straight away (unless muted).
  useEffect(() => {
    const m = createStoryMusic(beat);
    music.current = m;
    if (m && !muted && !document.hidden && !onShare) m.play();
    return () => { m?.close(); if (music.current === m) music.current = null; };
  }, [beat]); // eslint-disable-line react-hooks/exhaustive-deps
  const nextBeat = () => {
    const b = BEATS[(BEATS.indexOf(beat) + 1) % BEATS.length];
    saveBeat(b); setBeat(b);
    if (muted) setMuted(false);
  };
  useEffect(() => {
    const sync = () => {
      const m = music.current;
      if (m) (muted || document.hidden || onShare ? m.pause() : m.play());
    };
    sync();
    try { localStorage.setItem('story-muted', muted ? '1' : '0'); } catch {}
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [muted, onShare]); // eslint-disable-line react-hooks/exhaustive-deps

  // Press and hold pauses; a quick tap moves (left third back, rest forward); a swipe moves too.
  // iOS Safari only unlocks audio inside a tap handler, so (re)start it on the first press too.
  const down = (e) => { if (!muted && !document.hidden) music.current?.play(); press.current = { x: e.clientX, y: e.clientY, t: Date.now() }; setPaused(true); };
  const up = (e) => {
    const p = press.current; press.current = null; setPaused(false);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (dy > 90 && Math.abs(dx) < 60) return onClose(); // swipe down closes
    if (Math.abs(dx) > 45) return go(cur + (dx < 0 ? 1 : -1));
    if (Date.now() - p.t > 250) return; // it was a hold
    const r = e.currentTarget.getBoundingClientRect();
    go(cur + (e.clientX - r.left < r.width / 3 ? -1 : 1));
  };

  const [pal, body] = all[cur] || ['ink', null];
  const p = PALETTES[pal];

  // Portal to <body> so no card or section further down the page can paint over the story.
  return createPortal(
    <section id="story" className="on" role="dialog" aria-modal="true" aria-label="Your year in review">
      <div className={`frame ${cur < last ? p.cls : 'p-ink'} ${paused ? 'paused' : ''}`}>
        {cur < last && <>
          <div className="sy-bars" aria-hidden="true">
            {all.slice(0, last).map((_, k) => (
              <i key={k}>
                <b key={k === cur ? `run-${cur}` : k} className={k < cur ? 'done' : k === cur ? 'run' : ''}
                  style={k === cur ? { animationDuration: `${DURATION}ms` } : undefined}
                  onAnimationEnd={k === cur ? () => go(cur + 1) : undefined} />
              </i>
            ))}
          </div>
          <div className="sy-top">
            <span className="sy-count">{String(cur + 1).padStart(2, '0')} / {String(last).padStart(2, '0')}</span>
            <button className="sy-pause" onClick={() => setPaused((v) => !v)} aria-label={paused ? 'Play' : 'Pause'}>
              {paused ? '▶' : '❚❚'}
            </button>
            <button className="sy-pause" onClick={() => { if (muted) music.current?.play(); setMuted((v) => !v); }} aria-label={muted ? 'Turn music on' : 'Mute music'}>
              {muted ? '🔇' : '🔊'}
            </button>
            <button className="sy-pause sy-beat" onClick={nextBeat} aria-label={`Beat: ${TRACKS[beat].name}. Tap for the next one`} title="Change the beat">
              🎵 {TRACKS[beat].name}
            </button>
            <button ref={closeRef} className="sy-x" onClick={onClose} aria-label="Close story">×</button>
          </div>
          <div className="sy-tap" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { press.current = null; setPaused(false); }} aria-hidden="true" />
          <div key={cur} className={`sy-slide ${cur > 0 ? (dir >= 0 ? 'sy-3d-next' : 'sy-3d-prev') : 'sy-3d-in'}`} aria-live="polite">{body}</div>
          {cur >= 1 && cur <= 8 && <SlideSponsor key={`sp${cur}`} n={cur} list={sponsors} />}
          <div className="sy-grain" aria-hidden="true" />
        </>}
        {cur === last && (
          <div key={`share-${cur}`} className={`sy-share-3d ${dir >= 0 ? 'sy-3d-next' : 'sy-3d-prev'}`}>
            <ShareStudio s={stats} onBack={() => go(cur - 1)} onReplay={() => go(0)} onClose={onClose} />
          </div>
        )}
      </div>
    </section>,
    document.body,
  );
}
