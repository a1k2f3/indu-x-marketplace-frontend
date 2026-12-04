'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';

type Role = 'customer' | 'vendor';
type Account = {
  id: string;
  name?: string;
  roles: string[];
};
type Session = {
  accessToken: string;
  refreshToken: string;
  user: Account;
};

const authChangedEvent = 'indusx-auth-change';

function isRole(value: string | null): value is Role {
  return value === 'customer' || value === 'vendor';
}

export function MarketplaceFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [roles, setRoles] = useState<string[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [activeRole, setActiveRole] = useState<Role>('customer');
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const syncAccount = useCallback(async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      setSignedIn(false);
      setRoles([]);
      setActiveRole('customer');
      setReady(true);
      return;
    }

    setSignedIn(true);
    setRoles((localStorage.getItem('userRoles') ?? 'customer').split(','));
    try {
      const current = await apiRequest<Account>('/auth/me');
      const savedRole = localStorage.getItem('activeRole');
      const nextRole = isRole(savedRole) && current.roles.includes(savedRole)
        ? savedRole
        : current.roles.includes('vendor') ? 'vendor' : 'customer';
      localStorage.setItem('activeRole', nextRole);
      localStorage.setItem('userRoles', current.roles.join(','));
      setRoles(current.roles);
      setActiveRole(nextRole);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load your account');
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void syncAccount();
    window.addEventListener(authChangedEvent, syncAccount);
    window.addEventListener('storage', syncAccount);
    return () => {
      window.removeEventListener(authChangedEvent, syncAccount);
      window.removeEventListener('storage', syncAccount);
    };
  }, [syncAccount]);

  const hasVendorRole = roles.includes('vendor');
  const dashboardPath = activeRole === 'vendor' && hasVendorRole ? '/vendor' : '/customer';
  const isAuthPage = pathname === '/login' || pathname === '/register';

  async function becomeVendor() {
    setPending(true);
    setError('');
    try {
      const session = await apiRequest<Session>('/auth/become-vendor', { method: 'POST' });
      localStorage.setItem('accessToken', session.accessToken);
      localStorage.setItem('refreshToken', session.refreshToken);
      localStorage.setItem('activeRole', 'vendor');
      localStorage.setItem('userRoles', session.user.roles.join(','));
      setRoles(session.user.roles);
      setSignedIn(true);
      setActiveRole('vendor');
      window.dispatchEvent(new Event(authChangedEvent));
      router.push('/vendor');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not enable vendor mode');
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    setPending(true);
    setError('');
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not sign out from this device');
    } finally {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('activeRole');
      localStorage.removeItem('userRoles');
      setSignedIn(false);
      setRoles([]);
      setActiveRole('customer');
      setPending(false);
      window.dispatchEvent(new Event(authChangedEvent));
      router.push('/');
    }
  }

  function switchRole() {
    const nextRole: Role = activeRole === 'vendor' ? 'customer' : 'vendor';
    localStorage.setItem('activeRole', nextRole);
    setActiveRole(nextRole);
    router.push(nextRole === 'vendor' ? '/vendor' : '/customer');
  }

  return (
    <>
      {!isAuthPage && (
        <header className="marketplace-header">
          <div className="marketplace-header-inner">
            <Link href="/" className="marketplace-brand" aria-label="IndusX home">
              <span className="marketplace-brand-mark">IX</span>
              <span>indus<span>x</span></span>
            </Link>
            <nav aria-label="Marketplace navigation" className="marketplace-main-nav">
              <Link href="/services">Explore services</Link>
              <Link href="/vendors">Our providers</Link>
              {ready && signedIn && activeRole === 'customer' && (
                <>
                  <Link href="/customer/bookings">My bookings</Link>
                  <Link href="/customer/messages">Messages</Link>
                  <Link href="/customer/favorites">Favorites</Link>
                </>
              )}
              {ready && signedIn && activeRole === 'vendor' && hasVendorRole && (
                <>
                  <Link href="/vendor/bookings">Bookings</Link>
                  <Link href="/vendor/messages">Messages</Link>
                </>
              )}
              {ready && !signedIn && <Link href="/register?role=vendor">Become a provider</Link>}
            </nav>
            <div className="marketplace-account-nav">
              {ready && signedIn ? (
                <>
                  <Link href={dashboardPath} className="marketplace-nav-link">
                    {activeRole === 'vendor' && hasVendorRole ? 'Vendor workspace' : 'My account'}
                  </Link>
                  {hasVendorRole ? (
                    <button type="button" onClick={switchRole} disabled={pending} className="marketplace-nav-button marketplace-nav-secondary">
                      Switch to {activeRole === 'vendor' ? 'customer' : 'vendor'}
                    </button>
                  ) : (
                    <button type="button" onClick={() => void becomeVendor()} disabled={pending} className="marketplace-nav-button marketplace-nav-secondary">
                      {pending ? 'Setting up…' : 'Get started as a vendor'}
                    </button>
                  )}
                  <button type="button" onClick={() => void signOut()} disabled={pending} className="marketplace-nav-button marketplace-nav-primary">
                    Sign out
                  </button>
                </>
              ) : ready ? (
                <>
                  <Link href="/login" className="marketplace-nav-link">Sign in</Link>
                  <Link href="/register" className="marketplace-nav-button marketplace-nav-primary">Get started</Link>
                </>
              ) : (
                <span aria-label="Loading account" className="marketplace-nav-placeholder" />
              )}
            </div>
          </div>
          {error && <p role="alert" className="marketplace-header-error">{error}</p>}
        </header>
      )}
      {children}
    </>
  );
}

export function notifyAuthenticationChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(authChangedEvent));
  }
}
