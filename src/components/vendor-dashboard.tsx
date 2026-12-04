'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiRequest, API_URL } from '@/lib/api';
import { ChatPanel } from '@/components/chat-panel';
import { RoleDashboardSidebar } from '@/components/role-dashboard-sidebar';

type Category = { _id: string; name: string };
type Booking = { _id: string; status: string; reference: string; startAt: string; proposedStartAt?: string; guestName?: string; guestPhone?: string; customer?: { name?: string; phone?: string }; service?: { title: string } };
type Service = {
  _id: string;
  title: string;
  description: string;
  category: string;
  isActive: boolean;
  price: number;
  estimatedDurationMinutes: number;
};
type Notification = { _id: string; title: string; message: string; isRead: boolean; createdAt: string };
type Availability = {
  _id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive: boolean;
};
type VendorProfile = {
  _id: string;
  businessName: string;
  description?: string;
  phone: string;
  city?: string;
  area?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  location?: { coordinates?: number[] };
  approvalStatus: 'Pending' | 'Approved' | 'Rejected' | 'Suspended' | 'Verification Required';
  rejectionReason?: string;
};
export type VendorSection = 'overview' | 'bookings' | 'messages' | 'availability' | 'services' | 'profile' | 'notifications';

type AccountContact = { phone: string };

function localDateTimeMin() {
  return new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

export function VendorDashboard({ section = 'overview' }: { section?: VendorSection }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [availability, setAvailability] = useState<Availability[]>([]);
  const [profile, setProfile] = useState<VendorProfile | null>(null);
  const [editingServiceId, setEditingServiceId] = useState('');
  const [accountContact, setAccountContact] = useState<AccountContact | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [coordinates, setCoordinates] = useState({ latitude: '', longitude: '' });

  async function load() {
    try {
      const [serviceList, bookingList, categoryResponse, vendorProfile, notificationList, availabilityList, userContact] = await Promise.all([
        apiRequest<Service[]>('/services/vendor/me'),
        apiRequest<Booking[]>('/bookings/vendor/me'),
        fetch(`${API_URL}/categories`),
        apiRequest<VendorProfile | null>('/vendors/profile/me').catch((cause: unknown) => {
          if (cause instanceof Error && cause.message === 'Vendor profile was not found') return null;
          throw cause;
        }),
        apiRequest<Notification[]>('/notifications'),
        apiRequest<Availability[]>('/availability/me').catch((cause: unknown) => {
          if (cause instanceof Error && cause.message === 'Vendor profile was not found') return [];
          throw cause;
        }),
        apiRequest<AccountContact>('/auth/me'),
      ]);
      if (!categoryResponse.ok) throw new Error('Could not load service categories');
      setServices(serviceList);
      setBookings(bookingList);
      setCategories(await categoryResponse.json());
      setProfile(vendorProfile);
      setCoordinates({
        latitude: vendorProfile?.location?.coordinates?.[1]?.toString() ?? '',
        longitude: vendorProfile?.location?.coordinates?.[0]?.toString() ?? '',
      });
      setAccountContact(userContact);
      setNotifications(notificationList);
      setAvailability(availabilityList);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load vendor dashboard');
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => { void load(); }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const savedProfile = await apiRequest<VendorProfile>('/vendors/profile/me', {
        method: 'PUT',
        body: JSON.stringify({
          businessName: form.get('businessName'),
          description: form.get('description'),
          phone: form.get('phone'),
          city: form.get('city'),
          area: form.get('area'),
          address: form.get('address'),
          latitude: Number(form.get('latitude')),
          longitude: Number(form.get('longitude')),
        }),
      });
      setProfile(savedProfile);
      setMessage('Business profile saved.');
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save profile');
    }
  }

  async function saveAvailability(event: FormEvent<HTMLFormElement>, dayOfWeek: number) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const saved = await apiRequest<Availability>('/availability/me', {
        method: 'PUT',
        body: JSON.stringify({
          dayOfWeek,
          startTime: form.get('startTime'),
          endTime: form.get('endTime'),
          isActive: true,
        }),
      });
      setAvailability((current) => [
        ...current.filter((window) => window._id !== saved._id),
        saved,
      ].sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime)));
      formElement.reset();
      setMessage('Availability schedule saved.');
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save availability');
    }
  }

  async function toggleAvailability(window: Availability) {
    try {
      const updated = await apiRequest<Availability>('/availability/me', {
        method: 'PUT',
        body: JSON.stringify({
          dayOfWeek: window.dayOfWeek,
          startTime: window.startTime,
          endTime: window.endTime,
          isActive: !window.isActive,
        }),
      });
      setAvailability((current) => current.map((item) => item._id === updated._id ? updated : item));
      setMessage(updated.isActive ? 'Availability window enabled.' : 'Availability window paused.');
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update availability');
    }
  }
  async function createService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest('/services', {
        method: 'POST',
        body: JSON.stringify({
          title: form.get('title'),
          description: form.get('description'),
          category: form.get('category'),
          price: Number(form.get('price')),
          estimatedDurationMinutes: Number(form.get('duration')),
        }),
      });
      event.currentTarget.reset();
      setMessage('Service published.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create service');
    }
  }

  async function saveService(event: FormEvent<HTMLFormElement>, serviceId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest(`/services/${serviceId}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: form.get('title'),
          description: form.get('description'),
          category: form.get('category'),
          price: Number(form.get('price')),
          estimatedDurationMinutes: Number(form.get('duration')),
        }),
      });
      setEditingServiceId('');
      setMessage('Service updated.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update service');
    }
  }

  async function setStatus(id: string, status: string, proposedStartAt?: string) {
    try {
      await apiRequest(`/bookings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, ...(proposedStartAt ? { proposedStartAt } : {}) }),
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update booking');
    }
  }

  async function proposeNewTime(event: FormEvent<HTMLFormElement>, bookingId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const selectedTime = String(form.get('proposedStartAt') ?? '');
    if (!selectedTime) return;
    await setStatus(bookingId, 'Rescheduled', new Date(selectedTime).toISOString());
  }

  async function toggleService(id: string, isActive: boolean) {
    try {
      await apiRequest(`/services/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !isActive }),
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update service');
    }
  }

  async function markNotificationRead(id: string) {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((current) =>
        current.map((notification) => notification._id === id ? { ...notification, isRead: true } : notification),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update notification');
    }
  }

  if (!loaded) {
    return <main className="dashboard-shell grid min-h-[50vh] place-items-center p-8 text-slate-600">Loading your vendor workspace…</main>;
  }

  if (profile?.approvalStatus === 'Rejected') {
    return (
      <main className="dashboard-shell grid min-h-[70vh] place-items-center p-5 text-slate-950">
        <section className="dashboard-card w-full max-w-2xl p-8 sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-red-700">Vendor application update</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">Your vendor request was rejected</h1>
          <p className="mt-3 text-slate-600">Vendor workspace access is unavailable while this application is rejected.</p>
          {profile.rejectionReason && <p className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"><strong>Reason:</strong> {profile.rejectionReason}</p>}
          <Link href="/customer" className="mt-6 inline-flex rounded-xl bg-[#1f493a] px-5 py-3 text-sm font-semibold text-white no-underline">Return to customer workspace</Link>
        </section>
      </main>
    );
  }

  if (section !== 'profile' && (!profile || profile.approvalStatus === 'Pending')) {
    const hasProfile = Boolean(profile);
    return (
      <main className="dashboard-shell p-4 text-slate-950 sm:p-6 lg:p-10">
        <div className="role-dashboard mx-auto max-w-[90rem]">
          <RoleDashboardSidebar role="vendor" />
          <section className="role-dashboard-content dashboard-card mx-auto w-full max-w-3xl p-7 sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a85e3b]">Vendor onboarding</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">{hasProfile ? 'Your request is under review' : 'Set up your business profile'}</h1>
            <p className="mt-3 leading-6 text-slate-600">
              {hasProfile
                ? 'You can manage your services, availability and bookings after an administrator approves your application.'
                : 'Complete your business profile to submit your vendor application. You can return here to check its status.'}
            </p>
            <Link href="/vendor/profile" className="mt-6 inline-flex rounded-xl bg-[#1f493a] px-5 py-3 text-sm font-semibold text-white no-underline">
              {hasProfile ? 'Review business profile' : 'Create business profile'}
            </Link>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="dashboard-shell p-4 text-slate-950 sm:p-6 lg:p-10">
      <div className="role-dashboard mx-auto max-w-[90rem]">
      <RoleDashboardSidebar role="vendor" />
      <div className="role-dashboard-content">
      <div className="mx-auto max-w-7xl">
        {section === 'overview' && <header id="overview" className="dashboard-card overflow-hidden bg-[#1f493a] p-6 text-white sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#edb78f]">IndusX for business</p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Welcome to your workspace</h1>
              <p className="mt-2 text-sm text-white/70">Manage bookings, services and the hours customers can book you.</p>
            </div>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Booking requests', bookings.filter((booking) => booking.status === 'Pending').length],
              ['Upcoming jobs', bookings.filter((booking) => ['Accepted', 'Confirmed'].includes(booking.status)).length],
              ['Services listed', services.length],
              ['Unread updates', notifications.filter((notification) => !notification.isRead).length],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-white/10 bg-white/10 p-4">
                <p className="text-xs font-medium text-white/65">{label}</p>
                <p className="mt-2 text-2xl font-semibold">{value}</p>
              </div>
            ))}
          </div>
        </header>}
      <div className="mt-5 space-y-5">
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {message && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{message}</p>}
        {section === 'notifications' && <section id="notifications" className="dashboard-card scroll-mt-24 p-5 sm:p-6">
          <h2 className="dashboard-section-title">Notifications</h2>
          <div className="mt-3 divide-y">
            {notifications.slice(0, 5).map((notification) => (
              <article key={notification._id} className="flex items-start justify-between gap-3 py-3">
                <div>
                  <p className={`text-sm ${notification.isRead ? 'font-medium' : 'font-bold'}`}>{notification.title}</p>
                  <p className="mt-1 text-sm text-slate-600">{notification.message}</p>
                  <time className="mt-1 block text-xs text-slate-400" dateTime={notification.createdAt}>{new Date(notification.createdAt).toLocaleString()}</time>
                </div>
                {!notification.isRead && <button onClick={() => void markNotificationRead(notification._id)} className="text-xs text-cyan-800 underline">Mark read</button>}
              </article>
            ))}
            {!notifications.length && <p className="py-3 text-sm text-slate-500">No notifications.</p>}
          </div>
        </section>}
        {section === 'profile' && <section id="profile" className="dashboard-card scroll-mt-24 p-5 sm:p-6">
          <p className="dashboard-eyebrow">Your storefront</p>
          <h2 className="dashboard-section-title mt-1">Business profile</h2>
          {profile?.approvalStatus === 'Pending' && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Your business profile is awaiting admin approval.</p>}
          <form key={profile?._id ?? 'new-vendor-profile'} onSubmit={saveProfile} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input name="businessName" required defaultValue={profile?.businessName ?? ''} placeholder="Business name" className="rounded-lg border p-3" />
            <input name="phone" required defaultValue={profile?.phone ?? accountContact?.phone ?? ''} placeholder="Business phone (+923...)" className="rounded-lg border p-3" />
            <input name="city" defaultValue={profile?.city ?? ''} placeholder="City" className="rounded-lg border p-3" />
            <input name="area" defaultValue={profile?.area ?? ''} placeholder="Area" className="rounded-lg border p-3" />
            <input name="address" defaultValue={profile?.address ?? ''} placeholder="Street address" className="rounded-lg border p-3 sm:col-span-2" />
            <textarea name="description" defaultValue={profile?.description ?? ''} placeholder="Describe your business" className="rounded-lg border p-3 sm:col-span-2" />
            <input name="latitude" type="number" step="any" required value={coordinates.latitude} onChange={(event) => setCoordinates((current) => ({ ...current, latitude: event.target.value }))} placeholder="Latitude" className="rounded-lg border p-3" />
            <input name="longitude" type="number" step="any" required value={coordinates.longitude} onChange={(event) => setCoordinates((current) => ({ ...current, longitude: event.target.value }))} placeholder="Longitude" className="rounded-lg border p-3" />
            <button type="button" onClick={() => {
              if (!navigator.geolocation) {
                setError('Location services are not available in this browser.');
                return;
              }
              navigator.geolocation.getCurrentPosition(
                ({ coords: position }) => setCoordinates({
                  latitude: position.latitude.toFixed(6),
                  longitude: position.longitude.toFixed(6),
                }),
                () => setError('Location access was not granted. You can enter coordinates manually.'),
              );
            }} className="rounded-lg border border-[#b9c9bd] p-3 text-sm font-semibold text-[#29483d] sm:col-span-2">Use my current location</button>
            <button className="rounded-lg bg-slate-950 p-3 font-semibold text-white sm:col-span-2">Save profile</button>
          </form>
        </section>}
        {section === 'availability' && <section id="availability" className="dashboard-card scroll-mt-24 p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div><p className="dashboard-eyebrow">Booking hours</p><h2 className="dashboard-section-title mt-1">Weekly availability</h2></div>
            <p className="text-xs text-slate-500">Set one or more appointment windows for every day.</p>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((day, dayOfWeek) => {
              const windows = availability.filter((window) => window.dayOfWeek === dayOfWeek);
              return (
                <article key={day} className="rounded-2xl border border-[#e8ebe4] bg-[#fbfcf9] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold text-[#29483d]">{day}</h3>
                    <span className="text-xs text-slate-500">{windows.some((window) => window.isActive) ? 'Available' : 'Not scheduled'}</span>
                  </div>
                  <div className="mt-2 space-y-2">
                    {windows.map((window) => (
                      <div key={window._id} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-sm">
                        <span className={window.isActive ? 'text-slate-700' : 'text-slate-400 line-through'}>
                          {window.startTime}–{window.endTime}
                        </span>
                        <button type="button" onClick={() => void toggleAvailability(window)} className="text-xs font-semibold text-[#3d6656] hover:text-[#17372d]">
                          {window.isActive ? 'Pause' : 'Enable'}
                        </button>
                      </div>
                    ))}
                    {!windows.length && <p className="py-1 text-xs text-slate-400">No hours set for this day.</p>}
                  </div>
                  <form onSubmit={(event) => void saveAvailability(event, dayOfWeek)} className="mt-3 grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                    <label className="text-[11px] font-medium text-slate-500">From
                      <input name="startTime" type="time" required className="mt-1 w-full rounded-lg border bg-white p-2 text-sm" />
                    </label>
                    <label className="text-[11px] font-medium text-slate-500">To
                      <input name="endTime" type="time" required className="mt-1 w-full rounded-lg border bg-white p-2 text-sm" />
                    </label>
                    <button className="rounded-lg bg-[#1f493a] px-3 py-2 text-xs font-semibold text-white hover:bg-[#14372b]">Save</button>
                  </form>
                </article>
              );
            })}
          </div>
        </section>}
        {section === 'services' && <section className="grid gap-5">
          <div className="dashboard-card p-5 sm:p-6">
            <p className="dashboard-eyebrow">Grow your business</p>
            <h2 className="dashboard-section-title mt-1">Add a service</h2>
            <form onSubmit={createService} className="mt-4 space-y-3">
              <input name="title" required placeholder="Service title" className="w-full rounded-lg border p-3" />
              <select name="category" required className="w-full rounded-lg border p-3"><option value="">Choose category</option>{categories.map((category) => <option value={category._id} key={category._id}>{category.name}</option>)}</select>
              <textarea name="description" required minLength={10} placeholder="Service description" className="w-full rounded-lg border p-3" />
              <div className="grid grid-cols-2 gap-3"><input name="price" type="number" min="0" required placeholder="Price (PKR)" className="rounded-lg border p-3" /><input name="duration" type="number" min="1" required placeholder="Minutes" className="rounded-lg border p-3" /></div>
              <button className="rounded-lg bg-slate-950 px-4 py-3 font-semibold text-white">Publish service</button>
            </form>
          </div>
        </section>}
        {section === 'services' && <section id="services" className="dashboard-card scroll-mt-24 p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div><p className="dashboard-eyebrow">Your offerings</p><h2 className="dashboard-section-title mt-1">Your services</h2></div>
            <span className="text-xs text-slate-500">{services.length} listed</span>
          </div>
          <div className="mt-4 divide-y">
            {services.map((service) => (
              <div key={service._id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>{service.title} · PKR {service.price} · {service.isActive ? 'Active' : 'Inactive'}</span>
                  <div className="flex gap-4">
                    <button onClick={() => setEditingServiceId(editingServiceId === service._id ? '' : service._id)} className="text-sm text-cyan-800 underline">{editingServiceId === service._id ? 'Close editor' : 'Edit'}</button>
                    <button onClick={() => void toggleService(service._id, service.isActive)} className="text-sm text-cyan-800 underline">{service.isActive ? 'Deactivate' : 'Activate'}</button>
                  </div>
                </div>
                {editingServiceId === service._id && (
                  <form onSubmit={(event) => void saveService(event, service._id)} className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">
                    <input name="title" required defaultValue={service.title} placeholder="Service title" className="rounded-lg border p-3" />
                    <select name="category" required defaultValue={service.category} className="rounded-lg border p-3"><option value="">Choose category</option>{categories.map((category) => <option value={category._id} key={category._id}>{category.name}</option>)}</select>
                    <textarea name="description" required minLength={10} defaultValue={service.description} placeholder="Service description" className="rounded-lg border p-3 sm:col-span-2" />
                    <input name="price" type="number" min="0" required defaultValue={service.price} placeholder="Price (PKR)" className="rounded-lg border p-3" />
                    <input name="duration" type="number" min="1" required defaultValue={service.estimatedDurationMinutes} placeholder="Minutes" className="rounded-lg border p-3" />
                    <button className="rounded-lg bg-slate-950 p-3 font-semibold text-white sm:col-span-2">Save changes</button>
                  </form>
                )}
              </div>
            ))}
            {!services.length && <p className="py-3 text-slate-500">No services published yet. Your profile must be approved first.</p>}
          </div>
        </section>}
        {section === 'bookings' && <section id="bookings" className="dashboard-card scroll-mt-24 p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div><p className="dashboard-eyebrow">Your schedule</p><h2 className="dashboard-section-title mt-1">Booking requests</h2></div>
            <span className="text-xs text-slate-500">{bookings.length} total appointments</span>
          </div>
          <div className="mt-4 space-y-3">
            {bookings.map((booking) => (
              <article key={booking._id} className="rounded-lg border p-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-semibold">{booking.service?.title} · {booking.guestName ?? booking.customer?.name ?? 'Customer'}</p>
                    {(booking.guestPhone ?? booking.customer?.phone) && <p className="mt-1 text-sm text-slate-600">Contact: {booking.guestPhone ?? booking.customer?.phone}</p>}
                    <p className="text-sm text-slate-600">{new Date(booking.startAt).toLocaleString()} · {booking.status} · {booking.reference}</p>
                    {booking.proposedStartAt && <p className="mt-1 text-sm text-amber-800">Proposed time: {new Date(booking.proposedStartAt).toLocaleString()}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {booking.status === 'Pending' && <>
                      <button onClick={() => void setStatus(booking._id, 'Accepted')} className="rounded bg-green-700 px-3 py-2 text-white">Accept</button>
                      <button onClick={() => void setStatus(booking._id, 'Rejected')} className="rounded bg-red-700 px-3 py-2 text-white">Reject</button>
                    </>}
                    {booking.status === 'Accepted' && <button onClick={() => void setStatus(booking._id, 'Confirmed')} className="rounded bg-green-700 px-3 py-2 text-white">Confirm time</button>}
                    {booking.status === 'Confirmed' && <button onClick={() => void setStatus(booking._id, 'In Progress')} className="rounded bg-cyan-700 px-3 py-2 text-white">Start job</button>}
                    {booking.status === 'In Progress' && <button onClick={() => void setStatus(booking._id, 'Completed')} className="rounded bg-green-700 px-3 py-2 text-white">Mark complete</button>}
                  </div>
                </div>
                {['Pending', 'Accepted'].includes(booking.status) && (
                  <form onSubmit={(event) => void proposeNewTime(event, booking._id)} className="mt-4 flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-end">
                    <label className="flex-1 text-xs font-medium text-slate-600">Suggest another time
                      <input name="proposedStartAt" type="datetime-local" required min={localDateTimeMin()} className="mt-1 block w-full rounded-lg border p-2.5 text-sm" />
                    </label>
                    <button className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold">Propose time</button>
                  </form>
                )}
              </article>
            ))}
            {!bookings.length && <p className="text-slate-500">No bookings yet.</p>}
          </div>
        </section>}
        {section === 'messages' && <ChatPanel />}
      </div>
      </div>
      </div>
      </div>
    </main>
  );
}
