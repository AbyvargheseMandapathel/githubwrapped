// Records the story as a 1080x1920 video with the story music: every slide is drawn on a
// canvas from the stats (count-ups, growing bars), then the chosen share card closes it out.
// Runs in real time in the browser with MediaRecorder; nothing is uploaded.
import { TRACKS, createStoryMusic, savedBeat } from './storyMusic';
import { hashtag } from '@/lib/site';
import { computeScore } from '@/lib/score';

const W = 1080, H = 1920, FPS = 30;

const PAL = {
  ink: { bg: '#0A0A0A', fg: '#F5F5F2', dim: '#8A8A86', hi: '#39D353' },
  lime: { bg: '#39D353', fg: '#06210F', dim: '#0E4A22', hi: '#06210F' },
  paper: { bg: '#F2E8DA', fg: '#141210', dim: '#6B6257', hi: '#1F7A3A' },
  pink: { bg: '#FF9ECF', fg: '#2A0A1C', dim: '#7A2E58', hi: '#2A0A1C' },
  violet: { bg: '#C4B5FD', fg: '#160E36', dim: '#4B3C8C', hi: '#160E36' },
};

const fmt = (n) => Math.round(n).toLocaleString('en-US');
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (v) => 1 - (1 - clamp01(v)) ** 3;

/** Pick the best container the browser can record: MP4 where possible (plays everywhere), else WebM. */
export function videoSupport() {
  if (typeof window === 'undefined') return null;
  if (window.VideoEncoder && !window.MediaRecorder) return { type: 'video/mp4', ext: 'mp4' };
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
  const types = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const type = types.find((t) => MediaRecorder.isTypeSupported(t));
  return type ? { type, ext: type.startsWith('video/mp4') ? 'mp4' : 'webm' } : null;
}

function loadImage(src) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

function scenes(s) {
  const t = s.totals;
  const st = s.streaks.longest;
  const lang = s.topLanguages[0];
  const first = (s.user.name || s.user.login).split(' ')[0];
  const { total } = computeScore(s);

  const bars = (data, label, { base = 1500, hMax = 620, ly = 1680 } = {}) => ({ g, p, k, pal }) => {
    const max = Math.max(1, ...data.map((d) => d.count));
    const n = data.length, gap = 14, bw = (W - 160 - gap * (n - 1)) / n;
    data.forEach((d, i) => {
      const h = Math.max(8, (d.count / max) * hMax) * easeOut(k * 1.6 - i * 0.05);
      g.fillStyle = d.count === max ? pal.hi : pal.dim;
      g.globalAlpha = p * (d.count === max ? 1 : 0.45);
      g.fillRect(80 + i * (bw + gap), base - h, bw, h);
      g.globalAlpha = p;
      g.fillStyle = pal.fg; g.font = `600 ${n > 7 ? 26 : 32}px ${FONT}`; g.textAlign = 'center';
      g.fillText(d.name.slice(0, 3), 80 + i * (bw + gap) + bw / 2, base + 50);
    });
    g.textAlign = 'left';
    if (label) { g.fillStyle = pal.dim; g.font = `500 40px ${FONT}`; g.fillText(label, 80, ly); }
  };

  // Short cut: weekday and month charts share one slide.
  const rhythmPeak = ['violet', 'The rhythm', ({ g, pal, p, ...rest }) => {
    title(g, [`${s.bestWeekday}s`, `in ${s.bestMonth}`], 420, 110, pal, p);
    bars(s.byWeekday, `${Math.round(s.weekendShare * 100)}% of your work happened on weekends`, { base: 1040, hMax: 260, ly: 1170 })({ g, pal, p, ...rest });
    bars(s.byMonth, null, { base: 1560, hMax: 260 })({ g, pal, p, ...rest });
  }];

  const all = [
    ['ink', null, ({ g, p, avatar, pal }) => {
      if (avatar) {
        g.save(); g.translate(W / 2, 560); g.rotate(-0.05);
        g.fillStyle = '#F5F5F2'; g.fillRect(-210, -230, 420, 500);
        g.drawImage(avatar, -180, -200, 360, 360);
        g.fillStyle = '#111'; g.font = `600 34px ${FONT}`; g.textAlign = 'center'; g.fillText(`@${s.user.login}`, 0, 230);
        g.restore();
      }
      title(g, [`Hi ${first}.`, `Your ${s.year},`, 'wrapped.'], 1040, 120, pal, p, 1);
    }],
    ['lime', 'The total', ({ g, k, pal, p }) => {
      lead(g, 'This year you made', pal, p);
      mega(g, fmt(t.contributions * easeOut(k * 1.4)), pal, p);
      sub(g, 'contributions', pal, p);
    }],
    ['paper', 'The breakdown', ({ g, k, pal, p }) => {
      title(g, ['How you', 'showed up'], 420, 110, pal, p);
      const items = [['Commits', t.commits], ['Pull requests', t.pullRequests], ['Issues', t.issues], ['Reviews', t.reviews]];
      items.forEach(([label, n], i) => {
        const x = 80 + (i % 2) * 470, y = 640 + Math.floor(i / 2) * 420, a = easeOut(k * 2 - i * 0.15);
        g.globalAlpha = p * a;
        g.fillStyle = ['#39D353', '#FF9ECF', '#C4B5FD', '#FFB347'][i];
        round(g, x, y, 450, 380, 36); g.fill();
        g.fillStyle = '#111'; g.font = `900 110px ${HERO}`; g.fillText(fmt(n * easeOut(k * 1.5)), x + 36, y + 200);
        g.font = `600 40px ${FONT}`; g.fillText(label, x + 36, y + 320);
      });
      g.globalAlpha = p;
      if (s.linesAdded > 0) {
        g.fillStyle = pal.fg; g.font = `900 84px ${HERO}`;
        g.fillText(`+${fmt(s.linesAdded * easeOut(k * 1.4))} lines`, 80, 1560);
        g.fillStyle = pal.dim; g.font = `600 38px ${FONT}`;
        g.fillText(`added in ${s.prSampled === 100 ? '100+' : fmt(s.prSampled)} pull ${s.prSampled === 1 ? 'request' : 'requests'} · −${fmt(s.linesDeleted)} removed`, 80, 1630);
      }
    }],
    ['ink', 'The grid', ({ g, k, pal, p }) => {
      title(g, [`${s.activeDays} days`, 'in the green'], 420, 110, pal, p);
      const cal = s.calendar, max = Math.max(1, ...cal), cols = Math.ceil(cal.length / 7);
      const size = Math.min(17, (W - 160) / cols), lv = ['#1A1F1B', '#0E4429', '#006D32', '#26A641', '#39D353'];
      cal.forEach((c, i) => {
        const col = Math.floor(i / 7);
        if (col / cols > easeOut(k * 1.5)) return;
        g.fillStyle = lv[c ? Math.min(4, Math.ceil((c / max) * 4)) : 0];
        g.fillRect(80 + col * size, 760 + (i % 7) * size, size - 3, size - 3);
      });
      if (s.peakDay?.date) {
        g.fillStyle = pal.dim; g.font = `500 40px ${FONT}`; g.fillText('Biggest day', 80, 1080);
        g.fillStyle = pal.fg; g.font = `800 64px ${HERO}`;
        g.fillText(`${new Date(`${s.peakDay.date}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' })} · ${fmt(s.peakDay.count)}`, 80, 1160);
      }
    }],
    ['pink', 'The streak', ({ g, k, pal, p }) => {
      lead(g, 'Your longest run', pal, p);
      mega(g, `${fmt(st.length * easeOut(k * 1.4))}`, pal, p);
      sub(g, 'days in a row', pal, p);
    }],
    ['violet', 'The rhythm', ({ g, pal, p, ...rest }) => {
      title(g, [`${s.bestWeekday}s`, 'were your day'], 420, 110, pal, p);
      bars(s.byWeekday, `${Math.round(s.weekendShare * 100)}% of your work happened on weekends`)({ g, pal, p, ...rest });
    }],
    ['paper', 'The peak', ({ g, pal, p, ...rest }) => {
      title(g, ['You peaked in', s.bestMonth], 420, 110, pal, p);
      bars(s.byMonth)({ g, pal, p, ...rest });
    }],
    ['ink', 'The languages', ({ g, k, pal, p }) => {
      title(g, lang ? ['Mostly', lang.name] : ['No languages', 'yet'], 420, 110, pal, p);
      s.topLanguages.slice(0, 5).forEach((l, i) => {
        const y = 760 + i * 170, w = (W - 160) * (l.percent / 100) * easeOut(k * 1.6 - i * 0.1);
        g.fillStyle = '#1A1A1A'; round(g, 80, y, W - 160, 40, 20); g.fill();
        g.fillStyle = l.color || '#888'; round(g, 80, y, Math.max(40, w), 40, 20); g.fill();
        g.fillStyle = pal.fg; g.font = `700 44px ${FONT}`; g.fillText(l.name, 80, y - 22);
        g.textAlign = 'right'; g.fillText(`${l.percent}%`, W - 80, y - 22); g.textAlign = 'left';
      });
    }],
    ['lime', 'The repos', ({ g, k, pal, p }) => {
      title(g, ['Where you', 'spent the year'], 420, 110, pal, p);
      s.topRepos.slice(0, 5).forEach((r, i) => {
        g.globalAlpha = p * easeOut(k * 2.5 - i * 0.25);
        const y = 760 + i * 190;
        g.fillStyle = pal.fg; g.font = `900 80px ${HERO}`; g.fillText(String(i + 1), 80, y + 60);
        g.font = `800 52px ${FONT}`; g.fillText(clip(r.name.split('/')[1] || r.name, 18), 200, y + 30);
        g.fillStyle = pal.dim; g.font = `500 34px ${FONT}`; g.fillText(`★ ${fmt(r.stars)}`, 200, y + 85);
        g.textAlign = 'right'; g.fillStyle = pal.fg; g.font = `900 64px ${HERO}`; g.fillText(fmt(r.commits * easeOut(k * 1.6 - i * 0.1)), W - 80, y + 30);
        g.fillStyle = pal.dim; g.font = `600 32px ${FONT}`; g.fillText('commits', W - 80, y + 85); g.textAlign = 'left';
      });
      g.globalAlpha = p;
    }],
    ['ink', 'The verdict', ({ g, k, pal, p }) => {
      lead(g, 'Your developer archetype', pal, p);
      const a = easeOut(k * 2);
      g.save(); g.globalAlpha = p * a; g.translate(W / 2, 1000); g.rotate(-0.03 * a);
      g.fillStyle = '#39D353'; round(g, -440, -300, 880, 600, 40); g.fill();
      g.fillStyle = '#06210F'; g.textAlign = 'center';
      g.font = `600 34px ${FONT}`; g.fillText(`${s.year} · @${s.user.login}`, 0, -190);
      wrap(g, s.archetype.name, 0, -40, 780, 104, `900 96px ${HERO}`);
      g.font = `500 36px ${FONT}`; wrap(g, s.archetype.blurb, 0, 170, 760, 48, `500 36px ${FONT}`);
      g.restore(); g.textAlign = 'left';
    }],
    ['lime', 'The score', ({ g, k, pal, p }) => {
      lead(g, 'Your Git Wrapped score', pal, p);
      mega(g, fmt(total * easeOut(k * 1.4)), pal, p, '/100');
    }],
  ];
  return { all, rhythmPeak };
}

// Fonts: reuse the page's fonts when they are loaded, fall back to system ones.
let FONT = 'system-ui, -apple-system, Segoe UI, sans-serif';
let HERO = FONT;

function round(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function clip(str, n) { return str.length > n ? `${str.slice(0, n - 1)}…` : str; }
function lead(g, text, pal, p) { g.globalAlpha = p; g.fillStyle = pal.fg; g.font = `600 56px ${FONT}`; g.fillText(text, 80, 620); }
function sub(g, text, pal, p) { g.globalAlpha = p; g.fillStyle = pal.fg; g.font = `700 72px ${FONT}`; g.fillText(text, 80, 1240); }
function mega(g, text, pal, p, unit) {
  g.globalAlpha = p; g.fillStyle = pal.fg;
  const size = text.length <= 3 ? 340 : text.length <= 5 ? 280 : text.length <= 7 ? 220 : 180;
  g.font = `900 ${size}px ${HERO}`; g.fillText(text, 70, 1040);
  if (unit) { const w = g.measureText(text).width; g.font = `800 100px ${HERO}`; g.fillText(unit, 90 + w, 1040); }
}
function title(g, lines, y, size, pal, p, hiLine = -1) {
  g.globalAlpha = p; g.font = `900 ${size}px ${HERO}`;
  lines.forEach((l, i) => { g.fillStyle = i === hiLine ? pal.hi : pal.fg; g.fillText(l, 80, y + i * size * 1.05); });
}
function wrap(g, text, x, y, maxW, lh, font) {
  g.font = font;
  const words = String(text).split(' '); const lines = [''];
  words.forEach((w) => { const t = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${w}` : w; if (g.measureText(t).width > maxW && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; });
  lines.slice(0, 3).forEach((l, i) => g.fillText(l, x, y + i * lh));
}

/**
 * Record the story. `cardSrc` is the chosen share card as an image URL (data: or same-origin).
 * Resolves to { blob, ext }. `onProgress(0..1)` reports recording progress.
 */
const VIDEO_CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.640033', 'avc1.42003e']; // H.264 High / Main 4.0, High 5.1, Baseline
const SR = 48000, CH = 2;

// Timers are throttled to ~1/s in a minimised or background tab, which made recording crawl or hang.
// A MessageChannel hop is not throttled, so encoding keeps its pace while the window is minimised.
const hop = (() => {
  if (typeof MessageChannel === 'undefined') return () => new Promise((r) => setTimeout(r, 0));
  const ch = new MessageChannel(); const q = [];
  ch.port1.onmessage = () => q.shift()?.();
  return () => new Promise((r) => { q.push(r); ch.port2.postMessage(0); });
})();
const withTimeout = (p, ms, msg) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(msg)), ms))]);
const AUDIO = { codec: 'mp4a.40.2', numberOfChannels: CH, sampleRate: SR, bitrate: 160_000 };

/** A frame-by-frame MP4 encoder if this browser has WebCodecs (and AAC when music is wanted), else null. */
async function offlineEncoder(withMusic) {
  if (!window.VideoEncoder || !window.VideoFrame) return null;
  let codec = null;
  for (const c of VIDEO_CODECS) {
    const ok = await VideoEncoder.isConfigSupported({ codec: c, width: W, height: H, bitrate: 10_000_000, framerate: FPS }).catch(() => null);
    if (ok?.supported) { codec = c; break; }
  }
  if (!codec) return null;
  if (withMusic) {
    if (!window.AudioEncoder || !window.OfflineAudioContext) return null;
    const ok = await AudioEncoder.isConfigSupported(AUDIO).catch(() => null);
    if (!ok?.supported) return null;
  }
  return async ({ draw, canvas, total, beatName, onProgress, signal }) => {
    const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');

    onProgress?.(0.01);
    // 1. The music, rendered offline into a buffer exactly as long as the video.
    let audio = null;
    if (withMusic) {
      const actx = new OfflineAudioContext(CH, Math.ceil(total * SR), SR);
      createStoryMusic(beatName, actx).renderAll(total);
      audio = await actx.startRendering();
      onProgress?.(0.06);
    }

    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target, fastStart: 'in-memory', firstTimestampBehavior: 'offset',
      video: { codec: 'avc', width: W, height: H, frameRate: FPS },
      ...(audio ? { audio: { codec: 'aac', numberOfChannels: CH, sampleRate: SR } } : {}),
    });
    let failed = null;
    const venc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => { failed = e; } });
    venc.configure({ codec, width: W, height: H, bitrate: 10_000_000, framerate: FPS, latencyMode: 'quality' });

    if (audio) {
      const aenc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: (e) => { failed = e; } });
      aenc.configure(AUDIO);
      const len = audio.length, N = 1024;
      for (let i = 0; i < len; i += N) {
        const n = Math.min(N, len - i), data = new Float32Array(n * CH);
        for (let c = 0; c < CH; c++) data.set(audio.getChannelData(c).subarray(i, i + n), c * n);
        const ad = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: n, numberOfChannels: CH, timestamp: Math.round((i / SR) * 1e6), data });
        aenc.encode(ad); ad.close();
      }
      await withTimeout(aenc.flush(), 60000, 'Audio encoding stalled. Try again or record without music.'); aenc.close();
      onProgress?.(0.1);
    }

    // 2. Every frame drawn at its exact time and encoded: steady 30 fps whatever the device speed.
    const frames = Math.round(total * FPS), dur = Math.round(1e6 / FPS);
    let lastReport = 0;
    for (let f = 0; f < frames; f++) {
      if (signal?.aborted) { venc.close(); throw new DOMException('Cancelled', 'AbortError'); }
      if (failed) throw failed;
      draw(f / FPS);
      const vf = new VideoFrame(canvas, { timestamp: f * dur, duration: dur });
      venc.encode(vf, { keyFrame: f % (FPS * 2) === 0 });
      vf.close();
      // Let the encoder catch up and keep the page responsive.
      while (venc.encodeQueueSize > 4) {
        if (failed) throw failed;
        await hop();
      }
      if (f % 6 === 0) await hop();
      if (f - lastReport >= 8) { lastReport = f; onProgress?.(0.1 + 0.88 * (f / frames)); }
    }
    onProgress?.(0.98);
    await withTimeout(venc.flush(), 60000, 'Video encoding stalled. Try again.'); venc.close();
    if (failed) throw failed;
    muxer.finalize();
    onProgress?.(1);
    return { blob: new Blob([target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
  };
}

export async function recordStoryVideo({ s, cardSrc, accent = '#39D353', beat, withMusic = true, short = false, onProgress, signal }) {
  const support = videoSupport();
  if (!support) throw new Error('This browser cannot record video. Try Chrome, Edge or Safari.');

  const css = getComputedStyle(document.documentElement);
  const body = getComputedStyle(document.body).fontFamily;
  if (body) FONT = body;
  const hero = css.getPropertyValue('--font-hero').trim();
  HERO = hero ? `${hero}, ${FONT}` : FONT;
  await document.fonts?.ready;

  const av = s.user.avatarUrl ? `/api/avatar?src=${encodeURIComponent(s.user.avatarUrl)}` : null;
  const [avatar, card] = await Promise.all([av ? loadImage(av) : null, cardSrc ? loadImage(cardSrc) : null]);

  const SC = 1; // always full 1080x1920
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(W * SC), height: Math.round(H * SC) });
  const g = canvas.getContext('2d', { alpha: false });
  // Offscreen layer drawn once, reused every frame (same coordinate system as the main canvas).
  const layer = (w, h, paint) => {
    const c = Object.assign(document.createElement('canvas'), { width: Math.ceil(w * SC), height: Math.ceil(h * SC) });
    const x = c.getContext('2d'); x.scale(SC, SC); paint(x); return c;
  };
  // Short (Instagram Story) cut: drop the two chart slides and the closing card, one bar per slide.
  const { all, rhythmPeak } = scenes(s);
  const list = short
    ? all.filter((x) => x[1] !== 'The peak' && x[1] !== 'The verdict').map((x) => (x[1] === 'The rhythm' ? rhythmPeak : x))
    : all;
  const beatName = beat || savedBeat();
  // Cut on the beat: each slide lasts a whole number of bars (about 3-4 s), the end card 2-3 bars.
  const beatSec = 60 / (TRACKS[beatName]?.bpm || 120);
  const shortBeats = Math.max(4, Math.min(Math.round(3 / beatSec), Math.floor((30 - beatSec * 4) / list.length / beatSec)));
  const SCENE = short ? beatSec * shortBeats : beatSec * 4 * ( Math.max(1, Math.round(3.6 / (beatSec * 4))));
  const END = short ? beatSec * 4 : beatSec * 4 * Math.max(2, Math.round(5 / (beatSec * 4)));
  const total = list.length * SCENE + END;
  const WIPE = Math.min(0.32, beatSec * 0.75); // colour wipe between slides


  // Skewed band that sweeps across the screen: amt 0 -> 1 covers, `out` uncovers to the right.
  const band = (amt, color, out) => {
    const sk = 420, x0 = out ? -sk + (W + 2 * sk) * amt : -sk, x1 = out ? W + sk : -sk + (W + 2 * sk) * amt;
    g.fillStyle = color; g.beginPath();
    g.moveTo(x0, 0); g.lineTo(x1 + sk, 0); g.lineTo(x1, H); g.lineTo(x0 - sk, H); g.closePath(); g.fill();
  };
  // Pre-drawn layers: the big outlined number per slide, the end-card glow and card.
  const numbers = {};
  const numberLayer = (label, fg) => (numbers[label + fg] ??= layer(1300, 700, (x) => {
    x.strokeStyle = fg; x.lineWidth = 5; x.font = `900 760px ${HERO}`; x.textAlign = 'right'; x.strokeText(label, 1300, 640);
  }));
  const glowLayer = layer(W, H, (x) => {
    const gr = x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, H * 0.6);
    gr.addColorStop(0, `${accent}66`); gr.addColorStop(1, 'transparent');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
  });
  const cardSc = card ? Math.min(900 / card.width, 1260 / card.height) : 1;
  const cardW = card ? card.width * cardSc : 0, cardH = card ? card.height * cardSc : 0;
  const cardLayer = card && !short && layer(cardW + 160, cardH + 200, (x) => {
    x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 60; x.shadowOffsetY = 24;
    x.drawImage(card, 80, 70, cardW, cardH);
  });

  const backdrop = (pal, time, label, pulse) => {
    g.fillStyle = pal.bg; g.fillRect(0, 0, W, H);
    // giant outlined slide number drifting behind the content
    if (label) {
      g.globalAlpha = 0.1;
      g.drawImage(numberLayer(label, pal.fg), W + 60 - 1300 - (time % SCENE) * 40, H - 260 - 640, 1300, 700);
    }
    g.globalAlpha = 1;
  };
  const nextBg = (i) => (i + 1 < list.length ? PAL[list[i + 1][0]].bg : '#0A0A0A');

  const draw = (time) => {
    const i = Math.min(Math.floor(time / SCENE), list.length);
    const pulse = Math.exp(-((time / beatSec) % 1) * 7); // 1 on every beat, decays fast
    const local = i < list.length ? time - i * SCENE : time - list.length * SCENE;
    const slam = clamp01(local / 0.38); // text slam-in after each cut
    const back = (v) => 1 + 2.4 * (v - 1) ** 3 + 1.4 * (v - 1) ** 2; // ease-out-back overshoot
    const shake = (1 - slam) * 16;
    g.setTransform(SC, 0, 0, SC, 0, 0);
    g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'alphabetic';

    const camera = (fn) => {
      const z = (1 + 0.3 * (1 - back(slam))) * (1 + 0.022 * pulse);
      g.save();
      g.translate(W / 2 + Math.sin(time * 95) * shake, H / 2 + Math.cos(time * 80) * shake);
      g.scale(z, z); g.rotate(-0.035 * (1 - easeOut(slam)));
      g.translate(-W / 2, -H / 2);
      fn(); g.restore();
    };

    if (i < list.length) {
      const [palName, eyebrow, fn] = list[i];
      const pal = PAL[palName];
      const k = local / SCENE;
      backdrop(pal, time, i ? String(i).padStart(2, '0') : '', pulse);
      list.forEach((_, j) => {
        g.fillStyle = palName === 'ink' ? 'rgba(255,255,255,.25)' : 'rgba(0,0,0,.18)';
        const bw = (W - 160 - 6 * (list.length - 1)) / list.length, x = 80 + j * (bw + 6);
        g.fillRect(x, 90, bw, 8);
        g.fillStyle = palName === 'ink' ? '#F5F5F2' : '#111';
        g.fillRect(x, 90, bw * (j < i ? 1 : j === i ? k : 0), 8);
      });
      camera(() => {
        const p = clamp01(slam * 2);
        if (eyebrow) { g.globalAlpha = p; g.fillStyle = pal.dim; g.font = `800 38px ${FONT}`; g.fillText(`${String(i).padStart(2, '0')}  ${eyebrow.toUpperCase()}`, 80, 300); }
        fn({ g, k, p, pal, avatar });
      });
      g.globalAlpha = 1; g.fillStyle = pal.dim; g.font = `600 34px ${FONT}`;
      g.fillText(`gitwrapped.site · ${hashtag(s.year)}`, 80, H - 110);
      // outgoing wipe: accent band, then the next slide's colour
      const out = (SCENE - local) < WIPE ? 1 - (SCENE - local) / WIPE : 0;
      if (out > 0) { band(easeOut(out * 1.25), accent); band(easeOut(out), nextBg(i)); }
    } else {
      const k = local / END;
      g.fillStyle = '#0A0A0A'; g.fillRect(0, 0, W, H);
      const gz = 1 + 0.12 * pulse;
      g.drawImage(glowLayer, W / 2 - (W * gz) / 2, H / 2 - (H * gz) / 2, W * gz, H * gz);
      camera(() => {
        if (cardLayer) g.drawImage(cardLayer, (W - cardW) / 2 - 80, (H - cardH) / 2 - 90 - 70, cardW + 160, cardH + 200);
        g.globalAlpha = clamp01(k * 4 - 0.4); g.textAlign = 'center';
        if (short) { // image-free closing line
          g.globalAlpha = clamp01(k * 4); g.fillStyle = '#fff'; g.font = `800 76px ${HERO}`; g.fillText('Get yours wrapped at', W / 2, H / 2 - 40);
          g.fillStyle = accent; g.font = `900 ${112 + 8 * pulse}px ${HERO}`; g.fillText('gitwrapped.site', W / 2, H / 2 + 100);
          g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `700 44px ${FONT}`; g.fillText(hashtag(s.year), W / 2, H / 2 + 200);
          return;
        }
        g.fillStyle = '#fff'; g.font = `700 44px ${FONT}`; g.fillText('Get yours at', W / 2, H - 260);
        g.fillStyle = accent; g.font = `900 ${64 + 6 * pulse}px ${HERO}`; g.fillText('gitwrapped.site', W / 2, H - 185);
        g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `700 40px ${FONT}`; g.fillText(hashtag(s.year), W / 2, H - 120);
      });
    }
    // incoming wipe uncovers the new slide, plus a white flash on the cut
    if (local < WIPE && time > WIPE) {
      const bg = i < list.length ? PAL[list[i][0]].bg : '#0A0A0A';
      band(easeOut(local / WIPE), bg, true);
    }
    if (local < 0.12 && time > 0.12) { g.globalAlpha = 0.5 * (1 - local / 0.12); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  };

  // Best path: build the video frame by frame with WebCodecs, so no frame is ever dropped
  // and the music is rendered into the file in sync. Falls back to real-time recording.
  const offline = await offlineEncoder(withMusic);
  if (offline) return offline({ draw, canvas, total, beatName, onProgress, signal });

  const music = withMusic ? createStoryMusic(beatName, undefined, { silent: true }) : null; // into the file only, not the speakers
  const videoTrack = canvas.captureStream(0).getVideoTracks()[0]; // we push each frame ourselves
  const tracks = [videoTrack];
  if (music) tracks.push(...music.stream().getAudioTracks());
  const rec = new MediaRecorder(new MediaStream(tracks), { mimeType: support.type, videoBitsPerSecond: 10_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((ok) => { rec.onstop = ok; });
  draw(0); videoTrack.requestFrame?.();
  music?.play();
  rec.start(1000);
  const t0 = performance.now();
  await new Promise((finish, fail) => {
    const tick = () => {
      if (signal?.aborted) { fail(new DOMException('Cancelled', 'AbortError')); return; }
      const time = (performance.now() - t0) / 1000;
      if (time >= total) { finish(); return; }
      // Steady 30 fps: skip display refreshes in between, then hand the frame to the recorder.
      if (time - lastFrame >= 1 / FPS - 0.002) {
        lastFrame = time;
        draw(time);
        videoTrack.requestFrame?.();
        if (time - lastReport > 0.25) { lastReport = time; onProgress?.(time / total); } // few React updates
      }
      requestAnimationFrame(tick);
    };
    let lastFrame = -1, lastReport = -1;
    requestAnimationFrame(tick);
  }).finally(() => {
    if (rec.state !== 'inactive') rec.stop();
    music?.close();
  });
  await done;
  return { blob: new Blob(chunks, { type: support.type.split(';')[0] }), ext: support.ext };
}
