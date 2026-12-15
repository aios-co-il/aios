import type { DbClient } from "../_shared/supabase-clients.ts";
import type { SnapshotRequest } from "./request/body.ts";
import type { Caller } from "./request/caller.ts";
import type { SnapshotClient } from "./request/client.ts";

/** What a snapshot run knows once the request is authorised and resolved. */
export type SnapshotContext = {
  supabase: DbClient;
  supabaseUrl: string;
  serviceKey: string;
  apiKey: string;
  caller: Caller;
  client: SnapshotClient;
  /** The client's site as a bare host. */
  domain: string;
  request: SnapshotRequest;
};
