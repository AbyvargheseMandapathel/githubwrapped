import { liveSponsors } from '@/lib/slots';

const REPO = 'https://github.com/AbyvargheseMandapathel/githubwrapped';
const YEAR = new Date().getFullYear();
const FEATURE = `${REPO}/issues/new?template=feature_request.yml`;
const ext = { target: '_blank', rel: 'noopener noreferrer' };

export default async function Footer() {
  const SPONSORS = await liveSponsors();
  return (
    <footer className="ft fx">
      <div className="dx-wrap">
        <div className="fx-main">
          <div className="fx-brand">
            <a className="ft-logo" href="/"><span><svg viewBox="0 0 40 40" width="58%" height="58%" aria-hidden="true"><path d="M14 9 4 20l10 11M26 9l10 11-10 11" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg></span>YearInDiff</a>
            <p className="fx-tag">Your year on GitHub, wrapped into a story and a card worth sharing. Free and open source.</p>
            <div className="fx-btns">
              <a className="fx-star" href={REPO} {...ext}>★ Star on GitHub</a>
              <a className="fx-star fx-req" href={FEATURE} {...ext}>💡 Request a feature</a>
              <a className="fx-star" href="https://www.buymeacoffee.com/esportsdaily" {...ext}>☕ Buy me a coffee</a>
            </div>
          </div>

          <nav className="fx-cols" aria-label="Footer">
            <div className="fx-col">
              <h3>Explore</h3>
              <a href="/#wall">Live wall</a>
              <a href="/leaderboard">Leaderboard</a>
              <a href="/examples">Examples</a>
              <a href="/github-wrapped-2026">GitHub Wrapped 2026 guide</a>
              <a href="/#compare">Head to head</a>
            </div>
            <div className="fx-col">
              <h3>Project</h3>
              <a href="/sponsor">Sponsor</a>
              <a href={REPO} {...ext}>GitHub</a>
              <a href={`${REPO}/issues/new?labels=bug&title=Bug%3A%20`} {...ext}>Report a bug</a>
              <a href={FEATURE} {...ext}>Request a feature</a>
            </div>
            <div className="fx-col">
              <h3>Past years</h3>
              <a href={`/?y=${YEAR - 1}`}>{YEAR - 1} Wrapped</a>
              <a href={`/?y=${YEAR - 2}`}>{YEAR - 2} Wrapped</a>
            </div>
          </nav>

        </div>

        {/* Moving sponsor strip; with no sponsors yet it invites one. Repeated so the loop is seamless. */}
        <div className="fx-band" id="sponsor">
          <span className="fx-band-label">Sponsored by</span>
          <div className="fx-band-view">
            <div className="fx-band-track">
              {[0, 1].map((copy) => (
                <div className="fx-band-set" key={copy} aria-hidden={copy === 1 || undefined}>
                  {(SPONSORS.length ? [...SPONSORS, ...SPONSORS, ...SPONSORS] : [0, 1, 2, 3, 4, 5]).map((sp, i) => (sp?.url ? (
                    <a key={i} href={sp.url} target="_blank" rel="noopener noreferrer sponsored" title={sp.name} tabIndex={copy ? -1 : undefined}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {sp.logo ? <img src={sp.logo} alt={sp.name} /> : sp.name}
                    </a>
                  ) : (
                    <a key={i} href="/sponsor" className="fx-band-empty" tabIndex={copy ? -1 : undefined}>Your brand here</a>
                  )))}
                </div>
              ))}
            </div>
          </div>
          <a className="fx-band-cta" href="/sponsor" data-ml-goal="sponsor_cta">Become a sponsor →</a>
        </div>

        <div className="fx-band" aria-label="Featured on">
          <span className="fx-band-label">Featured on</span>
          <div className="fx-band-view">
            <div className="fx-band-track">
              <div className="fx-band-set">
                <a href="https://productsfarm.com" target="_blank" rel="noopener noreferrer" title="ProductsFarm">
                  <span style={{display:'inline-flex',alignItems:'center',gap:8,padding:'8px 14px',border:'1px solid rgba(255,255,255,0.16)',borderRadius:10,fontWeight:700,fontSize:13,color:'inherit',whiteSpace:'nowrap'}}>ProductsFarm</span>
                </a>
                <a href="https://fazier.online" target="_blank" rel="noopener noreferrer" title="Fazier">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="https://fazier.online/badge.svg" alt="Featured on Fazier" width="170" height="45" loading="lazy" style={{display:'block'}} />
                </a>
                <a href="https://postyourbuildideas.com" target="_blank" rel="noopener noreferrer" title="Post Your Build Ideas">
                  <span style={{display:'inline-flex',alignItems:'center',gap:8,padding:'8px 14px',border:'1px solid rgba(255,255,255,0.16)',borderRadius:10,fontWeight:700,fontSize:13,color:'inherit',whiteSpace:'nowrap'}}>Post Your Build Ideas</span>
                </a>
                <a href="https://twelve.tools" target="_blank" rel="noopener noreferrer" title="Twelve Tools">
                  <span style={{display:'inline-flex',alignItems:'center',gap:8,padding:'8px 14px',border:'1px solid rgba(255,255,255,0.16)',borderRadius:10,fontWeight:700,fontSize:13,color:'inherit',whiteSpace:'nowrap'}}>Twelve Tools</span>
                </a>
              </div>
            </div>
          </div>
        </div>
        <div className="fx-bottom">
          <span>© {YEAR} YearInDiff is an unofficial project, not affiliated with or endorsed by GitHub.</span>
          <a href="#top">Back to top ↑</a>
        </div>
      </div>
    </footer>
  );
}

