import { LogoMark } from './Icons';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <a className="brand" href="#top" aria-label="droid-skills, back to top">
            <LogoMark size={30} />
            <span className="brand__name">
              droid-<span>skills</span>
            </span>
          </a>
          <p>A plain-language skill report for osu!droid players.</p>
        </div>

        <div className="site-footer__meta">
          <p>
            Unofficial project. Not affiliated with osu!droid, osu!, or ppy Pty Ltd. Names and logos
            belong to their owners.
          </p>
          <p>
            Data:{' '}
            <a href="https://new.osudroid.moe/api2/docs" target="_blank" rel="noreferrer noopener">
              osu!droid Public API 2.3.0
            </a>
            . Skill scores are estimates, not an official rating.
          </p>
        </div>
      </div>
    </footer>
  );
}
