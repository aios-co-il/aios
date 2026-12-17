import type { ListKind } from "@/lib/broadcastListKind";
import type { AudienceFilter } from "@/hooks/useBroadcasts";

export type ListSourceMeta = {
  sync_automation_id?: string;
  auto_sync?: boolean;
};

export type BroadcastListSourceConfig = ListSourceMeta &
  ({ source?: undefined } | (AudienceFilter & { source: "leads" | "clients" }));

export interface BroadcastList {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  /** Read through listKind(). */
  kind: ListKind;
  source: "manual" | "csv" | "google_sheet" | "crm_filter";
  /** crm_filter lists: the AudienceFilter (source leads | clients). */
  source_config: BroadcastListSourceConfig;
  auto_sync_enabled: boolean;
  last_synced_at: string | null;
  last_sync_status: string | null;
  /** Synced lists: the last database sync failure (cleared on success). */
  last_sync_error: string | null;
  last_sync_error_at: string | null;
  member_count: number;
  created_at: string;
}

export interface ListMember {
  id: string;
  list_id: string;
  entity_type: string;
  entity_id: string | null;
  name: string | null;
  phone: string | null;
  email: string | null;
  added_via: string;
  custom_fields?: Record<string, string> | null;
}

export interface NewMemberRow {
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  custom_fields?: Record<string, string>;
}

export interface ListPreview {
  success: boolean;
  total: number;
  withPhone: number;
  withEmail: number;
  added?: number;
  sample: Array<{
    name: string | null;
    phone: string | null;
    email: string | null;
  }>;
}

export interface ListRule {
  id: string;
  list_id: string;
  trigger: string;
  filter: { statusKeys?: Array<string>; sources?: Array<string> };
  enabled: boolean;
}
