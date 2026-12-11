import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Send, Users, UserPlus, FolderOpen, Eye, X, Plus, Trash2, Check, Paperclip,
} from 'lucide-react';
import TipTapEditor from '../components/TipTapEditor';
import { fileToBase64Attachment, type Base64Attachment, MAX_ATTACHMENT_BYTES } from '../../lib/emailAttachments';
import { readErrorMessage } from '../utils/readErrorMessage';
import { splitDeliverableEmails } from '../../lib/emailValidation';

type Subscriber = {
  id: string;
  email: string;
  name: string | null;
  country: string | null;
  locale: string;
  status: string;
};

function displayText(value: string | null | undefined): string {
  const cleaned = value?.trim();
  return cleaned ? cleaned : '—';
}

type Group = {
  id: string;
  name: string;
  member_count: number;
};

type RecipientTab = 'custom' | 'subscribers' | 'group';

import GroupModal, { type GroupDetail } from '../components/GroupModal';

// Preview modal
function PreviewModal({ subject, html, onClose }: { subject: string; html: string; onClose: () => void }) {
  const fullHtml = `
    <div style="font-family: Inter, Arial, sans-serif; background:#f8fafc; padding:24px; color:#0f172a;">
      <div style="max-width:640px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:20px; overflow:hidden;">
        <div style="background:#0f172a; color:#ffffff; padding:32px 28px;">
          <p style="margin:0 0 8px; font-size:12px; letter-spacing:0.22em; text-transform:uppercase; color:#fecaca;">Ark Trading</p>
          <h1 style="margin:0; font-size:26px; line-height:1.3;">${subject.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</h1>
        </div>
        <div style="padding:28px; font-size:15px; line-height:1.7; color:#0f172a;">
          ${html}
        </div>
        <div style="padding:20px 28px; border-top:1px solid #e2e8f0; background:#f8fafc; font-size:13px; line-height:1.7; color:#475569;">
          <p style="margin:0;">Ark Trading LLC</p>
        </div>
      </div>
    </div>
  `;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="h-[85vh] w-full max-w-3xl overflow-hidden rounded-xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3">
          <h3 className="font-bold text-slate-800">Email Preview</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>
        <iframe
          title="Email preview"
          className="h-full w-full"
          srcDoc={fullHtml}
          sandbox=""
        />
      </div>
    </div>
  );
}

export default function MarketingCompose() {
  const navigate = useNavigate();

  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');
  const [recipientTab, setRecipientTab] = useState<RecipientTab>('custom');
  const [customEmails, setCustomEmails] = useState('');
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [selectedSubscribers, setSelectedSubscribers] = useState<Set<string>>(new Set());
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [selectedGroupEmails, setSelectedGroupEmails] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [editingGroup, setEditingGroup] = useState<GroupDetail | null>(null);
  const [attachments, setAttachments] = useState<Base64Attachment[]>([]);
  const [attaching, setAttaching] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Fetch subscribers + groups on mount
  useEffect(() => {
    let cancelled = false;

    const loadSubscribers = async () => {
      try {
        const res = await fetch('/api/subscribers/admin/all?status=active');
        if (!res.ok) throw new Error(await readErrorMessage(res, 'Failed to load subscribers'));
        const data = await res.json() as { data: Subscriber[] };
        if (!cancelled) setSubscribers(data.data || []);
      } catch (err) {
        if (!cancelled) toast.error(err instanceof Error ? err.message : 'Failed to load subscribers');
      }
    };

    const loadGroups = async () => {
      try {
        const res = await fetch('/api/marketing/admin/groups');
        if (!res.ok) throw new Error(await readErrorMessage(res, 'Failed to load groups'));
        const data = await res.json() as { data: Group[] };
        if (!cancelled) setGroups(data.data || []);
      } catch (err) {
        if (!cancelled) toast.error(err instanceof Error ? err.message : 'Failed to load groups');
      }
    };

    void loadSubscribers();
    void loadGroups();

    return () => {
      cancelled = true;
    };
  }, []);

  const refreshGroups = useCallback(() => {
    fetch('/api/marketing/admin/groups')
      .then((r) => r.json() as Promise<{ data: Group[] }>)
      .then((d) => setGroups(d.data || []))
      .catch(() => {});
  }, []);

  // When group is selected, fetch its emails
  useEffect(() => {
    if (!selectedGroupId) { setSelectedGroupEmails([]); return; }
    fetch(`/api/marketing/admin/groups/${selectedGroupId}`)
      .then((r) => r.json() as Promise<GroupDetail>)
      .then((d) => setSelectedGroupEmails(d.members?.map((m) => m.email) || []))
      .catch(() => setSelectedGroupEmails([]));
  }, [selectedGroupId]);

  const getRecipientEmails = (): string[] => {
    if (recipientTab === 'custom') {
      return customEmails
        .split(/[\n,;\s]+/)
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
    }
    if (recipientTab === 'subscribers') {
      return subscribers
        .filter((s) => selectedSubscribers.has(s.id))
        .map((s) => s.email);
    }
    return selectedGroupEmails;
  };

  const { valid: recipientEmails, invalid: invalidRecipients } = useMemo(
    () => splitDeliverableEmails(getRecipientEmails()),
    [recipientTab, customEmails, subscribers, selectedSubscribers, selectedGroupEmails]
  );

  const recipientCount = recipientEmails.length;

  const toggleAllSubscribers = () => {
    if (selectedSubscribers.size === subscribers.length) {
      setSelectedSubscribers(new Set());
    } else {
      setSelectedSubscribers(new Set(subscribers.map((s) => s.id)));
    }
  };

  const handleSend = async () => {
    const recipients = recipientEmails;
    if (!subject.trim()) { toast.error('Subject is required'); return; }
    if (!bodyHtml.trim() || bodyHtml === '<p></p>') { toast.error('Email body is required'); return; }
    if (recipients.length === 0) { toast.error('Add at least one recipient'); return; }
    if (invalidRecipients.length > 0) {
      toast.error(`Skipped ${invalidRecipients.length} invalid address(es): ${invalidRecipients.slice(0, 3).join(', ')}`);
    }

    if (!confirm(`Send this email to ${recipients.length} recipient(s)${attachments.length > 0 ? ` with ${attachments.length} attachment(s)` : ''}?`)) return;

    setSending(true);
    try {
      const res = await fetch('/api/marketing/admin/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: subject.trim(),
          body_html: bodyHtml,
          recipients,
          recipient_type: recipientTab,
          recipient_group_id: recipientTab === 'group' ? selectedGroupId : undefined,
          attachments,
        }),
      });

      if (!res.ok) throw new Error(await readErrorMessage(res, 'Failed to send'));

      const data = await res.json() as { message?: string; id?: string };

      toast.success(data.message || 'Email sent!');
      navigate(`/marketing/${data.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send email');
    } finally {
      setSending(false);
    }
  };

  const handleFilesPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ''; // allow re-picking the same file
    if (files.length === 0) return;

    const remaining = 20 - attachments.length;
    if (remaining <= 0) { toast.error('Maximum 20 attachments per email.'); return; }
    const accepted = files.slice(0, remaining);
    if (files.length > remaining) {
      toast.warning(`Only ${remaining} attachment(s) added — the rest were skipped (max 20).`);
    }

    setAttaching(true);
    try {
      const converted: Base64Attachment[] = [];
      for (const file of accepted) {
        try {
          converted.push(await fileToBase64Attachment(file));
        } catch (err) {
          toast.error(err instanceof Error ? err.message : `Failed to attach ${file.name}`);
        }
      }
      setAttachments((prev) => [...prev, ...converted]);
    } finally {
      setAttaching(false);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const totalAttachmentBytes = attachments.reduce((sum, a) => sum + Math.ceil((a.content.length * 3) / 4), 0);

  const deleteGroup = async (id: string) => {
    if (!confirm('Delete this group?')) return;
    try {
      await fetch(`/api/marketing/admin/groups/${id}`, { method: 'DELETE' });
      toast.success('Group deleted');
      refreshGroups();
      if (selectedGroupId === id) {
        setSelectedGroupId(null);
        setSelectedGroupEmails([]);
      }
    } catch {
      toast.error('Failed to delete group');
    }
  };

  const tabs: { key: RecipientTab; label: string; icon: typeof Users }[] = [
    { key: 'custom', label: 'Custom Emails', icon: UserPlus },
    { key: 'subscribers', label: 'Subscribers', icon: Users },
    { key: 'group', label: 'Groups', icon: FolderOpen },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Send className="text-amber-600" />
        <h2 className="text-2xl font-bold text-slate-800">Compose Email</h2>
      </div>

      {/* Subject */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="mb-2 block text-sm font-medium text-slate-700">Subject</label>
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-100"
          placeholder="Email subject line..."
        />
      </div>

      {/* Body — TipTap */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="mb-2 block text-sm font-medium text-slate-700">Body</label>
        <TipTapEditor content={bodyHtml} onChange={setBodyHtml} />
      </div>

      {/* Attachments — Gmail-style file attachments */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <Paperclip size={16} className="text-slate-500" />
            Attachments
            {attachments.length > 0 && (
              <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                {attachments.length} / 20
              </span>
            )}
          </label>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Max 20 files · {(MAX_ATTACHMENT_BYTES / 1024 / 1024).toFixed(0)}MB each · JPEG/PNG/WEBP/GIF</span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={attaching || attachments.length >= 20}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-amber-500 hover:text-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={14} />
              {attaching ? 'Attaching…' : 'Add files'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={handleFilesPicked}
              className="hidden"
            />
          </div>
        </div>
        {attachments.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
            No attachments. Photos, spec sheets, and inspection reports can be sent as files (not inline).
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {attachments.map((att, i) => {
              const sizeBytes = Math.ceil((att.content.length * 3) / 4);
              const sizeKb = (sizeBytes / 1024).toFixed(0);
              const sizeMb = (sizeBytes / 1024 / 1024).toFixed(2);
              return (
                <li key={`${att.filename}-${i}`} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded bg-slate-100 text-[10px] font-bold uppercase text-slate-500">
                    {att.contentType.replace('image/', '')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-800">{att.filename}</div>
                    <div className="text-xs text-slate-500">
                      {sizeBytes > 1024 * 1024 ? `${sizeMb} MB` : `${sizeKb} KB`} · {att.contentType}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAttachment(i)}
                    className="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                    aria-label={`Remove ${att.filename}`}
                  >
                    <X size={16} />
                  </button>
                </li>
              );
            })}
            <li className="flex items-center justify-between bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <span>Total: {attachments.length} file(s)</span>
              <span>
                {(totalAttachmentBytes / 1024 / 1024).toFixed(2)} MB
              </span>
            </li>
          </ul>
        )}
      </div>

      {/* Recipients */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200">
          <div className="flex">
            {tabs.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setRecipientTab(key)}
                className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium transition-colors ${
                  recipientTab === key
                    ? 'border-b-2 border-amber-600 text-amber-700'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6">
          {/* Custom tab */}
          {recipientTab === 'custom' && (
            <div>
              <p className="mb-3 text-sm text-slate-500">
                Enter email addresses separated by comma, space, or new line.
              </p>
              <textarea
                value={customEmails}
                onChange={(e) => setCustomEmails(e.target.value)}
                rows={6}
                className="w-full rounded-lg border border-slate-300 px-4 py-3 font-mono text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-100"
                placeholder="alice@example.com&#10;bob@example.com&#10;charlie@example.com"
              />
            </div>
          )}

          {/* Subscribers tab */}
          {recipientTab === 'subscribers' && (
            <div>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm text-slate-500">
                  Select from your active subscribers ({subscribers.length} total)
                </p>
                <button
                  type="button"
                  onClick={toggleAllSubscribers}
                  className="text-sm font-medium text-amber-600 hover:text-amber-700"
                >
                  {selectedSubscribers.size === subscribers.length ? 'Deselect All' : 'Select All'}
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200">
                <div className="sticky top-0 z-10 grid min-w-[760px] grid-cols-[minmax(300px,1.5fr)_minmax(180px,1fr)_minmax(160px,0.8fr)] gap-4 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <span>Email</span>
                  <span>Name</span>
                  <span>Country</span>
                </div>
                {subscribers.length === 0 ? (
                  <p className="py-4 text-center text-sm text-slate-400">No active subscribers</p>
                ) : (
                  subscribers.map((sub) => (
                    <label
                      key={sub.id}
                      className="grid min-w-[760px] cursor-pointer grid-cols-[minmax(300px,1.5fr)_minmax(180px,1fr)_minmax(160px,0.8fr)] items-center gap-4 border-b border-slate-100 px-4 py-3 last:border-0 hover:bg-slate-50"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={selectedSubscribers.has(sub.id)}
                          onChange={() => {
                            setSelectedSubscribers((prev) => {
                              const next = new Set(prev);
                              if (next.has(sub.id)) next.delete(sub.id);
                              else next.add(sub.id);
                              return next;
                            });
                          }}
                          className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-slate-800">{sub.email}</span>
                          <span className="text-xs text-slate-500">Locale: {sub.locale.toUpperCase()}</span>
                        </span>
                      </span>
                      <span className="truncate text-sm text-slate-700">{displayText(sub.name)}</span>
                      <span className="truncate text-sm text-slate-700">{displayText(sub.country)}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Groups tab */}
          {recipientTab === 'group' && (
            <div>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm text-slate-500">Select a group to send to</p>
                <button
                  type="button"
                  onClick={() => { setEditingGroup(null); setShowGroupModal(true); }}
                  className="inline-flex items-center gap-1 text-sm font-medium text-amber-600 hover:text-amber-700"
                >
                  <Plus size={14} />
                  New Group
                </button>
              </div>
              {groups.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 py-8 text-center text-sm text-slate-400">
                  No groups yet. Create one to get started.
                </p>
              ) : (
                <div className="space-y-2">
                  {groups.map((group) => (
                    <div
                      key={group.id}
                      className={`flex items-center justify-between rounded-lg border px-4 py-3 transition-colors ${
                        selectedGroupId === group.id
                          ? 'border-amber-500 bg-amber-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <label className="flex flex-1 cursor-pointer items-center gap-3">
                        <input
                          type="radio"
                          name="group"
                          checked={selectedGroupId === group.id}
                          onChange={() => setSelectedGroupId(group.id)}
                          className="h-4 w-4 border-slate-300 text-amber-600 focus:ring-amber-500"
                        />
                        <div>
                          <p className="text-sm font-medium text-slate-800">{group.name}</p>
                          <p className="text-xs text-slate-500">{group.member_count} members</p>
                        </div>
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await fetch(`/api/marketing/admin/groups/${group.id}`);
                            const detail = (await res.json()) as GroupDetail;
                            setEditingGroup(detail);
                            setShowGroupModal(true);
                          }}
                          className="text-xs font-medium text-slate-500 hover:text-amber-600"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteGroup(group.id)}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {selectedGroupEmails.length > 0 && (
                <p className="mt-3 text-sm text-emerald-600">
                  <Check size={14} className="mr-1 inline" />
                  {selectedGroupEmails.length} emails selected from this group
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Action bar */}
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
        <p className="text-sm text-slate-600">
          <span className="font-bold text-slate-800">{recipientCount}</span> recipient(s) selected
          {attachments.length > 0 && (
            <span className="ml-3 text-slate-500">· {attachments.length} attachment(s)</span>
          )}
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            disabled={!bodyHtml || bodyHtml === '<p></p>'}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-amber-500 hover:text-amber-600 disabled:opacity-50"
          >
            <Eye size={16} />
            Preview
          </button>
          <button
            type="button"
            onClick={handleSend}
            disabled={sending || recipientCount === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-6 py-2.5 font-medium text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            <Send size={16} />
            {sending ? 'Sending...' : 'Send Email'}
          </button>
        </div>
      </div>

      {/* Modals */}
      {showPreview && (
        <PreviewModal subject={subject} html={bodyHtml} onClose={() => setShowPreview(false)} />
      )}
      {showGroupModal && (
        <GroupModal
          editGroup={editingGroup}
          onClose={() => { setShowGroupModal(false); setEditingGroup(null); }}
          onSaved={refreshGroups}
        />
      )}
    </div>
  );
}
