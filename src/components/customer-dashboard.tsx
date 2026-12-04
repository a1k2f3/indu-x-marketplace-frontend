'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { ChatPanel } from '@/components/chat-panel';
import { RoleDashboardSidebar } from '@/components/role-dashboard-sidebar';

type Booking = {
  _id: string;
  reference: string;
  status: string;
  startAt: string;
  proposedStartAt?: string;
  service?: { title: string };
  vendor?: { _id: string; businessName: string };
};
type Notification = {
  _id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};
type Profile = { name?: string; phone: string; phoneVerified: boolean };
export type CustomerSection = 'overview' | 'bookings' | 'messages' | 'notifications' | 'profile';

export function CustomerDashboard({ section = 'overview' }: { section?: CustomerSection }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [chatBooking, setChatBooking] = useState<Booking | null>(null);

  async function load() {
    try {
      const [nextBookings, nextNotifications, nextProfile] = await Promise.all([
        apiRequest<Booking[]>('/bookings/me'),
        apiRequest<Notification[]>('/notifications'),
        apiRequest<Profile>('/auth/me'),
      ]);
      setBookings(nextBookings);
      setNotifications(nextNotifications);
      setProfile(nextProfile);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load your account');
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function updateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const updated = await apiRequest<Profile>('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ name: form.get('name') }),
      });
      setProfile(updated);
      setFeedback('Profile updated.');
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update your profile');
    }
  }

  async function cancel(id: string) {
    try {
      await apiRequest(`/bookings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Cancelled', note: 'Cancelled by customer' }),
      });
      setFeedback('Appointment cancelled.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not cancel booking');
    }
  }

  async function confirmProposedTime(id: string) {
    try {
      await apiRequest(`/bookings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Confirmed' }),
      });
      setFeedback('The proposed appointment time is confirmed.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not confirm the proposed time');
    }
  }

  async function markNotificationRead(id: string) {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((current) =>
        current.map((item) => item._id === id ? { ...item, isRead: true } : item),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update notification');
    }
  }

  async function review(event: FormEvent<HTMLFormElement>, bookingId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          bookingId,
          rating: Number(form.get('rating')),
          comment: form.get('comment'),
        }),
      });
      setFeedback('Review submitted. Thank you for your feedback.');
      event.currentTarget.reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit review');
    }
  }

  return (
    <main className="dashboard-shell p-4 text-slate-950 sm:p-6 lg:p-10">
      <div className="role-dashboard mx-auto max-w-[90rem]">
      <RoleDashboardSidebar role="customer" />
      <div className="role-dashboard-content">
      <div className="mx-auto max-w-6xl">
      {section === 'overview' && <header id="overview" className="dashboard-card overflow-hidden bg-[#1f493a] p-6 text-white sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#edb78f]">Your IndusX account</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Your home services, all in one place.</h1>
            <p className="mt-2 text-sm text-white/70">Track appointments, keep in touch with providers and manage your details.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/customer/favorites" className="dashboard-nav-link">Favorites</Link>
            <Link href="/services" className="rounded-full bg-[#e77c4a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#d96c3a]">Find a service</Link>
          </div>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Total appointments', bookings.length],
            ['Upcoming', bookings.filter((booking) => ['Pending', 'Accepted', 'Confirmed', 'Rescheduled'].includes(booking.status)).length],
            ['Completed', bookings.filter((booking) => booking.status === 'Completed').length],
            ['Unread updates', notifications.filter((notification) => !notification.isRead).length],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-white/10 bg-white/10 p-4">
              <p className="text-xs font-medium text-white/65">{label}</p>
              <p className="mt-2 text-2xl font-semibold">{value}</p>
            </div>
          ))}
        </div>
      </header>}
      <section className="mt-5 space-y-5">
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}. Please sign in again if your session expired.</p>}
        {feedback && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{feedback}</p>}
        {section === 'profile' && <form id="profile" onSubmit={(event) => void updateProfile(event)} className="dashboard-card scroll-mt-24 grid gap-3 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-6">
          <div className="sm:col-span-3"><p className="dashboard-eyebrow">Account settings</p><h2 className="dashboard-section-title mt-1">Your profile</h2></div>
          <label className="text-sm font-medium text-slate-700">Name
            <input name="name" required minLength={2} maxLength={100} value={profile?.name ?? ''} onChange={(event) => setProfile((current) => current ? { ...current, name: event.target.value } : current)} className="mt-2 w-full rounded-lg border p-3" />
          </label>
          <label className="text-sm font-medium text-slate-700">Phone (verified: {profile?.phoneVerified ? 'yes' : 'no'})
            <input value={profile?.phone ?? ''} readOnly className="mt-2 w-full rounded-lg border bg-slate-50 p-3 text-slate-500" />
          </label>
          <button disabled={!profile} className="rounded-lg bg-slate-950 px-4 py-3 font-semibold text-white disabled:opacity-50">Save profile</button>
        </form>}
        {section === 'notifications' && <div id="notifications" className="dashboard-card scroll-mt-24 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3"><h2 className="dashboard-section-title">Notifications</h2><span className="text-xs text-slate-500">{notifications.filter((notification) => !notification.isRead).length} unread</span></div>
          <div className="mt-3 space-y-2">
            {notifications.slice(0, 5).map((notification) => (
              <article key={notification._id} className="flex items-start justify-between gap-3 border-t py-3">
                <div>
                  <p className="text-sm font-semibold">{notification.title}</p>
                  <p className="text-sm text-slate-600">{notification.message}</p>
                  <p className="mt-1 text-xs text-slate-400">{new Date(notification.createdAt).toLocaleString()}</p>
                </div>
                {!notification.isRead && <button onClick={() => void markNotificationRead(notification._id)} className="text-xs text-cyan-800 underline">Mark read</button>}
              </article>
            ))}
            {!notifications.length && <p className="mt-2 text-sm text-slate-500">No notifications.</p>}
          </div>
        </div>}
        {section === 'bookings' && <div id="bookings" className="scroll-mt-24 space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2 px-1">
            <div><p className="dashboard-eyebrow">Your activity</p><h2 className="dashboard-section-title mt-1">Appointments</h2></div>
            <Link href="/bookings/guest" className="text-sm font-semibold text-[#3d6656] hover:text-[#17372d]">Look up a guest booking →</Link>
          </div>
          {bookings.map((booking) => (
            <article key={booking._id} className="dashboard-card p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <p className="font-bold">{booking.service?.title ?? 'Service appointment'}</p>
                  <p className="mt-1 text-sm text-slate-600">{booking.vendor?.businessName} · {new Date(booking.startAt).toLocaleString()}</p>
                  <p className="mt-1 text-xs text-slate-500">Reference {booking.reference}</p>
                  {booking.proposedStartAt && <p className="mt-1 text-sm text-amber-800">Vendor proposed: {new Date(booking.proposedStartAt).toLocaleString()}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-cyan-50 px-3 py-1 text-sm font-medium text-cyan-900">{booking.status}</span>
                  {booking.vendor?._id && <button onClick={() => setChatBooking(booking)} className="text-sm text-cyan-800 underline">Message provider</button>}
                  {['Pending', 'Accepted', 'Confirmed', 'Rescheduled'].includes(booking.status) && <button onClick={() => void cancel(booking._id)} className="text-sm text-red-700 underline">Cancel</button>}
                  {booking.status === 'Rescheduled' && <button onClick={() => void confirmProposedTime(booking._id)} className="text-sm text-green-700 underline">Confirm new time</button>}
                </div>
              </div>
              {chatBooking?._id === booking._id && booking.vendor?._id && (
                <div className="mt-5">
                  <ChatPanel vendorId={booking.vendor._id} bookingId={booking._id} onClose={() => setChatBooking(null)} />
                </div>
              )}
              {booking.status === 'Completed' && (
                <form onSubmit={(event) => void review(event, booking._id)} className="mt-4 grid gap-2 border-t pt-3 sm:grid-cols-[140px_1fr_auto]">
                  <select name="rating" required className="rounded border p-2"><option value="">Rating</option>{[5, 4, 3, 2, 1].map((rating) => <option value={rating} key={rating}>{rating} stars</option>)}</select>
                  <input name="comment" required minLength={2} placeholder="Share your experience" className="rounded border p-2" />
                  <button className="rounded bg-cyan-600 px-4 py-2 font-semibold text-white">Review</button>
                </form>
              )}
            </article>
          ))}
          {!bookings.length && !error && <div className="rounded-xl bg-white p-8 text-slate-600">No appointments yet. <Link className="text-cyan-800 underline" href="/services">Browse services</Link>.</div>}
        </div>}
        {section === 'messages' && <ChatPanel />}
      </section>
      </div>
      </div>
      </div>
    </main>
  );
}

export default CustomerDashboard;
