import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { X, Users, Mail } from 'lucide-react';

export type GroupDetail = {
  id: string;
  name: string;
  members: Array<{ id: string; email: string; name: string | null }>;
};

type Subscriber = {
  id: string;
  email: string;
  name: string | null;
  country: string | null;
  interested_category: string | null;
  interested_brand: string | null;
  lead_status: string | null;
  customer_type: string | null;
  budget_range: string | null;
  preferred_port: string | null;
  region: string | null;
  last_inquiry_at: string | null;
  locale: string;
  status: string;
  source?: string;
};

function displayText(value: string | null | undefined): string {
  const cleaned = value?.trim();
  return cleaned ? cleaned : '—';
}

function normalizeText(value: string | null | undefined): string {
  return value?.trim().toLowerCase() || '';
}

function uniqueOptions(subscribers: Subscriber[], field: keyof Subscriber): string[] {
  return Array.from(new Set(subscribers.map((sub) => String(sub[field] || '').trim()).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b));
}

export default function GroupModal({ editGroup, onClose, onSaved }: { editGroup: GroupDetail | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(editGroup?.name || '');
  const [customEmailsText, setCustomEmailsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [loadingSubscribers, setLoadingSubscribers] = useState(true);
  const [subscriberSearch, setSubscriberSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('all');
  const [localeFilter, setLocaleFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [brandFilter, setBrandFilter] = useState('all');
  const [leadStatusFilter, setLeadStatusFilter] = useState('all');
  const [customerTypeFilter, setCustomerTypeFilter] = useState('all');
  const [budgetFilter, setBudgetFilter] = useState('all');
  const [portFilter, setPortFilter] = useState('all');
  const [regionFilter, setRegionFilter] = useState('all');

  const [selectedEmails, setSelectedEmails] = useState<Set<string>>(
    new Set(editGroup?.members.map(m => m.email.toLowerCase()) || [])
  );

  useEffect(() => {
    fetch('/api/subscribers/admin/all?status=active')
      .then((r) => r.json() as Promise<{ data: Subscriber[] }>)
      .then((data) => setSubscribers(data.data || []))
      .catch(() => toast.error('Failed to load subscribers'))
      .finally(() => setLoadingSubscribers(false));
  }, []);

  const optionSets = useMemo(() => ({
    countries: uniqueOptions(subscribers, 'country'),
    categories: uniqueOptions(subscribers, 'interested_category'),
    brands: uniqueOptions(subscribers, 'interested_brand'),
    leadStatuses: uniqueOptions(subscribers, 'lead_status'),
    customerTypes: uniqueOptions(subscribers, 'customer_type'),
    budgets: uniqueOptions(subscribers, 'budget_range'),
    ports: uniqueOptions(subscribers, 'preferred_port'),
    regions: uniqueOptions(subscribers, 'region'),
  }), [subscribers]);

  const filteredSubscribers = useMemo(() => {
    const query = normalizeText(subscriberSearch);
    return subscribers.filter((sub) => {
      if (countryFilter !== 'all' && sub.country !== countryFilter) return false;
      if (localeFilter !== 'all' && sub.locale !== localeFilter) return false;
      if (categoryFilter !== 'all' && sub.interested_category !== categoryFilter) return false;
      if (brandFilter !== 'all' && sub.interested_brand !== brandFilter) return false;
      if (leadStatusFilter !== 'all' && sub.lead_status !== leadStatusFilter) return false;
      if (customerTypeFilter !== 'all' && sub.customer_type !== customerTypeFilter) return false;
      if (budgetFilter !== 'all' && sub.budget_range !== budgetFilter) return false;
      if (portFilter !== 'all' && sub.preferred_port !== portFilter) return false;
      if (regionFilter !== 'all' && sub.region !== regionFilter) return false;
      if (!query) return true;
      return [sub.email, sub.name, sub.country, sub.interested_category, sub.interested_brand, sub.lead_status, sub.customer_type, sub.budget_range, sub.preferred_port, sub.region, sub.source]
        .some((value) => normalizeText(value).includes(query));
    });
  }, [brandFilter, budgetFilter, categoryFilter, countryFilter, customerTypeFilter, leadStatusFilter, localeFilter, portFilter, regionFilter, subscriberSearch, subscribers]);

  const toggleEmail = (email: string) => {
    setSelectedEmails(prev => {
      const next = new Set(prev);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });
  };

  const selectFilteredSubscribers = () => {
    setSelectedEmails((current) => {
      const next = new Set(current);
      filteredSubscribers.forEach((sub) => next.add(sub.email.toLowerCase()));
      return next;
    });
  };

  const clearFilteredSubscribers = () => {
    setSelectedEmails((current) => {
      const next = new Set(current);
      filteredSubscribers.forEach((sub) => next.delete(sub.email.toLowerCase()));
      return next;
    });
  };

  const resetFilters = () => {
    setSubscriberSearch('');
    setCountryFilter('all');
    setLocaleFilter('all');
    setCategoryFilter('all');
    setBrandFilter('all');
    setLeadStatusFilter('all');
    setCustomerTypeFilter('all');
    setBudgetFilter('all');
    setPortFilter('all');
    setRegionFilter('all');
  };

  const handleSave = async () => {
    const customEmails = customEmailsText
      .split(/[\n,;\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes('@'));

    const allEmailsSet = new Set([...Array.from(selectedEmails), ...customEmails]);
    const finalEmails = Array.from(allEmailsSet);

    if (!name.trim()) { toast.error('Group name required'); return; }
    if (finalEmails.length === 0) { toast.error('Add at least one email'); return; }

    setSaving(true);
    try {
      const url = editGroup ? `/api/marketing/admin/groups/${editGroup.id}` : '/api/marketing/admin/groups';
      const method = editGroup ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), emails: finalEmails }),
      });

      if (!res.ok) {
        const data = await res.json() as { error?: string };
        throw new Error(data.error || 'Failed to save group');
      }

      toast.success(editGroup ? 'Group updated' : 'Group created');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save group');
    } finally {
      setSaving(false);
    }
  };

  const parsedCustomEmailCount = customEmailsText.split(/[\n,;\s]+/).filter(e => e.includes('@')).length;
  const totalCount = selectedEmails.size + parsedCustomEmailCount;

  const renderSelect = (label: string, value: string, setter: (value: string) => void, options: string[]) => (
    <label className="min-w-0">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <select value={value} onChange={(e) => setter(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500">
        <option value="all">All</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-6xl rounded-xl bg-white shadow-xl flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
        <div className="p-6 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-800">{editGroup ? 'Edit Group' : 'New Targeted Group'}</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={24} strokeWidth={2.5} /></button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">Group Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-100 transition-all font-medium" placeholder="e.g. Australia Excavator Segment" />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-6">
            <div className="flex flex-col min-h-0">
              <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <label className="block text-sm font-semibold text-slate-700 flex items-center gap-2"><Users size={16} className="text-amber-600" /> Segment Subscribers</label>
                  <div className="text-xs font-medium text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200">{filteredSubscribers.length} shown / {subscribers.length} total</div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3">
                  <label className="md:col-span-3 xl:col-span-2 min-w-0">
                    <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Search</span>
                    <input value={subscriberSearch} onChange={(e) => setSubscriberSearch(e.target.value)} placeholder="Email, name, country, brand, port..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500" />
                  </label>
                  {renderSelect('Country', countryFilter, setCountryFilter, optionSets.countries)}
                  {renderSelect('Locale', localeFilter, setLocaleFilter, ['en', 'ja'])}
                  {renderSelect('Category', categoryFilter, setCategoryFilter, optionSets.categories)}
                  {renderSelect('Brand', brandFilter, setBrandFilter, optionSets.brands)}
                  {renderSelect('Lead Status', leadStatusFilter, setLeadStatusFilter, optionSets.leadStatuses)}
                  {renderSelect('Customer Type', customerTypeFilter, setCustomerTypeFilter, optionSets.customerTypes)}
                  {renderSelect('Budget', budgetFilter, setBudgetFilter, optionSets.budgets)}
                  {renderSelect('Port', portFilter, setPortFilter, optionSets.ports)}
                  {renderSelect('Region', regionFilter, setRegionFilter, optionSets.regions)}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={selectFilteredSubscribers} className="rounded border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100">Select Filtered</button>
                  <button type="button" onClick={clearFilteredSubscribers} className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">Clear Filtered</button>
                  <button type="button" onClick={resetFilters} className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">Reset Filters</button>
                </div>
              </div>
              <div className="h-80 overflow-y-auto rounded-lg border border-slate-200 bg-white custom-scrollbar">
                <div className="sticky top-0 z-10 grid min-w-[1080px] grid-cols-[minmax(260px,1.4fr)_minmax(140px,0.8fr)_minmax(120px,0.7fr)_minmax(130px,0.8fr)_minmax(130px,0.8fr)_minmax(110px,0.6fr)_minmax(120px,0.7fr)] gap-4 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <span>Email</span><span>Name</span><span>Country</span><span>Category</span><span>Brand</span><span>Lead</span><span>Type</span>
                </div>
                {loadingSubscribers ? (
                  <div className="h-full flex items-center justify-center text-sm font-medium text-slate-400">Loading subscribers...</div>
                ) : filteredSubscribers.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-sm font-medium text-slate-400">No matching active subscribers found</div>
                ) : (
                  filteredSubscribers.map((sub) => {
                    const normalizedEmail = sub.email.toLowerCase();
                    const isChecked = selectedEmails.has(normalizedEmail);
                    return (
                      <label key={sub.id} className={`grid min-w-[1080px] cursor-pointer grid-cols-[minmax(260px,1.4fr)_minmax(140px,0.8fr)_minmax(120px,0.7fr)_minmax(130px,0.8fr)_minmax(130px,0.8fr)_minmax(110px,0.6fr)_minmax(120px,0.7fr)] items-center gap-4 border-b border-slate-100 px-3 py-3 transition-all last:border-0 ${isChecked ? 'bg-amber-50' : 'hover:bg-slate-50'}`}>
                        <span className="flex min-w-0 items-center gap-3">
                          <input type="checkbox" checked={isChecked} onChange={() => toggleEmail(normalizedEmail)} className="h-[18px] w-[18px] rounded border-slate-300 text-amber-600 focus:ring-amber-500 transition-colors" />
                          <span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-800" title={sub.email}>{sub.email}</span><span className="text-xs text-slate-500">Locale: {sub.locale.toUpperCase()}</span></span>
                        </span>
                        <span className="truncate text-sm text-slate-700">{displayText(sub.name)}</span>
                        <span className="truncate text-sm text-slate-700">{displayText(sub.country)}</span>
                        <span className="truncate text-sm text-slate-700">{displayText(sub.interested_category)}</span>
                        <span className="truncate text-sm text-slate-700">{displayText(sub.interested_brand)}</span>
                        <span className="truncate text-sm text-slate-700 capitalize">{displayText(sub.lead_status)}</span>
                        <span className="truncate text-sm text-slate-700 capitalize">{displayText(sub.customer_type)}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex flex-col min-h-0">
              <label className="mb-2 block text-sm font-semibold text-slate-700 flex items-center gap-2"><Mail size={16} className="text-amber-600" /> Additional Custom Emails</label>
              <textarea value={customEmailsText} onChange={(e) => setCustomEmailsText(e.target.value)} className="w-full flex-1 h-80 rounded-lg border border-slate-300 px-4 py-3 font-mono text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-100 resize-none transition-all" placeholder="alice@example.com&#10;bob@example.com" />
              <p className="mt-2 text-[11px] font-medium text-slate-500 leading-relaxed">Type or paste external emails separated by commas, spaces, or line breaks.</p>
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-slate-200 flex items-center justify-between rounded-b-xl shrink-0 bg-slate-50/50">
           <div className="text-sm text-slate-600"><span className="font-bold text-slate-900 bg-amber-100 text-amber-800 px-2 py-0.5 rounded mr-1">{totalCount}</span> recipient{totalCount !== 1 ? 's' : ''} added</div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-all shadow-sm">Cancel</button>
            <button type="button" onClick={handleSave} disabled={saving} className="rounded-lg bg-amber-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-amber-700 disabled:opacity-70 transition-all shadow-sm">{saving ? 'Saving...' : 'Save Group'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
