import Link from 'next/link'
import BrandLogo from '@/app/components/BrandLogo'

export default function SiteFooter() {
  return (
    <footer className="bg-light-surface dark:bg-dark-surface border-t border-light-hairline dark:border-dark-hairline">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 sm:py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8 pb-8 border-b border-light-hairline dark:border-dark-hairline">
          <div className="sm:col-span-2 md:col-span-5 flex flex-col gap-3">
            <Link href="/" className="inline-flex items-center w-fit shrink-0" aria-label="Home">
              <BrandLogo size="md" />
            </Link>
            <p className="text-[13px] leading-[19px] text-light-muted dark:text-dark-muted max-w-sm">
              Editorial convocation, live event, birthday, and portrait photography across
              Colombo, NSBM, BMICH, and islandwide Sri Lanka.
            </p>
          </div>

          <div className="md:col-span-3 flex flex-col gap-2.5">
            <span className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold">
              Studio Navigation
            </span>
            <nav aria-label="Footer navigation" className="flex flex-col gap-2">
              <Link
                href="/#work"
                className="text-[13px] text-light-muted dark:text-dark-muted hover:text-gold transition-colors w-fit"
              >
                Featured Work
              </Link>
              <Link
                href="/#packages"
                className="text-[13px] text-light-muted dark:text-dark-muted hover:text-gold transition-colors w-fit"
              >
                Session Packages
              </Link>
              <Link
                href="/#reviews"
                className="text-[13px] text-light-muted dark:text-dark-muted hover:text-gold transition-colors w-fit"
              >
                Client Reviews
              </Link>
              <Link
                href="/#contact"
                className="text-[13px] text-light-muted dark:text-dark-muted hover:text-gold transition-colors w-fit"
              >
                Book &amp; Contact
              </Link>
              <Link
                href="/pay-balance"
                className="text-[13px] text-gold hover:underline transition-colors w-fit"
              >
                Pay Remaining Balance
              </Link>
            </nav>
          </div>

          <div className="md:col-span-4 flex flex-col gap-3">
            <span className="text-[12px] font-semibold uppercase tracking-[1.2px] text-gold">
              Direct Connect
            </span>
            <p className="font-mono text-[12px] text-light-ink dark:text-dark-ink">
              Colombo · Islandwide Coverage · +94 77 302 8797
            </p>
            <div className="flex items-center gap-2.5 pt-1">
              <a
                href="https://www.instagram.com/charithadissanayakaphotography/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-muted dark:text-dark-muted hover:border-gold hover:text-gold transition-colors"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z" />
                </svg>
              </a>
              <a
                href="https://web.facebook.com/profile.php?id=61579812658689"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-hairline dark:border-dark-hairline bg-light-canvas dark:bg-dark-canvas text-light-muted dark:text-dark-muted hover:border-gold hover:text-gold transition-colors"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5Z" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <p className="text-[13px] text-light-muted dark:text-dark-muted">
            © 2026 Charitha Dissanayaka Photography. All rights reserved.
          </p>
          <span className="font-mono text-[12px] text-light-muted dark:text-dark-muted">
            Photography Only · Sri Lanka
          </span>
        </div>
      </div>
    </footer>
  )
}
