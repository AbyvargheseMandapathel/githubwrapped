'use client';
import { cloneElement, useCallback, useEffect, useRef, useState } from 'react';
import { fmt } from '@/utils/format';
import { getStats } from '@/utils/api';
import { useWall } from '@/hooks/useWall';
import { CARDS } from '@/components/story/cards';
import Fit from '@/components/ui/Fit';
import Grainient from '@/components/effects/Grainient';

const YEAR = new Date().getFullYear();

/** Pop-up with one person's summary card, opened from a wall tile. */
function CardModal({ u, onClose, onWatch }) {
  const [state, setState] = useState({ s: null, err: '' });
  const year = u.year || YEAR;
  useEffect(() => {
    let alive = true;
    // featured: looking at someone else's card does not put them back on the wall
    getStats(u.login, year, { featured: true })
      .then((s) => alive && setState({ s, err: '' }))
      .catch((e) => alive && setState({ s: null, err: e.message }));
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { alive = false; document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [u.login, year, onClose]);

  const watch = () => {
    onClose();
    if (onWatch) onWatch(u.login, year);
    else window.dispatchEvent(new CustomEvent('wrapped:open', { detail: { login: u.login, year, featured: true } }));
  };
  const Card = CARDS.Collage;
  return (
    <div className="wc" role="dialog" aria-modal="true" aria-label={`@${u.login}'s ${year} card`} onClick={onClose}>
      <div className="wc-box" onClick={(e) => e.stopPropagation()}>
        <button className="wc-x" onClick={onClose} aria-label="Close" autoFocus>×</button>
        {state.s
          ? <Fit width={1} className="wc-fit"><div className="wc-card"><Card s={state.s} /></div></Fit>
          : <div className="wc-fit">{state.err ? <p className="wc-err">{state.err}</p> : <div className="fp-skel wc-skel" />}</div>}
        <div className="wc-acts">
          <button onClick={watch} disabled={!state.s}>▶ Watch story</button>
          <a href={`https://github.com/${u.login}`} target="_blank" rel="noopener noreferrer">GitHub profile ↗</a>
        </div>
      </div>
    </div>
  );
}

const FRAMES = ['#C4B5FD', '#F2E8DA', '#9CC9F5', '#39D353', '#2A2A2A', '#FF9ECF'];
const TILTS = [-6, 4, -3, 5, -5, 3, -4, 6];
const JUST_NOW = 2 * 60 * 1000;

function ago(ts) {
  if (!ts) return '';
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}
const img = (u, size) => `${u.avatarUrl}${u.avatarUrl.includes('?') ? '&' : '?'}s=${size}`;

function Tile({ u, i, onOpen }) {
  const fresh = u.at && Date.now() - u.at < JUST_NOW;
  return (
    <a className="lw-tile" href={`/?u=${u.login}&y=${u.year || YEAR}`}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); onOpen(u); }}
      style={{ '--tilt': `${TILTS[i % TILTS.length]}deg`, '--frame': FRAMES[i % FRAMES.length] }} title={`@${u.login}`}>
      <span className="lw-img">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img(u, 240)} alt={`@${u.login}`} loading="lazy" />
      </span>
      <span className={`lw-chip ${u.pending ? 'live' : fresh ? 'new' : ''}`}>
        {u.pending ? <><i />Unwrapping…</> : fresh ? <>✦ Just wrapped</> : u.at ? <>✦ {u.year} · {ago(u.at)}</> : <>✦ Wrapped</>}
      </span>
    </a>
  );
}

function Placeholder({ i, href = '#u' }) {
  return (
    <a className="lw-tile lw-ph" href={href} style={{ '--tilt': `${TILTS[i % TILTS.length]}deg` }}>
      <span className="lw-img"><b>?</b></span>
      <span className="lw-chip">This could be you</span>
    </a>
  );
}

export default function Wall({ grid = false }) {
  const data = useWall();
  const [open, setOpen] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [rowCount, setRowCount] = useState(grid ? 2 : 1);
  const pinchRef = useRef(null);
  const close = useCallback(() => setOpen(null), []);

  useEffect(() => {
    const baseRows = grid ? 2 : 1;
    const updateRows = () => {
      const mobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 640;
      setIsMobile(mobile);
      if (!mobile && !grid) {
        setRowCount(baseRows);
        return;
      }
      const baseW = window.screen.width || window.innerWidth;
      const layoutZoomOut = mobile && baseW > 0 ? window.innerWidth / baseW : 1;
      const pinchZoomOut = mobile && window.visualViewport?.scale ? 1 / window.visualViewport.scale : 1;
      const zoomOut = Math.max(1 / zoom, layoutZoomOut, pinchZoomOut);
      let extra = 0;
      if (zoomOut >= 2.0) extra = 3;
      else if (zoomOut >= 1.55) extra = 2;
      else if (zoomOut >= 1.2) extra = 1;
      setRowCount(baseRows + extra);
    };
    updateRows();
    window.addEventListener('resize', updateRows);
    window.visualViewport?.addEventListener('resize', updateRows);
    return () => {
      window.removeEventListener('resize', updateRows);
      window.visualViewport?.removeEventListener('resize', updateRows);
    };
  }, [grid, zoom]);

  const onTouchStart = useCallback((e) => {
    if (!isMobile || e.touches.length !== 2) return;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    pinchRef.current = { dist: Math.hypot(dx, dy), zoom };
  }, [isMobile, zoom]);

  const onTouchMove = useCallback((e) => {
    if (!isMobile || e.touches.length !== 2 || !pinchRef.current) return;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.hypot(dx, dy);
    if (pinchRef.current.dist > 0) {
      const next = Math.min(1, Math.max(0.48, pinchRef.current.zoom * (dist / pinchRef.current.dist)));
      setZoom(Number(next.toFixed(2)));
    }
  }, [isMobile]);

  const onTouchEnd = useCallback(() => {
    pinchRef.current = null;
  }, []);

  const live = data?.lastHour ?? 0; // wrapped in the last hour
  const total = data?.count ?? 0; // everyone who has ever wrapped
  // Last hour's count when there is one, otherwise everyone so far.
  const n = live > 0 ? live : total;
  const [lead, tail] = live > 0 ? ['wrapped in the ', 'last hour'] : total > 0 ? ['', 'wrapped'] : ['wrapping ', 'live'];
  const latest = data?.latest ?? [];
  const pending = (data?.unwrapping ?? []).filter((p) => !latest.some((u) => u.login.toLowerCase() === p.login.toLowerCase() && Date.now() - u.at < 60000));
  const people = [...pending, ...latest];
  const moving = !grid; // marquee on home, alternating left/right rows on /wall
  const placeholders = Math.max(0, 8 - people.length);

  const tiles = people.map((u, i) => (
    <Tile key={`${u.login}-${u.pending ? 'p' : 'd'}`} u={u} i={i} onOpen={setOpen} />
  ));
  for (let i = 0; i < placeholders; i++) {
    tiles.push(<Placeholder key={`ph${i}`} i={people.length + i} href={grid ? '/#u' : '#u'} />);
  }

  const targetRows = grid ? Math.max(2, rowCount) : rowCount;
  const rows = targetRows > 1
    ? Array.from({ length: targetRows }, (_, r) => {
        if (tiles.length >= targetRows * 4) {
          const size = Math.ceil(tiles.length / targetRows);
          return tiles.slice(r * size, (r + 1) * size);
        }
        const shift = Math.floor((r * tiles.length) / targetRows);
        const rotated = [...tiles.slice(shift), ...tiles.slice(0, shift)];
        return r % 2 === 1 ? rotated.reverse() : rotated;
      })
    : [tiles];

  const activity = latest.slice(0, 10);
  const onWatch = grid ? (login, year) => { window.location.href = `/?u=${encodeURIComponent(login)}&y=${year}`; } : undefined;

  const showZoom = grid || isMobile;
  return (
    <section
      className={`lw ${grid ? 'lw-page' : ''} ${showZoom && zoom < 1 ? 'lw-zoomed' : ''}`}
      id="wall"
      style={showZoom ? { '--lw-zoom': zoom } : undefined}
    >
      {!grid && (
        <Grainient
          colors={['#080808', '#0D1E14', '#144225', '#217840', '#39D353']}
          angle={55}
          flow={0.8}
          silk={0.35}
          grainAmount={0.08}
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 0,
            opacity: 0.5,
            maskImage: 'linear-gradient(to bottom, transparent 0%, transparent 6%, #000 32%, #000 68%, transparent 94%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, transparent 6%, #000 32%, #000 68%, transparent 94%, transparent 100%)',
          }}
        />
      )}
      <div className="dx-wrap lw-top">
        <div>
          <p className="lw-eyebrow"><i />Live wall</p>
          <h2 className="lw-h">{n > 0 && <><span className="lw-num">{fmt(n)}</span> </>}{n === 1 ? 'developer' : n > 0 ? 'developers' : 'Developers'}<br />{lead}<span className="lw-live">{tail}
            <svg viewBox="0 0 200 30" preserveAspectRatio="none" aria-hidden="true"><path d="M4 20c30-8 70-12 110-8 20 2 10 8-12 10 30-2 60-6 94-10" /></svg>
          </span></h2>
        </div>
        <p className="lw-desc">A real-time wall of developers looking back on their year in code. Click anyone to see their card.</p>
        <div className="lw-actions">
          {!grid && <a className="lw-all" href="/wall">View all →</a>}
          {showZoom && (
            <div className="lw-zoom" role="group" aria-label="Wall zoom">
              <svg className="lw-zoom-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /><path d="M8 11h6" />
              </svg>
              <input
                type="range"
                className="lw-slider"
                min={48}
                max={100}
                step={1}
                value={Math.round(zoom * 100)}
                style={{ '--pct': `${((zoom * 100 - 48) / 52) * 100}%` }}
                onChange={(e) => setZoom(Number(e.target.value) / 100)}
                aria-label="Zoom wall cards"
              />
              <button type="button" className="lw-zoom-val" onClick={() => setZoom(1)} title="Reset zoom">{Math.round(zoom * 100)}%</button>
            </div>
          )}
        </div>
      </div>

      {grid || rowCount > 1 ? (
        <div
          className={`lw-rows ${!grid ? 'lw-home-rows' : ''}`}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          {rows.map((row, r) => (
            <div key={r} className={`lw-rail moving ${r % 2 === 1 ? 'rev' : ''}`}>
              <div className="lw-track">
                {row}
                {[1, 2, 3].map((n) => row.map((t) => cloneElement(t, { key: `${t.key}-dup${n}`, tabIndex: -1, 'aria-hidden': true })))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div
          className={`lw-rail ${moving ? 'moving' : ''}`}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <div className="lw-track">
            {tiles}
            {/* Repeat the set so the rail stays full on very wide screens; the animation moves half the track, so copies come in pairs. */}
            {moving && [1, 2, 3].map((n) => tiles.map((t) => cloneElement(t, { key: `${t.key}-dup${n}`, tabIndex: -1, 'aria-hidden': true })))}
          </div>
        </div>
      )}

      {activity.length > 0 && (
        <div className="dx-wrap">
          <div className="lw-ticker">
            <span className="lw-tlabel">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>
              Live activity
            </span>
            <div className={`lw-tview ${activity.length >= 3 ? 'moving' : ''}`}>
              <div className="lw-titems">
                {[...activity, ...(activity.length >= 3 ? activity : [])].map((u, i) => (
                  <span className="lw-titem" key={`${u.login}-${i}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img(u, 48)} alt="" />
                    <b>@{u.login}</b> wrapped their {u.year ?? 'year'}
                    {u.at && <small>{ago(u.at)}</small>}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      {open && <CardModal u={open} onClose={close} onWatch={onWatch} />}
    </section>
  );
}
