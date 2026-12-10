import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export interface User {
  id: string;
  name: string;
  email: string;
  avatar_color: string;
}

export type Permission = 'owner' | 'editor' | 'viewer';

export interface DocumentRecord {
  id: string;
  title: string;
  content: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface DocumentSummary extends DocumentRecord {
  owner_name: string;
  owner_email: string;
  owner_color: string;
  permission: Permission;
  shared_count: number;
}

export interface ShareEntry {
  document_id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  user_color: string;
  permission: 'editor' | 'viewer';
  created_at: string;
}

export function createDatabase(dbPath?: string): DatabaseSync {
  const resolvedPath =
    dbPath ?? process.env.DB_PATH ?? path.join(process.cwd(), 'data', 'ajaia-docs.db');

  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (resolvedPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      avatar_color TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS document_shares (
      document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      permission TEXT NOT NULL CHECK(permission IN ('editor', 'viewer')),
      shared_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (document_id, user_id)
    );
  `);

  seedInitialData(db);
  return db;
}

function seedInitialData(db: DatabaseSync): void {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCount.count > 0) {
    return;
  }

  const insertUser = db.prepare(
    'INSERT INTO users (id, name, email, avatar_color) VALUES (?, ?, ?, ?)'
  );
  insertUser.run('user-alice', 'Alice Chen', 'alice@ajaia.dev', '#2563eb');
  insertUser.run('user-bob', 'Bob Rivera', 'bob@ajaia.dev', '#059669');
  insertUser.run('user-carol', 'Carol Patel', 'carol@ajaia.dev', '#7c3aed');

  const now = new Date().toISOString();
  const insertDoc = db.prepare(
    'INSERT INTO documents (id, title, content, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  );

  const welcomeContent = [
    '<h1>Q4 Product Kickoff Notes</h1>',
    '<p>Welcome to <strong>Ajaia Docs</strong> — a lightweight collaborative document editor.</p>',
    '<h2>Core Capabilities</h2>',
    '<ul>',
    '<li><p><strong>Rich-text editing</strong> with bold, <em>italic</em>, <u>underline</u>, headings, and lists.</p></li>',
    '<li><p><strong>File import</strong> from <code>.txt</code>, <code>.md</code>, or <code>.docx</code> directly into a new or existing document.</p></li>',
    '<li><p><strong>Document sharing</strong> with explicit owner, editor, and viewer permissions.</p></li>',
    '</ul>',
    '<h2>Next Steps</h2>',
    '<ol>',
    '<li><p>Try renaming this document or editing the checklist above.</p></li>',
    '<li><p>Click <strong>Share</strong> in the top bar to manage collaborator access.</p></li>',
    '<li><p>Switch users in the top-right menu to verify owned vs. shared views.</p></li>',
    '</ol>',
  ].join('');

  const designBriefContent = [
    '<h1>API &amp; Storage Design Brief</h1>',
    '<p>This document is owned by <strong>Bob Rivera</strong> and shared with <strong>Alice Chen</strong> as a <em>viewer</em>.</p>',
    '<ul>',
    '<li><p>SQLite persistence via Node 24 built-in <code>node:sqlite</code>.</p></li>',
    '<li><p>Server-enforced access control on every read, write, rename, and share mutation.</p></li>',
    '</ul>',
  ].join('');

  insertDoc.run(
    'doc-kickoff',
    'Q4 Product Kickoff Notes',
    welcomeContent,
    'user-alice',
    now,
    now
  );
  insertDoc.run(
    'doc-design-brief',
    'API & Storage Design Brief',
    designBriefContent,
    'user-bob',
    now,
    now
  );

  const insertShare = db.prepare(
    'INSERT INTO document_shares (document_id, user_id, permission, shared_by, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  insertShare.run('doc-kickoff', 'user-bob', 'editor', 'user-alice', now);
  insertShare.run('doc-design-brief', 'user-alice', 'viewer', 'user-bob', now);
}

export function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
