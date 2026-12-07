import { SITE } from '@/lib/site';

// Plain server-rendered text about two features, so search engines and AI tools can read what they do.
export default function GuideText() {
  const year = new Date().getUTCFullYear();
  return (
    <div className="dx">
      <section className="dx-wrap u-main gd-home">
        <article className="u-card u-embed gd-text" id="readme-card">
          <h2>Add your GitHub Wrapped card to your README</h2>
          <p>
            You can show your year in code on your GitHub profile. The card is an SVG image served by this site,
            and clicking it opens your public page. Replace both copies of YOUR_USERNAME and paste this into your profile README:
          </p>
          <code>{`[![My GitHub Wrapped](${SITE}/api/card.svg?username=YOUR_USERNAME)](${SITE}/u/YOUR_USERNAME)`}</code>
          <p>
            Without a year, the card shows the current year. Add <b>&amp;year={year}</b> to the image address to keep one year,
            or <b>&amp;theme=</b> with bento, ledger, cobalt, terminal, sunset, cyber or paper to change the style.
            The numbers refresh on their own, though cached copies can take a while to update.
          </p>
        </article>

        <article className="u-card gd-text" id="friend-comparison">
          <h2>Compare your GitHub year with a friend</h2>
          <p>
            <a href="#compare">Head to head</a> puts two GitHub usernames side by side for {year}. It runs six rounds:
            contributions, commits, longest streak, active days, stars and pull requests. Whoever wins more rounds takes the match.
          </p>
          <p>When it finishes you can copy a link to the comparison, or download the result as an image to share. No login is needed.</p>
        </article>
      </section>
    </div>
  );
}
