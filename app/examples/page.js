import SiteHeader from '@/components/layout/SiteHeader';
import Footer from '@/components/layout/Footer';
import Featured from '@/components/sections/Featured';

export const metadata = {
  title: 'GitHub Wrapped card templates and examples',
  description: 'See GitHub Wrapped cards for well-known developers like Linus Torvalds, Evan Wallace and Rich Harris, in every style. Make yours free from your public GitHub activity.',
  alternates: { canonical: '/examples' },
  openGraph: { title: 'GitHub Wrapped card templates and examples · YearInDiff', url: '/examples' },
};


export default function ExamplesPage() {
  return (
    <>
      <div className="dx" id="top">
        <SiteHeader links={[['/leaderboard', 'Leaderboard'], ['/wall', 'Live wall'], ['/#compare', 'Head to head'], ['/sponsor', 'Sponsor']]} />
        <main>
          <Featured all />
        </main>
      </div>
      <Footer />
    </>
  );
}
