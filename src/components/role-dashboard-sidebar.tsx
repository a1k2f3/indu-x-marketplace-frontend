'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

type DashboardRole = 'customer' | 'vendor';

const navigation: Record<DashboardRole, { label: string; href: string; marker: string }[]> = {
  customer: [
    { label: 'Overview', href: '/customer', marker: 'OV' },
    { label: 'Appointments', href: '/customer/bookings', marker: 'AP' },
    { label: 'Messages', href: '/customer/messages', marker: 'ME' },
    { label: 'Notifications', href: '/customer/notifications', marker: 'NO' },
    { label: 'Profile settings', href: '/customer/profile', marker: 'PR' },
    { label: 'Favorite providers', href: '/customer/favorites', marker: 'FA' },
    { label: 'Guest booking lookup', href: '/bookings/guest', marker: 'GU' },
  ],
  vendor: [
    { label: 'Overview', href: '/vendor', marker: 'OV' },
    { label: 'Bookings', href: '/vendor/bookings', marker: 'BO' },
    { label: 'Messages', href: '/vendor/messages', marker: 'ME' },
    { label: 'Availability', href: '/vendor/availability', marker: 'AV' },
    { label: 'Services', href: '/vendor/services', marker: 'SE' },
    { label: 'Business profile', href: '/vendor/profile', marker: 'PR' },
    { label: 'Notifications', href: '/vendor/notifications', marker: 'NO' },
  ],
};

export function RoleDashboardSidebar({ role }: { role: DashboardRole }) {
  const pathname = usePathname();
  const label = role === 'vendor' ? 'Vendor workspace' : 'Customer workspace';

  return (
    <aside className="role-dashboard-sidebar">
      <Link href="/" className="role-dashboard-brand" aria-label="IndusX marketplace">
        <span className="marketplace-brand-mark">IX</span>
        <span>IndusX<small>{label}</small></span>
      </Link>
      <p className="role-dashboard-caption">Workspace</p>
      <nav aria-label={`${label} navigation`} className="role-dashboard-nav">
        {navigation[role].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={pathname === item.href ? 'page' : undefined}
            className={`role-dashboard-link${pathname === item.href ? ' is-active' : ''}`}
          >
            <span className="role-dashboard-marker" aria-hidden="true">{item.marker}</span>
            {item.label}
          </Link>
        ))}
      </nav>
      <Link href="/services" className="role-dashboard-browse">
        Browse local services <span aria-hidden="true">&gt;</span>
      </Link>
    </aside>
  );
}
