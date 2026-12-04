'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { API_URL } from '@/lib/api';
import { ChatPanel } from '@/components/chat-panel';

type GuestBooking = {
  _id: string;
  reference: string;
  status: string;
  startAt: string;
  proposedStartAt?: string;
  service?: { title: string };
  vendor?: { _id: string; businessName: string };
};

export default function GuestBookingLookup() {
  const [booking, setBooking] = useState<GuestBooking | null>(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [guestSessionToken, setGuestSessionToken] = useState('');
  const [showChat, setShowChat] = useState(false);

  async function find(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setFeedback('');
    setBooking(null);
    const form = new FormData(event.currentTarget);
    const reference = String(form.get('reference'));
    let token = localStorage.getItem('guestSessionToken');
    try {
      if (!token) {
        const recoveryCode = String(form.get('recoveryCode') ?? '').trim();
        if (!recoveryCode) {
          setError('Enter your guest recovery code to restore this browser session.');
          return;
        }
        const recoveryResponse = await fetch(`${API_URL}/guests/session/recover`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recoveryCode }),
        });
        const recovered = await recoveryResponse.json();
        if (!recoveryResponse.ok) throw new Error(recovered.message ?? 'Could not recover guest session');
        const recoveredToken = recovered.guestSessionToken;
        if (typeof recoveredToken !== 'string' || !recoveredToken) {
          throw new Error('Guest session could not be recovered');
        }
        token = recoveredToken;
        localStorage.setItem('guestSessionToken', recoveredToken);
        localStorage.setItem('guestRecoveryCode', recovered.recoveryCode);
      }
      if (!token) throw new Error('Guest session is unavailable');
      const response = await fetch(`${API_URL}/bookings/reference/${encodeURIComponent(reference)}`, {
        headers: { 'x-guest-session': token },
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? 'Booking not found');
      setBooking(result);
      setGuestSessionToken(token);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load booking');
    }
  }

  async function cancelBooking() {
    const token = localStorage.getItem('guestSessionToken');
    if (!token || !booking) {
      setError('Recover your guest session before cancelling this booking.');
      return;
    }
    setError('');
    setFeedback('');
    try {
      const response = await fetch(`${API_URL}/bookings/reference/${encodeURIComponent(booking.reference)}/cancel`, {
        method: 'PATCH',
        headers: { 'x-guest-session': token },
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? 'Could not cancel booking');
      setBooking(result);
      setFeedback('Your booking has been cancelled.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not cancel booking');
    }
  }

  return (
    <main className="dashboard-shell min-h-screen px-5 py-10 text-slate-950 sm:px-6">
      <section className="dashboard-card mx-auto max-w-xl p-6 sm:p-8">
        <Link href="/" className="text-sm font-semibold text-[#3d6656]">← Marketplace</Link>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-[#a85e3b]">Guest appointment</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Track your booking</h1>
        <p className="mt-2 text-sm text-slate-600">Booking access requires your guest session. A recovery code can restore an active session.</p>
        <form id="guest-lookup" onSubmit={find} className="mt-6 flex gap-2">
          <input name="reference" required placeholder="IX-..." className="min-w-0 flex-1 rounded-lg border px-3 py-3" />
          <button className="rounded-xl bg-[#1f493a] px-5 font-semibold text-white hover:bg-[#14372b]">Look up</button>
        </form>
        <label className="mt-4 block text-sm font-medium">Guest recovery code (if session is missing)
          <input name="recoveryCode" form="guest-lookup" className="mt-2 w-full rounded-lg border px-3 py-3" />
        </label>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {feedback && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{feedback}</p>}
        {booking && <article className="mt-5 rounded-xl border p-5">
          <p className="text-sm font-semibold text-cyan-800">{booking.status}</p>
          <h2 className="mt-2 text-xl font-bold">{booking.service?.title}</h2>
          <p className="mt-1 text-slate-600">{booking.vendor?.businessName}</p>
          <p className="mt-3 text-sm">{new Date(booking.startAt).toLocaleString()}</p>
          <p className="mt-2 text-xs text-slate-500">Reference: {booking.reference}</p>
          {['Pending', 'Accepted', 'Rescheduled', 'Confirmed'].includes(booking.status) && new Date(booking.proposedStartAt ?? booking.startAt) > new Date() && (
            <button type="button" onClick={() => void cancelBooking()} className="mt-4 rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">Cancel booking</button>
          )}
          {booking.vendor?._id && <button type="button" onClick={() => setShowChat((value) => !value)} className="ml-3 mt-4 rounded-lg bg-cyan-700 px-4 py-2 text-sm font-semibold text-white">{showChat ? 'Hide messages' : 'Message provider'}</button>}
          {showChat && booking.vendor?._id && guestSessionToken && (
            <div className="mt-5">
              <ChatPanel key={booking.reference} vendorId={booking.vendor._id} bookingId={booking._id} guestSessionToken={guestSessionToken} onClose={() => setShowChat(false)} />
            </div>
          )}
        </article>}
      </section>
    </main>
  );
}
