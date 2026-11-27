'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, MapPin, Package, User } from 'lucide-react';
import { ROUTES } from '@nest/config/constants';

const navItems = [
  { href: ROUTES.account.orders, label: 'Orders', icon: Package },
  { href: ROUTES.account.profile, label: 'Profile', icon: User },
  { href: ROUTES.account.addresses, label: 'Addresses', icon: MapPin },
];

/**
 * The account navigation — the only part of the account chrome that needs
 * the browser: which link is active depends on the current pathname, and
 * `usePathname` is client-only. Everything else in the layout (the user
 * summary, the logout form, the support box) is server-rendered, so the
 * layout itself is a server component and this island is all the client
 * JavaScript the chrome ships.
 */
export function AccountNav({ variant }: { variant: 'mobile' | 'desktop' }) {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === ROUTES.account.orders) {
      return pathname === href || pathname.startsWith(ROUTES.account.orders + '/');
    }
    return pathname.startsWith(href);
  };

  if (variant === 'mobile') {
    return (
      <nav className="lg:hidden flex gap-2 border-b border-[var(--color-border)] overflow-x-auto pb-2 scrollbar-none">
        {navItems.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2 px-5 py-3 text-[13px] font-black uppercase tracking-widest whitespace-nowrap border-b-2 transition-all ${
                active
                  ? 'border-primary text-primary bg-primary/5'
                  : 'border-transparent text-foreground-muted hover:text-foreground'
              }`}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className="p-3">
      {navItems.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center justify-between px-5 py-3.5 rounded-sm text-[12px] font-black uppercase tracking-[0.15em] transition-all group ${
              active
                ? 'bg-primary text-white shadow-md shadow-primary/10 translate-x-1'
                : 'text-foreground-muted hover:bg-surface hover:text-foreground'
            }`}
          >
            <div className="flex items-center gap-4">
              <item.icon className={`w-4 h-4 transition-transform ${active ? 'scale-110' : 'group-hover:scale-110'}`} strokeWidth={active ? 2.5 : 2} />
              {item.label}
            </div>
            {active && <ChevronRight className="w-4 h-4 opacity-50" />}
          </Link>
        );
      })}
    </nav>
  );
}
