import express, { type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';
import {
  generateId,
  type DocumentRecord,
  type DocumentSummary,
  type Permission,
  type ShareEntry,
  type User,
} from './db.js';
import {
  MAX_UPLOAD_BYTES,
  parseUploadedFile,
  SUPPORTED_EXTENSIONS,
} from './fileParser.js';

interface AuthenticatedRequest extends Request {
  currentUser?: User;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

function getUserPermission(
  db: DatabaseSync,
  documentId: string,
  userId: string
): { doc: DocumentRecord; permission: Permission } | null {
  const doc = db
    .prepare('SELECT * FROM documents WHERE id = ?')
    .get(documentId) as DocumentRecord | undefined;

  if (!doc) {
    return null;
  }

  if (doc.owner_id === userId) {
    return { doc, permission: 'owner' };
  }

  const share = db
    .prepare('SELECT permission FROM document_shares WHERE document_id = ? AND user_id = ?')
    .get(documentId, userId) as { permission: 'editor' | 'viewer' } | undefined;

  if (!share) {
    return null;
  }

  return { doc, permission: share.permission };
}

function getDocumentSummary(
  db: DatabaseSync,
  documentId: string,
  userId: string
): DocumentSummary | null {
  const row = db
    .prepare(
      `
      SELECT
        d.*,
        u.name AS owner_name,
        u.email AS owner_email,
        u.avatar_color AS owner_color,
        CASE
          WHEN d.owner_id = ? THEN 'owner'
          ELSE ds.permission
        END AS permission,
        (SELECT COUNT(*) FROM document_shares s WHERE s.document_id = d.id) AS shared_count
      FROM documents d
      JOIN users u ON u.id = d.owner_id
      LEFT JOIN document_shares ds ON ds.document_id = d.id AND ds.user_id = ?
      WHERE d.id = ? AND (d.owner_id = ? OR ds.user_id IS NOT NULL)
    `
    )
    .get(userId, userId, documentId, userId) as DocumentSummary | undefined;

  return row ?? null;
}

function listShares(db: DatabaseSync, documentId: string): ShareEntry[] {
  return db
    .prepare(
      `
      SELECT
        ds.document_id,
        ds.user_id,
        u.name AS user_name,
        u.email AS user_email,
        u.avatar_color AS user_color,
        ds.permission,
        ds.created_at
      FROM document_shares ds
      JOIN users u ON u.id = ds.user_id
      WHERE ds.document_id = ?
      ORDER BY ds.created_at ASC
    `
    )
    .all(documentId) as unknown as ShareEntry[];
}

export function createApp(db: DatabaseSync): express.Express {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/users', (_req, res) => {
    const users = db
      .prepare('SELECT id, name, email, avatar_color FROM users ORDER BY name ASC')
      .all() as unknown as User[];
    res.json({ users });
  });

  const requireUser = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const userId = req.header('x-user-id');
    if (!userId) {
      res.status(401).json({ error: 'Missing X-User-Id header.' });
      return;
    }
    const user = db
      .prepare('SELECT id, name, email, avatar_color FROM users WHERE id = ?')
      .get(userId) as User | undefined;

    if (!user) {
      res.status(401).json({ error: 'Invalid user session.' });
      return;
    }
    req.currentUser = user;
    next();
  };

  app.get('/api/documents', requireUser, (req: AuthenticatedRequest, res) => {
    const userId = req.currentUser!.id;
    const rows = db
      .prepare(
        `
        SELECT
          d.*,
          u.name AS owner_name,
          u.email AS owner_email,
          u.avatar_color AS owner_color,
          CASE
            WHEN d.owner_id = ? THEN 'owner'
            ELSE ds.permission
          END AS permission,
          (SELECT COUNT(*) FROM document_shares s WHERE s.document_id = d.id) AS shared_count
        FROM documents d
        JOIN users u ON u.id = d.owner_id
        LEFT JOIN document_shares ds ON ds.document_id = d.id AND ds.user_id = ?
        WHERE d.owner_id = ? OR ds.user_id IS NOT NULL
        ORDER BY d.updated_at DESC
      `
      )
      .all(userId, userId, userId) as unknown as DocumentSummary[];

    res.json({ documents: rows });
  });

  app.post('/api/documents', requireUser, (req: AuthenticatedRequest, res) => {
    const userId = req.currentUser!.id;
    const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const title = rawTitle || 'Untitled Document';
    if (title.length > 200) {
      res.status(400).json({ error: 'Document title must be 200 characters or fewer.' });
      return;
    }

    const content = typeof req.body?.content === 'string' ? req.body.content : '<p></p>';
    const id = generateId('doc');
    const now = new Date().toISOString();

    db.prepare(
      'INSERT INTO documents (id, title, content, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, title, content, userId, now, now);

    const summary = getDocumentSummary(db, id, userId);
    res.status(201).json({ document: summary, shares: [] });
  });

  app.post(
    '/api/documents/import',
    requireUser,
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      upload.single('file')(req, res, (err) => {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({
              error: `File exceeds the ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB limit.`,
            });
            return;
          }
          res.status(400).json({ error: err.message });
          return;
        }
        if (err) {
          next(err);
          return;
        }
        next();
      });
    },
    async (req: AuthenticatedRequest, res: Response) => {
      const userId = req.currentUser!.id;
      const file = req.file;
      if (!file) {
        res.status(400).json({
          error: `No file provided. Supported types: ${SUPPORTED_EXTENSIONS.join(', ')}.`,
        });
        return;
      }

      try {
        const parsed = await parseUploadedFile(file.originalname, file.buffer);
        const targetDocId =
          typeof req.body?.documentId === 'string' && req.body.documentId.trim()
            ? req.body.documentId.trim()
            : null;
        const now = new Date().toISOString();

        if (targetDocId) {
          const exists = db.prepare('SELECT id FROM documents WHERE id = ?').get(targetDocId);
          if (!exists) {
            res.status(404).json({ error: 'Target document not found.' });
            return;
          }
          const access = getUserPermission(db, targetDocId, userId);
          if (!access || access.permission === 'viewer') {
            res.status(403).json({ error: 'You do not have edit access to this document.' });
            return;
          }

          const mergedContent = `${access.doc.content}${parsed.html}`;
          db.prepare('UPDATE documents SET content = ?, updated_at = ? WHERE id = ?').run(
            mergedContent,
            now,
            targetDocId
          );

          const summary = getDocumentSummary(db, targetDocId, userId);
          res.status(200).json({
            document: summary,
            shares: listShares(db, targetDocId),
            importedFrom: parsed.sourceType,
          });
          return;
        }

        const id = generateId('doc');
        db.prepare(
          'INSERT INTO documents (id, title, content, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(id, parsed.suggestedTitle, parsed.html, userId, now, now);

        const summary = getDocumentSummary(db, id, userId);
        res.status(201).json({
          document: summary,
          shares: [],
          importedFrom: parsed.sourceType,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to parse uploaded file.';
        res.status(400).json({ error: message });
      }
    }
  );

  app.get('/api/documents/:id', requireUser, (req: AuthenticatedRequest, res) => {
    const userId = req.currentUser!.id;
    const docId = String(req.params.id);

    const exists = db.prepare('SELECT id FROM documents WHERE id = ?').get(docId);
    if (!exists) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const summary = getDocumentSummary(db, docId, userId);
    if (!summary) {
      res.status(403).json({ error: 'You do not have access to this document.' });
      return;
    }

    const shares = listShares(db, docId);
    res.json({ document: summary, shares });
  });

  app.patch('/api/documents/:id', requireUser, (req: AuthenticatedRequest, res) => {
    const userId = req.currentUser!.id;
    const docId = String(req.params.id);

    const exists = db.prepare('SELECT id FROM documents WHERE id = ?').get(docId);
    if (!exists) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const access = getUserPermission(db, docId, userId);
    if (!access) {
      res.status(403).json({ error: 'You do not have access to this document.' });
      return;
    }

    const hasTitle = typeof req.body?.title === 'string';
    const hasContent = typeof req.body?.content === 'string';

    if (!hasTitle && !hasContent) {
      res.status(400).json({ error: 'Provide title or content to update.' });
      return;
    }

    if (hasTitle && access.permission !== 'owner') {
      res.status(403).json({ error: 'Only the document owner can rename this document.' });
      return;
    }

    if (hasContent && access.permission === 'viewer') {
      res.status(403).json({ error: 'Viewers cannot edit document content.' });
      return;
    }

    let nextTitle = access.doc.title;
    if (hasTitle) {
      const trimmed = req.body.title.trim();
      if (!trimmed) {
        res.status(400).json({ error: 'Document title cannot be empty.' });
        return;
      }
      if (trimmed.length > 200) {
        res.status(400).json({ error: 'Document title must be 200 characters or fewer.' });
        return;
      }
      nextTitle = trimmed;
    }

    const nextContent = hasContent ? req.body.content : access.doc.content;
    const now = new Date().toISOString();

    db.prepare('UPDATE documents SET title = ?, content = ?, updated_at = ? WHERE id = ?').run(
      nextTitle,
      nextContent,
      now,
      docId
    );

    const summary = getDocumentSummary(db, docId, userId);
    res.json({ document: summary, shares: listShares(db, docId) });
  });

  app.delete('/api/documents/:id', requireUser, (req: AuthenticatedRequest, res) => {
    const userId = req.currentUser!.id;
    const docId = String(req.params.id);

    const exists = db.prepare('SELECT id FROM documents WHERE id = ?').get(docId);
    if (!exists) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const access = getUserPermission(db, docId, userId);
    if (!access || access.permission !== 'owner') {
      res.status(403).json({ error: 'Only the document owner can delete this document.' });
      return;
    }

    db.prepare('DELETE FROM documents WHERE id = ?').run(docId);
    res.json({ ok: true });
  });

  app.get('/api/documents/:id/shares', requireUser, (req: AuthenticatedRequest, res) => {
    const userId = req.currentUser!.id;
    const docId = String(req.params.id);

    const access = getUserPermission(db, docId, userId);
    if (!access) {
      res.status(403).json({ error: 'You do not have access to this document.' });
      return;
    }

    res.json({ shares: listShares(db, docId) });
  });

  app.post('/api/documents/:id/shares', requireUser, (req: AuthenticatedRequest, res) => {
    const userId = req.currentUser!.id;
    const docId = String(req.params.id);

    const exists = db.prepare('SELECT id FROM documents WHERE id = ?').get(docId);
    if (!exists) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const access = getUserPermission(db, docId, userId);
    if (!access || access.permission !== 'owner') {
      res.status(403).json({ error: 'Only the document owner can manage sharing.' });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const permission = req.body?.permission === 'viewer' ? 'viewer' : 'editor';

    if (!email) {
      res.status(400).json({ error: 'Collaborator email is required.' });
      return;
    }

    const targetUser = db
      .prepare('SELECT id, name, email, avatar_color FROM users WHERE LOWER(email) = ?')
      .get(email) as User | undefined;

    if (!targetUser) {
      res.status(404).json({ error: `No user found with email "${email}".` });
      return;
    }

    if (targetUser.id === userId) {
      res.status(400).json({ error: 'You are already the owner of this document.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      `
      INSERT INTO document_shares (document_id, user_id, permission, shared_by, created_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(document_id, user_id) DO UPDATE SET
        permission = excluded.permission,
        shared_by = excluded.shared_by
    `
    ).run(docId, targetUser.id, permission, userId, now);

    res.json({ shares: listShares(db, docId) });
  });

  app.delete('/api/documents/:id/shares/:targetUserId', requireUser, (req: AuthenticatedRequest, res) => {
    const userId = req.currentUser!.id;
    const docId = String(req.params.id);
    const targetUserId = String(req.params.targetUserId);

    const access = getUserPermission(db, docId, userId);
    if (!access || access.permission !== 'owner') {
      res.status(403).json({ error: 'Only the document owner can revoke access.' });
      return;
    }

    db.prepare('DELETE FROM document_shares WHERE document_id = ? AND user_id = ?').run(
      docId,
      targetUserId
    );
    res.json({ shares: listShares(db, docId) });
  });

  // Serve built client in production
  const clientDist = path.join(process.cwd(), 'dist');
  const indexHtml = path.join(clientDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(indexHtml);
    });
  }

  // Global error fallback
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
