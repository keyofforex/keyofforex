import React, { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';

const CREST_SRC = '/src/assets/images/academy_crest_logo_1797596283706.jpg';

const NAV_LINKS = [
  { href: '#live', label: 'Live Analysis' },
  { href: '#calc', label: 'Calculator' },
  { href: '#courses', label: 'Course' },
  { href: '/trendsnap.html?v=2', label: 'TrendSnap' },
  { href: '/journal.html', label: 'Journal' },
];

export function Navbar() {
  const [imgFailed, setImgFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [menuOpen]);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 bg-[#071721]/95 backdrop-blur-md border-b border-[#1f3d4d]"
    >
      <div className="relative max-w-[1140px] mx-auto px-4 sm:px-6 h-[72px] md:h-[78px] flex items-center justify-between gap-3 sm:gap-4 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          className="flex items-center gap-2.5 sm:gap-3.5 whitespace-nowrap shrink-0 group min-w-0"
          aria-label="Key of Forex Academy home"
        >
          {!imgFailed ? (
            <img
              src={CREST_SRC}
              alt="Key of Forex Academy crest"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-11 w-11 sm:h-12 sm:w-12 rounded-xl object-cover border border-[#28506a] shrink-0"
            />
          ) : (
            <span
              aria-hidden="true"
              className="h-11 w-11 sm:h-12 sm:w-12 rounded-xl bg-[#0f2836] border border-[#28506a] flex items-center justify-center font-display font-black text-[#d9b25c] text-base sm:text-lg shrink-0"
            >
              KF
            </span>
          )}
          <span className="font-display font-black text-[1.02rem] sm:text-[1.42rem] leading-none tracking-[-0.01em] text-white antialiased">
            Key of Forex <span className="text-[#f0c96d]">Academy</span>
          </span>
        </a>

        {/* Zone 2: Concise single-line desktop navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#b5c7cf]"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 py-1 hover:text-[#f4f6f5] hover:underline underline-offset-4 decoration-[#c9a24b] transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Always-visible Menu tap button */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="site-nav-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg border border-[#28506a] bg-[#0f2836] text-sm font-semibold text-[#eaf0ef] hover:border-[#c9a24b] hover:text-[#d9b25c] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {menuOpen ? (
              <>
                <X className="w-4 h-4 text-[#d9b25c]" />
                <span>Close</span>
              </>
            ) : (
              <>
                <Menu className="w-4 h-4 text-[#d9b25c]" />
                <span>Menu</span>
              </>
            )}
          </button>
        </div>

        {/* Desktop anchored dropdown menu */}
        {menuOpen && (
          <div
            id="site-nav-menu"
            className="hidden md:block absolute right-6 top-full mt-2 w-60 rounded-xl border border-[#28506a] bg-[#071721] p-2 shadow-2xl"
          >
            <nav aria-label="Menu navigation" className="flex flex-col">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="text-sm font-medium text-[#d2dde1] hover:text-[#d9b25c] hover:bg-[#0f2836] px-3.5 py-2.5 rounded-lg transition-colors"
                >
                  {link.label}
                </a>
              ))}
              <a
                href="#live"
                onClick={() => setMenuOpen(false)}
                className="mt-2 inline-flex items-center justify-center bg-[#c9a24b] text-[#0e2a3a] font-semibold text-sm px-4 py-2.5 rounded-lg hover:bg-[#d9b25c] transition-colors"
              >
                See Today&rsquo;s Setup
              </a>
            </nav>
          </div>
        )}
      </div>

      {/* Mobile slide-down menu */}
      {menuOpen && (
        <div className="md:hidden border-t border-[#1f3d4d] bg-[#071721] px-4 sm:px-6 py-4 shadow-xl">
          <nav aria-label="Mobile navigation" className="flex flex-col">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="text-base font-medium text-[#d2dde1] hover:text-[#d9b25c] py-3 border-b border-[#1f3d4d]/70 last:border-b-0 transition-colors"
              >
                {link.label}
              </a>
            ))}
            <a
              href="#live"
              onClick={() => setMenuOpen(false)}
              className="mt-4 inline-flex items-center justify-center bg-[#c9a24b] text-[#0e2a3a] font-semibold text-sm px-4 py-3 rounded-lg hover:bg-[#d9b25c] transition-colors"
            >
              See Today&rsquo;s Setup
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
