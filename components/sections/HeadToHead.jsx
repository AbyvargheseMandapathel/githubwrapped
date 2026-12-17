'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fmt } from '@/utils/format';
import { getStats } from '@/utils/api';
import { hashtag } from '@/lib/site';
import Heatwave from '@/components/effects/Heatwave';

const YEAR = new Date().getFullYear();
const ROUNDS = [
  { label: 'Contributions', unit: '', step: 'Counting contributions', get: (s) => s.totals.contributions },
  { label: 'Commits', unit: '', step: 'Reading commits', get: (s) => s.totals.commits },
  { label: 'Longest streak', unit: 'd', step: 'Measuring streaks', get: (s) => s.streaks.longest.length },
  { label: 'Active days', unit: 'd', step: 'Scanning active days', get: (s) => s.activeDays },
  { label: 'Stars', unit: '', step: 'Counting stars', get: (s) => s.totalStars },
  { label: 'Pull requests', unit: '', step: 'Tallying pull requests', get: (s) => s.totals.pullRequests },
];

const PRESETS = [
  ['torvalds', 'sindresorhus'],
  ['gaearon', 'yyx990803'],
];

const clean = (v) => v.trim().replace(/^@/, '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 39);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const compact = (n) => (n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '')}K` : fmt(n));

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function gradOf(u) {
  const x = hashStr((u || 'a').toLowerCase()) % 360;
  return `linear-gradient(135deg, hsl(${x} 90% 62%), hsl(${(x + 50) % 360} 90% 56%))`;
}

async function loadUser(login) {
  try {
    return await getStats(login, YEAR, { featured: true });
  } catch (e) {
    throw new Error(e.status === 404 ? `There's no GitHub user called "${login}".` : e.message);
  }
}

export default function HeadToHead() {
  const [a, setA] = useState('torvalds');
  const [b, setB] = useState('sindresorhus');
  const [loadingStep, setLoadingStep] = useState(-1);
  const [revealCount, setRevealCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [res, setRes] = useState(null);
  const [copied, setCopied] = useState(false);
  const [sheet, setSheet] = useState(false);

  const tokenRef = useRef(0);
  const loaderRef = useRef(null);
  const duelRef = useRef(null);

  const heatOrder = useMemo(() => {
    const arr = Array.from({ length: 182 }, (_, i) => i);
    let s = 7;
    const r = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    for (let i = 181; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, []);

  useEffect(() => {
    const vs = new URLSearchParams(location.search).get('vs');
    const [x, y] = (vs || '').split(',').map((v) => v.trim()).filter((v) => /^[a-zA-Z0-9-]{1,39}$/.test(v));
    if (!x || !y) return;
    setA(x);
    setB(y);
    run(x, y, true);
    document.getElementById('compare')?.scrollIntoView({ behavior: 'smooth' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(p, q, skipIntro = false) {
    const x = clean(p);
    const y = clean(q);
    if (!x || !y) return setErr('Enter both usernames to start the match.');
    if (x.toLowerCase() === y.toLowerCase()) return setErr('Pick two different people.');

    const my = ++tokenRef.current;
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setBusy(true);
    setErr('');
    setRes(null);
    setRevealCount(0);
    setLoadingStep(0);

    const fetchPromise = Promise.all([loadUser(x), loadUser(y)]);

    if (!skipIntro && !reduce) {
      setTimeout(() => loaderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 40);
      for (let i = 0; i < ROUNDS.length; i++) {
        if (my !== tokenRef.current) return;
        setLoadingStep(i + 1);
        await sleep(240);
      }
    }

    try {
      const [sa, sb] = await fetchPromise;
      if (my !== tokenRef.current) return;
      setLoadingStep(-1);
      setRes({ a: sa, b: sb });
      setCopied(false);
      window.minilytics?.('goal', 'compare_done');

      if (reduce || skipIntro) {
        setRevealCount(ROUNDS.length);
      } else {
        setTimeout(() => duelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
        for (let i = 1; i <= ROUNDS.length; i++) {
          await sleep(260);
          if (my !== tokenRef.current) return;
          setRevealCount(i);
        }
      }
    } catch (e2) {
      if (my !== tokenRef.current) return;
      setLoadingStep(-1);
      setErr(e2.message);
      setRes(null);
    } finally {
      if (my === tokenRef.current) setBusy(false);
    }
  }

  const swap = () => {
    setA(b);
    setB(a);
  };

  let duel = null;
  if (res) {
    const mx = ROUNDS.map((r) => Math.max(r.get(res.a), r.get(res.b), 1));
    const ovr = [res.a, res.b].map((u) => Math.round((ROUNDS.reduce((sum, r, i) => sum + r.get(u) / mx[i], 0) / ROUNDS.length) * 99));
    const wins = [0, 0];
    const rows = ROUNDS.map((r, i) => {
      const va = r.get(res.a);
      const vb = r.get(res.b);
      const w = va > vb ? 0 : vb > va ? 1 : -1;
      if (i < revealCount && w >= 0) wins[w]++;
      return { r, va, vb, w, max: mx[i] };
    });
    const done = revealCount >= ROUNDS.length;
    const wi = !done ? -1 : wins[0] > wins[1] ? 0 : wins[1] > wins[0] ? 1 : -1;
    const verdict = !done
      ? ''
      : wi < 0
        ? `It’s a tie, ${wins[0]}–${wins[1]}`
        : `@${(wi ? res.b : res.a).user.login} takes it, ${wins[wi]}–${wins[1 - wi]}`;
    duel = { ovr, wins, rows, done, wi, verdict };
  }

  const shareUrl = () => `${location.origin}/?vs=${res.a.user.login},${res.b.user.login}#compare`;
  const shareText = () => `Year-End Dev Battle: ${duel?.verdict || `@${res.a.user.login} vs @${res.b.user.login}`} on GitHub in ${YEAR}. Who wins your matchup? ${hashtag(YEAR)}`;
  const cardUrl = () => `/api/vs?a=${res.a.user.login}&b=${res.b.user.login}&year=${YEAR}`;

  // Render the share image now, so it is cached before X / WhatsApp come to fetch it.
  const warmKey = res?.a && res?.b ? `${res.a.user.login},${res.b.user.login}` : '';
  useEffect(() => { if (warmKey) fetch(cardUrl()).catch(() => {}); }, [warmKey]); // eslint-disable-line react-hooks/exhaustive-deps

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      window.minilytics?.('goal', 'copy_link', { from: 'compare' });
    } catch { /* clipboard blocked */ }
  }

  const enc = encodeURIComponent;
  const links = () => [
    ['X', `https://x.com/intent/post?text=${enc(shareText())}&url=${enc(shareUrl())}`],
    ['WhatsApp', `https://wa.me/?text=${enc(`${shareText()} ${shareUrl()}`)}`],
    ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${enc(shareUrl())}`],
    ['Telegram', `https://t.me/share/url?url=${enc(shareUrl())}&text=${enc(shareText())}`],
  ];

  async function download() {
    const blob = await fetch(cardUrl()).then((r) => r.blob());
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${res.a.user.login}-vs-${res.b.user.login}-${YEAR}.png` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    window.minilytics?.('goal', 'download_card', { from: 'compare' });
  }

  async function shareImage() {
    try {
      const blob = await fetch(cardUrl()).then((r) => r.blob());
      const file = new File([blob], `${res.a.user.login}-vs-${res.b.user.login}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `${shareText()} ${shareUrl()}` });
        window.minilytics?.('goal', 'share_image', { from: 'compare' });
      } else {
        download();
      }
    } catch { /* cancelled */ }
  }

  const cleanA = clean(a) || 'torvalds';
  const cleanB = clean(b) || 'sindresorhus';
  const pct = loadingStep >= 0 ? Math.min(100, Math.round((loadingStep / ROUNDS.length) * 100)) : 0;
  const litCells = new Set(heatOrder.slice(0, Math.round((pct / 100) * 182)));

  return (
    <section className="h2h yv-sec" id="compare">
      <Heatwave
        colors={['#0E4429', '#1B7A3D', '#39D353', '#8EE6A8', '#C8FF2E']}
        source="bottom"
        spacing={1}
        spread={1}
        heat={0.7}
        speed={1.15}
        mouseInteraction
        clickWave={false}
        fill={0.48}
        grain={0.18}
        fade={0.85}
        opacity={0.38}
        mouseStrength={0.95}
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 0,
          maskImage: 'linear-gradient(to bottom, transparent 0%, #000 20%, #000 70%, transparent 96%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 20%, #000 70%, transparent 96%, transparent 100%)',
        }}
      />
      <div className="dx-wrap yv-wrap">
        <div className="yv-eb">HEAD TO HEAD · YEAR-END DEV BATTLE (DEC 17–31)</div>
        <h2 className="yv-h">You vs<br /><em>a friend.</em></h2>
        <p className="yv-lead">Six rounds of {YEAR}, side by side. Pick two usernames and let the numbers fight.</p>

        <form className="yv-bar" onSubmit={(e) => { e.preventDefault(); run(a, b); }}>
          <label>
            <span>@</span>
            <input value={a} onChange={(e) => setA(e.target.value)} placeholder="you" aria-label="First GitHub username" spellCheck="false" autoComplete="off" />
          </label>
          <button className="yv-vsw" type="button" onClick={swap} title="Swap sides" aria-label="Swap sides">vs</button>
          <label>
            <span>@</span>
            <input value={b} onChange={(e) => setB(e.target.value)} placeholder="a-friend" aria-label="Second GitHub username" spellCheck="false" autoComplete="off" />
          </label>
          <button className="yv-cmp" type="submit" data-ml-goal="compare_click" disabled={busy}>
            {busy ? 'Comparing…' : res ? 'Rematch' : 'Compare'}
          </button>
        </form>

        <div className="yv-try">
          <span>Try:</span>
          {PRESETS.map(([pa, pb]) => (
            <button key={`${pa}-${pb}`} type="button" onClick={() => { setA(pa); setB(pb); }}>
              {pa} vs {pb}
            </button>
          ))}
        </div>

        {err && <p className="yv-err" role="status">{err}</p>}

        {loadingStep >= 0 && (
          <div className="yv-loader" ref={loaderRef}>
            <div className="yv-lt">
              <b>Reading their {YEAR}…</b>
              <span>{pct}%</span>
            </div>
            <div className="yv-stp">
              {loadingStep < ROUNDS.length
                ? `> ${ROUNDS[loadingStep].step} for @${cleanA} and @${cleanB}...`
                : '> Done. Dealing the cards...'}
            </div>
            <div className="yv-pbar"><i style={{ width: `${pct}%` }} /></div>
            <div className="yv-hm">
              {Array.from({ length: 182 }, (_, i) => (
                <i key={i} className={litCells.has(i) ? (i % 3 === 0 ? 'on d' : 'on') : ''} />
              ))}
            </div>
          </div>
        )}

        {res && duel && (
          <>
            <div className="yv-score">
              <div className="yv-sp1">@{res.a.user.login}</div>
              <div className="yv-sc">
                <b className={duel.wi === 0 ? 'w1' : ''}>{duel.wins[0]}</b>
                <em>:</em>
                <b className={duel.wi === 1 ? 'w2' : ''}>{duel.wins[1]}</b>
              </div>
              <div className="yv-sp2">@{res.b.user.login}</div>
            </div>
            <div className="yv-verdict">{duel.verdict}</div>

            <div className="yv-duel" ref={duelRef}>
              {[res.a, res.b].map((u, k) => {
                const isChamp = duel.wi === k;
                const isDown = duel.done && duel.wi >= 0 && duel.wi !== k;
                const tier = duel.ovr[k] >= 80 ? 'Top 1%' : duel.ovr[k] >= 60 ? 'Top 5%' : 'Top 10%';
                return (
                  <div key={u.user.login} className={`yv-wc yv-c${k + 1} ${isChamp ? 'champ' : isDown ? 'down' : ''}`}>
                    <div className="yv-wh">
                      <div className="yv-av" style={{ background: gradOf(u.user.login) }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`https://github.com/${u.user.login}.png?size=160`} alt="" />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <h2>My {YEAR}</h2>
                        <span className="yv-pill">@{u.user.login} · {duel.done ? tier : 'Top ?'}</span>
                      </div>
                    </div>

                    <div className="yv-tg">
                      {duel.rows.map((row, i) => {
                        const rev = i < revealCount;
                        const val = k ? row.vb : row.va;
                        const win = rev && row.w === k;
                        const lose = rev && row.w !== k;
                        const wPct = rev ? Math.round((val / row.max) * 100) : 0;
                        return (
                          <div key={row.r.label} className={`yv-tl ${rev ? 'rev' : ''} ${win ? 'win' : lose ? 'lose' : ''}`}>
                            <small>{row.r.label}</small>
                            <b>{rev ? compact(val) : '?'}{rev && row.r.unit ? <span>{row.r.unit}</span> : null}</b>
                            <span className="yv-tb"><u style={{ width: `${wPct}%` }} /></span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="yv-pw">
                      <small>ARCHETYPE</small>
                      <b>{duel.done ? u.archetype.name : '???'}</b>
                    </div>
                    <div className="yv-ft">
                      <span>■ gitwrapped.site</span>
                      <span>WRAPPED {YEAR}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {duel.done && (
              <div className="yv-acts">
                <button type="button" className="yv-sh" onClick={() => setSheet(true)}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M8 10V2M5 5l3-3 3 3M3 9v4h10V9" />
                  </svg>
                  Share result
                </button>
                <button type="button" className="yv-rm" onClick={() => run(a, b)}>Rematch</button>
              </div>
            )}
          </>
        )}
      </div>

      {sheet && res && duel && createPortal(
        <div className="vs-sheet" onClick={() => setSheet(false)}>
          <div className="vs-box" role="dialog" aria-modal="true" aria-label="Share result" onClick={(e) => e.stopPropagation()}>
            <div className="vs-head">
              <b>Share the result</b>
              <button type="button" className="vs-x" onClick={() => setSheet(false)} aria-label="Close" autoFocus>×</button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="vs-card" src={cardUrl()} alt={`@${res.a.user.login} vs @${res.b.user.login}: ${duel.verdict}`} width={1200} height={630} />
            <div className="vs-acts">
              <button type="button" className="vs-btn main" onClick={shareImage}>Share image</button>
              <button type="button" className="vs-btn" onClick={download}>Download PNG</button>
              <button type="button" className="vs-btn" onClick={copy}>{copied ? 'Link copied ✓' : 'Copy link'}</button>
            </div>
            <p className="vs-label">Post the link</p>
            <div className="vs-links">
              {links().map(([name, href]) => <a key={name} href={href} target="_blank" rel="noopener noreferrer">{name}</a>)}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </section>
  );
}
