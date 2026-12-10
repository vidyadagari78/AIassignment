# Architecture Note — Ajaia Docs

## Design Philosophy & Prioritization

Given the 4–6 hour timebox, I prioritized **depth in the core product loop**—reliable rich-text editing, clean file ingestion, and server-enforced sharing—over breadth features like real-time WebSocket cursors or full OAuth flows.

### Key Architectural Decisions

1. **Unified Node.js + Express + Vite Stack**
   - **Frontend**: React 19, TypeScript, Tailwind CSS, and **TipTap** (ProseMirror-based). TipTap was chosen over a raw `contentEditable` implementation because `contentEditable` has notorious cross-browser inconsistencies with lists, headings, and undo stacks. TipTap gives a reliable, extensible editing surface in minimal code.
   - **Backend**: Express 4 + TypeScript serving `/api/*` and, in production, the static Vite bundle (`dist/`). Shipping a single Node service simplifies local setup and cloud deployment (one port, one `Dockerfile`, no CORS headaches).

2. **Zero-Native-Build Persistence with `node:sqlite`**
   - Instead of `better-sqlite3` (which requires native C++ compilation across OSes) or an external Postgres instance (which adds setup friction for reviewers), the app uses Node 24's built-in `node:sqlite` (`DatabaseSync`) with WAL mode enabled.
   - Tradeoff: SQLite is single-node; for multi-instance horizontal scaling, swapping the repository queries in `server/db.ts` to Postgres is straightforward.

3. **Data Model**
   - `users`: Seeded collaborator accounts (`id`, `name`, `email`, `avatar_color`).
   - `documents`: Stores `id`, `title`, `content` (HTML), `owner_id`, `created_at`, `updated_at`.
   - `document_shares`: Composite key `(document_id, user_id)` with `permission IN ('editor', 'viewer')` and `ON DELETE CASCADE`.

4. **Server-Enforced Access Control**
   - Every `/api/documents*` route resolves the caller via `X-User-Id` and checks ownership or `document_shares`:
     - **Owner**: Read, edit content, rename, delete, manage shares.
     - **Editor**: Read, edit content, import into document. Cannot rename, delete, or alter shares (`403 Forbidden`).
     - **Viewer**: Read-only. Any `PATCH` or import attempt returns `403 Forbidden`, and the UI locks the editor and displays a clear read-only banner.
     - **Non-shared user**: `403 Forbidden` on all document endpoints.

5. **Product-Relevant File Upload**
   - Supports `.txt`, `.md` (via `marked`), and `.docx` (via `mammoth`) up to 5 MB in memory (`multer.memoryStorage()`), avoiding temporary file cleanup issues on disk.
   - Users can either **create a new editable document** from a file or **append formatted content into an existing draft**.
