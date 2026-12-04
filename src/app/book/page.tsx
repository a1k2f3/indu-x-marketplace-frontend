'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { API_URL, apiRequest } from '@/lib/api';

type ServiceDetails = { _id: string; title: string; price: number; estimatedDurationMinutes: number };
type AccountContact = { name?: string; phone: string };
type SlotData = { slots: string[] };

export default function BookingPage() {
  const [serviceId, setServiceId] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [service, setService] = useState<ServiceDetails | null>(null);
  const [serviceLoading, setServiceLoading] = useState(true);
  const [date, setDate] = useState('');
  const [minimumDate, setMinimumDate] = useState('');
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [guestMode, setGuestMode] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [accountContact, setAccountContact] = useState<AccountContact | null>(null);
  const slotRequestId = useRef(0);

  useEffect(() => {
    setMinimumDate(new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10));
    const params = new URLSearchParams(window.location.search);
    const currentServiceId = params.get('serviceId') ?? '';
    const currentVendorId = params.get('vendorId') ?? '';
    const accessToken = localStorage.getItem('accessToken');
    setGuestMode(!accessToken);
    if (accessToken) {
      void apiRequest<AccountContact>('/auth/me')
        .then(setAccountContact)
        .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not load your account details'));
    }
    setServiceId(currentServiceId);
    setVendorId(currentVendorId);
    if (!currentServiceId || !currentVendorId) {
      setError('Choose a service from the services page before booking.');
      setServiceLoading(false);
    } else {
      void fetch(`${API_URL}/services/${currentServiceId}`)
        .then(async (response) => {
          const value = await response.json();
          if (!response.ok) throw new Error(value.message ?? 'Could not load service');
          return value;
        })
        .then((value: ServiceDetails) => setService(value))
        .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not load service details'))
        .finally(() => setServiceLoading(false));
    }
  }, []);

  async function loadSlots(selectedDate: string) {
    if (!vendorId || !serviceId) return;
    const requestId = ++slotRequestId.current;
    setDate(selectedDate);
    setSlots([]);
    setSelectedSlot('');
    setError('');
    if (!selectedDate) {
      setSlotsLoading(false);
      return;
    }
    setSlotsLoading(true);
    try {
      const response = await fetch(
        `${API_URL}/availability/vendor/${vendorId}?date=${selectedDate}&duration=${service?.estimatedDurationMinutes ?? 30}`,
      );
      const data = (await response.json()) as SlotData & { message?: string };
      if (!response.ok) throw new Error(data.message ?? 'Could not load availability');
      if (requestId === slotRequestId.current) setSlots(data.slots);
    } catch (cause) {
      if (requestId === slotRequestId.current) {
        setError(cause instanceof Error ? cause.message : 'Could not load availability');
      }
    } finally {
      if (requestId === slotRequestId.current) setSlotsLoading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    const form = new FormData(event.currentTarget);
    if (!selectedSlot) {
      setError('Choose an available appointment time.');
      return;
    }
    try {
      let guestSessionToken: string | null = null;
      if (!localStorage.getItem('accessToken')) {
        guestSessionToken = localStorage.getItem('guestSessionToken');
        if (!guestSessionToken) {
          const guestResponse = await fetch(`${API_URL}/guests/session`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: form.get('guestName'), phone: form.get('guestPhone') }),
          });
          const guest = await guestResponse.json();
          if (!guestResponse.ok) throw new Error(guest.message ?? 'Could not start guest session');
          const sessionToken = guest.guestSessionToken;
          if (typeof sessionToken !== 'string' || !sessionToken) {
            throw new Error('Guest session could not be started');
          }
          guestSessionToken = sessionToken;
          localStorage.setItem('guestSessionToken', sessionToken);
          localStorage.setItem('guestRecoveryCode', guest.recoveryCode);
          setRecoveryCode(guest.recoveryCode);
        }
      }

      const response = await fetch(`${API_URL}/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(localStorage.getItem('accessToken')
            ? { Authorization: `Bearer ${localStorage.getItem('accessToken')}` }
            : {}),
        },
        body: JSON.stringify({
          vendorId,
          serviceId,
          startAt: selectedSlot,
          description: form.get('description'),
          ...(guestMode ? {
            guestName: form.get('guestName'),
            guestPhone: form.get('guestPhone'),
          } : {}),
          guestSessionToken,
        }),
      });
      const booking = await response.json();
      if (!response.ok) throw new Error(booking.message ?? 'Booking request failed');
      setMessage(`Request sent. Booking reference: ${booking.reference}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Booking request failed');
    }
  }

  return (
    <main className="dashboard-shell min-h-screen px-5 py-10 text-slate-950 sm:px-6">
      <section className="dashboard-card mx-auto max-w-2xl p-6 sm:p-8">
        <Link className="text-sm font-semibold text-[#3d6656]" href="/services">← Back to services</Link>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-[#a85e3b]">Book local, book easy</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Request an appointment</h1>
        <p className="mt-2 text-slate-600">{serviceLoading ? 'Loading service…' : service?.title ?? 'Service unavailable'} {service && `· PKR ${service.price.toLocaleString()}`}</p>
        {service && <Link className="mt-2 inline-block text-sm font-semibold text-[#3d6656] underline" href={`/services/${service._id}`}>View service details</Link>}
        {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="mt-5 rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-medium">Appointment date
            <input type="date" required disabled={!service} min={minimumDate || undefined} onChange={(event) => void loadSlots(event.target.value)} className="mt-2 w-full rounded-lg border px-3 py-3 disabled:bg-slate-100" />
          </label>
          {date && (
            <fieldset className="rounded-xl border border-slate-200 p-4">
              <legend className="px-1 text-sm font-semibold">Choose an available time (UTC)</legend>
              {slotsLoading ? (
                <p className="py-2 text-sm text-slate-500" role="status">Loading available times…</p>
              ) : slots.length ? (
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {slots.map((slot) => {
                    const time = new Date(slot).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      timeZone: 'UTC',
                    });
                    return (
                      <button
                        key={slot}
                        type="button"
                        aria-pressed={selectedSlot === slot}
                        onClick={() => setSelectedSlot(slot)}
                        className={`rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${selectedSlot === slot ? 'border-[#1f493a] bg-[#1f493a] text-white' : 'border-slate-200 bg-white text-[#29483d] hover:border-[#1f493a]'}`}
                      >
                        {time}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="py-2 text-sm text-slate-500">No times are available for this date. Try another date.</p>
              )}
              {selectedSlot && <p className="mt-3 text-xs font-medium text-[#3d6656]">Selected: {new Date(selectedSlot).toLocaleString([], { timeZone: 'UTC' })} UTC</p>}
            </fieldset>
          )}
          {guestMode ? (
            <>
              <label className="block text-sm font-medium">Name (required for guest)
                <input name="guestName" required className="mt-2 w-full rounded-lg border px-3 py-3" />
              </label>
              <label className="block text-sm font-medium">Phone (required for guest)
                <input name="guestPhone" required placeholder="+923001234567" className="mt-2 w-full rounded-lg border px-3 py-3" />
              </label>
            </>
          ) : (
            <p className="rounded-lg bg-[#f2f5ef] p-3 text-sm text-slate-600">
              We’ll use your account contact number{accountContact?.phone ? ` (${accountContact.phone})` : ''} for this booking.
            </p>
          )}
          <label className="block text-sm font-medium">Describe the issue
            <textarea name="description" rows={3} className="mt-2 w-full rounded-lg border px-3 py-3" />
          </label>
          <button disabled={!service || !selectedSlot || slotsLoading} className="w-full rounded-xl bg-[#1f493a] px-4 py-3 font-bold text-white hover:bg-[#14372b] disabled:cursor-not-allowed disabled:opacity-50">Send booking request</button>
          {recoveryCode && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Save this one-time guest recovery code: <strong className="break-all">{recoveryCode}</strong></p>}
          {guestMode && <p className="text-center text-sm text-slate-500">Already registered? <Link href="/login" className="text-cyan-800 underline">Sign in</Link></p>}
        </form>
      </section>
    </main>
  );
}
