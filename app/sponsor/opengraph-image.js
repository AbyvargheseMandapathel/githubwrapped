import { ImageResponse } from 'next/og';
import { GREEN, Mark, OG_SIZE } from '@/lib/og';

export const alt = 'Sponsor YearInDiff: 8 story slides, one sponsor each';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  const year = new Date().getFullYear();
  const names = ['The total', 'The breakdown', 'The grid', 'The streak', 'The rhythm', 'The peak', 'The languages', 'The repos'];
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 64, background: '#050505', color: '#F5F5F2' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <Mark />
          <div style={{ fontSize: 34, fontWeight: 800 }}>YearInDiff</div>
          <div style={{ marginLeft: 'auto', padding: '10px 20px', borderRadius: 999, background: GREEN, color: '#000', fontSize: 24, fontWeight: 800 }}>{`Sponsorship · ${year}`}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 96, fontWeight: 900, letterSpacing: -4, lineHeight: 0.95 }}>Be part of every</div>
          <div style={{ fontSize: 96, fontWeight: 900, letterSpacing: -4, lineHeight: 0.95, color: GREEN }}>{"dev's year."}</div>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          {names.map((n, i) => (
            <div key={n} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6, padding: '14px 12px', borderRadius: 16, border: '2px dashed #3A3A3A' }}>
              <div style={{ fontSize: 16, color: '#8A8A86' }}>{String(i + 1).padStart(2, '0')}</div>
              <div style={{ fontSize: 17, fontWeight: 700 }}>{n}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
