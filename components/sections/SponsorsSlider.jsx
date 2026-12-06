'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const DEMO_COMPANIES = [
  {
    name: 'KiteOps',
    color: '#39D353',
    svg: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2 21 12l-9 10L3 12 12 2Zm0 4.2L6.8 12 12 17.8 17.2 12 12 6.2Z" /></svg>,
  },
  {
    name: 'VortexDB',
    color: '#60A5FA',
    svg: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="9" opacity=".25" /><path d="M12 5a7 7 0 1 1-6.9 8h3.1A4 4 0 1 0 12 8V5Z" /></svg>,
  },
  {
    name: 'PixelForge',
    color: '#F472B6',
    svg: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 3.5L16.5 13 20 16.5 16.5 20 13 16.5Z" /></svg>,
  },
  {
    name: 'LoomaAI',
    color: '#A78BFA',
    svg: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3 15 9l6 3-6 3-3 6-3-6-6-3 6-3 3-6Z" /></svg>,
  },
  {
    name: 'StackPulse',
    color: '#34D399',
    svg: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 13h4l2.5-6 4 10 2.5-4H21v2h-3.8l-3.7 5.8L9.5 11 7.8 15H3v-2Z" /></svg>,
  },
  {
    name: 'CrateRun',
    color: '#FBBF24',
    svg: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7L12 2.5Zm0 2.3L6 8l6 3.2L18 8l-6-3.2Z" /></svg>,
  },
  {
    name: 'DriftKit',
    color: '#38BDF8',
    svg: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 7h11a5 5 0 0 1 0 10H4V7Zm3 3v4h8a2 2 0 1 0 0-4H7Z" /></svg>,
  },
  {
    name: 'NovaLint',
    color: '#FB7185',
    svg: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 12.5 9.5 17 19 7.5l1.4 1.4-10.9 10.9L3.6 13.9 5 12.5Z" /></svg>,
  },
];

export default function SponsorsSlider({ sponsors, open, ask }) {
  const [pos, setPos] = useState(50);
  const [dragging, setDragging] = useState(false);
  const boxRef = useRef(null);
  const dragRef = useRef({ active: false, moved: false, startX: 0 });

  const updatePos = useCallback((clientX) => {
    const rect = boxRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.min(97, Math.max(3, Number(pct.toFixed(1)))));
  }, []);

  useEffect(() => {
    const onMove = (e) => {
      if (!dragRef.current.active) return;
      if (Math.abs(e.clientX - dragRef.current.startX) > 4) {
        dragRef.current.moved = true;
      }
      if (dragRef.current.moved) updatePos(e.clientX);
    };
    const onUp = () => {
      if (!dragRef.current.active) return;
      dragRef.current.active = false;
      setDragging(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [updatePos]);

  const renderRealGrid = () => (
    <div className="sp-grid">
      {sponsors.map((s) => (
        <a key={s.n} className="sp-cell" href={s.url} target="_blank" rel="noopener noreferrer sponsored" title={s.name} draggable={false}>
          {s.logo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={s.logo} alt={s.name} draggable={false} />
            : <span className="sp-word">{s.name}</span>}
        </a>
      ))}
      {Array.from({ length: open }, (_, i) => (
        <a key={`o${i}`} className="sp-cell sp-open" href={ask} draggable={false}><span>+</span>Your logo</a>
      ))}
    </div>
  );

  if (open <= 0) return renderRealGrid();

  const startDrag = (clientX, immediate = false) => {
    dragRef.current = { active: true, moved: immediate, startX: clientX };
    setDragging(true);
    if (immediate) updatePos(clientX);
  };

  const onClickCapture = (e) => {
    if (dragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dragRef.current.moved = false;
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); setPos((p) => Math.max(3, p - 6)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setPos((p) => Math.min(97, p + 6)); }
  };

  return (
    <div
      ref={boxRef}
      className={`sp-compare ${dragging ? 'is-dragging' : ''}`}
      onPointerDown={(e) => startDrag(e.clientX, false)}
      onDragStart={(e) => e.preventDefault()}
      onClickCapture={onClickCapture}
      role="slider"
      tabIndex={0}
      aria-label="Slide to preview company logos in sponsor slots"
      aria-valuemin={3}
      aria-valuemax={97}
      aria-valuenow={Math.round(pos)}
      onKeyDown={onKeyDown}
    >
      {/* Base: existing monochrome + Your logo slots */}
      <div className="sp-layer-base">
        {renderRealGrid()}
      </div>

      {/* Overlay: Color demo company logos in open slots */}
      <div className="sp-layer-demo" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} aria-hidden="true">
        <div className="sp-grid">
          {sponsors.map((s) => (
            <div key={s.n} className="sp-cell sp-demo-real">
              {s.logo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={s.logo} alt={s.name} />
                : <span className="sp-word">{s.name}</span>}
            </div>
          ))}
          {Array.from({ length: open }, (_, i) => {
            const co = DEMO_COMPANIES[i % DEMO_COMPANIES.length];
            return (
              <div key={`d${i}`} className="sp-cell sp-demo-cell" style={{ '--co': co.color }}>
                {co.svg}
                <span>{co.name}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="sp-divider" style={{ left: `${pos}%` }} aria-hidden="true">
        <span
          className="sp-handle"
          onPointerDown={(e) => {
            e.stopPropagation();
            startDrag(e.clientX, true);
          }}
        >
          <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor">
            <circle cx="5.5" cy="4" r="1.2" /><circle cx="10.5" cy="4" r="1.2" />
            <circle cx="5.5" cy="8" r="1.2" /><circle cx="10.5" cy="8" r="1.2" />
            <circle cx="5.5" cy="12" r="1.2" /><circle cx="10.5" cy="12" r="1.2" />
          </svg>
        </span>
      </div>
    </div>
  );
}
