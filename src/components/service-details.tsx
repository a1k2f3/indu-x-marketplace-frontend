'use client';

import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { API_URL } from '@/lib/api';
import { ChatPanel } from '@/components/chat-panel';

type ServiceDetails = {
  _id: string;
  title: string;
  description: string;
  price: number;
  estimatedDurationMinutes: number;
  category?: { name: string };
  vendor?: {
    _id: string;
    businessName: string;
    description?: string;
    city?: string;
    area?: string;
    averageRating?: number;
    reviewCount?: number;
  };
};

function subscribeToAuthentication(callback: () => void) {
  window.addEventListener('indusx-auth-change', callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener('indusx-auth-change', callback);
    window.removeEventListener('storage', callback);
  };
}

function getAuthenticationSnapshot() {
  return Boolean(localStorage.getItem('accessToken'));
}

export function ServiceDetails({ serviceId }: { serviceId: string }) {
  const [service, setService] = useState<ServiceDetails | null>(null);
  const signedIn = useSyncExternalStore(subscribeToAuthentication, getAuthenticationSnapshot, () => false);
  const [showChat, setShowChat] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    void fetch(`${API_URL}/services/${serviceId}`)
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.message ?? 'Could not load service details');
        return body as ServiceDetails;
      })
      .then(setService)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not load service details'))
      .finally(() => setLoading(false));
  }, [serviceId]);

  if (loading) {
    return <main className="dashboard-shell min-h-screen p-6 text-slate-600">Loading service details…</main>;
  }

  if (error || !service) {
    return (
      <main className="dashboard-shell min-h-screen p-6">
        <section className="dashboard-card mx-auto mt-8 max-w-3xl p-8">
          <p role="alert" className="text-red-800">{error || 'Service was not found.'}</p>
          <Link href="/services" className="mt-4 inline-block font-semibold text-[#3d6656]">Back to services</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="dashboard-shell min-h-screen px-5 py-10 text-slate-950 sm:px-8">
      <article className="dashboard-card mx-auto max-w-4xl p-6 sm:p-9">
        <Link href="/services" className="text-sm font-semibold text-[#3d6656]">← Browse services</Link>
        <p className="mt-7 text-xs font-bold uppercase tracking-[0.16em] text-[#a85e3b]">{service.category?.name ?? 'Local service'}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{service.title}</h1>
        <p className="mt-4 whitespace-pre-line leading-7 text-slate-600">{service.description}</p>
        <div className="mt-6 grid gap-3 rounded-2xl bg-[#f2f5ef] p-5 sm:grid-cols-3">
          <p><span className="block text-xs text-slate-500">Price</span><strong className="mt-1 block">PKR {service.price.toLocaleString()}</strong></p>
          <p><span className="block text-xs text-slate-500">Estimated time</span><strong className="mt-1 block">{service.estimatedDurationMinutes} minutes</strong></p>
          <p><span className="block text-xs text-slate-500">Provider</span><strong className="mt-1 block">{service.vendor?.businessName ?? 'Local provider'}</strong></p>
        </div>
        {service.vendor && (
          <section className="mt-6 rounded-2xl border border-[#e4e9e3] p-5">
            <h2 className="font-semibold text-[#29483d]">About the provider</h2>
            <p className="mt-2 text-sm text-slate-600">{service.vendor.description || 'A trusted local professional on IndusX.'}</p>
            <p className="mt-2 text-sm text-slate-600">{[service.vendor.area, service.vendor.city].filter(Boolean).join(', ') || 'Location not set'}</p>
            <p className="mt-2 text-sm text-amber-700">{service.vendor.reviewCount ? `${service.vendor.averageRating?.toFixed(1)} ★ (${service.vendor.reviewCount} reviews)` : 'New provider'}</p>
          </section>
        )}
        <div className="mt-7 flex flex-wrap gap-3">
          {service.vendor?._id && <Link href={`/book?serviceId=${service._id}&vendorId=${service.vendor._id}`} className="rounded-xl bg-[#1f493a] px-5 py-3 font-semibold text-white no-underline">Request a booking</Link>}
          {service.vendor?._id && signedIn && <button type="button" onClick={() => setShowChat((current) => !current)} className="rounded-xl border border-[#9bac9c] px-5 py-3 font-semibold text-[#29483d]">{showChat ? 'Hide messages' : 'Message provider'}</button>}
          {!signedIn && <Link href="/login" className="rounded-xl border border-[#9bac9c] px-5 py-3 font-semibold text-[#29483d] no-underline">Sign in to message provider</Link>}
        </div>
        {showChat && service.vendor?._id && <div className="mt-6"><ChatPanel vendorId={service.vendor._id} /></div>}
      </article>
    </main>
  );
}
