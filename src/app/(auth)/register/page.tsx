'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import Link from 'next/link';
import { notifyAuthenticationChanged } from '@/components/marketplace-frame';

export default function RegisterPage() {
  const [error, setError] = useState('');
  const [role, setRole] = useState('customer');

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('role') === 'vendor') {
      setRole('vendor');
    }
  }, []);

  return (
    <main className="dashboard-shell grid min-h-screen place-items-center px-5 py-10">
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setError('');
          const form = new FormData(event.currentTarget);
          try {
            const result = await apiRequest<{
              accessToken: string;
              refreshToken: string;
              user: { roles: string[] };
            }>('/auth/register', {
              method: 'POST',
              body: JSON.stringify({
                name: form.get('name'),
                phone: form.get('phone'),
                password: form.get('password'),
                role: form.get('role'),
              }),
            });
            localStorage.setItem('accessToken', result.accessToken);
            localStorage.setItem('refreshToken', result.refreshToken);
            localStorage.setItem('userRoles', result.user.roles.join(','));
            localStorage.setItem('activeRole', result.user.roles.includes('vendor') ? 'vendor' : 'customer');
            notifyAuthenticationChanged();
            window.location.href = result.user.roles.includes('vendor') ? '/vendor' : '/customer';
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Registration failed');
          }
        }}
        className="dashboard-card w-full max-w-md p-7 sm:p-9"
      >
        <Link href="/" className="inline-flex items-center gap-2 font-extrabold tracking-tight text-[#1f493a] no-underline"><span className="grid size-9 place-items-center rounded-xl bg-[#1f493a] text-[10px] text-white">IX</span>Indus<span className="text-[#e77c4a]">X</span></Link>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-[#a85e3b]">Get started</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Create your account</h1>
        <p className="mt-2 text-sm text-slate-500">Join your local community of customers and professionals.</p>
        {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <label className="mt-6 block text-sm font-medium">Name
          <input name="name" required className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3" />
        </label>
        <label className="mt-4 block text-sm font-medium">Phone number
          <input name="phone" required placeholder="+923001234567" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3" />
        </label>
        <label className="mt-4 block text-sm font-medium">Account type
          <select name="role" value={role} onChange={(event) => setRole(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3">
            <option value="customer">Customer</option>
            <option value="vendor">Vendor</option>
          </select>
        </label>
        <label className="mt-4 block text-sm font-medium">Password
          <input name="password" type="password" required minLength={8} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3" />
        </label>
        <button className="mt-6 w-full rounded-xl bg-[#1f493a] px-4 py-3 font-bold text-white hover:bg-[#14372b]">Create account</button>
        <p className="mt-5 text-center text-sm text-slate-500">Already have an account? <Link href="/login" className="font-semibold text-[#3d6656] underline underline-offset-2">Sign in</Link></p>
      </form>
    </main>
  );
}
