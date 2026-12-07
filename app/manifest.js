export default function manifest() {
  return {
    name: 'YearInDiff',
    short_name: 'YearInDiff',
    description: 'Your GitHub year, replayed as a story.',
    start_url: '/',
    display: 'standalone',
    background_color: '#050505',
    theme_color: '#050505',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/apple-icon', sizes: '180x180', type: 'image/png' },
    ],
  };
}
