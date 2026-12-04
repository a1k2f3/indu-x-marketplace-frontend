'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { API_URL, apiRequest } from '@/lib/api';

type Conversation = {
  _id: string;
  vendor?: { businessName?: string };
  booking?: { reference?: string; service?: { title?: string } };
  lastMessageAt?: string;
};

type Message = {
  _id: string;
  text: string;
  isMine: boolean;
  createdAt: string;
};

type ChatPanelProps = {
  vendorId?: string;
  bookingId?: string;
  guestSessionToken?: string;
  onClose?: () => void;
};

async function chatRequest<T>(path: string, guestSessionToken?: string, options: RequestInit = {}): Promise<T> {
  if (!guestSessionToken) return apiRequest<T>(path, options);

  const headers = new Headers(options.headers);
  headers.set('x-guest-session', guestSessionToken);
  if (options.body) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.message ?? 'Chat request failed');
  return body as T;
}

export function ChatPanel({ vendorId, bookingId, guestSessionToken, onClose }: ChatPanelProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [connection, setConnection] = useState<'loading' | 'connected' | 'error'>('loading');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSelectedId('');

    const request = vendorId
      ? chatRequest<Conversation>(
          guestSessionToken ? '/chat/guest-conversations' : '/chat/conversations',
          guestSessionToken,
          {
          method: 'POST',
          body: JSON.stringify({ vendorId, bookingId }),
          },
        ).then((conversation) => [conversation])
      : guestSessionToken
        ? Promise.resolve([] as Conversation[])
        : apiRequest<Conversation[]>('/chat/conversations');

    void request
      .then((items) => {
        if (!active) return;
        setConversations(items);
        if (vendorId && items[0]) setSelectedId(items[0]._id);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load conversations');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [bookingId, guestSessionToken, vendorId]);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      setConnection('loading');
      return;
    }

    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setMessages([]);
    setConnection('loading');

    async function refreshMessages() {
      try {
        const path = guestSessionToken
          ? `/chat/guest-conversations/${selectedId}/messages`
          : `/chat/conversations/${selectedId}/messages`;
        const history = await chatRequest<Message[]>(path, guestSessionToken);
        if (!active) return;
        setMessages(history);
        setConnection('connected');
        setError('');
      } catch (cause) {
        if (!active) return;
        setConnection('error');
        setError(cause instanceof Error ? cause.message : 'Could not refresh messages');
      } finally {
        if (active) timer = setTimeout(() => void refreshMessages(), 5000);
      }
    }

    void refreshMessages();
    return () => {
      active = false;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [guestSessionToken, selectedId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = message.trim();
    if (!text || !selectedId || sending) return;

    setSending(true);
    setError('');
    try {
      const path = guestSessionToken
        ? `/chat/guest-conversations/${selectedId}/messages`
        : `/chat/conversations/${selectedId}/messages`;
      const sent = await chatRequest<Message>(path, guestSessionToken, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setMessages((current) => current.some((item) => item._id === sent._id) ? current : [...current, sent]);
      setMessage('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send message');
    } finally {
      setSending(false);
    }
  }

  const selectedConversation = conversations.find((item) => item._id === selectedId);

  return (
    <section className="overflow-hidden rounded-2xl border border-[#e4e9e3] bg-white shadow-sm" aria-label="Messages">
      <header className="flex items-center justify-between border-b border-[#edf0eb] px-5 py-4">
        <div>
          <h2 className="font-semibold text-[#29483d]">Messages</h2>
          <p className="mt-1 text-xs text-[#7c8981]">
            {connection === 'connected' ? 'Updates automatically' : connection === 'error' ? 'Retrying connection…' : 'Loading messages…'}
          </p>
        </div>
        {onClose && <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-sm text-[#68796f] hover:bg-[#f1f3ee]">Close</button>}
      </header>

      {error && <p role="alert" className="border-b border-red-100 bg-red-50 px-5 py-3 text-sm text-red-700">{error}</p>}

      <div className="grid min-h-72 md:grid-cols-[220px_1fr]">
        {!vendorId && (
          <aside className="border-b border-[#edf0eb] p-3 md:border-b-0 md:border-r">
            {loading ? <p className="p-3 text-sm text-[#7c8981]">Loading conversations…</p> : conversations.map((item) => (
              <button key={item._id} type="button" onClick={() => setSelectedId(item._id)} className={`mb-1 w-full rounded-xl px-3 py-3 text-left transition ${selectedId === item._id ? 'bg-[#eaf0e7]' : 'hover:bg-[#f5f6f2]'}`}>
                <span className="block truncate text-sm font-semibold text-[#29483d]">
                  {vendorId ? item.vendor?.businessName || 'Provider' : item.booking?.service?.title || item.booking?.reference || 'Customer conversation'}
                </span>
                <span className="mt-1 block truncate text-xs text-[#7c8981]">{item.booking?.service?.title || item.booking?.reference || 'Message thread'}</span>
              </button>
            ))}
            {!loading && conversations.length === 0 && <p className="p-3 text-sm text-[#7c8981]">No conversations yet.</p>}
          </aside>
        )}

        <div className="flex min-h-72 flex-col">
          <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5" aria-live="polite">
            {selectedConversation && (
              <p className="mb-4 text-xs font-medium text-[#89958d]">
                {vendorId
                  ? selectedConversation.vendor?.businessName || 'Provider'
                  : selectedConversation.booking?.service?.title || selectedConversation.booking?.reference || 'Conversation'}
              </p>
            )}
            {!selectedId && !loading && <p className="py-8 text-center text-sm text-[#7c8981]">Choose a conversation to view messages.</p>}
            {selectedId && connection === 'connected' && messages.length === 0 && <p className="py-8 text-center text-sm text-[#7c8981]">Start the conversation with a message.</p>}
            {messages.map((item) => {
              return (
                <div key={item._id} className={`flex ${item.isMine ? 'justify-end' : 'justify-start'}`}>
                  <article className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${item.isMine ? 'rounded-br-md bg-[#1f493a] text-white' : 'rounded-bl-md bg-[#f0f3ed] text-[#29483d]'}`}>
                    <p className="whitespace-pre-wrap break-words text-sm">{item.text}</p>
                    <time className={`mt-1 block text-right text-[10px] ${item.isMine ? 'text-white/65' : 'text-[#87938b]'}`} dateTime={item.createdAt}>
                      {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </time>
                  </article>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={(event) => void send(event)} className="flex gap-2 border-t border-[#edf0eb] p-3 sm:p-4">
            <label className="sr-only" htmlFor="chat-message">Write a message</label>
            <input id="chat-message" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={4000} disabled={!selectedId || sending} placeholder="Write a message…" className="min-w-0 flex-1 rounded-xl border border-[#dfe5dd] px-4 py-3 text-sm outline-none transition focus:border-[#809b86] disabled:bg-[#f5f6f2]" />
            <button type="submit" disabled={!selectedId || !message.trim() || sending} className="rounded-xl bg-[#1f493a] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#14372b] disabled:cursor-not-allowed disabled:opacity-50">
              {sending ? 'Sending…' : 'Send'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
