import { useEffect, useState, useCallback } from 'react';
import { FileText, ChevronDown } from 'lucide-react';
import { api } from './api';
import type { DocumentSummary, ShareEntry, User } from './types';
import { DocumentList } from './components/DocumentList';
import { DocumentEditor } from './components/DocumentEditor';
import { ShareModal } from './components/ShareModal';
import { UploadModal } from './components/UploadModal';

const STORAGE_USER_KEY = 'ajaia_docs_user_id';

export function App() {
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<DocumentSummary | null>(null);
  const [shares, setShares] = useState<ShareEntry[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadDefaultMode, setUploadDefaultMode] = useState<'new' | 'append'>('new');

  // Load seeded users on mount
  useEffect(() => {
    api
      .listUsers()
      .then(({ users: loaded }) => {
        setUsers(loaded);
        const savedId = window.localStorage.getItem(STORAGE_USER_KEY);
        const initial = loaded.find((u) => u.id === savedId) ?? loaded[0] ?? null;
        setCurrentUser(initial);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load users.');
      });
  }, []);

  const loadDocuments = useCallback(
    async (userId: string, preferredDocId?: string | null) => {
      setLoadingDocs(true);
      setError(null);
      try {
        const { documents: docs } = await api.listDocuments(userId);
        setDocuments(docs);

        const targetId =
          preferredDocId && docs.some((d) => d.id === preferredDocId)
            ? preferredDocId
            : (docs[0]?.id ?? null);

        if (targetId) {
          const detail = await api.getDocument(userId, targetId);
          setSelectedDoc(detail.document);
          setShares(detail.shares);
        } else {
          setSelectedDoc(null);
          setShares([]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load documents.');
      } finally {
        setLoadingDocs(false);
      }
    },
    []
  );

  useEffect(() => {
    if (currentUser) {
      window.localStorage.setItem(STORAGE_USER_KEY, currentUser.id);
      void loadDocuments(currentUser.id, selectedDoc?.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  const handleSelectDoc = async (docId: string) => {
    if (!currentUser) return;
    try {
      const detail = await api.getDocument(currentUser.id, docId);
      setSelectedDoc(detail.document);
      setShares(detail.shares);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open document.');
    }
  };

  const handleCreateDoc = async () => {
    if (!currentUser) return;
    try {
      const { document, shares: docShares } = await api.createDocument(currentUser.id, {
        title: 'Untitled Document',
        content: '<p></p>',
      });
      setDocuments((prev) => [document, ...prev]);
      setSelectedDoc(document);
      setShares(docShares);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create document.');
    }
  };

  const handleSaveDoc = async (updates: { title?: string; content?: string }) => {
    if (!currentUser || !selectedDoc) return;
    const { document, shares: docShares } = await api.updateDocument(
      currentUser.id,
      selectedDoc.id,
      updates
    );
    setSelectedDoc(document);
    setShares(docShares);
    setDocuments((prev) => {
      const others = prev.filter((d) => d.id !== document.id);
      return [document, ...others];
    });
  };

  const handleDeleteDoc = async () => {
    if (!currentUser || !selectedDoc) return;
    if (!window.confirm(`Delete "${selectedDoc.title}"? This cannot be undone.`)) return;
    try {
      await api.deleteDocument(currentUser.id, selectedDoc.id);
      const remaining = documents.filter((d) => d.id !== selectedDoc.id);
      setDocuments(remaining);
      if (remaining[0]) {
        const detail = await api.getDocument(currentUser.id, remaining[0].id);
        setSelectedDoc(detail.document);
        setShares(detail.shares);
      } else {
        setSelectedDoc(null);
        setShares([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete document.');
    }
  };

  const handleShare = async (email: string, permission: 'editor' | 'viewer') => {
    if (!currentUser || !selectedDoc) return;
    const { shares: updatedShares } = await api.shareDocument(currentUser.id, selectedDoc.id, {
      email,
      permission,
    });
    setShares(updatedShares);
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === selectedDoc.id ? { ...d, shared_count: updatedShares.length } : d
      )
    );
  };

  const handleRevokeShare = async (targetUserId: string) => {
    if (!currentUser || !selectedDoc) return;
    const { shares: updatedShares } = await api.revokeShare(
      currentUser.id,
      selectedDoc.id,
      targetUserId
    );
    setShares(updatedShares);
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === selectedDoc.id ? { ...d, shared_count: updatedShares.length } : d
      )
    );
  };

  const handleUpload = async (file: File, mode: 'new' | 'append') => {
    if (!currentUser) return;
    const targetId = mode === 'append' && selectedDoc ? selectedDoc.id : undefined;
    const { document, shares: docShares } = await api.importFile(currentUser.id, file, targetId);
    setSelectedDoc(document);
    setShares(docShares);
    setDocuments((prev) => {
      const others = prev.filter((d) => d.id !== document.id);
      return [document, ...others];
    });
  };

  const canEditActiveDoc =
    selectedDoc?.permission === 'owner' || selectedDoc?.permission === 'editor';

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50">
      {/* Top App Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-slate-900">Ajaia Docs</h1>
            <p className="text-[11px] text-slate-500">Collaborative Workspace</p>
          </div>
        </div>

        {currentUser && (
          <div className="flex items-center gap-2.5">
            <span className="hidden text-xs text-slate-500 sm:inline">Signed in as</span>
            <div className="relative flex items-center">
              <span
                className="pointer-events-none absolute left-2.5 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                style={{ backgroundColor: currentUser.avatar_color }}
              >
                {currentUser.name.charAt(0)}
              </span>
              <select
                aria-label="Switch active user"
                value={currentUser.id}
                onChange={(e) => {
                  const next = users.find((u) => u.id === e.target.value) ?? null;
                  setCurrentUser(next);
                }}
                className="appearance-none rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-8 pl-9 text-xs font-medium text-slate-800 hover:bg-slate-100 focus:border-blue-500 focus:outline-none"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-400" />
            </div>
          </div>
        )}
      </header>

      {error && (
        <div className="flex items-center justify-between border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex flex-1 overflow-hidden">
        <DocumentList
          documents={documents}
          selectedDocId={selectedDoc?.id ?? null}
          onSelectDoc={handleSelectDoc}
          onCreateDoc={handleCreateDoc}
          onOpenUpload={() => {
            setUploadDefaultMode('new');
            setUploadModalOpen(true);
          }}
          loading={loadingDocs}
        />

        {selectedDoc ? (
          <DocumentEditor
            document={selectedDoc}
            shares={shares}
            onSave={handleSaveDoc}
            onDelete={handleDeleteDoc}
            onOpenShare={() => setShareModalOpen(true)}
            onOpenImportIntoDoc={() => {
              setUploadDefaultMode('append');
              setUploadModalOpen(true);
            }}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center bg-slate-100 p-8 text-center">
            <FileText className="mb-3 h-12 w-12 text-slate-300" />
            <h2 className="text-base font-semibold text-slate-700">No document selected</h2>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              Create a new document or import a .txt, .md, or .docx file from the sidebar to get
              started.
            </p>
            <button
              type="button"
              onClick={handleCreateDoc}
              className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Create New Document
            </button>
          </div>
        )}
      </div>

      {selectedDoc && (
        <ShareModal
          isOpen={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
          document={selectedDoc}
          shares={shares}
          allUsers={users}
          onShare={handleShare}
          onRevoke={handleRevokeShare}
        />
      )}

      <UploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        activeDocTitle={selectedDoc?.title}
        canEditActiveDoc={Boolean(canEditActiveDoc)}
        defaultMode={uploadDefaultMode}
        onUpload={handleUpload}
      />
    </div>
  );
}

export default App;
