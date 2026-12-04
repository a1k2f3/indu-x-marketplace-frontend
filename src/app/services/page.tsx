'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { API_URL, apiRequest } from '@/lib/api';

type Service = {
  _id: string;
  title: string;
  description: string;
  price: number;
  estimatedDurationMinutes: number;
  category?: { name: string };
  vendor?: { _id: string; businessName: string; city?: string; averageRating?: number };
};
type Category = { _id: string; name: string };

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);

  async function search(params: URLSearchParams) {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${API_URL}/services?${params.toString()}`);
      if (!response.ok) throw new Error('Could not load services');
      setServices(await response.json());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load services');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    void search(params);
    void fetch(`${API_URL}/categories`)
      .then((response) => response.json())
      .then((value: Category[]) => setCategories(value))
      .catch(() => setCategories([]));
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    formData.forEach((value, key) => {
      if (String(value).trim()) params.set(key, String(value));
    });
    window.history.replaceState(null, '', `/services?${params.toString()}`);
    void search(params);
  }

  async function saveVendor(vendorId: string) {
    try {
      await apiRequest(`/favorites/${vendorId}`, { method: 'POST' });
      setFavorites((current) => current.includes(vendorId) ? current : [...current, vendorId]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign in to save favorites');
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f7f2] text-[#17372d]">
      <section className="mx-auto max-w-6xl px-6 py-10">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a85e3b]">Book local, book confidently</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Find a service</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">Explore trusted neighbourhood professionals, compare options and choose a time that works for you.</p>
        <form onSubmit={submit} className="dashboard-card mt-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <input name="q" defaultValue="" placeholder="Service or repair" className="rounded-lg border px-4 py-3" />
          <input name="city" placeholder="City, e.g. Lahore" className="rounded-lg border px-4 py-3" />
          <select name="category" defaultValue="" className="rounded-lg border px-4 py-3"><option value="">All categories</option>{categories.map((category) => <option value={category._id} key={category._id}>{category.name}</option>)}</select>
          <select name="sort" defaultValue="newest" className="rounded-lg border px-4 py-3"><option value="newest">Newest</option><option value="price_low">Price: low to high</option><option value="price_high">Price: high to low</option><option value="rating">Top rated</option></select>
          <input name="minPrice" type="number" min="0" placeholder="Min price" className="rounded-lg border px-4 py-3" />
          <input name="maxPrice" type="number" min="0" placeholder="Max price" className="rounded-lg border px-4 py-3" />
          <button className="rounded-xl bg-[#1f493a] px-6 py-3 font-semibold text-white hover:bg-[#14372b] sm:col-span-2">Search services</button>
        </form>
        <button onClick={() => {
          if (!navigator.geolocation) { setError('Location is not available in this browser.'); return; }
          navigator.geolocation.getCurrentPosition(
            (position) => {
              const params = new URLSearchParams({
                lat: String(position.coords.latitude),
                lng: String(position.coords.longitude),
                radius: '25000',
              });
              window.history.replaceState(null, '', `/services?${params.toString()}`);
              void search(params);
            },
            () => setError('Location permission was denied or could not be determined.'),
          );
        }} className="mt-3 text-sm font-semibold text-[#3d6656] underline underline-offset-4">Use my location to find nearby services</button>
        {error && <p role="alert" className="mt-6 rounded-lg bg-red-50 p-4 text-red-700">{error}. Make sure the API is running.</p>}
        {loading ? <p className="mt-8">Loading services…</p> : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <article key={service._id} className="dashboard-card flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
                <p className="text-xs font-bold uppercase tracking-wide text-[#a85e3b]">{service.category?.name ?? 'Service'}</p>
                <h2 className="mt-2 text-xl font-bold"><Link href={`/services/${service._id}`} className="text-inherit no-underline hover:underline">{service.title}</Link></h2>
                <p className="mt-2 line-clamp-3 text-sm text-slate-600">{service.description}</p>
                <p className="mt-4 text-sm text-slate-600">{service.vendor?.businessName} · {service.vendor?.city ?? 'Location not set'}</p>
                <p className="mt-1 text-sm text-amber-700">{service.vendor?.averageRating ? `${service.vendor.averageRating.toFixed(1)} ★` : 'New vendor'}</p>
                <div className="mt-auto flex items-center justify-between pt-5">
                  <span className="font-bold">PKR {service.price.toLocaleString()}</span>
                  <div className="flex items-center gap-2">
                    {service.vendor?._id && <button aria-label="Save vendor" onClick={() => void saveVendor(service.vendor?._id ?? '')} className="rounded-lg border px-3 py-2 text-sm">{favorites.includes(service.vendor._id) ? 'Saved' : '♡'}</button>}
                    <Link href={`/services/${service._id}`} className="rounded-full border border-[#b9c9bd] px-4 py-2 text-sm font-bold text-[#29483d] no-underline hover:bg-[#edf2e9]">Details</Link>
                    <Link href={`/book?serviceId=${service._id}&vendorId=${service.vendor?._id}`} className="rounded-full bg-[#1f493a] px-4 py-2 text-sm font-bold text-white no-underline hover:bg-[#14372b]">Book</Link>
                  </div>
                </div>
              </article>
            ))}
            {!services.length && <p className="col-span-full rounded-xl bg-white p-8 text-slate-600">No matching services yet. Try another search or city.</p>}
          </div>
        )}
      </section>
    </main>
  );
}
