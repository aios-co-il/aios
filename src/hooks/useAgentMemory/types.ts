import type { MemoryMetadata } from "./memoryMetadata";

export interface MemoryItem {
  id: string;
  category: string;
  subcategory: string | null;
  path: string | null;
  entity_type?: string | null;
  entity_id?: string | null;
  title: string;
  summary: string | null;
  importance: number;
  ref_date?: string | null;
  metadata?: MemoryMetadata;
  created_at: string;
  /** Who may be told it: everyone, client, owner or unassigned. */
  audience?: string;
  /** The person whose private memory it is. */
  owner_user_id?: string | null;
}

export interface MemoryTreeNode {
  category: string;
  count: number;
  subcategories: Array<{ name: string; count: number }>;
}
