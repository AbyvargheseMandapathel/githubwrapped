'use client';
// The live wall, polled by one shared timer that pauses while the tab is hidden.
import { useEffect, useState } from 'react';

/* Wall: one shared poller for every subscriber. */
const wall = { data: null, subs: new Set(), timer: null, busy: false };
const WALL_MS = 20000;

const DUMMY_LOGINS = [
  'torvalds', 'gaearon', 'yyx990803', 'sindresorhus', 'antfu',
  'rauchg', 'leerob', 'rich-harris', 'karpathy', 'tj',
  'addyosmani', 'kentcdodds', 'wesbos', 'cassidoo', 'mitchellh',
  'kelseyhightower', 'mrdoob', 'paulirish', 'shanselman', 'gvanrossum',
];

function makeDummyWall() {
  const now = Date.now();
  const year = new Date().getFullYear();
  return {
    count: 14820,
    lastHour: 42,
    latest: DUMMY_LOGINS.map((login, i) => ({
      login,
      avatarUrl: `https://github.com/${login}.png`,
      year,
      at: now - (i + 1) * 95_000,
    })),
    unwrapping: [],
    totals: {
      contributions: 18420910,
      commits: 11204500,
      longestStreak: { days: 365, login: 'antfu' },
    },
  };
}

async function pollWall() {
  if (wall.busy || document.hidden) return;
  wall.busy = true;
  const isDev = process.env.NODE_ENV === 'development';
  const params = isDev ? new URLSearchParams(window.location.search) : null;
  try {
    if (isDev && params.get('dummy') === '1') {
      wall.data = makeDummyWall();
      wall.subs.forEach((f) => f(wall.data));
      return;
    }
    const url = isDev && params.get('live') === '1' ? 'https://gitwrapped.site/api/wall' : '/api/wall';
    // The browser revalidates with the ETag, so an unchanged wall costs a 304.
    const res = await fetch(url, { cache: 'no-cache' });
    if (res.ok) {
      const json = await res.json();
      wall.data = isDev && (!json?.latest || json.latest.length === 0) ? makeDummyWall() : json;
      wall.subs.forEach((f) => f(wall.data));
    } else if (isDev && !wall.data) {
      wall.data = makeDummyWall();
      wall.subs.forEach((f) => f(wall.data));
    }
  } catch {
    if (isDev && !wall.data) {
      wall.data = makeDummyWall();
      wall.subs.forEach((f) => f(wall.data));
    }
  } finally { wall.busy = false; }
}
const onVisible = () => { if (!document.hidden) pollWall(); };

export function refreshWall() { pollWall(); }

export function useWall() {
  const [data, setData] = useState(wall.data);
  useEffect(() => {
    wall.subs.add(setData);
    if (wall.subs.size === 1) {
      pollWall();
      wall.timer = setInterval(pollWall, WALL_MS);
      document.addEventListener('visibilitychange', onVisible);
    }
    return () => {
      wall.subs.delete(setData);
      if (!wall.subs.size) { clearInterval(wall.timer); document.removeEventListener('visibilitychange', onVisible); }
    };
  }, []);
  return data;
}
