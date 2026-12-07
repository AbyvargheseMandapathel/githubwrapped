import Hero from '@/components/sections/Hero';
import Wall from '@/components/sections/Wall';
import Featured from '@/components/sections/Featured';
import LightTunnel from '@/components/effects/LightTunnel';
import OnlineNow from '@/components/ui/OnlineNow';
import HeadToHead from '@/components/sections/HeadToHead';
// import Leaderboard from '@/components/sections/Leaderboard';
import Footer from '@/components/layout/Footer';
import GuideText from '@/components/sections/GuideText';
import Sponsors, { AnnouncementBar } from '@/components/sections/Sponsors';
import { SITE } from '@/lib/site';

// A shared story link (/?u=octocat&y=2026) gets that person's stats as its preview image.
export async function generateMetadata({ searchParams }) {
  const q = await searchParams;
  // A shared head-to-head link: /?vs=alice,bob
  const vs = typeof q?.vs === 'string' ? q.vs.split(',').filter((v) => /^[a-zA-Z0-9-]{1,39}$/.test(v)) : [];
  if (vs.length === 2) {
    return {
      title: `@${vs[0]} vs @${vs[1]}: GitHub head to head`,
      description: `Who had the bigger ${new Date().getFullYear()} on GitHub? @${vs[0]} and @${vs[1]} go six rounds: contributions, commits, streaks, active days, stars and pull requests.`,
      robots: { index: false },
      openGraph: { images: [{ url: `/api/vs?a=${vs[0]}&b=${vs[1]}&year=${new Date().getFullYear()}`, width: 1200, height: 630 }] },
      twitter: { card: 'summary_large_image', images: [`/api/vs?a=${vs[0]}&b=${vs[1]}&year=${new Date().getFullYear()}`] },
    };
  }
  const u = typeof q?.u === 'string' && /^[a-zA-Z0-9-]{1,39}$/.test(q.u) ? q.u : null;
  if (!u) return {};
  const y = /^\d{4}$/.test(q?.y || '') ? q.y : String(new Date().getFullYear());
  const image = `/api/og?username=${u}&year=${y}`;
  return {
    title: { absolute: `@${u}'s ${y} on GitHub · YearInDiff` },
    alternates: { canonical: `/u/${u}${y === String(new Date().getFullYear()) ? '' : `?y=${y}`}` },
    description: `See @${u}'s ${y} in code: contributions, streaks, languages and their developer archetype.`,
    openGraph: { images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', images: [image] },
  };
}

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: 'YearInDiff',
      alternateName: `YearInDiff – GitHub Wrapped ${new Date().getFullYear()}`,
      url: SITE,
    },
    {
      '@type': 'WebApplication',
      name: 'YearInDiff',
      alternateName: `YearInDiff – GitHub Wrapped ${new Date().getFullYear()}`,
      url: SITE,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Any',
      description: 'Unofficial GitHub Wrapped. Turn your GitHub activity into a shareable year-in-review: commits, streaks, languages, projects and your developer archetype.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      isAccessibleForFree: true,
    },
  ],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, '\\u003c') }} />
      {/* Announcement, hero and sponsors share the first screen */}
      <div className="fold">
        {/* Animated background behind the hero and the sponsors */}
        <LightTunnel
          cableColor="#ffffff"
          pulseColor="#ffffff"
          cableCount={56}
          pulseDensity={0.5}
          flowDirection="inward"
          mouseInteraction
          clickSurge
          opacity={0.45}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: -1 }}
        />
        <AnnouncementBar />
        <Hero />
        <Sponsors />
      </div>
      <main>
        <Wall />
        <Featured />
        <HeadToHead />
        <GuideText />
        {/* <Leaderboard /> */}
      </main>
      {/* Live visitor count, pinned to the bottom-right corner */}
      <OnlineNow className="online-float" />
      <Footer />
    </>
  );
}
