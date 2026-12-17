'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Fit from '@/components/ui/Fit';
import { toPng } from 'html-to-image';
import { fmt } from '@/utils/format';
import { ACCENTS, CARDS, HEATS, STYLES, avatar } from '@/components/story/cards';
import { getStats } from '@/utils/api';
import { hashtag, TRENDING_DEV_TOOLS_UTM } from '@/lib/site';
import { recordStoryVideo, videoSupport } from '@/components/story/storyVideo';

/* ---------- Compare (vs last year / vs a friend) ---------- */

function Compare({ a, b, mode, onClose }) {
  const [battleCopied, setBattleCopied] = useState(false);
  const copyBattle = async () => {
    try {
      const battleUrl = `${location.origin}/?vs=${a.user.login},${b.user.login}#compare`;
      await navigator.clipboard.writeText(battleUrl);
      setBattleCopied(true);
      window.minilytics?.('goal', 'copy_battle_link', { from: 'studio' });
      setTimeout(() => setBattleCopied(false), 2200);
    } catch { /* ignore */ }
  };
  const rows = [
    ['Contributions', a.totals.contributions, b.totals.contributions],
    ['Commits', a.totals.commits, b.totals.commits],
    ['Pull requests', a.totals.pullRequests, b.totals.pullRequests],
    ['Reviews', a.totals.reviews, b.totals.reviews],
    ['Longest streak', a.streaks.longest.length, b.streaks.longest.length],
    ['Active days', a.activeDays, b.activeDays],
  ];
  const wins = rows.filter(([, x, y]) => x > y).length;
  const leftLabel = mode === 'year' ? String(a.year) : 'You';
  const rightLabel = mode === 'year' ? String(b.year) : `@${b.user.login}`;
  const verdict = mode === 'year'
    ? (wins >= 4 ? `${a.year} beat ${b.year} on ${wins} of ${rows.length}.` : wins === 3 ? 'Dead even with last year.' : `${b.year} still wins on ${rows.length - wins} of ${rows.length}.`)
    : (wins >= 4 ? `You win ${wins} of ${rows.length}.` : wins === 3 ? "It's a tie." : `@${b.user.login} wins ${rows.length - wins} of ${rows.length}.`);

  return (
    <div className="cmp">
      <button className="cmp-x" onClick={onClose} aria-label="Close comparison">×</button>
      <div className="cmp-head">
        <div>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={avatar(a)} alt="" /><b>{leftLabel}</b></div>
        <span>vs</span>
        <div>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={avatar(b)} alt="" /><b>{rightLabel}</b></div>
      </div>
      <p className="cmp-verdict">{verdict}</p>
      {mode === 'friend' && (
        <div className="cmp-actions">
          <button type="button" className="cmp-share" onClick={copyBattle}>
            {battleCopied ? '✓ Battle link copied' : '⚔️ Copy Year-End Battle link'}
          </button>
        </div>
      )}
      <ul>
        {rows.map(([k, x, y]) => {
          const m = Math.max(1, x, y);
          return (
            <li key={k}>
              <div className="cmp-k"><b className={x > y ? 'w' : ''}>{fmt(x)}</b><span>{k}</span><b className={y > x ? 'w' : ''}>{fmt(y)}</b></div>
              <div className="cmp-bars"><i style={{ width: `${(x / m) * 100}%` }} className={x >= y ? 'w' : ''} /><i style={{ width: `${(y / m) * 100}%` }} className={y >= x ? 'w' : ''} /></div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- Share sheet ---------- */

const enc = encodeURIComponent;
const SHARE_THEMES = [
  { id: 'bento', name: 'Bento', c: '#39D353' },
  { id: 'ledger', name: 'Ledger', c: '#D63A25' },
  { id: 'cobalt', name: 'Cobalt', c: '#1F3DFF' },
  { id: 'terminal', name: 'Terminal', c: '#FFB547' },
  { id: 'sunset', name: 'Sunset', c: '#FF6B35' },
  { id: 'cyber', name: 'Cyber', c: '#22D3EE' },
  { id: 'paper', name: 'Paper', c: '#F4F1EA' },
];
function ShareSheet({ s, url, onClose, onMore, onStory, onVideo, onBattle, flash }) {
  const [origin, setOrigin] = useState('');
  const [theme, setTheme] = useState('bento');
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const say = (m) => { setToast(m); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 2200); };
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  useEffect(() => setOrigin(location.origin), []);
  const ghProfile = `https://github.com/${s.user.login}`;
  const text = `My GitHub Wrapped ${s.year}: ${s.totals.contributions.toLocaleString('en-US')} contributions, a ${s.streaks.longest.length}-day streak. I'm ${s.archetype.name}.${s.rank ? ` #${s.rank} on the leaderboard.` : ''} ${hashtag(s.year)} Get yours (unofficial) on YearInDiff:`;
  const links = [
    ['X', `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`],
    ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`],
    ['WhatsApp', `https://wa.me/?text=${enc(`${text} ${url}`)}`],
    ['Reddit', `https://www.reddit.com/submit?url=${enc(url)}&title=${enc(text.replace(/ Get yours \(unofficial\) on YearInDiff:$/, ''))}`],
    ['Threads', `https://www.threads.net/intent/post?text=${enc(`${text} ${url}`)}`],
  ];
  const themeQ = theme === 'bento' ? '' : `&theme=${theme}`;
  const card = `${origin}/api/card.svg?username=${s.user.login}&year=${s.year}${themeQ}`;
  const md = `[![My ${s.year} GitHub Wrapped](${card})](${url})`;
  const copy = async (v, msg) => {
    try { await navigator.clipboard.writeText(v); say(msg); window.minilytics?.('goal', 'copy_link', { what: msg }); } catch { say('Could not copy. Select the text instead.'); }
  };
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && (e.stopPropagation(), onClose());
    document.addEventListener('keydown', k, true);
    return () => document.removeEventListener('keydown', k, true);
  }, [onClose]);
  const canNative = typeof navigator !== 'undefined' && !!navigator.share;

  // The share card: a 1200x630 PNG of the year (also the link preview image).
  const png = `/api/og?username=${s.user.login}&year=${s.year}`;
  const svgUrl = `/api/card.svg?username=${s.user.login}&year=${s.year}${themeQ}`;
  const fileName = `${s.user.login}-yearindiff-${s.year}.png`;
  // The share image is the same design as the GitHub embed card: rasterize the SVG to a PNG,
  // falling back to the server-made PNG if the browser can't.
  const cardBlob = async () => {
    try {
      const svg = await fetch(svgUrl).then((r) => { if (!r.ok) throw new Error(); return r.text(); });
      const img = new Image();
      img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: 2400, height: 1260 });
      c.getContext('2d').drawImage(img, 0, 0, 2400, 1260);
      URL.revokeObjectURL(img.src);
      const b = await new Promise((r) => c.toBlob(r, 'image/png'));
      if (b && b.size > 2000) return b;
    } catch { /* fall through */ }
    return fetch(png).then((r) => r.blob());
  };
  const download = async () => {
    try {
      const blob = await cardBlob();
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: fileName });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      window.minilytics?.('goal', 'download_card', { from: 'story' });
    } catch { flash('Could not download. Try again.'); }
  };
  // Phones: share the image itself (Instagram, WhatsApp status...) where the browser allows files.
  const shareImage = async () => {
    try {
      const blob = await cardBlob();
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: `${text} ${url}` }); window.minilytics?.('goal', 'share_image', { from: 'story' }); }
      else download();
    } catch { /* cancelled */ }
  };

  return (
    <div className="sh" onClick={onClose}>
      {toast && <div className="sh-toast" role="status">{toast}</div>}
      <div className="sh-box" role="dialog" aria-modal="true" aria-label="Share" onClick={(e) => e.stopPropagation()}>
        <div className="sh-head">
          <h3>Share</h3>
          <button className="sh-x" onClick={onClose} aria-label="Close" autoFocus>×</button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="vs-card" src={svgUrl} alt={`${s.user.login}'s ${s.year} share card`} width={1200} height={630} />
        <a
          className="sh-sponsor-strip"
          href={TRENDING_DEV_TOOLS_UTM('share_sheet')}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => window.minilytics?.('goal', 'sponsor_strip_click', { from: 'share_sheet' })}
        >
          <span className="st-sp-badge">SPONSOR</span>
          <span>Discover AI &amp; dev tools on <b>TrendingDevTools</b></span>
          <span aria-hidden="true">↗</span>
        </a>
        <div className="sh-themes" role="group" aria-label="Card design">
          {SHARE_THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={theme === t.id ? 'on' : ''}
              onClick={() => setTheme(t.id)}
              title={t.name}
              aria-label={t.name}
              aria-pressed={theme === t.id}
            >
              <i style={{ background: t.c }} />
            </button>
          ))}
        </div>
        <a className="sh-gh" href={ghProfile} target="_blank" rel="noopener noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatar(s)} alt="" width={28} height={28} />
          <span>@{s.user.login}</span>
          <small>github.com/{s.user.login} ↗</small>
        </a>
        <div className="vs-acts sh-acts">
          {onStory && <button type="button" className="vs-btn main" onClick={onStory}><span aria-hidden="true">◎</span>Instagram Story</button>}
          <button type="button" className={`vs-btn${onStory ? '' : ' main'}`} onClick={shareImage}><span aria-hidden="true">↗</span>Share image</button>
          <button type="button" className="vs-btn" onClick={download}><span aria-hidden="true">↓</span>Download PNG</button>
          {onVideo && <button type="button" className="vs-btn" onClick={() => { onClose(); onVideo(); }}><span aria-hidden="true">▶</span>Download video</button>}
          {onBattle && <button type="button" className="vs-btn" onClick={() => { onClose(); onBattle(); }}><span aria-hidden="true">⚔️</span>Year-End Dev Battle</button>}
          <button type="button" className="vs-btn" onClick={() => copy(`See my GitHub Wrapped ${s.year} on YearInDiff: ${url}`, 'Link copied')}><span aria-hidden="true">⧉</span>Copy link</button>
        </div>

        <p className="sh-label">Post your link</p>
        <div className="sh-grid">
          {links.map(([name, href]) => <a key={name} href={href} target="_blank" rel="noopener noreferrer">{name}</a>)}
        </div>
        <div className="sh-row">
          <button className="sh-main" onClick={() => copy(`See my GitHub Wrapped ${s.year} on YearInDiff: ${url}`, 'Link copied')}>Copy link</button>
          {canNative && <button className="sh-more" onClick={onMore} aria-label="More sharing options">More…</button>}
        </div>
        <p className="sh-hint">The link opens your Wrapped story.</p>

        <hr />
        <p className="sh-label">Embed on GitHub</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {origin && <img className="sh-card" src={card} alt={`${s.year} card preview`} />}
        <div className="sh-code">
          <code>{md}</code>
          <button onClick={() => copy(md, 'Markdown copied')}>Copy</button>
        </div>
        <p className="sh-hint">Paste it into your profile README. The picture stays up to date.</p>
      </div>
    </div>
  );
}

/* ---------- Studio ---------- */

export default function ShareStudio({ s, onBack, onReplay, onClose }) {
  const [style, setStyle] = useState(0);
  const [accent, setAccent] = useState(ACCENTS[0].c);
  const [heat, setHeat] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [portal, setPortal] = useState(null);
  useEffect(() => setPortal(document.getElementById('story')), []);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [video, setVideo] = useState(null); // recording progress 0..1, or null
  const videoStop = useRef(null);
  const [askVideo, setAskVideo] = useState(false); // the "with or without music?" panel
  const [compare, setCompare] = useState(null); // { mode, b }
  const [askFriend, setAskFriend] = useState(false);
  const [friend, setFriend] = useState('');
  const track = useRef(null);
  const cardRefs = useRef([]);
  // Leaderboard rank, shown on the cards ("#42 on gitwrapped.site/leaderboard").
  const [rank, setRank] = useState(null);
  useEffect(() => {
    let off = false;
    fetch(`/api/leaderboard?year=${s.year}&login=${encodeURIComponent(s.user.login)}`)
      .then((r) => r.json()).then((r) => { if (!off && r.me) setRank(r.me.rank); }).catch(() => {});
    return () => { off = true; };
  }, [s.year, s.user.login]);
  const sr = rank ? { ...s, rank } : s;

  const onScroll = () => {
    const el = track.current;
    const w = el.firstElementChild?.offsetWidth || el.clientWidth;
    setStyle(Math.max(0, Math.min(STYLES.length - 1, Math.round(el.scrollLeft / w))));
  };
  const goStyle = (i) => {
    const el = track.current.children[i];
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };

  const [canVideo, setCanVideo] = useState(false);
  useEffect(() => setCanVideo(!!videoSupport()), []);
  const flash = (t) => { setNote(t); setTimeout(() => setNote(''), 2500); };
  // Shares point at the indexable profile page, so every share is also a link Google can follow.
  const shareUrl = () => `${location.origin}/u/${s.user.login}${s.year === new Date().getFullYear() ? '' : `?y=${s.year}`}`;
  const fileName = `yearindiff-${s.user.login}-${s.year}-${STYLES[style].toLowerCase()}.png`;

  async function render() {
    const node = cardRefs.current[style];
    // Phones cap canvas size and often choke on font embedding or a cold first pass,
    // so step down through safer settings until one works.
    const tries = [
      { pixelRatio: 3 },
      { pixelRatio: 2 },
      { pixelRatio: 2, skipFonts: true },
      { pixelRatio: 1.5, skipFonts: true, cacheBust: false },
    ];
    let last;
    for (const opts of tries) {
      try {
        const url = await toPng(node, { cacheBust: true, ...opts });
        if (url && url.length > 2000) return url; // a blank/empty canvas yields a tiny data URL
      } catch (e) { last = e; }
    }
    throw last || new Error('render failed');
  }

  // Data URL -> Blob without fetch() (the site's CSP blocks fetching data: URLs).
  function toBlob(dataUrl) {
    const [head, b64] = dataUrl.split(',');
    const bin = atob(b64); const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return new Blob([buf], { type: head.match(/:(.*?);/)?.[1] || 'image/png' });
  }

  async function save() {
    setBusy(true);
    try {
      const blob = toBlob(await render());
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: fileName });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      flash('Image saved');
      window.minilytics?.('goal', 'download_card', { from: 'studio', style: STYLES[style] });
    } catch (e) {
      const why = e?.message || e?.type || String(e);
      flash(`Could not create the image (${why.slice(0, 60)}). Try again.`);
      window.minilytics?.('goal', 'save_error', { why: why.slice(0, 120), ua: navigator.userAgent.slice(0, 120) });
    }
    finally { setBusy(false); }
  }

  // Instagram/WhatsApp/Snapchat stories are 1080x1920 (9:16). Every card style has its own
  // shape, so the selected card is centred on a full story canvas, inside the safe zone
  // (top and bottom ~250px stay clear of the app's own UI), with a footer link.
  async function storyBlob() {
    const img = new Image();
    img.src = await render();
    await img.decode();
    const W = 1080, H = 1920;
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const g = c.getContext('2d');
    g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, H * 0.6);
    glow.addColorStop(0, `${accent}55`); glow.addColorStop(1, 'transparent');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    const k = Math.min(920 / img.width, 1340 / img.height);
    const w = img.width * k, h = img.height * k;
    const x = (W - w) / 2, y = (H - h) / 2 - 30;
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 60; g.shadowOffsetY = 24;
    g.drawImage(img, x, y, w, h); g.restore();
    g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = '700 40px system-ui, -apple-system, Segoe UI, sans-serif';
    g.fillText('See my year at', W / 2, y + h + 90);
    g.fillStyle = accent;
    g.font = '800 52px system-ui, -apple-system, Segoe UI, sans-serif';
    g.fillText(`gitwrapped.site/u/${s.user.login}`, W / 2, y + h + 150, W - 120);
    g.fillStyle = 'rgba(255,255,255,.7)';
    g.font = '700 36px system-ui, -apple-system, Segoe UI, sans-serif';
    g.fillText(hashtag(s.year), W / 2, y + h + 205);
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.font = '600 24px system-ui, -apple-system, Segoe UI, sans-serif';
    g.fillText('Sponsored by TrendingDevTools · trendingdevtools.online', W / 2, y + h + 252, W - 120);
    const b = await new Promise((r) => c.toBlob(r, 'image/png'));
    if (!b) throw new Error('story render failed');
    return b;
  }

  // Phones: hand the 9:16 image to the share sheet (pick Instagram → Story). Desktop: download it.
  async function shareStory() {
    setBusy(true);
    try {
      const blob = await storyBlob();
      const file = new File([blob], fileName.replace('.png', '-story.png'), { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        flash('Story image saved. Add it to your Instagram story from your photos.');
      }
      window.minilytics?.('goal', 'share_story', { style: STYLES[style] });
    } catch (e) {
      if (e?.name !== 'AbortError') flash('Could not create the story image. Try again.');
    } finally { setBusy(false); }
  }

  // The whole story as a 9:16 video with music, ending on the chosen card. Records in real time (~40s).
  // Video button: stop a recording in progress, otherwise ask with or without music first.
  const openVideo = () => { if (video !== null) videoStop.current?.abort(); else setAskVideo(true); };

  async function saveVideo(withMusic = true, short = false) {
    if (video !== null) { videoStop.current?.abort(); return; } // second tap cancels
    const ctrl = new AbortController();
    videoStop.current = ctrl;
    setVideo(0);
    try {
      const cardSrc = await render().catch(() => null);
      const { blob, ext } = await recordStoryVideo({ s: sr, cardSrc, accent, withMusic, short, signal: ctrl.signal, onProgress: (v) => setVideo(v) });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `yearindiff-${s.user.login}-${s.year}${short ? '-story' : ''}${withMusic ? '' : '-no-music'}.${ext}` });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      flash('Video saved. Post it as a Reel, Story or Short.');
      window.minilytics?.('goal', 'download_video', { ext });
    } catch (e) {
      if (e?.name !== 'AbortError') flash(e?.message || 'Could not record the video. Try again.');
    } finally { setVideo(null); videoStop.current = null; }
  }

  // Native share with the card image; used by the sheet's "More" button on phones.
  async function nativeShare() {
    setBusy(true);
    try {
      const blob = toBlob(await render());
      const file = new File([blob], fileName, { type: 'image/png' });
      const text = `My GitHub Wrapped ${s.year}. ${hashtag(s.year)} Get yours (unofficial) on YearInDiff: gitwrapped.site`;
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text, url: shareUrl() });
      else await navigator.share({ text, url: shareUrl() });
      window.minilytics?.('goal', 'share_image', { from: 'studio' });
    } catch (e) {
      if (e?.name !== 'AbortError') flash('Could not open sharing. Copy the link instead.');
    } finally { setBusy(false); }
  }

  async function load(login, year, mode) {
    setBusy(true);
    try {
      const data = await getStats(login, year, { featured: true }).catch((e) => {
        throw new Error(e.status === 404 ? `No GitHub user called "${login}".` : e.message);
      });
      setCompare({ mode, b: data });
      setAskFriend(false);
    } catch (e) { flash(e.message || 'GitHub did not respond. Try again.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="studio" style={{ '--acc': accent }}>
      <div className="st-top">
        <button onClick={onBack}>← Back</button>
        <span>Swipe for styles</span>
        <button className="st-x" onClick={onClose} aria-label="Close story">×</button>
      </div>

      <div className="st-track" ref={track} onScroll={onScroll} data-custom-heat={heat > 0 ? '1' : undefined} style={HEATS[heat].vars}>
        {STYLES.map((name, i) => {
          const Card = CARDS[name];
          return (
            <div className={`st-slide ${i === style ? 'on' : ''}`} key={name} onClick={() => i !== style && goStyle(i)}>
              <Fit><div className="st-card" ref={(el) => { cardRefs.current[i] = el; }}><Card s={sr} /><a className="st-sponsor-strip" href={TRENDING_DEV_TOOLS_UTM('wrapped_card')} target="_blank" rel="noopener noreferrer" onClick={(e) => { e.stopPropagation(); window.minilytics?.('goal', 'sponsor_strip_click', { style: STYLES[style] }); }}><span className="st-sp-badge">SPONSOR</span><span className="st-sp-text">TrendingDevTools · <b>trendingdevtools.online</b></span><span aria-hidden="true">↗</span></a></div></Fit>
            </div>
          );
        })}
      </div>

      <div className="st-pick">
  <div className="st-dots" role="tablist" aria-label="Card style">
        {STYLES.map((n, i) => <button key={n} role="tab" aria-selected={i === style} aria-label={n} className={i === style ? 'on' : ''} onClick={() => goStyle(i)} />)}
      </div>
        <span className="st-name">{STYLES[style]}</span>
      </div>
      <div className="st-colors">
        <div className="st-swatches" role="radiogroup" aria-label="Accent colour">
        {ACCENTS.map((a) => (
          <button key={a.c} role="radio" aria-checked={accent === a.c} aria-label={a.name} title={a.name}
            className={accent === a.c ? 'on' : ''} style={{ background: a.c }} onClick={() => setAccent(a.c)} />
        ))}
      </div>
      <div className="st-swatches heat" role="radiogroup" aria-label="Contribution grid colour">
        {HEATS.map((h, i) => (
          <button key={h.name} role="radio" aria-checked={heat === i} aria-label={h.name} title={h.name}
            className={heat === i ? 'on' : ''} style={{ background: h.swatch }} onClick={() => setHeat(i)} />
        ))}
      </div>
      </div>

      <div className="st-actions">
        <button className="st-share" onClick={() => setSheet(true)} disabled={busy}>Share</button>
        <button className="st-save" onClick={shareStory} disabled={busy}>Story</button>
        <button className="st-save" onClick={save} disabled={busy}>Save image</button>
        {canVideo && (
          <button className="st-save" onClick={openVideo} disabled={busy}>
            {video === null ? '▶ Video' : `Recording ${Math.round(video * 100)}% · Stop`}
          </button>
        )}
      </div>
      <button type="button" className="st-battle-cta" onClick={() => setAskFriend(true)} disabled={busy}>
        <span>⚔️ Year-End Dev Battle (Dec 17–31)</span>
        <b>Challenge a friend →</b>
      </button>
      <p className="st-note" role="status">{note}</p>

      <div className="st-links">
        <button onClick={onReplay}>↺ Replay</button>
        {s.year > 2015 && <button onClick={() => load(s.user.login, s.year - 1, 'year')} disabled={busy}>You vs {s.year - 1}</button>}
        <button onClick={() => setAskFriend(true)}>Vs a friend →</button>
        <a href="/leaderboard">🏆 {rank ? `#${rank} on the leaderboard` : 'Leaderboard'}</a>
      </div>

      {sheet && <ShareSheet s={sr} url={shareUrl()} onClose={() => setSheet(false)} onMore={nativeShare} onStory={shareStory} onVideo={canVideo ? openVideo : undefined} onBattle={() => setAskFriend(true)} flash={flash} />}

      {portal && createPortal(
        <div className="st-arrows">
          <button onClick={() => goStyle(style - 1)} disabled={style === 0} aria-label="Previous style">←</button>
          <button onClick={() => goStyle(style + 1)} disabled={style === STYLES.length - 1} aria-label="Next style">→</button>
        </div>, portal)}

      {askVideo && (
        <div className="st-friend st-vask" role="dialog" aria-label="Download video">
          <label>Download your story as a video</label>
          <div className="st-vopts">
            <button type="button" autoFocus onClick={() => { setAskVideo(false); saveVideo(true); }}>🎵 With music</button>
            <button type="button" onClick={() => { setAskVideo(false); saveVideo(false); }}>🔇 Without music</button>
            <button type="button" onClick={() => { setAskVideo(false); saveVideo(true, true); }}>📱 Short for Stories (~30s)</button>
          </div>
          <button type="button" className="st-cancel" onClick={() => setAskVideo(false)}>Cancel</button>
        </div>
      )}

      {askFriend && (
        <form className="st-friend" onSubmit={(e) => { e.preventDefault(); if (friend.trim()) load(friend.trim().replace(/^@/, ''), s.year, 'friend'); }}>
          <label htmlFor="friend">Compare with a friend</label>
          <div>
            <input id="friend" autoFocus value={friend} onChange={(e) => setFriend(e.target.value)} placeholder="their-username" autoComplete="off" spellCheck="false" />
            <button type="submit" disabled={busy}>{busy ? '…' : 'Compare'}</button>
          </div>
          <button type="button" className="st-cancel" onClick={() => setAskFriend(false)}>Cancel</button>
        </form>
      )}

      {compare && <Compare a={s} b={compare.b} mode={compare.mode} onClose={() => setCompare(null)} />}
    </div>
  );
}
