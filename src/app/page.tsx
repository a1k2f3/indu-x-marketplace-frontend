'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { API_URL } from '@/lib/api';

type Category = {
  _id: string;
  name: string;
  image?: string;
};

type Vendor = {
  _id: string;
  businessName: string;
  description?: string;
  city?: string;
  area?: string;
  averageRating?: number;
  reviewCount?: number;
  distanceMeters?: number;
  createdAt?: string;
};

type PopularSearch = {
  keyword: string;
  count: number;
};

const categoryMarks: Record<string, string> = {
  cleaning: '✳',
  'home repair': '⌂',
  plumbing: '◉',
  electrician: 'ϟ',
  electrical: 'ϟ',
  beauty: '✿',
  wellness: '✦',
  'car repair': '↗',
  automotive: '↗',
  moving: '⇢',
};

function categoryMark(name: string) {
  const key = name.toLowerCase();
  return Object.entries(categoryMarks).find(([label]) => key.includes(label))?.[1] ?? '✦';
}

async function getData<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`);
  if (!response.ok) throw new Error('Could not load marketplace data');
  return response.json() as Promise<T>;
}

export default function Home() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [newVendors, setNewVendors] = useState<Vendor[]>([]);
  const [nearbyVendors, setNearbyVendors] = useState<Vendor[]>([]);
  const [popularSearches, setPopularSearches] = useState<PopularSearch[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState('');
  const [loadErrors, setLoadErrors] = useState<string[]>([]);

  useEffect(() => {
    void getData<Category[]>('/categories')
      .then(setCategories)
      .catch(() => setLoadErrors((current) =>
        current.includes('categories') ? current : [...current, 'categories'],
      ));
    void getData<Vendor[]>('/vendors')
      .then((vendors) => setNewVendors(
        [...vendors].sort((a, b) =>
          new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime(),
        ).slice(0, 4),
      ))
      .catch(() => setLoadErrors((current) =>
        current.includes('new providers') ? current : [...current, 'new providers'],
      ));
    void getData<PopularSearch[]>('/services/popular-searches')
      .then(setPopularSearches)
      .catch(() => setLoadErrors((current) =>
        current.includes('popular searches') ? current : [...current, 'popular searches'],
      ));
  }, []);

  function searchServices(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    const query = String(formData.get('q') ?? '').trim();
    const city = String(formData.get('city') ?? '').trim();
    if (query) params.set('q', query);
    if (city) params.set('city', city);
    const search = params.toString();
    window.location.assign(`/services${search ? `?${search}` : ''}`);
  }

  function findNearby() {
    setNearbyError('');
    if (!navigator.geolocation) {
      setNearbyError('Location services are not available in this browser.');
      return;
    }

    setNearbyLoading(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const params = new URLSearchParams({
            lat: String(coords.latitude),
            lng: String(coords.longitude),
            radius: '25000',
          });
          setNearbyVendors(await getData<Vendor[]>(`/vendors?${params.toString()}`));
        } catch {
          setNearbyError('Nearby providers could not be loaded. Please try again.');
        } finally {
          setNearbyLoading(false);
        }
      },
      () => {
        setNearbyError('Location access was not granted. You can still search by city above.');
        setNearbyLoading(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f7f2] text-[#17372d]">
      <section className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-[#193d31] px-6 py-12 text-white shadow-[0_24px_70px_-35px_rgba(25,61,49,0.65)] sm:px-10 sm:py-16 lg:px-16 lg:py-20">
          <div className="absolute -right-24 -top-32 -z-10 size-[26rem] rounded-full border border-white/10" />
          <div className="absolute -right-10 -top-16 -z-10 size-[20rem] rounded-full border border-white/10" />
          <div className="absolute -bottom-36 right-[18%] -z-10 size-80 rounded-full bg-[#d78a56]/15 blur-3xl" />
          <div className="grid items-center gap-12 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#e2c7a7]">
                <span className="size-1.5 rounded-full bg-[#e77c4a]" />
                Your neighbourhood, taken care of
              </p>
              <h1 className="mt-7 max-w-2xl text-4xl font-semibold leading-[1.08] tracking-[-0.04em] sm:text-6xl lg:text-7xl">
                Good help is <span className="font-serif italic font-normal text-[#edb78f]">closer</span> than you think.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-[#d3dfd8] sm:text-lg">
                Find trusted local professionals for the things that make a house feel like home.
              </p>

              <form onSubmit={searchServices} className="mt-9 flex max-w-3xl flex-col gap-2 rounded-2xl bg-white p-2 text-[#17372d] shadow-xl shadow-black/10 sm:flex-row">
                <label className="flex min-w-0 flex-1 items-center gap-3 px-3 sm:px-4">
                  <svg aria-hidden="true" className="size-5 shrink-0 text-[#73877e]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
                  <input name="q" className="min-w-0 flex-1 py-3.5 text-sm outline-none placeholder:text-[#89968f]" placeholder="What do you need help with?" aria-label="Search services" />
                </label>
                <span className="hidden w-px bg-[#e6e9e4] sm:block" />
                <label className="flex items-center gap-2 px-3 sm:w-44 sm:px-2">
                  <svg aria-hidden="true" className="size-5 shrink-0 text-[#73877e]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>
                  <input name="city" className="min-w-0 w-full py-3.5 text-sm outline-none placeholder:text-[#89968f]" placeholder="Your city" aria-label="City" />
                </label>
                <button className="rounded-xl bg-[#e77c4a] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#d96c3a] sm:px-7">Find a pro</button>
              </form>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#c5d5cc]">
                <span className="inline-flex items-center gap-1.5"><span className="text-[#efb17f]">✓</span> Vetted local providers</span>
                <span className="inline-flex items-center gap-1.5"><span className="text-[#efb17f]">✓</span> Clear prices</span>
                <span className="inline-flex items-center gap-1.5"><span className="text-[#efb17f]">✓</span> Easy booking</span>
              </div>
            </div>

            <div className="relative mx-auto hidden w-full max-w-sm lg:block">
              <div className="absolute -left-8 top-12 size-20 rounded-[1.7rem] bg-[#e77c4a] opacity-90 rotate-[-12deg]" />
              <div className="absolute -right-5 bottom-8 size-24 rounded-full bg-[#d7b991]/80" />
              <div className="relative rounded-[1.8rem] border border-white/15 bg-[#f2eee3] p-5 text-[#17372d] shadow-2xl shadow-black/20 rotate-[2deg]">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.13em] text-[#78877e]">Made for your neighbourhood</p>
                    <p className="mt-1 text-lg font-bold">Help, right around you.</p>
                  </div>
                  <span className="grid size-11 place-items-center rounded-2xl bg-[#e2e8da] text-xl">⌂</span>
                </div>
                <div className="mt-5 space-y-3">
                  <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5">
                    <span className="grid size-11 place-items-center rounded-xl bg-[#f7e4d7] text-xl text-[#bd6038]">✳</span>
                    <div className="flex-1"><p className="text-sm font-bold">Home cleaning</p><p className="mt-0.5 text-xs text-[#78877e]">Trusted help, close by</p></div>
                    <span className="text-[#e77c4a]">↗</span>
                  </div>
                  <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5">
                    <span className="grid size-11 place-items-center rounded-xl bg-[#e4ebdf] text-xl">ϟ</span>
                    <div className="flex-1"><p className="text-sm font-bold">Home repairs</p><p className="mt-0.5 text-xs text-[#78877e]">Book a local specialist</p></div>
                    <span className="text-[#e77c4a]">↗</span>
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#1f493a] px-3.5 py-3 text-xs font-medium text-white">
                  <span className="text-[#edb78f]">✦</span> Your next great local find is one search away
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {loadErrors.length > 0 && (
        <div role="alert" className="mx-auto mt-5 flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 text-sm text-[#a34c2c] sm:px-8">
          <span>Could not load {loadErrors.join(', ')}. Please check your connection.</span>
          <button type="button" onClick={() => window.location.reload()} className="font-semibold underline underline-offset-2">Try again</button>
        </div>
      )}

      <section className="mx-auto max-w-7xl px-5 pt-14 sm:px-8 sm:pt-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b46c45]">Browse by need</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">What can we help with?</h2>
          </div>
          <Link href="/services" className="text-sm font-semibold text-[#3d6656] hover:text-[#17372d]">Explore all services <span aria-hidden="true">→</span></Link>
        </div>
        {categories.length > 0 ? (
          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
            {categories.slice(0, 6).map((category, index) => (
              <Link key={category._id} href={`/services?category=${encodeURIComponent(category._id)}`} className="group rounded-2xl border border-[#e7e8df] bg-white p-4 transition hover:-translate-y-1 hover:border-[#c5d4c8] hover:shadow-lg hover:shadow-[#274a3712] sm:p-5">
                <span className={`grid size-12 place-items-center rounded-2xl text-2xl ${index % 3 === 0 ? 'bg-[#f7e7db] text-[#bd6038]' : index % 3 === 1 ? 'bg-[#e9eee2] text-[#54715d]' : 'bg-[#f2eee2] text-[#a47b47]'}`}>{categoryMark(category.name)}</span>
                <span className="mt-4 block text-sm font-semibold text-[#29483d] group-hover:text-[#b45e39]">{category.name}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-7 rounded-2xl border border-dashed border-[#d6ddd4] bg-white/70 p-6 text-sm text-[#68796f]">Service categories are being updated. You can still explore all available services.</div>
        )}
      </section>

      <section className="mx-auto max-w-7xl px-5 pt-14 sm:px-8 sm:pt-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b46c45]">Around your corner</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Local pros, nearby</h2>
            <p className="mt-2 text-sm text-[#758279]">Discover approved providers close to your current location.</p>
          </div>
          <button type="button" onClick={findNearby} disabled={nearbyLoading} className="rounded-full border border-[#b9c9bd] bg-white px-5 py-3 text-sm font-semibold text-[#29483d] transition hover:border-[#54715d] hover:bg-[#edf2e9] disabled:cursor-wait disabled:opacity-60">
            {nearbyLoading ? 'Finding providers…' : '◎  Find providers near me'}
          </button>
        </div>
        {nearbyError && <p role="alert" className="mt-5 rounded-xl bg-[#fff0e9] px-4 py-3 text-sm text-[#a34c2c]">{nearbyError}</p>}
        {nearbyVendors.length > 0 ? (
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {nearbyVendors.slice(0, 4).map((vendor) => <VendorCard key={vendor._id} vendor={vendor} nearby />)}
          </div>
        ) : (
          <button type="button" onClick={findNearby} className="mt-7 flex w-full flex-col items-center rounded-3xl border border-dashed border-[#ccd7ca] bg-[#eef1e8] px-6 py-9 text-center transition hover:bg-[#e8eee3]">
            <span className="grid size-12 place-items-center rounded-full bg-white text-xl text-[#54715d] shadow-sm">⌖</span>
            <span className="mt-3 text-sm font-semibold text-[#29483d]">See who’s working near you</span>
            <span className="mt-1 text-sm text-[#758279]">Share your location to find local providers within 25 km.</span>
          </button>
        )}
      </section>

      <section className="mx-auto max-w-7xl px-5 pt-14 sm:px-8 sm:pt-20">
        <div className="rounded-[1.8rem] bg-[#eeeae0] px-6 py-8 sm:px-9 sm:py-9">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b46c45]">A little inspiration</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Popular searches</h2>
              <p className="mt-2 text-sm text-[#758279]">What people in the community are looking for.</p>
            </div>
            <Link href="/services" className="text-sm font-semibold text-[#3d6656]">Browse services <span aria-hidden="true">→</span></Link>
          </div>
          {popularSearches.length > 0 ? (
            <div className="mt-6 flex flex-wrap gap-2.5">
              {popularSearches.map(({ keyword, count }) => (
                <Link key={keyword} href={`/services?q=${encodeURIComponent(keyword)}`} className="rounded-full border border-[#d8d5ca] bg-[#f9f8f4] px-4 py-2.5 text-sm font-medium text-[#3c584a] transition hover:border-[#9cb09e] hover:bg-white">
                  {keyword}<span className="ml-2 text-xs text-[#9a8974]">{count}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-6 rounded-xl bg-white/70 px-4 py-4 text-sm text-[#758279]">Searches from the community will show up here as people explore local services.</p>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b46c45]">Just joined</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Meet our newest providers</h2>
            <p className="mt-2 text-sm text-[#758279]">Discover local businesses newly welcomed to IndusX.</p>
          </div>
          <Link href="/vendors" className="text-sm font-semibold text-[#3d6656] hover:text-[#17372d]">See all providers <span aria-hidden="true">→</span></Link>
        </div>
        {newVendors.length > 0 ? (
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {newVendors.map((vendor) => <VendorCard key={vendor._id} vendor={vendor} />)}
          </div>
        ) : (
          <div className="mt-7 rounded-2xl border border-dashed border-[#d6ddd4] bg-white/70 p-6 text-sm text-[#68796f]">New local providers will be featured here as they join.</div>
        )}
      </section>

      <footer className="border-t border-[#e4e6dc] bg-[#f1f1e9]">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-7 text-sm text-[#758279] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Link href="/" className="font-extrabold tracking-tight text-[#29483d]">indus<span className="text-[#e77c4a]">x</span></Link>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/services" className="hover:text-[#29483d]">Explore services</Link>
            <Link href="/bookings/guest" className="hover:text-[#29483d]">Track a booking</Link>
            <Link href="/register?role=vendor" className="hover:text-[#29483d]">Join as a provider</Link>
          </div>
          <span>Good work, close to home.</span>
        </div>
      </footer>
    </main>
  );
}

function VendorCard({ vendor, nearby = false }: { vendor: Vendor; nearby?: boolean }) {
  const location = [vendor.area, vendor.city].filter(Boolean).join(', ');
  const initials = vendor.businessName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase();

  return (
    <article className="flex min-h-52 flex-col rounded-2xl border border-[#e7e8df] bg-white p-5 transition hover:-translate-y-1 hover:shadow-lg hover:shadow-[#274a3712]">
      <div className="flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#e8eee2] text-sm font-bold text-[#3e6550]">{initials || 'IX'}</span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold text-[#29483d]">{vendor.businessName}</h3>
          <p className="mt-1 truncate text-xs text-[#829087]">{location || 'Local provider'}</p>
        </div>
        <span className="rounded-full bg-[#f4f1e8] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#997644]">{nearby ? 'Nearby' : 'New'}</span>
      </div>
      <p className="mt-4 line-clamp-2 min-h-10 text-sm leading-5 text-[#718078]">{vendor.description || 'A new local professional, ready to help with your next project.'}</p>
      <div className="mt-auto flex items-center justify-between border-t border-[#eff0eb] pt-4">
        <span className="text-xs font-medium text-[#748178]">
          {vendor.reviewCount ? <><span className="text-[#c27a37]">★</span> {vendor.averageRating?.toFixed(1)} ({vendor.reviewCount})</> : 'New to IndusX'}
          {nearby && vendor.distanceMeters !== undefined ? ` · ${(vendor.distanceMeters / 1000).toFixed(1)} km` : ''}
        </span>
        <Link href={`/services${vendor.city ? `?city=${encodeURIComponent(vendor.city)}` : ''}`} className="text-xs font-bold text-[#b45e39] hover:text-[#873f25]">View services <span aria-hidden="true">→</span></Link>
      </div>
    </article>
  );
}
