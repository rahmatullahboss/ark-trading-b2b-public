import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { formatSiteDate, formatSiteDateTime, formatSiteTime } from '../../lib/datetime';

interface Inquiry {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  product: string | null;
  message: string;
  source: 'contact' | 'product';
  locale: 'ja' | 'en';
  is_read: number;
  created_at: string;
  message_count?: number;
  last_replied_at?: string | null;
  last_message_at?: string | null;
}

interface InquiryMessage {
  id: string;
  inquiry_id: string;
  direction: 'inbound' | 'outbound';
  channel: 'form' | 'email' | 'reply';
  subject: string | null;
  body_text: string;
  body_html: string | null;
  sender_email: string;
  sender_name: string | null;
  recipient_email: string | null;
  created_at: string;
}

interface InquiryResponse {
  data: Inquiry[];
  total: number;
  unread: number;
  page: number;
  limit: number;
}

const THREAD_LOADING = 'loading';

function getChannelLabel(channel: InquiryMessage['channel']): string {
  if (channel === 'reply') return 'reply';
  if (channel === 'email') return 'email';
  return 'form';
}

function getReplyButtonLabel(isSending: boolean): string {
  return isSending ? 'Sending...' : 'Send reply';
}

export default function InquiryList() {
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [total, setTotal] = useState(0);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [threads, setThreads] = useState<Record<string, InquiryMessage[] | typeof THREAD_LOADING>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replySubjects, setReplySubjects] = useState<Record<string, string>>({});
  const [sendingReplies, setSendingReplies] = useState<Record<string, boolean>>({});

  const fetchInquiries = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '20',
        ...(showUnreadOnly ? { unread: 'true' } : {}),
      });
      const res = await fetch(`/api/inquiries?${params}`);
      if (!res.ok) throw new Error('Failed to fetch');
      const data: InquiryResponse = await res.json();
      setInquiries(data.data);
      setTotal(data.total);
      setUnread(data.unread);
    } catch (error) {
      console.error(error);
      toast.error('Failed to load inquiries');
    } finally {
      setLoading(false);
    }
  }, [page, showUnreadOnly]);

  useEffect(() => {
    void fetchInquiries();
  }, [fetchInquiries]);

  const fetchThread = useCallback(async (id: string) => {
    setThreads((prev) => ({ ...prev, [id]: THREAD_LOADING }));
    try {
      const res = await fetch(`/api/inquiries/${id}/messages`);
      if (!res.ok) throw new Error('Failed to fetch thread');
      const data = await res.json() as { data: InquiryMessage[] };
      setThreads((prev) => ({ ...prev, [id]: data.data }));
      setReplySubjects((prev) => {
        if (prev[id]) return prev;
        const latestInbound = [...data.data].reverse().find((message) => message.direction === 'inbound');
        return {
          ...prev,
          [id]: latestInbound?.subject || '',
        };
      });
    } catch (error) {
      console.error(error);
      setThreads((prev) => ({ ...prev, [id]: [] }));
      toast.error('Failed to load conversation thread');
    }
  }, []);

  const markAsRead = useCallback(async (id: string) => {
    try {
      await fetch(`/api/inquiries/${id}/read`, { method: 'PATCH' });
      setInquiries((prev) =>
        prev.map((inquiry) => inquiry.id === id ? { ...inquiry, is_read: 1 } : inquiry),
      );
      setUnread((prev) => Math.max(0, prev - 1));
    } catch (error) {
      console.error(error);
    }
  }, []);

  const toggleExpanded = useCallback(async (inquiry: Inquiry) => {
    const nextExpanded = expanded === inquiry.id ? null : inquiry.id;
    setExpanded(nextExpanded);

    if (nextExpanded !== inquiry.id) return;
    if (!inquiry.is_read) {
      void markAsRead(inquiry.id);
    }
    if (!threads[inquiry.id]) {
      await fetchThread(inquiry.id);
    }
  }, [expanded, fetchThread, markAsRead, threads]);

  const deleteInquiry = useCallback(async (id: string) => {
    if (!confirm('Delete this inquiry?')) return;

    try {
      const res = await fetch(`/api/inquiries/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      setInquiries((prev) => prev.filter((inquiry) => inquiry.id !== id));
      setTotal((prev) => Math.max(0, prev - 1));
      toast.success('Inquiry deleted');
    } catch (error) {
      console.error(error);
      toast.error('Failed to delete inquiry');
    }
  }, []);

  const sendReply = useCallback(async (inquiry: Inquiry) => {
    const message = replyDrafts[inquiry.id]?.trim();
    if (!message) {
      toast.error('Write a reply message first');
      return;
    }

    setSendingReplies((prev) => ({ ...prev, [inquiry.id]: true }));
    try {
      const res = await fetch(`/api/inquiries/${inquiry.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: replySubjects[inquiry.id] || undefined,
          message,
        }),
      });

      const data = await res.json() as { error?: string; message?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send reply');
      }

      setReplyDrafts((prev) => ({ ...prev, [inquiry.id]: '' }));
      setInquiries((prev) =>
        prev.map((item) => item.id === inquiry.id ? {
          ...item,
          last_replied_at: new Date().toISOString(),
          message_count: Number(item.message_count || 1) + 1,
        } : item),
      );
      await fetchThread(inquiry.id);
      toast.success(data.message || 'Reply sent successfully');
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : 'Failed to send reply');
    } finally {
      setSendingReplies((prev) => ({ ...prev, [inquiry.id]: false }));
    }
  }, [fetchThread, replyDrafts, replySubjects]);

  const totalPages = Math.ceil(total / 20);

  return (
    <div style={{ padding: '4rem 1rem 1rem 1rem', width: '100%', maxWidth: 1040, margin: '0 auto', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0 }}>
            Inquiries & Email Threads
            {unread > 0 && (
              <span style={{ background: '#ef4444', color: 'white', borderRadius: '999px', padding: '0.15rem 0.5rem', fontSize: '0.8rem', marginLeft: '0.5rem', verticalAlign: 'middle' }}>
                {unread} new
              </span>
            )}
          </h1>
          <p style={{ margin: '0.35rem 0 0', color: '#64748b', fontSize: '0.92rem' }}>
            Form inquiries and Brevo inbound emails now stay in one thread. Replies send directly from the admin panel.
          </p>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', cursor: 'pointer', flexShrink: 0 }}>
          <input
            type="checkbox"
            checked={showUnreadOnly}
            onChange={(event) => {
              setShowUnreadOnly(event.target.checked);
              setPage(1);
            }}
          />
          Unread only
        </label>
      </div>

      {loading ? (
        <p style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>Loading...</p>
      ) : inquiries.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>No inquiries yet.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {inquiries.map((inquiry) => {
            const isExpanded = expanded === inquiry.id;
            const thread = threads[inquiry.id];
            const isThreadLoading = thread === THREAD_LOADING;
            const messages = Array.isArray(thread) ? thread : [];

            return (
              <div
                key={inquiry.id}
                style={{
                  border: `1.5px solid ${inquiry.is_read ? '#e2e8f0' : '#3b82f6'}`,
                  borderRadius: '0.9rem',
                  padding: '1rem 1.25rem',
                  background: inquiry.is_read ? '#fff' : '#eff6ff',
                  transition: 'box-shadow 0.15s',
                }}
              >
                <button
                  type="button"
                  onClick={() => { void toggleExpanded(inquiry); }}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                      {!inquiry.is_read && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#3b82f6', flexShrink: 0 }} />}
                      <strong style={{ fontSize: '0.95rem' }}>{inquiry.name}</strong>
                      <span style={{
                        fontSize: '0.7rem',
                        padding: '0.1rem 0.4rem',
                        borderRadius: '4px',
                        background: inquiry.source === 'product' ? '#dbeafe' : '#dcfce7',
                        color: inquiry.source === 'product' ? '#1d4ed8' : '#166534',
                      }}>
                        {inquiry.source}
                      </span>
                      <span style={{ fontSize: '0.7rem', padding: '0.1rem 0.3rem', borderRadius: '4px', background: '#f1f5f9', color: '#64748b' }}>
                        {inquiry.locale.toUpperCase()}
                      </span>
                      <span style={{ fontSize: '0.7rem', padding: '0.1rem 0.4rem', borderRadius: '999px', background: '#e2e8f0', color: '#334155' }}>
                        {inquiry.message_count || 1} messages
                      </span>
                      {inquiry.last_replied_at && (
                        <span style={{ fontSize: '0.7rem', padding: '0.1rem 0.4rem', borderRadius: '999px', background: '#dcfce7', color: '#166534' }}>
                          replied
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      {formatSiteDate(inquiry.last_message_at || inquiry.created_at, 'ja-JP', { month: 'numeric' })} {formatSiteTime(inquiry.last_message_at || inquiry.created_at, 'ja-JP')}
                    </span>
                  </div>

                  <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0.4rem 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: isExpanded ? 'normal' : 'nowrap' }}>
                    {inquiry.product ? `📦 ${inquiry.product} — ` : ''}{inquiry.message}
                  </p>
                </button>

                {isExpanded && (
                  <div style={{ marginTop: '0.9rem', paddingTop: '0.9rem', borderTop: '1px solid #e2e8f0', fontSize: '0.875rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.6rem', marginBottom: '1rem' }}>
                      <div><strong>Email:</strong> <a href={`mailto:${inquiry.email}`}>{inquiry.email}</a></div>
                      {inquiry.phone && <div><strong>Phone:</strong> {inquiry.phone}</div>}
                      {inquiry.company && <div><strong>Company:</strong> {inquiry.company}</div>}
                      {inquiry.product && <div><strong>Product:</strong> {inquiry.product}</div>}
                    </div>

                    <div style={{ marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '1rem', flexWrap: 'wrap' }}>
                        <strong>Conversation</strong>
                        {inquiry.last_replied_at && (
                          <span style={{ color: '#166534', fontSize: '0.8rem' }}>
                            Last replied {formatSiteDateTime(inquiry.last_replied_at, 'ja-JP')}
                          </span>
                        )}
                      </div>

                      {isThreadLoading ? (
                        <div style={{ background: '#f8fafc', padding: '0.9rem', borderRadius: '0.7rem', color: '#64748b' }}>
                          Loading thread...
                        </div>
                      ) : messages.length === 0 ? (
                        <div style={{ background: '#f8fafc', padding: '0.9rem', borderRadius: '0.7rem', color: '#64748b' }}>
                          No thread messages found yet.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                          {messages.map((message) => (
                            <div
                              key={message.id}
                              style={{
                                background: message.direction === 'outbound' ? '#eff6ff' : '#f8fafc',
                                border: `1px solid ${message.direction === 'outbound' ? '#bfdbfe' : '#e2e8f0'}`,
                                borderRadius: '0.75rem',
                                padding: '0.9rem',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                  <strong>{message.direction === 'outbound' ? 'Ark Trading' : (message.sender_name || message.sender_email)}</strong>
                                  <span style={{ fontSize: '0.7rem', padding: '0.1rem 0.4rem', borderRadius: '999px', background: '#fff', color: '#475569', border: '1px solid #e2e8f0' }}>
                                    {getChannelLabel(message.channel)}
                                  </span>
                                </div>
                                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                  {formatSiteDateTime(message.created_at, 'ja-JP')}
                                </span>
                              </div>
                              {message.subject && (
                                <p style={{ margin: '0 0 0.35rem', fontSize: '0.82rem', color: '#475569' }}>
                                  <strong>Subject:</strong> {message.subject}
                                </p>
                              )}
                              <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, color: '#0f172a' }}>
                                {message.body_text}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '0.85rem', padding: '1rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                        <strong>Reply from admin</strong>
                        <span style={{ color: '#9a3412', fontSize: '0.8rem' }}>Sent through Brevo</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        <input
                          type="text"
                          value={replySubjects[inquiry.id] || ''}
                          onChange={(event) => {
                            const value = event.target.value;
                            setReplySubjects((prev) => ({ ...prev, [inquiry.id]: value }));
                          }}
                          placeholder="Subject (optional)"
                          style={{ width: '100%', padding: '0.7rem 0.8rem', borderRadius: '0.65rem', border: '1px solid #fdba74', background: '#fff' }}
                        />
                        <textarea
                          value={replyDrafts[inquiry.id] || ''}
                          onChange={(event) => {
                            const value = event.target.value;
                            setReplyDrafts((prev) => ({ ...prev, [inquiry.id]: value }));
                          }}
                          rows={6}
                          placeholder="Type your reply here..."
                          style={{ width: '100%', padding: '0.8rem', borderRadius: '0.65rem', border: '1px solid #fdba74', background: '#fff', resize: 'vertical', boxSizing: 'border-box', fontFamily: 'inherit' }}
                        />
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => { void sendReply(inquiry); }}
                            disabled={Boolean(sendingReplies[inquiry.id])}
                            style={{
                              padding: '0.55rem 1rem',
                              fontSize: '0.85rem',
                              background: sendingReplies[inquiry.id] ? '#94a3b8' : '#0f172a',
                              color: 'white',
                              borderRadius: '0.6rem',
                              border: 'none',
                              cursor: sendingReplies[inquiry.id] ? 'not-allowed' : 'pointer',
                            }}
                          >
                            {getReplyButtonLabel(Boolean(sendingReplies[inquiry.id]))}
                          </button>
                          <a
                            href={`mailto:${inquiry.email}`}
                            style={{ padding: '0.55rem 1rem', fontSize: '0.85rem', background: '#fff', color: '#0f172a', borderRadius: '0.6rem', border: '1px solid #cbd5e1', textDecoration: 'none' }}
                          >
                            Open mail app
                          </a>
                          <button
                            type="button"
                            onClick={() => { void deleteInquiry(inquiry.id); }}
                            style={{ padding: '0.55rem 1rem', fontSize: '0.85rem', background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '0.6rem', cursor: 'pointer' }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '1.5rem' }}>
          <button
            disabled={page <= 1}
            onClick={() => setPage((prev) => prev - 1)}
            style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: '1px solid #e2e8f0', background: '#fff', cursor: page > 1 ? 'pointer' : 'not-allowed' }}
          >
            ← Prev
          </button>
          <span style={{ padding: '0.4rem 0.8rem', fontSize: '0.875rem', color: '#64748b' }}>
            {page} / {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((prev) => prev + 1)}
            style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: '1px solid #e2e8f0', background: '#fff', cursor: page < totalPages ? 'pointer' : 'not-allowed' }}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
