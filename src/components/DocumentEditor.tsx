import { useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import { Share2, Trash2, Check, Loader2, Lock, Save } from 'lucide-react';
import type { DocumentSummary, ShareEntry } from '../types';
import { EditorToolbar } from './EditorToolbar';

interface DocumentEditorProps {
  document: DocumentSummary;
  shares: ShareEntry[];
  onSave: (updates: { title?: string; content?: string }) => Promise<void>;
  onDelete: () => Promise<void>;
  onOpenShare: () => void;
  onOpenImportIntoDoc: () => void;
}

export function DocumentEditor({
  document,
  shares,
  onSave,
  onDelete,
  onOpenShare,
  onOpenImportIntoDoc,
}: DocumentEditorProps) {
  const isOwner = document.permission === 'owner';
  const canEdit = document.permission === 'owner' || document.permission === 'editor';

  const [title, setTitle] = useState(document.title);
  const [saveState, setSaveState] = useState<'saved' | 'dirty' | 'saving' | 'error'>('saved');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const autoSaveTimer = useRef<number | null>(null);
  const latestDocId = useRef(document.id);

  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2, 3] },
        }),
        Underline,
        Placeholder.configure({
          placeholder: 'Start writing your document...',
        }),
      ],
      content: document.content,
      editable: canEdit,
      onUpdate: () => {
        if (!canEdit) return;
        setSaveState('dirty');
        if (autoSaveTimer.current) {
          window.clearTimeout(autoSaveTimer.current);
        }
        autoSaveTimer.current = window.setTimeout(() => {
          void performSave();
        }, 900);
      },
    },
    [document.id, canEdit]
  );

  // Sync external document updates (e.g., after file append or switching documents)
  useEffect(() => {
    latestDocId.current = document.id;
    setTitle(document.title);
    setSaveState('saved');
    setErrorMsg(null);
    if (editor && editor.getHTML() !== document.content) {
      editor.commands.setContent(document.content, false);
    }
    return () => {
      if (autoSaveTimer.current) {
        window.clearTimeout(autoSaveTimer.current);
      }
    };
  }, [document.id, document.title, document.content, editor]);

  const performSave = async (overrideTitle?: string) => {
    if (!canEdit || !editor) return;
    const targetId = latestDocId.current;
    const nextTitle = (overrideTitle ?? title).trim();
    const nextContent = editor.getHTML();

    if (isOwner && !nextTitle) {
      setErrorMsg('Document title cannot be empty.');
      setSaveState('error');
      return;
    }

    setSaveState('saving');
    setErrorMsg(null);
    try {
      const payload: { title?: string; content?: string } = { content: nextContent };
      if (isOwner && nextTitle !== document.title) {
        payload.title = nextTitle;
      }
      await onSave(payload);
      if (latestDocId.current === targetId) {
        setSaveState('saved');
      }
    } catch (err) {
      if (latestDocId.current === targetId) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to save changes.');
        setSaveState('error');
      }
    }
  };

  // Ctrl+S / Cmd+S shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (canEdit) {
          if (autoSaveTimer.current) window.clearTimeout(autoSaveTimer.current);
          void performSave();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleTitleBlur = () => {
    if (!isOwner) return;
    if (title.trim() !== document.title) {
      void performSave(title);
    }
  };

  const handleExportHtml = () => {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${document.title}</title></head><body>${editor?.getHTML() ?? document.content}</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `${document.title.replace(/[^a-z0-9-_]+/gi, '_') || 'document'}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-slate-100">
      {/* Document Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <input
            type="text"
            value={title}
            readOnly={!isOwner}
            onChange={(e) => {
              setTitle(e.target.value);
              setSaveState('dirty');
            }}
            onBlur={handleTitleBlur}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              }
            }}
            title={isOwner ? 'Click to rename document' : 'Only the owner can rename this document'}
            className={`min-w-0 flex-1 rounded-md px-2 py-1 text-lg font-semibold text-slate-900 focus:outline-none ${
              isOwner
                ? 'hover:bg-slate-50 focus:bg-slate-50 focus:ring-2 focus:ring-blue-500/30'
                : 'cursor-default bg-transparent'
            }`}
          />

          <div className="flex shrink-0 items-center gap-1.5 text-xs">
            {!canEdit ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700">
                <Lock className="h-3 w-3" />
                View only
              </span>
            ) : saveState === 'saving' ? (
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Saving...
              </span>
            ) : saveState === 'dirty' ? (
              <span className="text-amber-600">Unsaved changes</span>
            ) : saveState === 'error' ? (
              <span className="text-red-600">Save failed</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Saved
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                if (autoSaveTimer.current) window.clearTimeout(autoSaveTimer.current);
                void performSave();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title="Save now (Ctrl+S)"
            >
              <Save className="h-3.5 w-3.5" />
              Save
            </button>
          )}

          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share
            {shares.length > 0 && (
              <span className="rounded-full bg-blue-500 px-1.5 py-0.5 text-[10px]">
                {shares.length}
              </span>
            )}
          </button>

          {isOwner && (
            <button
              type="button"
              onClick={onDelete}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              title="Delete document"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Formatting Toolbar */}
      <EditorToolbar
        editor={editor}
        canEdit={canEdit}
        onImportClick={onOpenImportIntoDoc}
        onExportHtml={handleExportHtml}
      />

      {errorMsg && (
        <div className="border-b border-red-200 bg-red-50 px-5 py-2 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {!canEdit && (
        <div className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-800">
          You have <strong>viewer</strong> access to this document (owned by{' '}
          <strong>{document.owner_name}</strong>). Ask the owner for editor access to make changes.
        </div>
      )}

      {/* Paper Canvas */}
      <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-8">
        <div className="mx-auto max-w-3xl rounded-xl border border-slate-200/80 bg-white px-8 py-10 shadow-sm sm:px-12">
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
}
