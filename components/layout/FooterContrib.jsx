'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fmt } from '@/utils/format';
import { useWall } from '@/hooks/useWall';

const COLS = 52;
const ROWS = 7;
const MONTHS = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Deterministic organic contribution heatmap so SSR and client match with zero hydration mismatch.
function buildGrid() {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      // Taper off near the right edge like a current-year graph
      const tailFade = c > 43 ? (c - 43) * 0.09 : 0;
      const wave = Math.sin(c * 0.42 + r * 0.85) * 0.5 + Math.cos(c * 0.19 - r * 0.6) * 0.5;
      const hash = ((Math.sin(c * 127.1 + r * 311.7) * 43758.5453) % 1 + 1) % 1;
      const score = hash * 0.65 + (wave + 1) * 0.22 - tailFade;
      if (score > 0.82) grid[r][c] = 4;
      else if (score > 0.68) grid[r][c] = 3;
      else if (score > 0.52) grid[r][c] = 2;
      else if (score > 0.36) grid[r][c] = 1;
      else grid[r][c] = 0;
    }
  }
  return grid;
}

const BASE_GRID = buildGrid();

function spawnFood(snake) {
  const occupied = new Set(snake.map(([r, c]) => `${r},${c}`));
  for (let i = 0; i < 200; i++) {
    const r = Math.floor(Math.random() * ROWS);
    const c = Math.floor(Math.random() * COLS);
    if (!occupied.has(`${r},${c}`)) return [r, c];
  }
  return [3, 25];
}

export default function FooterContrib() {
  const wall = useWall();
  const [gameMode, setGameMode] = useState(false);
  const [score, setScore] = useState(0);
  const [snake, setSnake] = useState([[3, 12], [3, 11], [3, 10], [3, 9]]);
  const [food, setFood] = useState([3, 28]);
  const dirRef = useRef([0, 1]);
  const touchStartRef = useRef(null);

  const totalContribs = wall?.totals?.contributions > 0 ? wall.totals.contributions : 18420910;

  const resetGame = useCallback(() => {
    const initial = [[3, 12], [3, 11], [3, 10], [3, 9]];
    dirRef.current = [0, 1];
    setSnake(initial);
    setFood(spawnFood(initial));
    setScore(0);
  }, []);

  const toggleGame = () => {
    setGameMode((on) => {
      if (!on) resetGame();
      return !on;
    });
  };

  useEffect(() => {
    if (!gameMode) return;
    const onKey = (e) => {
      const [dr, dc] = dirRef.current;
      if ((e.key === 'ArrowUp' || e.key === 'w') && dr !== 1) { e.preventDefault(); dirRef.current = [-1, 0]; }
      else if ((e.key === 'ArrowDown' || e.key === 's') && dr !== -1) { e.preventDefault(); dirRef.current = [1, 0]; }
      else if ((e.key === 'ArrowLeft' || e.key === 'a') && dc !== 1) { e.preventDefault(); dirRef.current = [0, -1]; }
      else if ((e.key === 'ArrowRight' || e.key === 'd') && dc !== -1) { e.preventDefault(); dirRef.current = [0, 1]; }
    };
    window.addEventListener('keydown', onKey);
    const timer = setInterval(() => {
      setSnake((prev) => {
        const [hr, hc] = prev[0];
        const [dr, dc] = dirRef.current;
        const nr = (hr + dr + ROWS) % ROWS;
        const nc = (hc + dc + COLS) % COLS;
        const hitSelf = prev.some(([r, c]) => r === nr && c === nc);
        if (hitSelf) {
          const fresh = [[3, 12], [3, 11], [3, 10], [3, 9]];
          dirRef.current = [0, 1];
          setScore(0);
          setFood(spawnFood(fresh));
          return fresh;
        }
        const ate = nr === food[0] && nc === food[1];
        const next = [[nr, nc], ...(ate ? prev : prev.slice(0, -1))];
        if (ate) {
          setScore((s) => s + 1);
          setFood(spawnFood(next));
        }
        return next;
      });
    }, 130);
    return () => {
      window.removeEventListener('keydown', onKey);
      clearInterval(timer);
    };
  }, [gameMode, food]);

  const snakeMap = useMemo(() => {
    if (!gameMode) return null;
    const m = new Map();
    snake.forEach(([r, c], idx) => m.set(`${r},${c}`, idx === 0 ? 'head' : 'body'));
    return m;
  }, [gameMode, snake]);

  const onGridTap = (r, c) => {
    if (!gameMode) return;
    const [hr, hc] = snake[0];
    const [dr, dc] = dirRef.current;
    const dRow = r - hr;
    const dCol = c - hc;
    if (Math.abs(dRow) > Math.abs(dCol)) {
      if (dRow < 0 && dr !== 1) dirRef.current = [-1, 0];
      else if (dRow > 0 && dr !== -1) dirRef.current = [1, 0];
    } else {
      if (dCol < 0 && dc !== 1) dirRef.current = [0, -1];
      else if (dCol > 0 && dc !== -1) dirRef.current = [0, 1];
    }
  };

  const onTouchStart = (e) => {
    if (!gameMode || e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const onTouchEnd = (e) => {
    if (!gameMode || !touchStartRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.hypot(dx, dy) < 16) return;
    const [dr, dc] = dirRef.current;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0 && dc !== -1) dirRef.current = [0, 1];
      else if (dx < 0 && dc !== 1) dirRef.current = [0, -1];
    } else {
      if (dy > 0 && dr !== -1) dirRef.current = [1, 0];
      else if (dy < 0 && dr !== 1) dirRef.current = [-1, 0];
    }
  };

  return (
    <section className="fx-contrib" aria-label="Community contribution heatmap">
      <div className="fc-card">
        <div className="fc-scroll">
          <div className="fc-months" aria-hidden="true">
            {MONTHS.map((m, i) => (
              <span key={`${m}-${i}`}>{m}</span>
            ))}
          </div>
          <div
            className={`fc-grid ${gameMode ? 'is-game' : ''}`}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            role={gameMode ? 'application' : undefined}
            aria-label={gameMode ? 'Contribution snake game' : undefined}
          >
            {BASE_GRID.map((row, r) =>
              row.map((lvl, c) => {
                const key = `${r},${c}`;
                const sPart = snakeMap?.get(key);
                const isFood = gameMode && food[0] === r && food[1] === c;
                let cellLvl = lvl;
                if (gameMode) {
                  if (sPart === 'head') cellLvl = 4;
                  else if (sPart === 'body') cellLvl = 3;
                  else if (isFood) cellLvl = 'food';
                  else cellLvl = 0;
                }
                return (
                  <i
                    key={key}
                    className={`fc-cell l${cellLvl}`}
                    onClick={() => onGridTap(r, c)}
                  />
                );
              })
            )}
          </div>
        </div>

        <div className="fc-foot">
          <div className="fc-left">
            <div className="fc-legend">
              <span>Less</span>
              <i className="fc-cell l1" />
              <i className="fc-cell l2" />
              <i className="fc-cell l3" />
              <i className="fc-cell l4" />
              <span>More</span>
            </div>
            <span className="fc-sep" aria-hidden="true" />
            <label className="fc-game">
              <span>Game Mode</span>
              <button
                type="button"
                role="switch"
                aria-checked={gameMode}
                className={`fc-switch ${gameMode ? 'on' : ''}`}
                onClick={toggleGame}
              >
                <span />
              </button>
            </label>
            {gameMode && <span className="fc-score">Score: {score}</span>}
          </div>

          <p className="fc-stat">
            <b>Git Wrapped</b> tracked <span className="fc-num">{fmt(totalContribs)}</span> contributions on{' '}
            <a href="https://github.com/AbyvargheseMandapathel/githubwrapped" target="_blank" rel="noopener noreferrer">GitHub</a>
          </p>
        </div>
      </div>
    </section>
  );
}
