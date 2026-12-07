import { cache } from 'react';
import { headers } from 'next/headers';
import { notFound, permanentRedirect } from 'next/navigation';
import ThemeToggle from '@/components/layout/ThemeToggle';
import Footer from '@/components/layout/Footer';
import Grainient from '@/components/effects/Grainient';
import ElectricBorder from '@/components/effects/ElectricBorder';
import { cachedStats, parseYear, validLogin } from '@/lib/server';
import { rateLimit } from '@/lib/guard';
import { computeScore } from '@/lib/score';

import { SITE } from '@/lib/site';

const siteUrl = () => SITE;

// Public, indexable page for one developer's year: /u/torvalds (current year) or /u/torvalds?y=2025.
// Rendered on request from the shared stats cache, so a cached user costs no GitHub call.
export const dynamic = 'force-dynamic';

const THIS_YEAR = new Date().getUTCFullYear();
const fmt = (n) => n.toLocaleString('en-US');
const HEAT = ['var(--u-h0)', '#0E4429', '#006D32', '#26A641', '#39D353'];

function pickYear(y) {
  try { return parseYear(typeof y === 'string' ? y : undefined); } catch { return THIS_YEAR; }
}

// One lookup per request, shared by generateMetadata and the page.
const load = cache(async (username, year) => {
  if (!validLogin(username)) return { missing: true };
  const limited = await rateLimit({ headers: await headers() }, 'profile', 40, 60);
  if (limited) return { busy: true };
  try {
    return { s: await cachedStats(username, year) };
  } catch (e) {
    return e.status === 404 ? { missing: true } : { busy: true };
  }
});

export async function generateMetadata({ params, searchParams }) {
  const { username } = await params;
  const year = pickYear((await searchParams)?.y);
  const { s } = await load(username, year);
  if (!s) return { title: 'Developer not found', robots: { index: false } };
  const who = s.user.name && s.user.name !== s.user.login ? `${s.user.name} (@${s.user.login})` : `@${s.user.login}`;
  const title = `@${s.user.login}'s GitHub Wrapped ${year}: ${fmt(s.totals.contributions)} contributions, ${s.streaks.longest.length}-day streak`;
  const description = `${who} made ${fmt(s.totals.contributions)} contributions on GitHub in ${year}: ${fmt(s.totals.commits)} commits, a ${s.streaks.longest.length}-day streak${s.topLanguages[0] ? `, mostly ${s.topLanguages[0].name}` : ''}. Developer archetype: ${s.archetype.name}.`;
  const path = `/u/${s.user.login}${year === THIS_YEAR ? '' : `?y=${year}`}`;
  const image = `/api/og?username=${s.user.login}&year=${year}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { type: 'profile', title, description, url: path, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function UserPage({ params, searchParams }) {
  const { username } = await params;
  const year = pickYear((await searchParams)?.y);
  const { s, busy } = await load(username, year);

  if (busy) return <Shell><section className="dx-wrap u-hero"><h1>Busy right now</h1><p className="u-lede">GitHub is rate-limiting us. Try again in a minute.</p></section></Shell>;
  if (!s) notFound();
  // One URL per person: /u/TORVALDS -> /u/torvalds (GitHub's own casing).
  if (username !== s.user.login) permanentRedirect(`/u/${s.user.login}${year === THIS_YEAR ? '' : `?y=${year}`}`);

  const { user, totals, streaks } = s;
  const max = Math.max(1, ...s.calendar);
  const dow = s.calendarStart ? new Date(`${s.calendarStart}T00:00:00Z`).getUTCDay() : 0;
  const cells = [...Array(dow).fill(-1), ...s.calendar];
  const langs = s.topLanguages.slice(0, 5);
  const score = computeScore(s);
  const storyUrl = `/?u=${user.login}&y=${year}`;
  const years = Array.from({ length: Math.min(4, THIS_YEAR - Math.max(2008, user.memberSince) + 1) }, (_, i) => THIS_YEAR - i);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: `${siteUrl()}/u/${user.login}`,
    mainEntity: {
      '@type': 'Person',
      name: user.name || user.login,
      alternateName: user.login,
      image: user.avatarUrl,
      sameAs: [`https://github.com/${user.login}`],
    },
  };

  return (
    <Shell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <section className="dx-wrap u-hero u-hero-grid">
        <div className="u-hero-copy">
          <p className="spn-eye"><i />GitHub Wrapped {year}</p>
          <h1>{user.name || user.login}&apos;s {year} <span>in code.</span></h1>
          <p className="u-lede">
            <a href={`https://github.com/${user.login}`} rel="noopener noreferrer" target="_blank">@{user.login}</a> made <b>{fmt(totals.contributions)} contributions</b> on GitHub in {year}, across {s.activeDays} active days,
            with a longest streak of <b>{streaks.longest.length} days</b>. {s.bestMonth} was the busiest month and {s.bestWeekday} the favourite day to ship.
            {langs[0] && <> Most of the code was <b>{langs[0].name}</b>.</>}
          </p>
          <div className="u-ctas">
            <a className="spn-btn" href={storyUrl}>▶ Watch the story</a>
            <a className="spn-ghost" href="/">Make your own</a>
          </div>
        </div>

        <div className="u-spotlight">
          <ElectricBorder color="#39D353" borderRadius={26} speed={0.8} chaos={0.35} strands={2}>
            <div className="u-spot-card">
              <div className="u-spot-top">
                <div className="u-spot-who">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="u-avatar" src={user.avatarUrl} alt="" width={68} height={68} />
                  <div>
                    <b>@{user.login}</b>
                    <small>On GitHub since {user.memberSince}</small>
                  </div>
                </div>
                <div className="u-spot-score" title="YearInDiff score">
                  <b>{Math.round(score.total)}</b>
                  <small>/100</small>
                </div>
              </div>

              <div className="u-spot-arch">
                <span>Archetype · {year}</span>
                <b>{s.archetype.name}</b>
                <p>{s.archetype.blurb}</p>
              </div>

              <div className="u-spot-pills">
                <span>✦ {fmt(totals.contributions)} contribs</span>
                <span>🔥 {streaks.longest.length}d streak</span>
                {langs[0] && (
                  <span>
                    <i style={{ background: langs[0].color || '#39D353' }} />
                    {langs[0].name}
                  </span>
                )}
              </div>

              <a className="u-spot-play" href={storyUrl}>▶ Replay full {year} story →</a>
            </div>
          </ElectricBorder>
        </div>
      </section>

      <main className="dx-wrap u-main">
        <section className="u-stats" aria-label="Totals">
          {[
            ['Contributions', fmt(totals.contributions)],
            ['Commits', fmt(totals.commits)],
            ['Pull requests', fmt(totals.pullRequests)],
            ['Code reviews', fmt(totals.reviews)],
            ['Issues', fmt(totals.issues)],
            ['Longest streak', `${streaks.longest.length} days`],
            ['Stars earned', fmt(s.totalStars)],
            ['New repos', fmt(s.newRepos)],
          ].map(([l, v]) => <div key={l}><span>{l}</span><b>{v}</b></div>)}
        </section>

        <section className="u-card">
          <h2>Contribution graph {year}</h2>
          <div className="u-grid" role="img" aria-label={`${fmt(totals.contributions)} contributions in ${year}`}>
            {cells.map((c, i) => <i key={i} style={{ background: c < 0 ? 'transparent' : HEAT[c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4))] }} />)}
          </div>
          {s.peakDay?.date && <p className="u-note">Biggest day: {fmt(s.peakDay.count)} contributions on {new Date(`${s.peakDay.date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })}.</p>}
        </section>

        <div className="u-two">
          {langs.length > 0 && (
            <section className="u-card">
              <h2>Top languages</h2>
              <div className="u-bar">{langs.map((l) => <i key={l.name} style={{ width: `${l.percent}%`, background: l.color || '#888' }} />)}</div>
              <ul className="u-list">{langs.map((l) => <li key={l.name}><span><i style={{ background: l.color || '#888' }} />{l.name}</span><b>{l.percent}%</b></li>)}</ul>
            </section>
          )}
          {s.topRepos.length > 0 && (
            <section className="u-card">
              <h2>Top repositories</h2>
              <ul className="u-list">{s.topRepos.map((r) => (
                <li key={r.name}><a href={r.url} rel="noopener noreferrer nofollow" target="_blank" title={r.name}>{r.name.replace(new RegExp(`^${user.login}/`, 'i'), '')}</a><b>{fmt(r.commits)} commits</b></li>
              ))}</ul>
            </section>
          )}
        </div>

        <section className="u-card u-embed">
          <h2>Add this card to your README</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/card.svg?username=${user.login}&year=${year}`} alt={`${user.login}'s GitHub Wrapped ${year} card`} width={1200} height={630} loading="lazy" />
          <code>{`[![GitHub Wrapped ${year}](${siteUrl()}/api/card.svg?username=${user.login}&year=${year})](${siteUrl()}/u/${user.login}${year === THIS_YEAR ? '' : `?y=${year}`})`}</code>
        </section>

        {years.length > 1 && (
          <nav className="u-years" aria-label="Other years">
            {years.map((y) => <a key={y} href={`/u/${user.login}${y === THIS_YEAR ? '' : `?y=${y}`}`} aria-current={y === year ? 'page' : undefined}>{y}</a>)}
          </nav>
        )}
      </main>
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <>
      <div className="dx spn u-page">
        <Grainient
          colors={['#050505', '#0B1E13', '#144225', '#1F6B3B', '#39D353']}
          angle={52}
          flow={0.85}
          silk={0.35}
          grainAmount={0.07}
          style={{
            position: 'absolute',
            inset: 0,
            height: '560px',
            pointerEvents: 'none',
            zIndex: 0,
            opacity: 0.45,
            maskImage: 'linear-gradient(to bottom, #000 0%, #000 55%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 55%, transparent 100%)',
          }}
        />
        <header className="dx-wrap dx-nav">
          <a className="dx-brand" href="/">
            <span className="dx-logo" aria-hidden="true"><svg viewBox="0 0 40 40" width="58%" height="58%" aria-hidden="true"><path d="M14 9 4 20l10 11M26 9l10 11-10 11" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
            YearInDiff <small>{THIS_YEAR}</small>
          </a>
          <div className="dx-navr">
            <ThemeToggle />
            <a className="dx-ghbtn" href="/"><span aria-hidden="true">←</span>Get your Wrapped</a>
          </div>
        </header>
        {children}
      </div>
      <Footer />
    </>
  );
}
