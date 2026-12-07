import SiteHeader from '@/components/layout/SiteHeader';
import Footer from '@/components/layout/Footer';
import Leaderboard from '@/components/sections/Leaderboard';
import { getBoard } from '@/lib/leaderboard';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: `GitHub Wrapped ${new Date().getFullYear()} leaderboard`,
  description: 'The top developers of the year by YearInDiff score: one number out of 100 for active days, streaks, contributions and collaboration.',
  alternates: { canonical: '/leaderboard' },
  openGraph: { title: 'Leaderboard · YearInDiff', url: '/leaderboard' },
};

const YEAR = new Date().getFullYear();

export default async function LeaderboardPage() {
  let board = { year: YEAR, count: 0, rows: [], me: null };
  try { board = await getBoard(YEAR); } catch (e) { console.error('Leaderboard read failed:', e.message); }
  return (
    <>
      <div className="dx" id="top">
        <SiteHeader links={[['/wall', 'Live wall'], ['/examples', 'Examples'], ['/#compare', 'Head to head']]} back="Get your score" />
        <main>
          <Leaderboard initial={board} />
        </main>
      </div>
      <Footer />
    </>
  );
}
