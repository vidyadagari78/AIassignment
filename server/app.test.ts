import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createDatabase } from './db.js';
import { createApp } from './app.js';

describe('Ajaia Docs API integration tests', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    const db = createDatabase(':memory:');
    const app = createApp(db);
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  });

  it('lists seeded users and requires X-User-Id for document routes', async () => {
    const usersRes = await fetch(`${baseUrl}/api/users`);
    assert.equal(usersRes.status, 200);
    const { users } = await usersRes.json();
    assert.equal(users.length, 3);

    const unauthRes = await fetch(`${baseUrl}/api/documents`);
    assert.equal(unauthRes.status, 401);
  });

  it('creates, renames, edits, and persists a document', async () => {
    const createRes = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': 'user-alice',
      },
      body: JSON.stringify({ title: 'Sprint Plan', content: '<p>Initial</p>' }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    const docId = created.document.id;

    const patchRes = await fetch(`${baseUrl}/api/documents/${docId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': 'user-alice',
      },
      body: JSON.stringify({
        title: 'Sprint Plan v2',
        content: '<h1>Sprint Goals</h1><ul><li><p>Ship MVP</p></li></ul>',
      }),
    });
    assert.equal(patchRes.status, 200);

    const getRes = await fetch(`${baseUrl}/api/documents/${docId}`, {
      headers: { 'X-User-Id': 'user-alice' },
    });
    assert.equal(getRes.status, 200);
    const fetched = await getRes.json();
    assert.equal(fetched.document.title, 'Sprint Plan v2');
    assert.match(fetched.document.content, /<h1>Sprint Goals<\/h1>/);
    assert.equal(fetched.document.permission, 'owner');
  });

  it('enforces owner, editor, viewer, and non-shared access controls', async () => {
    const createRes = await fetch(`${baseUrl}/api/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': 'user-alice',
      },
      body: JSON.stringify({ title: 'Shared Spec', content: '<p>Draft</p>' }),
    });
    const { document } = await createRes.json();
    const docId = document.id;

    // Carol (not shared) cannot read
    const carolRead = await fetch(`${baseUrl}/api/documents/${docId}`, {
      headers: { 'X-User-Id': 'user-carol' },
    });
    assert.equal(carolRead.status, 403);

    // Alice shares with Bob as viewer
    const shareViewer = await fetch(`${baseUrl}/api/documents/${docId}/shares`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': 'user-alice',
      },
      body: JSON.stringify({ email: 'bob@ajaia.dev', permission: 'viewer' }),
    });
    assert.equal(shareViewer.status, 200);

    // Bob can read, but cannot edit content
    const bobRead = await fetch(`${baseUrl}/api/documents/${docId}`, {
      headers: { 'X-User-Id': 'user-bob' },
    });
    assert.equal(bobRead.status, 200);
    const bobEditDenied = await fetch(`${baseUrl}/api/documents/${docId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': 'user-bob',
      },
      body: JSON.stringify({ content: '<p>Hack</p>' }),
    });
    assert.equal(bobEditDenied.status, 403);

    // Alice upgrades Bob to editor
    const shareEditor = await fetch(`${baseUrl}/api/documents/${docId}/shares`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': 'user-alice',
      },
      body: JSON.stringify({ email: 'bob@ajaia.dev', permission: 'editor' }),
    });
    assert.equal(shareEditor.status, 200);

    // Bob can edit content, but still cannot rename (owner-only)
    const bobEditOk = await fetch(`${baseUrl}/api/documents/${docId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': 'user-bob',
      },
      body: JSON.stringify({ content: '<p>Updated by Bob</p>' }),
    });
    assert.equal(bobEditOk.status, 200);

    const bobRenameDenied = await fetch(`${baseUrl}/api/documents/${docId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': 'user-bob',
      },
      body: JSON.stringify({ title: 'Bob Renamed' }),
    });
    assert.equal(bobRenameDenied.status, 403);

    // Alice revokes Bob's access
    const revokeRes = await fetch(`${baseUrl}/api/documents/${docId}/shares/user-bob`, {
      method: 'DELETE',
      headers: { 'X-User-Id': 'user-alice' },
    });
    assert.equal(revokeRes.status, 200);

    const bobAfterRevoke = await fetch(`${baseUrl}/api/documents/${docId}`, {
      headers: { 'X-User-Id': 'user-bob' },
    });
    assert.equal(bobAfterRevoke.status, 403);
  });

  it('imports .md and .txt files and rejects unsupported file types', async () => {
    const mdForm = new FormData();
    mdForm.append(
      'file',
      new Blob(['# Meeting Notes\n\n- Action item 1\n- Action item 2'], {
        type: 'text/markdown',
      }),
      'meeting-notes.md'
    );

    const importMdRes = await fetch(`${baseUrl}/api/documents/import`, {
      method: 'POST',
      headers: { 'X-User-Id': 'user-alice' },
      body: mdForm,
    });
    assert.equal(importMdRes.status, 201);
    const importedMd = await importMdRes.json();
    assert.equal(importedMd.document.title, 'meeting-notes');
    assert.match(importedMd.document.content, /<h1>Meeting Notes<\/h1>/);
    assert.match(importedMd.document.content, /<li>Action item 1<\/li>/);

    // Append .txt into the newly created document
    const txtForm = new FormData();
    txtForm.append('file', new Blob(['Follow-up line'], { type: 'text/plain' }), 'notes.txt');
    txtForm.append('documentId', importedMd.document.id);

    const appendRes = await fetch(`${baseUrl}/api/documents/import`, {
      method: 'POST',
      headers: { 'X-User-Id': 'user-alice' },
      body: txtForm,
    });
    assert.equal(appendRes.status, 200);
    const appended = await appendRes.json();
    assert.match(appended.document.content, /Follow-up line/);

    // Reject unsupported extension
    const badForm = new FormData();
    badForm.append('file', new Blob(['%PDF-1.4'], { type: 'application/pdf' }), 'report.pdf');

    const badRes = await fetch(`${baseUrl}/api/documents/import`, {
      method: 'POST',
      headers: { 'X-User-Id': 'user-alice' },
      body: badForm,
    });
    assert.equal(badRes.status, 400);
    const badBody = await badRes.json();
    assert.match(badBody.error, /Unsupported file type/);
  });
});
