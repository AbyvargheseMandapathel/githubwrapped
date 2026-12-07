import SiteHeader from '@/components/layout/SiteHeader';
import Footer from '@/components/layout/Footer';
import Wall from '@/components/sections/Wall';
import PrismaticBurst from '@/components/effects/PrismaticBurst';

export const metadata = {
  title: `Live Wall: developers unwrapping ${new Date().getFullYear()}`,
  description: 'A real-time wall of developers looking back on their year in code. Click anyone to see their card.',
  alternates: { canonical: '/wall' },
  openGraph: { title: 'Live Wall · YearInDiff', url: '/wall' },
};


export default function WallPage() {
  return (
    <>
      <div className="dx" id="top">
        <PrismaticBurst
          colors={['#A855F7', '#7C3AED', '#6366F1']}
          animationType="rotate3d"
          intensity={2}
          speed={0.5}
          zoom={1}
          rayWidth={1}
          twist={0}
          mouseInteraction={false}
          clickBurst={false}
          intro
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0 }}
        />
        <SiteHeader style={{ position: 'relative', zIndex: 1 }} links={[['/leaderboard', 'Leaderboard'], ['/#examples', 'Examples'], ['/#compare', 'Head to head'], ['/sponsor', 'Sponsor']]} />
        <main>
          <Wall grid />
        </main>
      </div>
      <Footer />
    </>
  );
}
