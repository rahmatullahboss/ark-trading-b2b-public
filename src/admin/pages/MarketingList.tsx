import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Megaphone, Plus, AlertTriangle, Trash2 } from 'lucide-react';
import AdminPagination from '../components/AdminPagination';
import { formatSiteDate } from '../../lib/datetime';
import { readErrorMessage } from '../utils/readErrorMessage';

const PAGE_SIZE = 15;

type ManualEmail = {
  id: string;
  subject: string;
  recipient_type: string;
  status: string;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  created_at: string;
  sent_at: string | null;
};

type EmailStats = {
  total_emails: number;
  this_month: number;
  failed: number;
};

const statusColors: Record<string, string> = {
  sent: 'bg-emerald-100 text-emerald-700',
  partial: 'bg-amber-100 text-amber-700',
  failed: 'bg-red-100 text-red-700',
  processing: 'bg-blue-100 text-blue-700',
  draft: 'bg-slate-100 text-slate-600',
};

export default function MarketingList() {
  const [emails, setEmails] = useState<ManualEmail[]>([]);
  const [stats, setStats] = useState<EmailStats | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const fetchEmails = async () => {
    try {
      const res = await fetch(`/api/marketing/admin/emails?page=${page}&limit=${PAGE_SIZE}`);
      const data = await res.json() as { data: ManualEmail[]; total: number; stats: EmailStats };
      if (!res.ok) throw new Error('Failed to load');
      setEmails(data.data || []);
      setTotal(data.total || 0);
      setStats(data.stats || null);
    } catch {
      toast.error('Failed to load emails');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmails();
  }, [page]);

  const deleteEmail = async (id: string) => {
    if (!confirm('Delete this email record?')) return;
    try {
      const res = await fetch(`/api/marketing/admin/emails/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const message = await readErrorMessage(res, 'Failed to delete');
        throw new Error(message);
      }
      toast.success('Email deleted');
      fetchEmails();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading emails...</div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Megaphone className="text-amber-600" />
          <div>
            <h2 className="text-2xl font-bold text-slate-800">Email Marketing</h2>
            <p className="text-sm text-slate-500">Compose and send emails to anyone.</p>
          </div>
        </div>
        <Link
          to="/marketing/compose"
          className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 font-medium text-white transition hover:bg-amber-700"
        >
          <Plus size={18} />
          Compose
        </Link>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Total Sent</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{stats?.total_emails || 0}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">This Month</p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">{stats?.this_month || 0}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Failed</p>
          <p className="mt-2 text-3xl font-bold text-red-600">{stats?.failed || 0}</p>
        </div>
      </div>

      {/* Email Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-semibold text-slate-800">Sent Emails</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left">
            <thead className="bg-slate-50 text-sm text-slate-600">
              <tr>
                <th className="px-6 py-3 font-medium">Subject</th>
                <th className="px-6 py-3 font-medium">Recipients</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Sent</th>
                <th className="px-6 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {emails.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    No emails sent yet. Click "Compose" to send your first email.
                  </td>
                </tr>
              ) : (
                emails.map((email) => (
                  <tr key={email.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <Link to={`/marketing/${email.id}`} className="font-medium text-slate-800 hover:text-amber-600">
                        {email.subject}
                      </Link>
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      <span className="font-medium">{email.sent_count}</span>
                      <span className="text-slate-400">/{email.total_recipients}</span>
                      {email.failed_count > 0 && (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs text-red-600">
                          <AlertTriangle size={12} />
                          {email.failed_count} failed
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusColors[email.status] || 'bg-slate-100 text-slate-600'}`}>
                        {email.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      {email.sent_at ? formatSiteDate(email.sent_at, 'ja-JP', { month: 'numeric' }) : '-'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/marketing/${email.id}`}
                          className="text-sm font-medium text-amber-600 hover:text-amber-700"
                        >
                          View
                        </Link>
                        <button
                          type="button"
                          onClick={() => deleteEmail(email.id)}
                          className="inline-flex items-center gap-1 text-sm font-medium text-red-600 hover:text-red-700"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          label={`Showing ${emails.length > 0 ? (page - 1) * PAGE_SIZE + 1 : 0}-${Math.min(page * PAGE_SIZE, total)} of ${total} emails`}
        />
      </div>
    </div>
  );
}
