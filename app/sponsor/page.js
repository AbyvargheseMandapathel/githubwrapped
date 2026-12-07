import SiteHeader from '@/components/layout/SiteHeader';
import Footer from '@/components/layout/Footer';
import { getWall } from '@/lib/server';
import SlotCheckout from '@/components/ui/SlotCheckout';
import CleanUrl from '@/components/layout/CleanUrl';
import { dollars, publicSlots } from '@/lib/slots';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: { absolute: 'Sponsor YearInDiff' },
  description: 'Eight story slides, one sponsor each. Put your dev tool in front of every developer who replays their year on GitHub.',
  alternates: { canonical: '/sponsor' },
  openGraph: { title: 'Sponsor YearInDiff', url: '/sponsor' },
};

const YEAR = new Date().getFullYear();
const fmt = (n) => n.toLocaleString('en-US');


const FAQ = [
  ['Who sees my brand?', 'Developers who open YearInDiff to replay their GitHub year, plus everyone who clicks the links they share. Most visits cluster in December and January.'],
  ['Do you track visitors or sell data?', 'We never sell data and there are no ad trackers. We count visits with self-hosted, cookieless analytics (Umami). Your sponsor link is a plain link, so add your own UTM tags if you want to measure clicks.'],
  ['How many slots are there?', 'Eight, one per story slide, and never more. When all eight are sold, the season is sold out.'],
  ['How long does a sponsorship run?', 'One payment covers the whole season (the calendar year). Slots open again for the next season.'],
  ['Why does the price go up?', 'There are only 8 slots. The first costs $99 and each one after it costs $100 more, so early sponsors pay the least. All prices exclude tax.'],
  ['Is tax included?', 'No. Prices are shown excluding tax. Dodo Payments, our payment provider and merchant of record, adds any VAT, GST or sales tax for your country at checkout, so you see the exact total before you pay.'],
  ['Do I get an invoice?', 'Yes. Dodo Payments emails a receipt and tax invoice to the email you enter at checkout. Need your company’s VAT or GST number on it? DM @abyvarghese2000 on X before you pay.'],
  ['What do you need from me?', 'Your brand name, website, a one-line tagline, a square logo link, an email for the receipt and a way to reach you. You fill them in before you pay.'],
  ['Do you review sponsors?', 'Yes. Please message us on X (@abyvarghese2000) before you pay, and we\u2019ll confirm your product is a fit, usually the same day. Any genuine product is welcome; we do not accept gambling, crypto schemes, adult content or spammy links. Payments are final and non-refundable, so please check with us first.'],
  ['Can I ask before paying, or verify my brand?', 'Yes. DM @abyvarghese2000 on X (x.com/abyvarghese2000) before you pay, or any time you need help with your slot.'],
  ['Can I change my tagline or logo later?', 'Yes. DM @abyvarghese2000 on X with the new tagline or logo link and we update your card, usually the same day.'],
];

export default async function SponsorPage({ searchParams }) {
  const q = await searchParams;
  const paid = Number(q?.paid) || null;
  // Dodo appends payment_id, status and email to the return URL; only the status matters here.
  const status = typeof q?.status === 'string' ? q.status : 'succeeded';
  const failed = paid && status !== 'succeeded';
  const inv = await publicSlots();
  const price = dollars(inv.nextPrice);
  const wall = await getWall();
  const left = inv.left;
  const next = inv.slots.find((x) => x.status === 'open')?.n;
  const stats = [
    [fmt(wall.count), 'developers have wrapped'],
    [fmt(wall.totals.contributions), 'contributions replayed'],
    [String(wall.lastHour), 'wrapped in the last hour'],
  ];

  return (
    <>
      <div className="dx spn">
        <SiteHeader links={[['#slots', 'Slots'], ['#placements', 'What you get'], ['#faq', 'FAQ']]} />

        {/* Hero */}
        <section className="dx-wrap spn-hero">
          <p className="spn-eye"><i />Sponsorship · {YEAR} season · <b className="spn-left">{left ? `${left} of 8 slots left · ${price} + tax now` : 'Sold out'}</b></p>
          {paid && <CleanUrl />}
          {failed && <p className="spn-paid spn-failed">The payment didn&apos;t go through ({status.replace(/[^a-z_]/gi, '')}), so nothing was charged and slide {String(paid).padStart(2, '0')} is free again. You can try again below.</p>}
          {paid && !failed && <p className="spn-paid">Payment received for slide {String(paid).padStart(2, '0')}. Thank you! Your slot is booked. If we haven't spoken on X yet, message us there (@abyvarghese2000) so we can get your card live.</p>}
          <h1>Be part of<br />every dev&apos;s <span>year.</span></h1>
          <p className="spn-lede">YearInDiff turns a developer&apos;s GitHub year into a story they share. Sponsors sit right next to that moment, in front of an audience that builds things.</p>
          <div className="spn-ctas">
            <a className="spn-btn" href="#slots" data-ml-goal="pricing_cta">{left ? `Claim a slide · ${price} + tax` : 'Sold out'}</a>
            <a className="spn-ghost" href="#slots">See the 8 slots</a>
          </div>
          <div className="spn-stats">
            {stats.map(([v, l]) => <div key={l}><b>{v}</b><span>{l}</span></div>)}
            <div className="live"><b><i />Live</b><span>numbers from the wall, right now</span></div>
          </div>
        </section>
      </div>

      <main className="spn-main">
        {/* Slots */}
        <section className="dx-wrap spn-sec" id="slots">
          <div className="spn-head">
            <p className="spn-eye"><i />Only 8 slots</p>
            <h2>One sponsor<br />per slide.</h2>
            <p className="spn-sub">Every story has 8 numbered slides. Each one carries a single sponsor card, and that&apos;s the whole inventory.</p>
          </div>
          <p className="spn-ladder">First come, first served: slides are sold in order, so you get the next open slide. Starts at $99. Every slot taken raises the next one by $100, so the last slot costs {dollars(9900 + 10000 * 7)}. All prices exclude tax, which is added at checkout for your country.</p>
          <div className="spn-slots">
            {/* first come, first served: only the lowest open slide can be bought */}
            {inv.slots.map((x) => (
              <div key={x.n} className={`spn-slot ${x.status}`}>
                <small>{String(x.n).padStart(2, '0')} · {x.slide}</small>
                {x.status === 'sold' ? (
                  <>
                    {x.sponsor ? (
                      <a className="spn-sold" href={x.sponsor.url} target="_blank" rel="noopener noreferrer sponsored" title={x.sponsor.name}>
                        {x.sponsor.logo
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={x.sponsor.logo} alt={x.sponsor.name} loading="lazy" />
                          : <b>{x.sponsor.name}</b>}
                      </a>
                    ) : <b>Reserved</b>}
                    <span>Sold</span>
                  </>
                ) : x.status === 'held' ? (
                  <><b>On hold</b><span>Someone is checking out</span></>
                ) : (
                  x.n === next ? (
                    <><b>Next up</b><SlotCheckout slide={x.slide} n={x.n} price={price} /></>
                  ) : (
                    <><b>Available</b><span>Opens after slide {String(x.n - 1).padStart(2, '0')}</span></>
                  )
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Placements */}
        <section className="dx-wrap spn-sec" id="placements">
          <div className="spn-head">
            <p className="spn-eye"><i />Every slot includes</p>
            <h2>Your slide,<br />plus the whole site.</h2>
          </div>
          <div className="spn-places four">
            <article className="spn-place">
              <div className="spn-mock slide"><span className="pre">Presented by</span><b>Your brand</b><i>↗</i></div>
              <h3>Your story slide</h3>
              <p>A card on one of the 8 story slides, seen by every developer who plays their Wrapped.</p>
            </article>
            <article className="spn-place">
              <div className="spn-mock bar"><span className="tag">Sponsors</span><span>Made possible by <b>Your brand</b></span><span className="go">Sponsor →</span></div>
              <h3>Announcement bar</h3>
              <p>The green strip at the very top of the page. It&apos;s the first thing every visitor sees.</p>
            </article>
            <article className="spn-place">
              <div className="spn-mock strip"><span className="lbl">Supported by</span><span className="logo">Your brand</span><span className="slot" /><span className="slot" /></div>
              <h3>Sponsor strip</h3>
              <p>Logo cards right under the hero, between the search box and the live wall.</p>
            </article>
            <article className="spn-place">
              <div className="spn-mock foot"><span className="lbl">Supported by</span><span className="logo">Your brand</span></div>
              <h3>Footer and README</h3>
              <p>A permanent spot in the footer and in the project README on GitHub.</p>
            </article>
          </div>
        </section>

        {/* Review */}
        <section className="dx-wrap spn-sec" id="review">
          <div className="spn-review">
            <div>
              <p className="spn-eye"><i />Ask before you pay</p>
              <h2>Built for developers,<br />open to every brand.</h2>
            </div>
            <div>
              <p>Any genuine product or brand is welcome. We don&apos;t accept <b>gambling, crypto schemes, adult content, or spammy or misleading links</b>.</p>
              <p><b>Message us on X before you pay</b> and we&apos;ll confirm your slot is a fit. <b>All payments are final and non-refundable.</b></p>
              <a className="spn-ghost" href="https://x.com/abyvarghese2000" target="_blank" rel="noopener noreferrer">Ask on X · @abyvarghese2000</a>
            </div>
          </div>
        </section>

        {/* Why */}
        <section className="dx-wrap spn-sec spn-why">
          {[
            ['01', 'A happy moment', 'People open Wrapped to celebrate their year. Your brand shows up while they are proud of their work.'],
            ['02', 'Builders only', 'The audience is developers: the people who pick tools, APIs and hosting for their teams.'],
            ['03', 'No trackers', 'No ad networks, no cookies, no dark patterns. Just a clean link that developers trust.'],
            ['04', 'Open source', 'Your support keeps the project free, and the code is public on GitHub for anyone to read.'],
          ].map(([n, h, p]) => (
            <div key={n}><b>{n}</b><h3>{h}</h3><p>{p}</p></div>
          ))}
        </section>

        {/* FAQ */}
        <section className="dx-wrap spn-sec" id="faq">
          <div className="spn-head">
            <p className="spn-eye"><i />FAQ</p>
            <h2>Questions, answered.</h2>
          </div>
          <div className="spn-faq">
            {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
          </div>
        </section>

        {/* CTA */}
        <section className="dx-wrap">
          <div className="spn-cta">
            <div>
              <h2>Let&apos;s wrap {YEAR}<br />together.</h2>
              <p>Pick a free slide, pay once, and your card goes live for the whole season.</p>
            </div>
            <a className="spn-btn dark" href="#slots" data-ml-goal="pricing_cta">{left ? `Claim a slide · ${price} + tax` : 'See the slots'}</a>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
