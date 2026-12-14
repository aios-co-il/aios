// The database rows and bucket agent-url-file uses, on the service client.
import { onPublicApi } from "../_shared/public-api/url.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { AGENT_URL_FILES_BUCKET } from "./download.ts";
import type { FileBucket, FileRows, KeptFile } from "./ports.ts";

/** How long the signed storage URL a link redirects to stays valid, in seconds. */
const SIGNED_URL_SECONDS = 300;

const COLUMNS =
  "id, tenant_id, source_url, bucket_id, file_name, status, bucket_path, updated_at";

/** agent_url_files on the service client. */
export function fileRows(sb: DbClient): FileRows {
  return {
    async claim(fileId) {
      const { data, error } = await sb
        .from("agent_url_files")
        .update({ status: "fetching", updated_at: nowIso() })
        .eq("id", fileId)
        .eq("status", "pending")
        .select(COLUMNS)
        .maybeSingle();
      check(error, "claim");
      return (data as KeptFile | null) ?? null;
    },
    async stored(fileId, kept) {
      const { error } = await sb
        .from("agent_url_files")
        .update({
          status: "stored",
          bucket_path: kept.path,
          mime_type: kept.mime,
          file_size: kept.size,
          error: null,
          updated_at: nowIso(),
        })
        .eq("id", fileId);
      check(error, "stored");
    },
    async failed(fileId, reason) {
      const { error } = await sb
        .from("agent_url_files")
        .update({ status: "failed", error: reason, updated_at: nowIso() })
        .eq("id", fileId);
      check(error, "failed");
    },
    async byToken(tenantId, tokenHash) {
      const { data, error } = await sb
        .from("agent_url_files")
        .select(COLUMNS)
        .eq("tenant_id", tenantId)
        .eq("token_hash", tokenHash)
        .gt("expires_at", nowIso())
        .maybeSingle();
      check(error, "lookup");
      return (data as KeptFile | null) ?? null;
    },
    async expired(limit) {
      const { data, error } = await sb
        // tenant-scope: the daily cleanup deletes every tenant's expired files, each by its own path.
        .from("agent_url_files")
        .select(COLUMNS)
        .neq("status", "expired")
        .lt("expires_at", nowIso())
        .order("expires_at")
        .limit(limit);
      check(error, "expired");
      return (data as Array<KeptFile> | null) ?? [];
    },
    async allowedHosts() {
      const { data, error } = await sb
        .from("agent_url_file_hosts")
        .select("host");
      check(error, "hosts");
      return (data ?? []).map((row) => row.host);
    },
    async markExpired(fileIds) {
      if (fileIds.length === 0) {
        return;
      }
      const { error } = await sb
        .from("agent_url_files")
        .update({ status: "expired", bucket_path: null, updated_at: nowIso() })
        .in("id", fileIds);
      check(error, "mark expired");
    },
  };
}

/** The private bucket. Uploads stream straight to Storage, so a video never sits in memory. */
export function fileBucket(
  sb: DbClient,
  supabaseUrl: string,
  serviceRoleKey: string,
): FileBucket {
  return {
    async upload(path, body, mime, size) {
      const target = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/${AGENT_URL_FILES_BUCKET}/${encodePath(path)}`;
      const response = await fetch(target, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${serviceRoleKey}`,
          apikey: serviceRoleKey,
          "Content-Type": mime,
          "Content-Length": String(size),
          "x-upsert": "true",
        },
        body,
        duplex: "half",
      } as RequestInit);
      if (!response.ok) {
        throw new Error(
          `storage answered HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`,
        );
      }
      await response.body?.cancel();
    },
    async signedUrl(bucketId, path) {
      const { data, error } = await sb.storage
        .from(bucketId)
        .createSignedUrl(path, SIGNED_URL_SECONDS);
      if (error || !data?.signedUrl) {
        throw new Error(`signing failed: ${error?.message ?? "no url"}`);
      }
      return onPublicApi(data.signedUrl);
    },
    async remove(paths) {
      const { error } = await sb.storage
        .from(AGENT_URL_FILES_BUCKET)
        .remove(paths);
      if (error) {
        throw new Error(`removing files failed: ${error.message}`);
      }
    },
  };
}

/** The current time as Postgres compares it. */
function nowIso(): string {
  return new Date().toISOString();
}

/** Each path segment URL-encoded, slashes kept. */
function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

/** Throws a database error with the step it failed in. */
function check(error: { message: string } | null, step: string): void {
  if (error) {
    throw new Error(`agent_url_files ${step} failed: ${error.message}`);
  }
}
