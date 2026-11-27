import { ExternalLink, MessageCircle, Phone, Share2 } from 'lucide-react';
import { PORTAL_CONTACT, UI_COPY, type Language } from '../shared/i18n';

interface FooterProps {
  onNavigate: (path: string) => void;
  language?: Language;
}

export function Footer({ onNavigate, language = 'en' }: FooterProps) {
  const go = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };
  const copy = UI_COPY[language];

  return (
    <footer className="border-t border-slate-200 bg-slate-50 dark:border-emerald-950/70 dark:bg-[#070E0A]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <a
              href="/"
              onClick={(e) => go(e, '/')}
              className="font-display text-lg font-extrabold tracking-tight text-emerald-800 dark:text-emerald-400"
            >
              {copy.brand} – {copy.subtitleTag}
            </a>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Independent, official-source job portal for Sindh &amp; Pakistan. Daily automated
              official scans run at 04:00 AM PKT, and every listing is checked against authorized
              government portals before publication.
            </p>
            <p className="mt-3 text-xs font-medium text-emerald-800 dark:text-emerald-400">
              Public Safety Notice: Sindh Jobs never charges job seekers any fee, commission, or
              mobile wallet transfer for employment.
            </p>

            {/* Official Helpline, WhatsApp & Facebook Links */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <a
                href={PORTAL_CONTACT.telHref}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 transition-colors hover:border-emerald-700 hover:text-emerald-800 whitespace-nowrap dark:border-emerald-900 dark:bg-[#0D1712] dark:text-slate-200"
              >
                <Phone className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <span className="font-mono tabular-nums">{PORTAL_CONTACT.phoneDisplay}</span>
              </a>

              <a
                href={PORTAL_CONTACT.whatsappQrUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 whitespace-nowrap dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.community.whatsappBtn}</span>
                <ExternalLink className="h-3 w-3 opacity-80" aria-hidden="true" />
              </a>

              <a
                href={PORTAL_CONTACT.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 transition-colors hover:border-emerald-700 hover:text-emerald-800 whitespace-nowrap dark:border-emerald-900 dark:bg-[#0D1712] dark:text-slate-200"
              >
                <Share2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <span>{copy.community.facebookLabel}</span>
                <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Vacancy Portals
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              <li>
                <a href="/jobs" onClick={(e) => go(e, '/jobs')} className="hover:text-emerald-800 dark:hover:text-emerald-300">
                  {copy.nav.latest}
                </a>
              </li>
              <li>
                <a href="/government-jobs" onClick={(e) => go(e, '/government-jobs')} className="hover:text-emerald-800 dark:hover:text-emerald-300">
                  {copy.nav.gov}
                </a>
              </li>
              <li>
                <a href="/private-jobs" onClick={(e) => go(e, '/private-jobs')} className="hover:text-emerald-800 dark:hover:text-emerald-300">
                  {copy.nav.private}
                </a>
              </li>
              <li>
                <a href="/departments" onClick={(e) => go(e, '/departments')} className="hover:text-emerald-800 dark:hover:text-emerald-300">
                  {copy.nav.departments}
                </a>
              </li>
              <li>
                <a href="/results" onClick={(e) => go(e, '/results')} className="hover:text-emerald-800 dark:hover:text-emerald-300">
                  {copy.nav.results}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Governance &amp; Legal
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              <li>
                <a href="/about" onClick={(e) => go(e, '/about')} className="hover:text-emerald-800 dark:hover:text-emerald-300">
                  About Us &amp; Verification
                </a>
              </li>
              <li>
                <a href="/contact" onClick={(e) => go(e, '/contact')} className="hover:text-emerald-800 dark:hover:text-emerald-300">
                  Contact &amp; Feedback
                </a>
              </li>
              <li>
                <a href="/privacy" onClick={(e) => go(e, '/privacy')} className="hover:text-emerald-800 dark:hover:text-emerald-300">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="/terms" onClick={(e) => go(e, '/terms')} className="hover:text-emerald-800 dark:hover:text-emerald-300">
                  Terms &amp; Conditions
                </a>
              </li>
              <li>
                <a href="/disclaimer" onClick={(e) => go(e, '/disclaimer')} className="hover:text-emerald-800 dark:hover:text-emerald-300">
                  Official Source Disclaimer
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-950/70 dark:text-slate-400">
          <p>© {new Date().getFullYear()} Sindh Jobs – Pakistan Jobs Portal. Daily Sync 04:00 AM PKT.</p>
          <p>
            <a href="/sitemap.xml" className="hover:text-emerald-800 dark:hover:text-emerald-300">
              XML Sitemap
            </a>
            {' · '}
            <a href="/robots.txt" className="hover:text-emerald-800 dark:hover:text-emerald-300">
              Robots
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
