export type Permission = 'owner' | 'editor' | 'viewer';

export interface User {
  id: string;
  name: string;
  email: string;
  avatar_color: string;
}

export interface DocumentSummary {
  id: string;
  title: string;
  content: string;
  owner_id: string;
  owner_name: string;
  owner_email: string;
  owner_color: string;
  permission: Permission;
  shared_count: number;
  created_at: string;
  updated_at: string;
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
