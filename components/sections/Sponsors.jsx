import { liveSponsors, SLOT_COUNT } from '@/lib/slots';

const ASK = '/sponsor';

// Sponsors come from the 8 story slots: a sponsor appears here as soon as it is approved
// (or auto-approved after 48 hours). Open slots show "Your logo".

export default async function Sponsors() {
  const SPONSORS = await liveSponsors();
  const open = Math.max(0, SLOT_COUNT - SPONSORS.length);
  return (
    <section className="sp" aria-label="Sponsors">
      <div className="dx-wrap">
        <p className="sp-intro">
          YearInDiff is supported by these incredible partners and sponsors.<br />
          <a href={ASK}>Advertise with us</a>
        </p>
        <div className="sp-grid">
          {SPONSORS.map((s) => (
            <a key={s.n} className="sp-cell" href={s.url} target="_blank" rel="noopener noreferrer sponsored" title={s.name}>
              {s.logo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={s.logo} alt={s.name} />
                : <span className="sp-word">{s.name}</span>}
            </a>
          ))}
          {Array.from({ length: open }, (_, i) => (
            <a key={`o${i}`} className="sp-cell sp-open" href={ASK}><span>+</span>Your logo</a>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Thin bar above the nav that names the sponsors, or asks for one while there are none. */
export async function AnnouncementBar() {
  const SPONSORS = await liveSponsors();
  const names = SPONSORS.map((s) => (
    <a key={s.n} href={s.url} target="_blank" rel="noopener noreferrer sponsored">{s.name}</a>
  ));
  return (
    <div className="ab" role="region" aria-label="Announcement">
      <div className="dx-wrap ab-row">
        <span className="ab-tag">Sponsors</span>
        {names.length ? (
          <p className="ab-text">
            {/* Wide screens: one sentence. Small screens: the names scroll as a ticker. */}
            <span className="ab-full">YearInDiff {new Date().getFullYear()} is made possible by {names.reduce((acc, n, i) => (i === 0 ? [n] : [...acc, i === names.length - 1 ? ' and ' : ', ', n]), [])}.</span>
            <span className="ab-tick" aria-hidden="true">
              <span>{[...SPONSORS, ...SPONSORS].map((sp, i) => <a key={i} href={sp.url} tabIndex={-1} target="_blank" rel="noopener noreferrer sponsored">{sp.name}</a>)}</span>
            </span>
          </p>
        ) : <p className="ab-text"><span className="ab-full">YearInDiff is free and open source. Put your brand in front of every developer who unwraps.</span></p>}
        <a className="ab-cta" href={ASK}><span className="ab-long">Become a sponsor</span><span className="ab-short">Sponsor</span> →</a>
      </div>
    </div>
  );
}
