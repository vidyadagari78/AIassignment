import type { DocumentSummary, ShareEntry, User } from './types';

async function request<T>(
  url: string,
  options: RequestInit = {},
  userId?: string
): Promise<T> {
  const headers = new Headers(options.headers);
  if (userId) {
    headers.set('X-User-Id', userId);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export const api = {
  listUsers: () => request<{ users: User[] }>('/api/users'),

  listDocuments: (userId: string) =>
    request<{ documents: DocumentSummary[] }>('/api/documents', {}, userId),

  getDocument: (userId: string, docId: string) =>
    request<{ document: DocumentSummary; shares: ShareEntry[] }>(
      `/api/documents/${encodeURIComponent(docId)}`,
      {},
      userId
    ),

  createDocument: (userId: string, payload: { title?: string; content?: string }) =>
    request<{ document: DocumentSummary; shares: ShareEntry[] }>(
      '/api/documents',
      { method: 'POST', body: JSON.stringify(payload) },
      userId
    ),

  updateDocument: (
    userId: string,
    docId: string,
    payload: { title?: string; content?: string }
  ) =>
    request<{ document: DocumentSummary; shares: ShareEntry[] }>(
      `/api/documents/${encodeURIComponent(docId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      userId
    ),

  deleteDocument: (userId: string, docId: string) =>
    request<{ ok: boolean }>(
      `/api/documents/${encodeURIComponent(docId)}`,
      { method: 'DELETE' },
      userId
    ),

  shareDocument: (
    userId: string,
    docId: string,
    payload: { email: string; permission: 'editor' | 'viewer' }
  ) =>
    request<{ shares: ShareEntry[] }>(
      `/api/documents/${encodeURIComponent(docId)}/shares`,
      { method: 'POST', body: JSON.stringify(payload) },
      userId
    ),

  revokeShare: (userId: string, docId: string, targetUserId: string) =>
    request<{ shares: ShareEntry[] }>(
      `/api/documents/${encodeURIComponent(docId)}/shares/${encodeURIComponent(targetUserId)}`,
      { method: 'DELETE' },
      userId
    ),

  importFile: (userId: string, file: File, documentId?: string) => {
    const formData = new FormData();
    formData.append('file', file);
    if (documentId) {
      formData.append('documentId', documentId);
    }
    return request<{ document: DocumentSummary; shares: ShareEntry[]; importedFrom: string }>(
      '/api/documents/import',
      { method: 'POST', body: formData },
      userId
    );
  },
};
