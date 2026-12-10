import { useState, useRef } from 'react';
import { X, UploadCloud, FileText } from 'lucide-react';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeDocTitle?: string;
  canEditActiveDoc?: boolean;
  defaultMode: 'new' | 'append';
  onUpload: (file: File, mode: 'new' | 'append') => Promise<void>;
}

export function UploadModal({
  isOpen,
  onClose,
  activeDocTitle,
  canEditActiveDoc,
  defaultMode,
  onUpload,
}: UploadModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'new' | 'append'>(defaultMode);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const effectiveMode = canEditActiveDoc ? mode : 'new';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please choose a file to upload.');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      await onUpload(selectedFile, effectiveMode);
      setSelectedFile(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Import Document File</h2>
            <p className="text-xs text-slate-500">
              Supported formats: <span className="font-medium">.txt</span>,{' '}
              <span className="font-medium">.md</span>,{' '}
              <span className="font-medium">.docx</span> (max 5 MB)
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

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div
            onClick={() => inputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/40"
          >
            <UploadCloud className="mb-2 h-8 w-8 text-blue-600" />
            {selectedFile ? (
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <FileText className="h-4 w-4 text-blue-600" />
                <span>{selectedFile.name}</span>
                <span className="text-xs text-slate-400">
                  ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
                </span>
              </div>
            ) : (
              <>
                <p className="text-sm font-medium text-slate-700">
                  Click to choose a .txt, .md, or .docx file
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Formatting from Markdown and Word documents is preserved
                </p>
              </>
            )}
            <input
              ref={inputRef}
              type="file"
              accept=".txt,.md,.docx"
              className="hidden"
              onChange={(e) => {
                setSelectedFile(e.target.files?.[0] ?? null);
                setError(null);
              }}
            />
          </div>

          {canEditActiveDoc && activeDocTitle && (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-medium text-slate-700">Import destination</p>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="radio"
                  name="importMode"
                  checked={effectiveMode === 'new'}
                  onChange={() => setMode('new')}
                />
                Create a new editable document
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="radio"
                  name="importMode"
                  checked={effectiveMode === 'append'}
                  onChange={() => setMode('append')}
                />
                Append into “{activeDocTitle}”
              </label>
            </div>
          )}

          {error && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {uploading ? 'Importing...' : 'Import File'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
