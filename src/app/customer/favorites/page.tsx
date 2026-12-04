'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { RoleDashboardSidebar } from '@/components/role-dashboard-sidebar';

type Favorite = {
  _id: string;
  vendor?: {
    _id: string;
    businessName: string;
    city?: string;
    area?: string;
    averageRating: number;
    reviewCount: number;
  };
};

export default function FavoritesPage() {
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [error, setError] = useState('');

  async function load() {
    try { setFavorites(await apiRequest<Favorite[]>('/favorites')); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load favorites'); }
  }
  useEffect(() => { void load(); }, []);

  async function remove(vendorId: string) {
    try {
      await apiRequest(`/favorites/${vendorId}`, { method: 'DELETE' });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove favorite');
    }
  }

  return (
    <main className="dashboard-shell min-h-screen p-4 text-slate-950 sm:p-8">
      <div className="role-dashboard mx-auto max-w-[90rem]">
      <RoleDashboardSidebar role="customer" />
      <section className="role-dashboard-content mx-auto max-w-4xl">
        <Link href="/customer" className="text-sm font-semibold text-[#3d6656]">← My account</Link>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-[#a85e3b]">Your shortlist</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Favorite providers</h1>
        {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="mt-6 space-y-3">{favorites.filter((favorite) => favorite.vendor).map((favorite) => <article key={favorite._id} className="flex items-center justify-between rounded-xl bg-white p-5 shadow-sm">
          <div><h2 className="font-bold">{favorite.vendor?.businessName}</h2><p className="mt-1 text-sm text-slate-600">{favorite.vendor?.area}{favorite.vendor?.area && favorite.vendor?.city ? ', ' : ''}{favorite.vendor?.city}</p><p className="mt-1 text-sm text-amber-700">{favorite.vendor?.reviewCount ? `${favorite.vendor.averageRating.toFixed(1)} ★` : 'New provider'}</p></div>
          <div className="flex gap-3"><Link href={`/services?city=${encodeURIComponent(favorite.vendor?.city ?? '')}`} className="text-sm text-cyan-800 underline">Services</Link><button onClick={() => favorite.vendor && void remove(favorite.vendor._id)} className="text-sm text-red-700 underline">Remove</button></div>
        </article>)}
        {!favorites.length && !error && <p className="dashboard-card mt-6 p-8 text-slate-600">No favorite providers saved yet.</p>}</div>
      </section>
      </div>
    </main>
  );
}
