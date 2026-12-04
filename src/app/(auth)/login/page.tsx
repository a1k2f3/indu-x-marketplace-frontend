'use client';

import { FormEvent, useState } from 'react';
import { apiRequest } from '@/lib/api';
import Link from 'next/link';
import { notifyAuthenticationChanged } from '@/components/marketplace-frame';

export default function LoginPage() {
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiRequest<{
        accessToken: string;
        refreshToken: string;
        user: { roles: string[] };
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          phone: form.get('phone'),
          password: form.get('password'),
        }),
      });
      localStorage.setItem('accessToken', result.accessToken);
      localStorage.setItem('refreshToken', result.refreshToken);
      localStorage.setItem('userRoles', result.user.roles.join(','));
      localStorage.setItem('activeRole', result.user.roles.includes('vendor') ? 'vendor' : 'customer');
      notifyAuthenticationChanged();
      window.location.href = result.user.roles.includes('vendor')
        ? '/vendor'
        : '/customer';
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Login failed');
    }
  }

  return (
    <main className="dashboard-shell grid min-h-screen place-items-center px-5 py-10">
      <form onSubmit={submit} className="dashboard-card w-full max-w-md p-7 sm:p-9">
        <Link href="/" className="inline-flex items-center gap-2 font-extrabold tracking-tight text-[#1f493a] no-underline"><span className="grid size-9 place-items-center rounded-xl bg-[#1f493a] text-[10px] text-white">IX</span>Indus<span className="text-[#e77c4a]">X</span></Link>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-[#a85e3b]">Welcome back</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Sign in to your account</h1>
        <p className="mt-2 text-sm text-slate-500">Pick up where you left off with your bookings and providers.</p>
        {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <label className="mt-6 block text-sm font-medium">
          Phone number
          <input name="phone" required placeholder="+923001234567" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3" />
        </label>
        <label className="mt-4 block text-sm font-medium">
          Password
          <input name="password" type="password" required minLength={8} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3" />
        </label>
        <button className="mt-6 w-full rounded-xl bg-[#1f493a] px-4 py-3 font-bold text-white hover:bg-[#14372b]">Sign in</button>
        <p className="mt-5 text-center text-sm text-slate-500">New to IndusX? <Link href="/register" className="font-semibold text-[#3d6656] underline underline-offset-2">Create an account</Link></p>
      </form>
    </main>
  );
}
