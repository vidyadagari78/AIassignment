import type { Editor } from '@tiptap/react';
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Undo2,
  Redo2,
  FileUp,
  Download,
} from 'lucide-react';

interface EditorToolbarProps {
  editor: Editor | null;
  canEdit: boolean;
  onImportClick: () => void;
  onExportHtml: () => void;
}

export function EditorToolbar({
  editor,
  canEdit,
  onImportClick,
  onExportHtml,
}: EditorToolbarProps) {
  if (!editor) return null;

  const activeHeading = editor.isActive('heading', { level: 1 })
    ? 'h1'
    : editor.isActive('heading', { level: 2 })
      ? 'h2'
      : editor.isActive('heading', { level: 3 })
        ? 'h3'
        : 'p';

  const handleHeadingChange = (value: string) => {
    if (!canEdit) return;
    const chain = editor.chain().focus();
    if (value === 'p') chain.setParagraph().run();
    else if (value === 'h1') chain.toggleHeading({ level: 1 }).run();
    else if (value === 'h2') chain.toggleHeading({ level: 2 }).run();
    else if (value === 'h3') chain.toggleHeading({ level: 3 }).run();
  };

  const btnClass = (active: boolean) =>
    `p-1.5 rounded-md transition-colors ${
      active
        ? 'bg-blue-100 text-blue-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    } disabled:opacity-40 disabled:pointer-events-none`;

  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-white px-4 py-2">
      <button
        type="button"
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!canEdit || !editor.can().undo()}
        className={btnClass(false)}
        title="Undo (Ctrl+Z)"
      >
        <Undo2 className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!canEdit || !editor.can().redo()}
        className={btnClass(false)}
        title="Redo (Ctrl+Y)"
      >
        <Redo2 className="h-4 w-4" />
      </button>

      <div className="mx-1.5 h-5 w-px bg-slate-200" />

      <select
        aria-label="Text style"
        value={activeHeading}
        disabled={!canEdit}
        onChange={(e) => handleHeadingChange(e.target.value)}
        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none disabled:opacity-50"
      >
        <option value="p">Normal text</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
      </select>

      <div className="mx-1.5 h-5 w-px bg-slate-200" />

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBold().run()}
        disabled={!canEdit}
        className={btnClass(editor.isActive('bold'))}
        title="Bold (Ctrl+B)"
      >
        <Bold className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        disabled={!canEdit}
        className={btnClass(editor.isActive('italic'))}
        title="Italic (Ctrl+I)"
      >
        <Italic className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        disabled={!canEdit}
        className={btnClass(editor.isActive('underline'))}
        title="Underline (Ctrl+U)"
      >
        <Underline className="h-4 w-4" />
      </button>

      <div className="mx-1.5 h-5 w-px bg-slate-200" />

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        disabled={!canEdit}
        className={btnClass(editor.isActive('bulletList'))}
        title="Bulleted list"
      >
        <List className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        disabled={!canEdit}
        className={btnClass(editor.isActive('orderedList'))}
        title="Numbered list"
      >
        <ListOrdered className="h-4 w-4" />
      </button>

      <div className="ml-auto flex items-center gap-1.5">
        {canEdit && (
          <button
            type="button"
            onClick={onImportClick}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            title="Import .txt, .md, or .docx into this document"
          >
            <FileUp className="h-3.5 w-3.5" />
            Import into doc
          </button>
        )}
        <button
          type="button"
          onClick={onExportHtml}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          title="Download as HTML"
        >
          <Download className="h-3.5 w-3.5" />
          Export
        </button>
      </div>
    </div>
  );
}
