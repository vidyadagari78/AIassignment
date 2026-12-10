import { useState } from 'react';
import { X, UserPlus, Trash2, Shield } from 'lucide-react';
import type { DocumentSummary, ShareEntry, User } from '../types';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: DocumentSummary;
  shares: ShareEntry[];
  allUsers: User[];
  onShare: (email: string, permission: 'editor' | 'viewer') => Promise<void>;
  onRevoke: (targetUserId: string) => Promise<void>;
}

export function ShareModal({
  isOpen,
  onClose,
  document,
  shares,
  allUsers,
  onShare,
  onRevoke,
}: ShareModalProps) {
  const availableUsers = allUsers.filter((u) => u.id !== document.owner_id);
  const [email, setEmail] = useState(availableUsers[0]?.email ?? '');
  const [permission, setPermission] = useState<'editor' | 'viewer'>('editor');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isOwner = document.permission === 'owner';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setError(null);
    setSubmitting(true);
    try {
      await onShare(email.trim(), permission);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to share document.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Share “{document.title}”</h2>
            <p className="text-xs text-slate-500">
              {isOwner
                ? 'Grant teammate access as an editor or viewer.'
                : 'Only the document owner can modify sharing settings.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {isOwner && (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="flex gap-2">
                <select
                  aria-label="Collaborator"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  {availableUsers.map((u) => (
                    <option key={u.id} value={u.email}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Permission"
                  value={permission}
                  onChange={(e) => setPermission(e.target.value as 'editor' | 'viewer')}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  <option value="editor">Can edit</option>
                  <option value="viewer">Can view</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={submitting || !email}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <UserPlus className="h-4 w-4" />
                {submitting ? 'Updating access...' : 'Grant / Update Access'}
              </button>
              {error && (
                <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
              )}
            </form>
          )}

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              People with access
            </h3>

            <div className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold text-white"
                  style={{ backgroundColor: document.owner_color }}
                >
                  {document.owner_name.charAt(0)}
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-900">{document.owner_name}</p>
                  <p className="text-xs text-slate-500">{document.owner_email}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                <Shield className="h-3 w-3" />
                Owner
              </span>
            </div>

            {shares.length === 0 ? (
              <p className="py-2 text-center text-xs text-slate-400">
                Not shared with anyone else yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {shares.map((share) => (
                  <li
                    key={share.user_id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold text-white"
                        style={{ backgroundColor: share.user_color }}
                      >
                        {share.user_name.charAt(0)}
                      </span>
                      <div>
                        <p className="text-sm font-medium text-slate-900">{share.user_name}</p>
                        <p className="text-xs text-slate-500">{share.user_email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          share.permission === 'editor'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {share.permission === 'editor' ? 'Editor' : 'Viewer'}
                      </span>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => onRevoke(share.user_id)}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Revoke access"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
