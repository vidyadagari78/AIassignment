# AI-Native Workflow Note

## Tools Used
- **Antigravity (Gemini)** as the primary coding and architecture partner for scaffolding, API route implementation, TipTap integration, and test authoring.

## Where AI Materially Sped Up Work
1. **Boilerplate & Config Scaffolding**: Generated `package.json`, `tsconfig.json`, `tsconfig.server.json`, and Vite proxy configuration in one pass, avoiding manual setup overhead.
2. **TipTap + Tailwind Integration**: Quickly wired up `@tiptap/react` with `StarterKit`, `Underline`, `Placeholder`, and prose styling in `src/index.css` so headings, bulleted lists, and numbered lists render cleanly out of the box.
3. **Integration Test Suite**: Drafted the `node:test` integration suite covering CRUD, role-based authorization (`owner` / `editor` / `viewer` / unshared), and `FormData` file upload edge cases.

## What AI-Generated Output Was Changed or Rejected
- **Native SQLite vs. Built-in `node:sqlite`**: Rather than pulling in `better-sqlite3` (which often fails native builds on Windows without MSVC build tools), I chose Node 24's built-in `node:sqlite` (`DatabaseSync`) and verified it directly in the terminal before scaffolding.
- **Rename Permissions**: Narrowed `PATCH /api/documents/:id` so that **editors** can edit document content while **only the owner** can rename or delete a document, matching the UI's clear ownership distinction rather than allowing any editor to rename.
- **Explicit Save + Debounced Auto-save Sync**: Ensured `DocumentEditor` tracks `latestDocId` across document switches so an in-flight debounced auto-save never overwrites state for a newly selected document.

## Verification Strategy
- **Type Safety**: Ran `npm run typecheck` across both client (`tsconfig.json`) and server (`tsconfig.server.json`).
- **Automated Integration Tests**: Executed `npm test` against an in-memory SQLite instance and live HTTP server to verify status codes (`200`, `201`, `400`, `401`, `403`), persistence, and file parsing.
- **Production Build & Manual Smoke Test**: Verified `npm run build` produces clean client/server bundles and tested the live UI flows (creating, formatting, renaming, importing `.md`/`.txt`, sharing, and switching users).
