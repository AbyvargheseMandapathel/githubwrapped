import SiteHeader from '@/components/layout/SiteHeader';
import Footer from '@/components/layout/Footer';
import { SITE } from '@/lib/site';

// How-to guide for the 2026 edition. The year is fixed on purpose: this URL is about 2026.
const YEAR = 2026;
const PATH = `/github-wrapped-${YEAR}`;
const TITLE = `GitHub Wrapped ${YEAR}: how to get your year in code (free)`;
const DESCRIPTION = `How to get your GitHub Wrapped ${YEAR}: enter a GitHub username to replay your year as a story with commits, streaks and top languages, then share a card. Free, no login.`;

// The footer lists live sponsors, so the page is rebuilt hourly instead of only at deploy.
export const revalidate = 3600;

export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: { type: 'article', title: TITLE, description: DESCRIPTION, url: PATH, images: ['/opengraph-image'] },
};

const STEPS = [
  ['Enter a GitHub username', 'Yours, or anyone with a public GitHub profile. There is no sign-up and no GitHub login.'],
  ['Watch the story', `Tap or swipe through full-screen slides about your ${YEAR}.`],
  ['Share your card', 'Pick a card style, then download it as an image, send it to your story or copy the README code.'],
];

const STATS = [
  ['Contributions and commits', 'Your contribution calendar total, plus commits, pull requests, code reviews and issues.'],
  ['Streaks and active days', 'Your longest run of days with a contribution, and how many days you were active.'],
  ['Busiest times', 'Your biggest day, favourite weekday and busiest month.'],
  ['Top languages', 'Up to five languages, based on the repositories you committed to.'],
  ['Top repositories and stars', 'The public repositories you committed to most, and the stars on your own repositories.'],
  ['Developer archetype', 'A playful title for the kind of developer you were this year.'],
];

const FAQ = [
  [`What is GitHub Wrapped ${YEAR}?`, `It is a year-in-review of your ${YEAR} activity on GitHub, in the style of Spotify Wrapped: an animated story and a card you can share.`],
  ['Is there an official GitHub Wrapped?', 'No. YearInDiff is an unofficial project, not affiliated with or endorsed by GitHub. It is open source and that reads GitHub activity through the GitHub API.'],
  ['Is it free? Do I need to log in?', 'It is free, with no sign-up and no GitHub login. You only enter a username.'],
  ['Are private contributions counted?', 'GitHub adds private contributions to your calendar total only if you turn on "Private contributions" in your GitHub profile settings. Private repositories are not listed in your top repositories.'],
  [`Can I see my ${YEAR} before the year ends?`, 'Yes. It counts everything from 1 January up to today, so the numbers grow if you check again later.'],
  ['Can I add the card to my GitHub README?', 'Yes. Use the Markdown below, or copy it from your profile page on this site.'],
  ['Can I compare my year with a friend?', 'Yes. Head to head compares two usernames over contributions, commits, longest streak, active days, stars and pull requests.'],
  ['Can I see earlier years?', 'Yes. Choose the year next to the username box on the home page.'],
];

const EXAMPLES = ['torvalds', 'sindresorhus', 'gaearon', 'yyx990803'];

const README = `[![My GitHub Wrapped](${SITE}/api/card.svg?username=YOUR_USERNAME&year=${YEAR})](${SITE}/u/YOUR_USERNAME?y=${YEAR})`;

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'HowTo',
      name: `How to get your GitHub Wrapped ${YEAR}`,
      step: STEPS.map(([name, text], i) => ({ '@type': 'HowToStep', position: i + 1, name, text })),
    },
    {
      '@type': 'FAQPage',
      mainEntity: FAQ.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })),
    },
  ],
};

function UsernameForm() {
  // A plain GET form: the home page opens the story for /?u=name&y=year, so no script is needed here.
  return (
    <form className="gd-form" action="/" method="get">
      <input name="u" required maxLength={39} pattern="[A-Za-z0-9\-]+" placeholder="GitHub username" aria-label="GitHub username" autoComplete="off" spellCheck="false" />
      <input type="hidden" name="y" value={YEAR} />
      <button className="spn-btn" type="submit">Get my {YEAR} Wrapped</button>
    </form>
  );
}

export default function GuidePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, '\\u003c') }} />
      <div className="dx spn u-page" id="top">
        <SiteHeader links={[['/examples', 'Examples'], ['/leaderboard', 'Leaderboard'], ['/#compare', 'Head to head']]} />
        <section className="dx-wrap u-hero">
          <p className="spn-eye"><i />Guide</p>
          <h1>GitHub Wrapped <span>{YEAR}</span></h1>
          <p className="u-lede">
            YearInDiff is an unofficial GitHub Wrapped {YEAR}: your year on GitHub as a story of commits, streaks, top languages and your busiest days,
            with a card to share at the end. Enter your username to get yours, free and without logging in.
          </p>
          <UsernameForm />
        </section>

        <main className="dx-wrap u-main">
          <section className="u-card gd-text">
            <h2>How to get your GitHub Wrapped {YEAR}</h2>
            <ol>{STEPS.map(([name, text]) => <li key={name}><b>{name}.</b> {text}</li>)}</ol>
          </section>

          <section className="u-card gd-text">
            <h2>What is in your {YEAR} Wrapped</h2>
            <ul>{STATS.map(([name, text]) => <li key={name}><b>{name}.</b> {text}</li>)}</ul>
          </section>

          <section className="u-card gd-text">
            <h2>Examples</h2>
            <p>See the {YEAR} of some well-known developers:</p>
            <ul>{EXAMPLES.map((u) => <li key={u}><a href={`/u/${u}`}>@{u}&apos;s GitHub Wrapped {YEAR}</a></li>)}</ul>
            <p><a href="/examples">See every card style</a></p>
          </section>

          <section className="u-card gd-text">
            <h2>Compare with a friend</h2>
            <p><a href="/#compare">Head to head</a> puts two developers&apos; {YEAR} side by side and gives you an image of the result.</p>
          </section>

          <section className="u-card u-embed">
            <h2>Add your card to your README</h2>
            <p>Replace both copies of YOUR_USERNAME, then paste this into your profile README:</p>
            <code>{README}</code>
          </section>

          <section className="u-card gd-text">
            <h2>Questions</h2>
            {FAQ.map(([q, a]) => (
              <div key={q}>
                <h3>{q}</h3>
                <p>{a}</p>
              </div>
            ))}
          </section>

          <section className="u-card gd-text">
            <h2>Get your GitHub Wrapped {YEAR}</h2>
            <UsernameForm />
          </section>
        </main>
      </div>
      <Footer />
    </>
  );
}
