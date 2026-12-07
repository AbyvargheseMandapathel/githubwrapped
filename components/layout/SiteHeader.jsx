import ThemeToggle from '@/components/layout/ThemeToggle';

const YEAR = new Date().getFullYear();

export function Logo() {
  return (
    <span className="dx-logo" aria-hidden="true">
      <svg viewBox="0 0 40 40" width="58%" height="58%" aria-hidden="true">
        <path d="M14 9 4 20l10 11M26 9l10 11-10 11" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/**
 * The top bar shared by every page.
 *   links:  [[href, label], ...] shown in the middle on desktop
 *   back:   label for the "← …" button that returns home (ignored when `actions` is given)
 *   actions: custom buttons for the right side, shown after the theme toggle's slot
 */
export default function SiteHeader({ links = [], back = 'Back to Wrapped', actions, before, style }) {
  return (
    <header className="dx-wrap dx-nav" style={style}>
      <a className="dx-brand" href="/">
        <Logo />
        YearInDiff <small>{YEAR}</small>
      </a>
      <nav className="dx-links">
        {links.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
      </nav>
      <div className="dx-navr">
        {before}
        <ThemeToggle />
        {actions ?? <a className="dx-ghbtn" href="/"><span aria-hidden="true">←</span>{back}</a>}
      </div>
    </header>
  );
}
