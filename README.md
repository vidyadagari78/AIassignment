# Ajaia Docs

A lightweight collaborative document editor built for the AI-Native Full Stack Developer Assignment.

## Core Capabilities

- **Document Creation & Rich-Text Editing**: Create, rename, save, reopen, and delete documents with a TipTap-powered editor supporting **bold**, *italic*, <u>underline</u>, headings (H1–H3), bulleted lists, numbered lists, undo/redo, debounced auto-save, and `Ctrl+S` / `Cmd+S` manual save.
- **File Upload & Import**: Upload `.txt`, `.md`, or `.docx` files (up to 5 MB) to create a new editable document or append formatted content into an existing draft.
- **Document Sharing & Access Control**:
  - Clear visual separation between **My Documents** and **Shared with Me** in the sidebar.
  - Owners can grant **Editor** or **Viewer** access to teammates and revoke access at any time.
  - Backend API enforces permissions on every read, write, rename, delete, and share action.
- **Persistence**: SQLite database via Node.js built-in `node:sqlite` (`DatabaseSync`), preserving document titles, HTML formatting, ownership, and sharing state across page refreshes and server restarts.
- **Export**: Download any document as a standalone `.html` file.

---

## Seeded Demo Accounts

For quick review without password friction, three demo accounts are seeded automatically on first startup and selectable from the top-right user switcher:

| Name | Email | Role in Seeded Docs |
| :--- | :--- | :--- |
| **Alice Chen** | `alice@ajaia.dev` | Owner of *Q4 Product Kickoff Notes*; Viewer on *API & Storage Design Brief* |
| **Bob Rivera** | `bob@ajaia.dev` | Editor on *Q4 Product Kickoff Notes*; Owner of *API & Storage Design Brief* |
| **Carol Patel** | `carol@ajaia.dev` | Unshared user (useful for verifying `403` isolation & fresh sharing flows) |

---

## Local Setup & Run Instructions

### Prerequisites
- **Node.js 24+** (uses built-in `node:sqlite`)
- **npm 10+**

### Install & Run (Development)

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173` (proxies `/api/*` to port `3001`)
- Backend (Express API): `http://localhost:3001`

### Build & Run (Production)

```bash
npm run build
npm start
```

In production mode, the Express server serves both `/api/*` and the compiled Vite frontend from `dist/` on `http://localhost:3001` (or `PORT` env var).

### Run Automated Tests & Typecheck

```bash
npm test
npm run typecheck
```

---

## Supported File Types

- `.txt` — Plain text converted to paragraphs (`<p>` / `<br>`)
- `.md` — GitHub-Flavored Markdown parsed via `marked`
- `.docx` — Word documents converted to semantic HTML via `mammoth`
- **Maximum file size**: 5 MB. Unsupported extensions return a `400 Bad Request` with a clear error message.

---

## Deployment

The repository includes a `Dockerfile` for single-container deployment (e.g., Render, Railway, Fly.io):

- **Build command**: `npm install && npm run build`
- **Start command**: `npm start`
- **Environment variables**:
  - `PORT` (default `3001`)
  - `DB_PATH` (default `./data/ajaia-docs.db`; mount a persistent volume at `/app/data` if using Docker)

---

## Scope & Status

### What Is Working
- Full document CRUD (create, rename, edit rich text, auto-save + manual save, delete)
- Rich-text formatting (Bold, Italic, Underline, H1/H2/H3, Bullet & Ordered lists, Undo/Redo)
- File import (`.txt`, `.md`, `.docx`) as new document or appended into an active draft
- Owner/Editor/Viewer sharing model with backend enforcement and distinct sidebar sections
- SQLite persistence across refreshes and restarts
- Automated API integration tests covering CRUD, authorization, and file import

### What Is Intentionally Incomplete
- Real-time multi-cursor presence / WebSocket sync (saves are HTTP `PATCH` updates)
- Password-based authentication (replaced with a seeded user switcher for fast reviewer testing)
- Inline comments and version history

### What I Would Build Next (2–4 Hours)
1. **Real-time collaboration** via Yjs + WebSocket (`y-websocket`) for live multi-user editing and cursor presence.
2. **Version history snapshots** stored on major saves with a diff/restore drawer.
3. **Markdown & PDF export** alongside the existing HTML export.
