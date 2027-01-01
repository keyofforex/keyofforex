import React, { useState } from 'react';

const CREST_SRC = '/src/assets/images/academy_crest_logo_1797596283706.jpg';

const NAV_LINKS = [
  { href: '#live', label: 'Live Analysis' },
  { href: '#calc', label: 'Calculator' },
  { href: '#courses', label: 'Course' },
  { href: '/trendsnap.html?v=2', label: 'TrendSnap' },
];

export function Navbar() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-[#071721]/95 backdrop-blur-md border-b border-[#1f3d4d]">
      <div className="max-w-[1140px] mx-auto px-5 sm:px-6 min-h-[72px] py-2.5 flex flex-wrap md:flex-nowrap items-center justify-between gap-x-4 lg:gap-x-6 gap-y-2.5">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          className="flex items-center gap-3 whitespace-nowrap shrink-0 group"
          aria-label="Key of Forex Academy home"
        >
          {!imgFailed ? (
            <img
              src={CREST_SRC}
              alt="Key of Forex Academy crest"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-10 w-10 rounded-lg object-cover border border-[#28506a] shrink-0"
            />
          ) : (
            <span
              aria-hidden="true"
              className="h-10 w-10 rounded-lg bg-[#0f2836] border border-[#c9a24b]/50 flex items-center justify-center font-display font-extrabold text-[#d9b25c] text-base shrink-0"
            >
              KF
            </span>
          )}
          <span className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-[#f4f6f5]">
            Key of Forex <span className="text-[#d9b25c]">Academy</span>
          </span>
        </a>

        {/* Zone 2: Horizontal desktop navigation links (always visible) */}
        <nav
          aria-label="Primary navigation"
          className="order-3 md:order-2 w-full md:w-auto flex items-center justify-between md:justify-center gap-4 lg:gap-7 text-sm font-medium text-[#b5c7cf] border-t border-[#1f3d4d]/70 pt-2 md:border-t-0 md:pt-0 overflow-x-auto"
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

        {/* Zone 3: Single primary CTA */}
        <div className="order-2 md:order-3 flex items-center shrink-0">
          <a
            href="#live"
            className="inline-flex items-center justify-center bg-[#c9a24b] text-[#0e2a3a] font-semibold text-sm px-4 py-2 rounded-lg hover:bg-[#d9b25c] transition-colors whitespace-nowrap shrink-0"
          >
            Today&rsquo;s Setup
          </a>
        </div>
      </div>
    </header>
  );
}
