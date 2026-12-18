"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const LINKS = [
  { href: "/boardroom", label: "Boardroom" },
  { href: "/debate", label: "Debate" },
  { href: "/progress", label: "Progress" },
];

export function Nav() {
  const path = usePathname();
  if (path?.startsWith("/boardroom/live")) return null;
  return (
    <header className="sticky top-0 z-40 border-b hairline bg-ink-0/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2.5 text-sm font-medium tracking-tight">
          <Logo />
          <span>The Communication Boardroom</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={clsx(
                "rounded-full px-3.5 py-1.5 transition-colors",
                path?.startsWith(l.href) ? "bg-white/10 text-text" : "text-muted hover:text-text",
              )}
            >
              {l.label}
            </Link>
          ))}
          <Link href="/boardroom" className="ml-2 rounded-full bg-white px-4 py-1.5 font-medium text-black transition hover:bg-white/90">
            Enter
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="lg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#7cc0ff" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
      </defs>
      <ellipse cx="16" cy="18" rx="12" ry="6" fill="none" stroke="url(#lg)" strokeWidth="2" />
      {[0, 1, 2, 3, 4].map((i) => {
        const a = Math.PI + (i / 4) * Math.PI;
        return <circle key={i} cx={16 + Math.cos(a) * 12} cy={12 + Math.sin(a) * 6} r="2.2" fill="url(#lg)" />;
      })}
    </svg>
  );
}
