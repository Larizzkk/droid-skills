import { LogoMark, SearchIcon } from './Icons';

const NAV_ITEMS = [
  { href: '#skills', label: 'Skills' },
  { href: '#form', label: 'Trends' },
  { href: '#insights', label: 'Patterns' },
  { href: '#plays', label: 'Top 50' },
  { href: '#method', label: 'Method' },
];

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a className="brand" href="#top" aria-label="droid-skills, back to top">
          <LogoMark size={34} />
          <span className="brand__name">
            droid-<span>skills</span>
          </span>
        </a>

        <nav className="site-nav" aria-label="Report sections">
          {NAV_ITEMS.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        {/* On phones the nav drops to its own scrolling row, so the header keeps
            one slot for jumping straight back to the search console. */}
        <a className="site-header__search" href="#search">
          <SearchIcon size={16} />
          Search
        </a>
      </div>
    </header>
  );
}
