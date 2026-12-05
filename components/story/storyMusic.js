// Background music for the story: original loops synthesized live with the Web Audio API.
// No audio file, no licence, nothing to fetch (fits the CSP). Each track is a small preset:
// a tempo, a chord loop and a `step` function that plays one eighth note (16 per bar pair).

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export const TRACKS = {
  // Punchy DJ / festival style: 128 BPM, pumping sidechain, offbeat bass, claps, lead riff,
  // and a noise riser into every second chord. Am – F – C – G
  dj: {
    name: 'DJ Drop',
    bpm: 128,
    chords: [[45, [69, 72, 76]], [41, [69, 72, 77]], [48, [67, 72, 76]], [43, [67, 71, 74]]],
    step(s, t, { tone, kick, clap, hat, riser, duck, STEP }, [bass, notes], bar) {
      const RIFF = [0, 2, 1, 2, 0, 2, 1, 0];
      if (s % 2 === 0) { kick(t, 0.7); duck(t); }
      if (s % 2 === 1) { tone(hz(bass - 12), t, STEP * 0.8, 'sawtooth', 0.12); hat(t, 0.06, 0.09); }
      if (s % 8 === 4) clap(t, 0.2);
      if (s === 0) notes.forEach((n) => tone(hz(n - 12), t, STEP * 16, 'sawtooth', 0.02, 0.05));
      tone(hz(notes[RIFF[s % 8]]), t, STEP * 0.7, 'square', 0.03, 0.003);
      if (bar % 2 === 1 && s === 8) riser(t, STEP * 8);
    },
  },
  // The original: mellow lo-fi, Cmaj7 – G6 – Am7 – Fmaj7
  lofi: {
    name: 'Lo-fi',
    bpm: 96,
    chords: [[48, [60, 64, 67, 71]], [43, [59, 62, 67, 64]], [45, [60, 64, 67, 69]], [41, [60, 65, 69, 64]]],
    step(s, t, { tone, kick, hat, STEP }, [bass, notes]) {
      const ARP = [0, 1, 2, 3, 2, 1, 3, 2];
      if (s === 0) notes.forEach((n) => tone(hz(n), t, STEP * 16, 'triangle', 0.035, 0.4));
      if (s % 4 === 0) { tone(hz(bass), t, STEP * 3, 'sine', 0.22); kick(t); }
      tone(hz(notes[ARP[s % 8]] + 12), t, STEP * 1.5, 'square', 0.018);
      hat(t, s % 2 ? 0.04 : 0.02);
    },
  },
  // Driving synthwave: Am – F – C – G, pulsing saw bass, gated snare on 2 and 4
  synthwave: {
    name: 'Synthwave',
    bpm: 112,
    chords: [[45, [57, 60, 64]], [41, [57, 60, 65]], [48, [55, 60, 64]], [43, [55, 59, 62]]],
    step(s, t, { tone, kick, snare, hat, STEP }, [bass, notes]) {
      if (s === 0) notes.forEach((n) => tone(hz(n + 12), t, STEP * 16, 'sawtooth', 0.018, 0.6));
      tone(hz(bass - 12 + (s % 2 ? 12 : 0)), t, STEP * 0.9, 'sawtooth', 0.09);
      if (s % 4 === 0) kick(t);
      if (s % 8 === 4) snare(t, 0.22);
      if (s % 2) hat(t, 0.035);
      if (s % 16 === 14 || s % 16 === 6) tone(hz(notes[2] + 24), t, STEP * 2, 'triangle', 0.05);
    },
  },
  // Bouncy house: four on the floor, off-beat open hats, piano-ish stabs. Dm7 – G7 – Cmaj7 – Am7
  house: {
    name: 'House',
    bpm: 122,
    chords: [[50, [62, 65, 69, 72]], [43, [59, 62, 65, 69]], [48, [60, 64, 67, 71]], [45, [60, 64, 67, 69]]],
    step(s, t, { tone, kick, clap, hat, STEP }, [bass, notes]) {
      if (s % 4 === 0) kick(t);
      if (s % 4 === 2) { hat(t, 0.07, 0.12); tone(hz(bass), t, STEP * 1.2, 'square', 0.07); }
      if (s % 8 === 4) clap(t, 0.16);
      if ([3, 6, 11].includes(s % 16)) notes.forEach((n) => tone(hz(n), t, STEP * 1.1, 'triangle', 0.045, 0.005));
    },
  },
  // Laid-back hip-hop: half-time, booming 808, swung hats. Fm9 – Ebmaj7 – Dbmaj7 – C7
  hiphop: {
    name: 'Hip-hop',
    bpm: 86,
    chords: [[41, [56, 60, 63, 67]], [39, [55, 58, 62, 63]], [37, [53, 56, 60, 61]], [36, [52, 55, 58, 64]]],
    step(s, t, { tone, boom, snare, hat, STEP }, [bass, notes]) {
      if (s === 0) notes.forEach((n) => tone(hz(n), t, STEP * 16, 'sine', 0.05, 0.05));
      if (s % 16 === 0 || s % 16 === 10) boom(hz(bass - 12), t, STEP * 5);
      if (s % 8 === 4) snare(t, 0.25);
      hat(t + (s % 2 ? STEP * 0.18 : 0), s % 2 ? 0.025 : 0.045); // swing
      if (s % 16 === 14) hat(t + STEP / 2, 0.03);
    },
  },
};

const BEAT_KEY = 'story-beat';
/** The beat this visitor picked last time (saved on this device). */
export function savedBeat() {
  try { const b = localStorage.getItem(BEAT_KEY); return TRACKS[b] ? b : 'dj'; } catch { return 'dj'; }
}
export function saveBeat(name) { try { localStorage.setItem(BEAT_KEY, name); } catch { /* private mode */ } }
export const BEATS = Object.keys(TRACKS);

// `silent`: don't play through the speakers (used when the music only goes into a recording).
export function createStoryMusic(trackName = 'lofi', ctxIn, { silent = false } = {}) {
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!ctxIn && !AC) return null;
  const track = TRACKS[trackName] || TRACKS.lofi;
  const ctx = ctxIn || new AC();
  const STEP = 60 / track.bpm / 2; // eighth notes
  const master = ctx.createGain();
  master.gain.value = 0;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 2400;
  // `pump` sits between the synths and the master, so `duck` can make them breathe with the kick.
  const pump = ctx.createGain();
  lp.connect(pump); pump.connect(master);
  if (!silent) master.connect(ctx.destination);

  // short noise buffer for hats, snares and claps
  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  const tone = (freq, t, dur, type, vol, attack = 0.01) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(lp);
    o.start(t); o.stop(t + dur + 0.05);
  };
  const kick = (t, vol = 0.5) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.35);
  };
  // 808: a long, pitched sine with a little drop
  const boom = (freq, t, dur) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(freq * 2.2, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.06);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  };
  const burst = (t, vol, len, type, freq) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + len + 0.02);
  };
  const hat = (t, vol, len = 0.05) => burst(t, vol, len, 'highpass', 7000);
  const snare = (t, vol) => { burst(t, vol, 0.18, 'bandpass', 1800); tone(190, t, 0.08, 'triangle', vol * 0.5); };
  const clap = (t, vol) => [0, 0.012, 0.024].forEach((o) => burst(t + o, vol, 0.12, 'bandpass', 1200));
  const duck = (t) => {
    pump.gain.cancelScheduledValues(t);
    pump.gain.setValueAtTime(0.25, t);
    pump.gain.linearRampToValueAtTime(1, t + STEP * 0.9);
  };
  // White-noise sweep up into the next section
  const riser = (t, dur) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(9000, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur);
  };
  const kit = { tone, kick, boom, hat, snare, clap, duck, riser, STEP };

  let step = 0, next = 0, timer = null;
  const schedule = (until = ctx.currentTime + 0.2) => {
    while (next < until) {
      const chord = track.chords[Math.floor(step / 16) % track.chords.length];
      track.step(step % 16, next, kit, chord, Math.floor(step / 16));
      step++; next += STEP;
    }
  };

  const fade = (v, sec) => {
    const n = ctx.currentTime;
    master.gain.cancelScheduledValues(n);
    master.gain.setValueAtTime(master.gain.value, n);
    master.gain.linearRampToValueAtTime(v, n + sec);
  };

  return {
    play() {
      if (ctx.state !== 'closed') ctx.resume?.().catch(() => {});
      if (!timer) { next = ctx.currentTime + 0.05; timer = setInterval(schedule, 50); schedule(); }
      fade(0.6, 0.8);
    },
    pause() {
      fade(0, 0.3);
      setTimeout(() => { if (master.gain.value < 0.01) { clearInterval(timer); timer = null; if (ctx.state !== 'closed') ctx.suspend().catch(() => {}); } }, 400);
    },
    close() { clearInterval(timer); timer = null; if (ctx.state !== 'closed') ctx.close?.().catch(() => {}); },
    /** An audio track of the music, for recording it into a video. */
    stream() {
      const dest = ctx.createMediaStreamDestination();
      master.connect(dest);
      return dest.stream;
    },
    /** Schedule `sec` seconds at once (for offline rendering into a file). */
    renderAll(sec) { master.gain.value = 0.6; next = 0; schedule(sec); },
  };
}
