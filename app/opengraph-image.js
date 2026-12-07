import { ImageResponse } from 'next/og';
import { GREEN, Grid, Mark, OG_SIZE, demoLevels } from '@/lib/og';

export const alt = 'YearInDiff: your GitHub year, replayed as a story';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  const year = new Date().getFullYear();
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 64, background: '#050505', color: '#F5F5F2' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <Mark />
          <div style={{ fontSize: 34, fontWeight: 800 }}>YearInDiff</div>
          <div style={{ marginLeft: 'auto', fontSize: 24, color: '#8A8A86' }}>{`yearindiff · ${year}`}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 112, fontWeight: 900, letterSpacing: -5, lineHeight: 0.92 }}>{`Your ${year}`}</div>
          <div style={{ fontSize: 112, fontWeight: 900, letterSpacing: -5, lineHeight: 0.92, color: GREEN }}>dev story.</div>
          <div style={{ marginTop: 22, fontSize: 28, color: '#CFCFCB' }}>Commits, streaks, languages and your developer archetype, as a story you can share.</div>
        </div>
        <Grid levels={demoLevels()} cell={14} gap={4} />
      </div>
    ),
    size,
  );
}
