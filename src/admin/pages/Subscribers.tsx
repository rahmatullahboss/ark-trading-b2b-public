import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Edit3, Mail, Upload, Trash2, Send, History } from 'lucide-react';
import AdminPagination from '../components/AdminPagination';
import ConfirmModal from '../components/ConfirmModal';
import { formatSiteDate, formatSiteDateTime } from '../../lib/datetime';

const PAGE_SIZE = 15;

type Subscriber = {
  id: string;
  email: string;
  name: string | null;
  country: string | null;
  locale: 'en' | 'ja';
  status: 'active' | 'unsubscribed';
  source: string;
  created_at: string;
};

type Campaign = {
  id: string;
  resource_type: 'product' | 'blog';
  subject_en: string;
  status: string;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  created_at: string;
};

type SubscriberStats = {
  totals: {
    total: number;
    active: number;
    unsubscribed: number;
  };
  activeByLocale: Array<{ locale: string; total: number }>;
  recentCampaigns: Campaign[];
};

type AuditEvent = {
  id: string;
  event_type: string;
  email: string | null;
  actor_type: string | null;
  created_at: string;
  metadata: Record<string, unknown> | null;
};

type SubscribersResponse = {
  data?: Subscriber[];
  stats?: SubscriberStats;
  message?: string;
};

type SortOption = 'default' | 'country_asc' | 'country_desc' | 'name_asc' | 'email_asc' | 'added_newest' | 'added_oldest';
type EditForm = { name: string; country: string; locale: 'en' | 'ja' };

function displayText(value: string | null | undefined): string {
  const cleaned = value?.trim();
  return cleaned ? cleaned : '—';
}

function compareNullableText(a: string | null | undefined, b: string | null | undefined): number {
  const left = a?.trim().toLowerCase() || 'zzzzzzzz';
  const right = b?.trim().toLowerCase() || 'zzzzzzzz';
  return left.localeCompare(right);
}

export default function Subscribers() {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [stats, setStats] = useState<SubscriberStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [emails, setEmails] = useState('');
  const [locale, setLocale] = useState<'en' | 'ja'>('en');
  const [importing, setImporting] = useState(false);
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [editingSubscriber, setEditingSubscriber] = useState<Subscriber | null>(null);
  const [editForm, setEditForm] = useState<EditForm>({ name: '', country: '', locale: 'en' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [subscriberEvents, setSubscriberEvents] = useState<Record<string, AuditEvent[]>>({});
  const [campaignEvents, setCampaignEvents] = useState<Record<string, AuditEvent[]>>({});
  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    action: () => void;
    variant: 'danger' | 'warning' | 'info';
    confirmText?: string;
  }>({
    isOpen: false,
    title: '',
    message: '',
    action: () => {},
    variant: 'danger',
  });
  const [loadingSubscriberHistory, setLoadingSubscriberHistory] = useState<string | null>(null);
  const [loadingCampaignHistory, setLoadingCampaignHistory] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchSubscribers = async () => {
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.append('search', searchQuery);
      if (statusFilter !== 'all') params.append('status', statusFilter);

      const res = await fetch(`/api/subscribers/admin/all?${params.toString()}`);
      const data = (await res.json()) as SubscribersResponse;
      if (!res.ok) {
        throw new Error(data.message || 'Failed to load subscribers');
      }

      setSubscribers(data.data || []);
      setStats(data.stats || null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load subscribers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchSubscribers();
  }, [searchQuery, statusFilter]);

  const sortedSubscribers = useMemo(() => {
    const sorted = [...subscribers];

    sorted.sort((a, b) => {
      if (sortBy === 'country_asc') {
        return compareNullableText(a.country, b.country) || compareNullableText(a.name, b.name) || a.email.localeCompare(b.email);
      }
      if (sortBy === 'country_desc') {
        return compareNullableText(b.country, a.country) || compareNullableText(a.name, b.name) || a.email.localeCompare(b.email);
      }
      if (sortBy === 'name_asc') {
        return compareNullableText(a.name, b.name) || a.email.localeCompare(b.email);
      }
      if (sortBy === 'email_asc') {
        return a.email.localeCompare(b.email);
      }
      if (sortBy === 'added_oldest') {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortBy === 'added_newest') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }

      if (a.status === 'active' && b.status !== 'active') return -1;
      if (a.status !== 'active' && b.status === 'active') return 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return sorted;
  }, [subscribers, sortBy]);

  const totalPages = Math.max(Math.ceil(sortedSubscribers.length / PAGE_SIZE), 1);
  const visibleSubscribers = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return sortedSubscribers.slice(start, start + PAGE_SIZE);
  }, [page, sortedSubscribers]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const visibleIds = visibleSubscribers.map((subscriber) => subscriber.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const importSubscribers = async () => {
    if (!emails.trim()) {
      toast.error('Paste a list or upload a CSV file first.');
      return;
    }

    setImporting(true);

    try {
      const res = await fetch('/api/subscribers/admin/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emails, locale }),
      });
      const data = (await res.json()) as { message?: string };

      if (!res.ok) {
        throw new Error(data.message || 'Import failed');
      }

      toast.success(data.message || 'Subscribers imported');
      setEmails('');
      setSelectedFileName(null);
      void fetchSubscribers();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const reactivateImported = async () => {
    try {
      const res = await fetch('/api/subscribers/admin/reactivate-imported', { method: 'POST' });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        throw new Error(data.message || 'Failed to reactivate imported subscribers');
      }

      toast.success(data.message || 'Imported subscribers reactivated');
      void fetchSubscribers();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to reactivate imported subscribers');
    }
  };

  const reactivateSubscriber = async (id: string) => {
    try {
      const res = await fetch(`/api/subscribers/${id}/reactivate`, { method: 'POST' });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        throw new Error(data.message || 'Failed to reactivate subscriber');
      }

      toast.success(data.message || 'Subscriber reactivated');
      void fetchSubscribers();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to reactivate subscriber');
    }
  };

  const toggleSubscriberHistory = async (id: string) => {
    if (subscriberEvents[id]) {
      setSubscriberEvents((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
      return;
    }

    setLoadingSubscriberHistory(id);
    try {
      const res = await fetch(`/api/subscribers/admin/${id}/events`);
      const data = (await res.json()) as { data?: AuditEvent[] };
      if (!res.ok) {
        throw new Error('Failed to load subscriber history');
      }
      setSubscriberEvents((current) => ({ ...current, [id]: data.data || [] }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load subscriber history');
    } finally {
      setLoadingSubscriberHistory(null);
    }
  };

  const toggleCampaignHistory = async (id: string) => {
    if (campaignEvents[id]) {
      setCampaignEvents((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
      return;
    }

    setLoadingCampaignHistory(id);
    try {
      const res = await fetch(`/api/subscribers/admin/campaigns/${id}/events`);
      const data = (await res.json()) as { data?: AuditEvent[] };
      if (!res.ok) {
        throw new Error('Failed to load campaign history');
      }
      setCampaignEvents((current) => ({ ...current, [id]: data.data || [] }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load campaign history');
    } finally {
      setLoadingCampaignHistory(null);
    }
  };

  const unsubscribeSubscriber = async (id: string) => {
    setConfirmConfig({
      isOpen: true,
      title: 'Unsubscribe',
      message: 'Unsubscribe this email from future updates?',
      variant: 'warning',
      confirmText: 'Unsubscribe',
      action: async () => {
        try {
          const res = await fetch(`/api/subscribers/${id}`, { method: 'DELETE' });
          if (res.ok) {
            toast.success('Subscriber unsubscribed');
            void fetchSubscribers();
          } else {
            toast.error('Failed to unsubscribe');
          }
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Failed to unsubscribe');
        }
      },
    });
  };

  const deleteSubscriber = async (id: string) => {
    setConfirmConfig({
      isOpen: true,
      title: 'Permanently Delete',
      message: 'Permanently delete this subscriber? This action cannot be undone.',
      variant: 'danger',
      confirmText: 'Delete',
      action: async () => {
        try {
          const res = await fetch(`/api/subscribers/admin/${id}/hard`, { method: 'DELETE' });
          if (res.ok) {
            toast.success('Subscriber deleted permanently');
            void fetchSubscribers();
          } else {
            toast.error('Failed to delete');
          }
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Failed to delete');
        }
      },
    });
  };

  const loadImportFile = async (file: File) => {
    const text = await file.text();
    setEmails(text);
    setSelectedFileName(file.name);
    toast.success(`${file.name} loaded. Review then import.`);
  };

  const openEditSubscriber = (subscriber: Subscriber) => {
    setEditingSubscriber(subscriber);
    setEditForm({
      name: subscriber.name || '',
      country: subscriber.country || '',
      locale: subscriber.locale,
    });
  };

  const saveSubscriberContact = async () => {
    if (!editingSubscriber) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/subscribers/admin/${editingSubscriber.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editForm.name,
          country: editForm.country,
          locale: editForm.locale,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) throw new Error(data.message || 'Failed to update subscriber');

      toast.success(data.message || 'Subscriber updated');
      setEditingSubscriber(null);
      void fetchSubscribers();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update subscriber');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleBulkAction = async (action: 'delete' | 'unsubscribe' | 'reactivate') => {
    if (selectedIds.length === 0) return;

    const count = selectedIds.length;
    const title = action === 'delete'
      ? 'Delete Subscribers'
      : action === 'unsubscribe'
        ? 'Unsubscribe Subscribers'
        : 'Reactivate Subscribers';
    const message = action === 'delete'
      ? `Permanently delete ${count} subscribers?`
      : action === 'unsubscribe'
        ? `Unsubscribe ${count} subscribers?`
        : `Reactivate ${count} subscribers?`;
    const variant: 'danger' | 'warning' | 'info' = action === 'delete' ? 'danger' : action === 'unsubscribe' ? 'warning' : 'info';

    setConfirmConfig({
      isOpen: true,
      title,
      message,
      variant,
      confirmText: title.split(' ')[0],
      action: async () => {
        try {
          const res = await fetch('/api/subscribers/admin/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: selectedIds, action }),
          });
          if (res.ok) {
            toast.success(`Successfully processed ${count} subscribers`);
            setSelectedIds([]);
            void fetchSubscribers();
          } else {
            toast.error('Bulk action failed');
          }
        } catch {
          toast.error('Network error during bulk action');
        }
      },
    });
  };

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((current) => current.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((current) => Array.from(new Set([...current, ...visibleIds])));
    }
  };

  const toggleSelect = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((selectedId) => selectedId !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading subscribers...</div>;

  return (
    <div className="space-y-6">
      <ConfirmModal
        isOpen={confirmConfig.isOpen}
        title={confirmConfig.title}
        message={confirmConfig.message}
        variant={confirmConfig.variant}
        confirmText={confirmConfig.confirmText}
        onConfirm={confirmConfig.action}
        onCancel={() => setConfirmConfig({ ...confirmConfig, isOpen: false })}
      />

      {editingSubscriber && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" onClick={() => setEditingSubscriber(null)}>
          <form
            className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault();
              void saveSubscriberContact();
            }}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-800">Edit Subscriber</h3>
                <p className="mt-1 text-sm text-slate-500">{editingSubscriber.email}</p>
              </div>
              <button type="button" onClick={() => setEditingSubscriber(null)} className="text-sm font-medium text-slate-500 hover:text-slate-800">
                Close
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">Customer Name</label>
                <input
                  value={editForm.name}
                  onChange={(event) => setEditForm((current) => ({ ...current, name: event.target.value }))}
                  placeholder="e.g. John Smith"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Country</label>
                <input
                  value={editForm.country}
                  onChange={(event) => setEditForm((current) => ({ ...current, country: event.target.value }))}
                  placeholder="e.g. Australia"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Locale</label>
                <select
                  value={editForm.locale}
                  onChange={(event) => setEditForm((current) => ({ ...current, locale: event.target.value as 'en' | 'ja' }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  <option value="en">English</option>
                  <option value="ja">Japanese</option>
                </select>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-slate-200 pt-4">
              <button type="button" onClick={() => setEditingSubscriber(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" disabled={savingEdit} className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-70">
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="flex items-center gap-3">
        <Mail className="text-amber-600" />
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Subscribers</h2>
          <p className="text-sm text-slate-500">Import and manage mailing list contacts for product and blog updates.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Total</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{stats?.totals.total || 0}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Active</p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">{stats?.totals.active || 0}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Unsubscribed</p>
          <p className="mt-2 text-3xl font-bold text-slate-600">{stats?.totals.unsubscribed || 0}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Locale Mix</p>
          <div className="mt-2 space-y-1 text-sm font-medium text-slate-700">
            {(stats?.activeByLocale || []).map((row) => (
              <div key={row.locale} className="flex items-center justify-between">
                <span>{row.locale.toUpperCase()}</span>
                <span>{row.total}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Upload size={18} className="text-amber-600" />
          <h3 className="text-lg font-semibold text-slate-800">Bulk Import</h3>
        </div>
        <p className="mt-2 text-sm text-slate-500">
          Paste emails separated by comma, space, or line break, or upload a CSV with <span className="font-semibold">email</span>, <span className="font-semibold">name</span>, and <span className="font-semibold">country</span> columns.
        </p>
        <div className="mt-4 flex flex-col gap-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void loadImportFile(file);
              e.currentTarget.value = '';
            }}
          />
          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-800">CSV import</p>
              <p className="text-xs text-slate-500">
                Supports CSV with email, name, country headers, or plain email lists.
                {selectedFileName ? ` Loaded: ${selectedFileName}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-amber-500 hover:text-amber-600"
            >
              <Upload size={16} />
              Choose CSV
            </button>
          </div>
          <textarea
            value={emails}
            onChange={(e) => setEmails(e.target.value)}
            rows={8}
            placeholder="email,name,country&#10;alice@example.com,Alice Smith,USA&#10;bob@example.com,Bob Lee,Australia"
            className="w-full rounded-xl border border-slate-300 px-4 py-3 font-mono text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-100"
          />
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium text-slate-700">Default locale</label>
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value as 'en' | 'ja')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="en">English</option>
                <option value="ja">Japanese</option>
              </select>
            </div>
            <button
              type="button"
              onClick={importSubscribers}
              disabled={importing}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 font-medium text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <Upload size={18} />
              {importing ? 'Importing...' : 'Import Subscribers'}
            </button>
          </div>
        </div>
      </div>

      {(stats?.totals.unsubscribed || 0) > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-semibold text-slate-800">Imported contacts are currently unsubscribed</p>
            <p className="text-sm text-slate-600">Admin-imported contacts can be reactivated in one click so they receive future product and news emails again.</p>
          </div>
          <button
            type="button"
            onClick={reactivateImported}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            Reactivate Imported Contacts
          </button>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.4fr,0.9fr]">
        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h3 className="text-lg font-semibold text-slate-800">Current List</h3>
              <p className="text-xs text-slate-500">Name and country help identify who each email belongs to.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                placeholder="Search name, email, country..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
              <select
                value={sortBy}
                onChange={(e) => { setSortBy(e.target.value as SortOption); setPage(1); }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                <option value="default">Default Sort</option>
                <option value="country_asc">Sort by Country A-Z</option>
                <option value="country_desc">Sort by Country Z-A</option>
                <option value="name_asc">Sort by Name A-Z</option>
                <option value="email_asc">Sort by Email A-Z</option>
                <option value="added_newest">Newest Added</option>
                <option value="added_oldest">Oldest Added</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="unsubscribed">Unsubscribed</option>
              </select>
            </div>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-col gap-3 border-b border-amber-200 bg-amber-50 px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm font-medium text-amber-800">{selectedIds.length} selected</span>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => handleBulkAction('reactivate')} className="whitespace-nowrap rounded bg-emerald-600 px-3 py-1.5 text-xs text-white hover:bg-emerald-700">Reactivate</button>
                <button onClick={() => handleBulkAction('unsubscribe')} className="whitespace-nowrap rounded bg-slate-600 px-3 py-1.5 text-xs text-white hover:bg-slate-700">Unsubscribe</button>
                <button onClick={() => handleBulkAction('delete')} className="whitespace-nowrap rounded bg-red-600 px-3 py-1.5 text-xs text-white hover:bg-red-700">Delete</button>
              </div>
            </div>
          )}

          <div className="max-h-[550px] overflow-auto">
            <table className="relative w-full min-w-[1220px] text-left">
              <thead className="sticky top-0 z-10 bg-slate-50 text-sm text-slate-600 shadow-sm">
                <tr>
                  <th className="w-10 whitespace-nowrap px-6 py-3">
                    <input
                      type="checkbox"
                      className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium">Name</th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium">Email</th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium">Country</th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium">Locale</th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium">Status</th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium">Source</th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium">Added</th>
                  <th className="whitespace-nowrap px-6 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sortedSubscribers.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-8 text-center text-slate-500">No subscribers yet.</td>
                  </tr>
                ) : (
                  visibleSubscribers.map((subscriber) => (
                    <Fragment key={subscriber.id}>
                      <tr>
                        <td className="px-6 py-4">
                          <input
                            type="checkbox"
                            className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                            checked={selectedIds.includes(subscriber.id)}
                            onChange={() => toggleSelect(subscriber.id)}
                          />
                        </td>
                        <td className="px-6 py-4 font-medium text-slate-800 whitespace-nowrap">{displayText(subscriber.name)}</td>
                        <td className="px-6 py-4 font-medium text-slate-800 whitespace-nowrap">{subscriber.email}</td>
                        <td className="px-6 py-4 text-slate-600 whitespace-nowrap">{displayText(subscriber.country)}</td>
                        <td className="px-6 py-4 text-slate-600">{subscriber.locale.toUpperCase()}</td>
                        <td className="px-6 py-4">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            subscriber.status === 'active'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}>
                            {subscriber.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-600">{subscriber.source}</td>
                        <td className="px-6 py-4 text-slate-600 whitespace-nowrap">{formatSiteDate(subscriber.created_at, 'ja-JP', { month: 'numeric' })}</td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-3">
                            <button
                              type="button"
                              onClick={() => openEditSubscriber(subscriber)}
                              className="inline-flex items-center gap-1 text-sm font-medium text-amber-600 hover:text-amber-700"
                            >
                              <Edit3 size={15} />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSubscriberHistory(subscriber.id)}
                              className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-800"
                            >
                              <History size={15} />
                              {loadingSubscriberHistory === subscriber.id ? 'Loading...' : subscriberEvents[subscriber.id] ? 'Hide History' : 'History'}
                            </button>
                            {subscriber.status === 'active' ? (
                              <button
                                type="button"
                                onClick={() => unsubscribeSubscriber(subscriber.id)}
                                className="inline-flex items-center gap-1 text-sm font-medium text-red-600 hover:text-red-700"
                              >
                                <Trash2 size={16} />
                                Unsubscribe
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => reactivateSubscriber(subscriber.id)}
                                  className="inline-flex items-center gap-1 text-sm font-medium text-emerald-600 hover:text-emerald-700"
                                >
                                  <Upload size={16} />
                                  Reactivate
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteSubscriber(subscriber.id)}
                                  className="inline-flex items-center gap-1 text-sm font-medium text-red-600 hover:text-red-700"
                                >
                                  <Trash2 size={16} />
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                      {subscriberEvents[subscriber.id] && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={9} className="px-6 py-4">
                            <div className="space-y-2">
                              {subscriberEvents[subscriber.id].length === 0 ? (
                                <p className="text-sm text-slate-500">No audit events found.</p>
                              ) : (
                                subscriberEvents[subscriber.id].map((event) => (
                                  <div key={event.id} className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{event.event_type}</span>
                                      {event.actor_type && <span className="text-xs uppercase tracking-wide text-slate-400">{event.actor_type}</span>}
                                      <span className="text-xs text-slate-400">{formatSiteDateTime(event.created_at, 'ja-JP')}</span>
                                    </div>
                                    {event.metadata && (
                                      <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-md bg-slate-50 p-2 text-xs text-slate-500">{JSON.stringify(event.metadata, null, 2)}</pre>
                                    )}
                                  </div>
                                ))
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <AdminPagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            label={`Showing ${(page - 1) * PAGE_SIZE + 1}-${Math.min(page * PAGE_SIZE, sortedSubscribers.length)} of ${sortedSubscribers.length} subscribers`}
          />
        </div>

        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-6 py-4">
            <div className="flex items-center gap-2">
              <Send size={18} className="text-amber-600" />
              <h3 className="text-lg font-semibold text-slate-800">Recent Campaigns</h3>
            </div>
          </div>
          <div className="divide-y divide-slate-200">
            {(stats?.recentCampaigns || []).length === 0 ? (
              <div className="px-6 py-8 text-sm text-slate-500">No campaigns sent yet.</div>
            ) : (
              stats?.recentCampaigns.map((campaign) => (
                <div key={campaign.id} className="px-6 py-4">
                  <p className="font-semibold text-slate-800">{campaign.subject_en}</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 uppercase tracking-wide">{campaign.resource_type}</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1">{campaign.status}</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1">sent {campaign.sent_count}/{campaign.total_recipients}</span>
                    {campaign.failed_count > 0 && (
                      <span className="rounded-full bg-red-50 px-2.5 py-1 text-red-600">failed {campaign.failed_count}</span>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-slate-400">{formatSiteDateTime(campaign.created_at, 'ja-JP')}</p>
                  <button
                    type="button"
                    onClick={() => toggleCampaignHistory(campaign.id)}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-800"
                  >
                    <History size={14} />
                    {loadingCampaignHistory === campaign.id ? 'Loading...' : campaignEvents[campaign.id] ? 'Hide Audit' : 'View Audit'}
                  </button>
                  {campaignEvents[campaign.id] && (
                    <div className="mt-3 space-y-2">
                      {campaignEvents[campaign.id].length === 0 ? (
                        <p className="text-xs text-slate-400">No audit events found.</p>
                      ) : (
                        campaignEvents[campaign.id].map((event) => (
                          <div key={event.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-slate-700">{event.event_type}</span>
                              <span className="text-slate-400">{formatSiteDateTime(event.created_at, 'ja-JP')}</span>
                            </div>
                            {event.email && <p className="mt-1 text-slate-500">{event.email}</p>}
                            {event.metadata && (
                              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-md bg-white p-2 text-[11px] text-slate-500">{JSON.stringify(event.metadata, null, 2)}</pre>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
