import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, RefreshCw, CheckCircle, XCircle, Clock, Trash2 } from 'lucide-react';
import { formatSiteDateTime } from '../../lib/datetime';
import { readErrorMessage } from '../utils/readErrorMessage';

type Recipient = {
  id: string;
  email: string;
  status: string;
  provider_message_id: string | null;
  error: string | null;
  sent_at: string | null;
};

type EmailDetail = {
  id: string;
  subject: string;
  body_html: string;
  recipient_type: string;
  status: string;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  created_at: string;
  sent_at: string | null;
  recipients: Recipient[];
  events?: AuditEvent[];
};

type AuditEvent = {
  id: string;
  event_type: string;
  email: string | null;
  actor_type: string | null;
  created_at: string;
  metadata: Record<string, unknown> | null;
};

const statusConfig: Record<string, { icon: typeof CheckCircle; color: string; bg: string }> = {
  sent: { icon: CheckCircle, color: 'text-emerald-600', bg: 'bg-emerald-100 text-emerald-700' },
  failed: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-100 text-red-700' },
  pending: { icon: Clock, color: 'text-slate-500', bg: 'bg-slate-100 text-slate-600' },
  partial: { icon: RefreshCw, color: 'text-amber-600', bg: 'bg-amber-100 text-amber-700' },
  processing: { icon: RefreshCw, color: 'text-blue-600', bg: 'bg-blue-100 text-blue-700' },
};

export default function MarketingDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [email, setEmail] = useState<EmailDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [resending, setResending] = useState(false);

  const fetchEmail = async ({ redirectOnError = true }: { redirectOnError?: boolean } = {}) => {
    try {
      const res = await fetch(`/api/marketing/admin/emails/${id}`);
      if (!res.ok) throw new Error('Not found');
      const data = (await res.json()) as EmailDetail;
      setEmail(data);
    } catch {
      if (redirectOnError) {
        toast.error('Email not found');
        navigate('/marketing');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchEmail();
  }, [id]);

  useEffect(() => {
    if (email?.status !== 'processing') return;

    const intervalId = window.setInterval(() => {
      void fetchEmail({ redirectOnError: false });
    }, 2000);

    return () => window.clearInterval(intervalId);
  }, [id, email?.status]);

  const handleResend = async () => {
    if (!confirm('Resend email to all failed recipients?')) return;
    setResending(true);
    try {
      const res = await fetch(`/api/marketing/admin/emails/${id}/resend`, { method: 'POST' });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) throw new Error();
      toast.success(data.message || 'Resent successfully');
      fetchEmail();
    } catch {
      toast.error('Failed to resend');
    } finally {
      setResending(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Delete this email record permanently?')) return;
    try {
      const res = await fetch(`/api/marketing/admin/emails/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const message = await readErrorMessage(res, 'Failed to delete');
        throw new Error(message);
      }
      toast.success('Email deleted');
      navigate('/marketing');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading...</div>;
  if (!email) return null;

  const failedCount = email.recipients.filter((r) => r.status === 'failed').length;
  const emailStatus = statusConfig[email.status] || statusConfig.pending;
  const StatusIcon = emailStatus.icon;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/marketing" className="text-slate-400 hover:text-slate-600">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h2 className="text-2xl font-bold text-slate-800">{email.subject}</h2>
            <p className="text-sm text-slate-500">
              Sent {email.sent_at ? formatSiteDateTime(email.sent_at, 'ja-JP') : 'N/A'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {failedCount > 0 && (
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-70"
            >
              <RefreshCw size={16} className={resending ? 'animate-spin' : ''} />
              {resending ? 'Resending...' : `Resend ${failedCount} Failed`}
            </button>
          )}
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            <Trash2 size={14} />
            Delete
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Status</p>
          <div className="mt-1 flex items-center gap-2">
            <StatusIcon size={18} className={emailStatus.color} />
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${emailStatus.bg}`}>
              {email.status}
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Total Recipients</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{email.total_recipients}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Sent</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">{email.sent_count}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Failed</p>
          <p className="mt-1 text-2xl font-bold text-red-600">{email.failed_count}</p>
        </div>
      </div>

      {/* Email preview */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-semibold text-slate-800">Email Preview</h3>
        </div>
        <div className="p-0">
          <iframe
            title="Email content preview"
            className="h-[450px] w-full border-0"
            srcDoc={`
              <div style="font-family: Inter, Arial, sans-serif; background:#f8fafc; padding:24px; color:#0f172a;">
                <div style="max-width:640px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:20px; overflow:hidden;">
                  <div style="background:#0f172a; color:#ffffff; padding:32px 28px;">
                    <p style="margin:0 0 8px; font-size:12px; letter-spacing:0.22em; text-transform:uppercase; color:#fecaca;">Ark Trading</p>
                    <h1 style="margin:0; font-size:26px; line-height:1.3;">${email.subject.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</h1>
                  </div>
                  <div style="padding:28px; font-size:15px; line-height:1.7; color:#0f172a;">
                    ${email.body_html}
                  </div>
                  <div style="padding:20px 28px; border-top:1px solid #e2e8f0; background:#f8fafc; font-size:13px; color:#475569;">
                    <p style="margin:0;">Ark Trading LLC</p>
                  </div>
                </div>
              </div>
            `}
            sandbox=""
          />
        </div>
      </div>

      {/* Recipients table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-semibold text-slate-800">
            Recipients ({email.recipients.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left">
            <thead className="bg-slate-50 text-sm text-slate-600">
              <tr>
                <th className="px-6 py-3 font-medium">Email</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Error</th>
                <th className="px-6 py-3 font-medium">Sent At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {email.recipients.map((r) => {
                const rStatus = statusConfig[r.status] || statusConfig.pending;
                const RIcon = rStatus.icon;
                return (
                  <tr key={r.id}>
                    <td className="px-6 py-3 text-sm font-medium text-slate-800">{r.email}</td>
                    <td className="px-6 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${rStatus.bg}`}>
                        <RIcon size={12} />
                        {r.status}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-xs text-red-600">
                      {r.error ? (r.error.length > 80 ? `${r.error.slice(0, 80)}...` : r.error) : '-'}
                    </td>
                    <td className="px-6 py-3 text-sm text-slate-500">
                      {r.sent_at ? formatSiteDateTime(r.sent_at, 'ja-JP') : '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-semibold text-slate-800">Audit Trail</h3>
        </div>
        <div className="space-y-3 px-6 py-4">
          {(email.events || []).length === 0 ? (
            <p className="text-sm text-slate-500">No audit events recorded yet.</p>
          ) : (
            email.events?.map((event) => (
              <div key={event.id} className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700">{event.event_type}</span>
                  {event.actor_type && <span className="text-xs uppercase tracking-wide text-slate-400">{event.actor_type}</span>}
                  <span className="text-xs text-slate-400">{formatSiteDateTime(event.created_at, 'ja-JP')}</span>
                </div>
                {event.email && <p className="mt-1 text-sm text-slate-600">{event.email}</p>}
                {event.metadata && (
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-md bg-white p-2 text-xs text-slate-500">{JSON.stringify(event.metadata, null, 2)}</pre>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
