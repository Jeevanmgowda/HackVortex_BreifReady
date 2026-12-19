import Link from "next/link";
import { Icon, Logo, ghostBtn, primaryBtn } from "./ui";

export const NAV = [
  { href: "#features", label: "Features" },
  { href: "#how", label: "How it works" },
  { href: "#benefits", label: "Benefits" },
  { href: "#faq", label: "FAQ" },
];

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/80 backdrop-blur">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" aria-label="BriefReady home" className="rounded-lg">
          <Logo />
        </Link>
        <ul className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <li key={n.href}>
              <a href={n.href} className="inline-flex min-h-11 items-center rounded-full px-3 text-sm text-muted hover:text-ink">
                {n.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="hidden items-center gap-2 md:flex">
          <Link href="/workspace" className={ghostBtn}>Launch app</Link>
          <Link href="/workspace" data-testid="nav-get-started" className={primaryBtn}>Get started</Link>
        </div>
        {/* Phone: a disclosure menu that works without JavaScript */}
        <details className="group relative md:hidden">
          <summary data-testid="mobile-menu" aria-label="Menu" className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full border border-line text-ink">
            <Icon name="menu" />
          </summary>
          <div className="absolute right-0 mt-2 w-60 space-y-1 rounded-2xl border border-line bg-surface p-2 shadow-lift">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="flex min-h-11 items-center rounded-xl px-3 text-sm text-ink hover:bg-canvas">
                {n.label}
              </a>
            ))}
            <Link href="/workspace" className={`${primaryBtn} mt-1 w-full`}>Get started</Link>
          </div>
        </details>
      </nav>
    </header>
  );
}
