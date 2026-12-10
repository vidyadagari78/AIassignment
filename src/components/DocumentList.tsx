import { useState } from 'react';
import { FilePlus2, FileUp, FileText, Search, Users, Lock } from 'lucide-react';
import type { DocumentSummary } from '../types';

interface DocumentListProps {
  documents: DocumentSummary[];
  selectedDocId: string | null;
  onSelectDoc: (id: string) => void;
  onCreateDoc: () => void;
  onOpenUpload: () => void;
  loading: boolean;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(iso).toLocaleDateString();
}

export function DocumentList({
  documents,
  selectedDocId,
  onSelectDoc,
  onCreateDoc,
  onOpenUpload,
  loading,
}: DocumentListProps) {
  const [query, setQuery] = useState('');

  const filtered = documents.filter((d) =>
    d.title.toLowerCase().includes(query.trim().toLowerCase())
  );
  const ownedDocs = filtered.filter((d) => d.permission === 'owner');
  const sharedDocs = filtered.filter((d) => d.permission !== 'owner');

  const renderItem = (doc: DocumentSummary) => {
    const isSelected = doc.id === selectedDocId;
    const isOwned = doc.permission === 'owner';

    return (
      <button
        key={doc.id}
        type="button"
        onClick={() => onSelectDoc(doc.id)}
        className={`w-full rounded-lg border px-3 py-2.5 text-left transition-all ${
          isSelected
            ? 'border-blue-300 bg-blue-50/80 shadow-xs'
            : 'border-transparent hover:border-slate-200 hover:bg-slate-50'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <FileText
              className={`h-4 w-4 shrink-0 ${isSelected ? 'text-blue-600' : 'text-slate-400'}`}
            />
            <span className="truncate text-sm font-medium text-slate-900">{doc.title}</span>
          </div>
          {!isOwned && (
            <span
              className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                doc.permission === 'editor'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {doc.permission === 'viewer' && <Lock className="h-2.5 w-2.5" />}
              {doc.permission === 'editor' ? 'Editor' : 'Viewer'}
            </span>
          )}
        </div>
        <div className="mt-1 flex items-center justify-between pl-6 text-[11px] text-slate-500">
          <span className="truncate">
            {isOwned ? (
              doc.shared_count > 0 ? (
                <span className="inline-flex items-center gap-1 text-blue-600">
                  <Users className="h-3 w-3" />
                  Shared ({doc.shared_count})
                </span>
              ) : (
                'Private'
              )
            ) : (
              `By ${doc.owner_name}`
            )}
          </span>
          <span className="shrink-0">{formatRelativeTime(doc.updated_at)}</span>
        </div>
      </button>
    );
  };

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="space-y-2.5 border-b border-slate-200 p-3.5">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCreateDoc}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
          >
            <FilePlus2 className="h-4 w-4" />
            New Doc
          </button>
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            title="Upload .txt, .md, or .docx"
          >
            <FileUp className="h-4 w-4" />
            Import
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter documents..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-3">
        {loading ? (
          <p className="py-8 text-center text-xs text-slate-400">Loading documents...</p>
        ) : (
          <>
            <section>
              <div className="mb-1.5 flex items-center justify-between px-2">
                <h2 className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  My Documents
                </h2>
                <span className="text-[11px] text-slate-400">{ownedDocs.length}</span>
              </div>
              {ownedDocs.length === 0 ? (
                <p className="px-2 py-2 text-xs text-slate-400">No owned documents.</p>
              ) : (
                <div className="space-y-1">{ownedDocs.map(renderItem)}</div>
              )}
            </section>

            <section>
              <div className="mb-1.5 flex items-center justify-between px-2">
                <h2 className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  Shared with Me
                </h2>
                <span className="text-[11px] text-slate-400">{sharedDocs.length}</span>
              </div>
              {sharedDocs.length === 0 ? (
                <p className="px-2 py-2 text-xs text-slate-400">Nothing shared with you yet.</p>
              ) : (
                <div className="space-y-1">{sharedDocs.map(renderItem)}</div>
              )}
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
