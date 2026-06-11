"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  {
    href: "/",
    label: "Overview",
    icon: (active: boolean) => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.8" opacity={active ? 1 : 0.85} />
        <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="1.8" opacity={active ? 1 : 0.85} />
      </svg>
    ),
  },
  {
    href: "/training",
    label: "Training",
    icon: (active: boolean) => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <rect x="2" y="9.5" width="3" height="5" rx="1" stroke="currentColor" strokeWidth="1.7" opacity={active ? 1 : 0.85} />
        <rect x="19" y="9.5" width="3" height="5" rx="1" stroke="currentColor" strokeWidth="1.7" opacity={active ? 1 : 0.85} />
        <rect x="5.5" y="7" width="3.4" height="10" rx="1.2" stroke="currentColor" strokeWidth="1.7" opacity={active ? 1 : 0.85} />
        <rect x="15.1" y="7" width="3.4" height="10" rx="1.2" stroke="currentColor" strokeWidth="1.7" opacity={active ? 1 : 0.85} />
        <path d="M9 12h6" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
];

export default function TabBar() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-ios-sep bg-black/70 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-6xl items-stretch justify-around pb-[max(env(safe-area-inset-bottom),0.4rem)] pt-1.5">
        {TABS.map((t) => {
          const active = pathname === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`flex flex-col items-center gap-0.5 px-8 py-1 text-[0.65rem] font-medium transition ${
                active ? "text-ios-blue" : "text-ios-label3 hover:text-ios-label2"
              }`}
            >
              {t.icon(active)}
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
