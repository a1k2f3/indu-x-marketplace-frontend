'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { API_URL } from '@/lib/api';

type Vendor = {
  _id: string;
  businessName: string;
  description?: string;
  city?: string;
  area?: string;
  address?: string;
  averageRating: number;
  reviewCount: number;
  distanceMeters?: number;
};

export default function VendorsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function find(params = new URLSearchParams()) {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${API_URL}/vendors?${params.toString()}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? 'Could not load vendors');
      setVendors(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load vendors');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void find(); }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    params.set('city', String(form.get('city') ?? '').trim());
    window.history.replaceState(null, '', `/vendors?${params.toString()}`);
    void find(params);
  }

  return (
    <main className="min-h-screen bg-[#f7f7f2] text-[#17372d]">
      <section className="mx-auto max-w-6xl px-6 py-10">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a85e3b]">Meet the people behind the work</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Local service providers</h1>
        <p className="mt-2 text-sm text-slate-600">Find trusted professionals serving your neighbourhood.</p>
        <form onSubmit={submit} className="dashboard-card mt-5 flex gap-2 p-3">
          <input name="city" placeholder="Filter by city" className="min-w-0 flex-1 rounded-lg border px-4 py-3" />
          <button className="rounded-xl bg-[#1f493a] px-5 font-semibold text-white hover:bg-[#14372b]">Search</button>
        </form>
        <button onClick={() => {
          if (!navigator.geolocation) { setError('Location is not available in this browser.'); return; }
          navigator.geolocation.getCurrentPosition(
            (position) => void find(new URLSearchParams({
              lat: String(position.coords.latitude),
              lng: String(position.coords.longitude),
              radius: '25000',
            })),
            () => setError('Location permission was denied or could not be determined.'),
          );
        }} className="mt-3 text-sm font-semibold text-[#3d6656] underline underline-offset-4">Find providers near me</button>
        {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-red-700">{error}</p>}
        {loading ? <p className="mt-8">Loading providers…</p> : <div className="mt-6 grid gap-4 md:grid-cols-2">
          {vendors.map((vendor) => <article key={vendor._id} className="dashboard-card p-6 transition hover:-translate-y-0.5 hover:shadow-lg">
            <h2 className="text-xl font-bold">{vendor.businessName}</h2>
            <p className="mt-1 text-sm text-slate-600">{[vendor.area, vendor.city].filter(Boolean).join(', ') || vendor.address || 'Location not set'}</p>
            <p className="mt-3 text-sm">{vendor.description}</p>
            <p className="mt-3 text-sm text-amber-700">{vendor.reviewCount ? `${vendor.averageRating.toFixed(1)} ★ · ${vendor.reviewCount} reviews` : 'New provider'}{vendor.distanceMeters ? ` · ${(vendor.distanceMeters / 1000).toFixed(1)} km away` : ''}</p>
            <Link href={`/services?city=${encodeURIComponent(vendor.city ?? '')}`} className="mt-4 inline-block text-sm font-semibold text-cyan-800 underline">See available services</Link>
          </article>)}
          {!vendors.length && <p className="rounded-xl bg-white p-8 text-slate-600">No approved providers found for that search.</p>}
        </div>}
      </section>
    </main>
  );
}
