// In-memory agent_url_files, bucket and sources for handler.test.ts.
import { sha256Hex } from "./handler.ts";
import type { Fetcher, FileBucket, FileRows, KeptFile } from "./ports.ts";

export const FILE_ID = "11111111-1111-4111-8111-111111111111";
export const TENANT = "22222222-2222-4222-8222-222222222222";
export const TOKEN = "a".repeat(64);
export const BEARER = "bearer-secret";

type Row = KeptFile & {
  token_hash: string;
  expired: boolean;
  error?: string;
  mime?: string;
  size?: number;
};

/** In-memory agent_url_files and bucket, recording what the handler did. */
export async function fakes(status: KeptFile["status"] = "pending") {
  const row: Row = {
    id: FILE_ID,
    tenant_id: TENANT,
    source_url: "https://cdn.example.com/render.mp4",
    bucket_id: "agent-url-files",
    file_name: "render.mp4",
    status,
    bucket_path: status === "stored" ? `${TENANT}/${FILE_ID}/render.mp4` : null,
    updated_at: new Date().toISOString(),
    token_hash: await sha256Hex(TOKEN),
    expired: false,
  };
  const uploads: Array<{ path: string; bytes: number; mime: string }> = [];
  const removed: Array<string> = [];

  const rows: FileRows = {
    claim: (id) => {
      if (id !== row.id || row.status !== "pending") {
        return Promise.resolve(null);
      }
      row.status = "fetching";
      return Promise.resolve({ ...row });
    },
    stored: (_id, kept) => {
      Object.assign(row, {
        status: "stored",
        bucket_path: kept.path,
        mime: kept.mime,
        size: kept.size,
      });
      return Promise.resolve();
    },
    failed: (_id, reason) => {
      Object.assign(row, { status: "failed", error: reason });
      return Promise.resolve();
    },
    byToken: (tenant, hash) =>
      Promise.resolve(
        tenant === row.tenant_id && hash === row.token_hash && !row.expired
          ? { ...row }
          : null,
      ),
    allowedHosts: () =>
      Promise.resolve(["cdn.example.com", ".storage.example.com"]),
    expired: () =>
      Promise.resolve(
        row.expired && row.status !== "expired" ? [{ ...row }] : [],
      ),
    markExpired: (ids) => {
      if (ids.includes(row.id)) {
        Object.assign(row, { status: "expired", bucket_path: null });
      }
      return Promise.resolve();
    },
  };
  const bucket: FileBucket = {
    upload: async (path, body, mime) => {
      const bytes = (await new Response(body).arrayBuffer()).byteLength;
      uploads.push({ path, bytes, mime });
    },
    signedUrl: (bucketId, path) =>
      Promise.resolve(`https://api.example.com/signed/${bucketId}/${path}`),
    remove: (paths) => {
      removed.push(...paths);
      return Promise.resolve();
    },
  };

  return { row, rows, bucket, uploads, removed };
}

/** A source that answers with `bytes` bytes of `type`, declaring `declared` (default: the true length). */
export function source(
  type: string,
  bytes: number,
  declared: number | null = bytes,
  status = 200,
): Fetcher {
  return () => {
    const headers: Record<string, string> = { "Content-Type": type };
    if (declared !== null) {
      headers["Content-Length"] = String(declared);
    }
    return Promise.resolve(
      new Response(new Uint8Array(bytes), { status, headers }),
    );
  };
}

/** A source that redirects once to `location`, which then serves a 16-byte mp4. */
export function redirectTo(location: string): Fetcher {
  return (url) => {
    if (url === "https://cdn.example.com/render.mp4") {
      return Promise.resolve(
        new Response(null, { status: 302, headers: { Location: location } }),
      );
    }
    return source("video/mp4", 16)(url, {});
  };
}

export function post(body: unknown, bearer = BEARER): Request {
  return new Request("https://fn.example.com/agent-url-file", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${bearer}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

export function linkRequest(token = TOKEN): Request {
  return new Request(
    `https://fn.example.com/agent-url-file?tenant=${TENANT}&t=${token}`,
  );
}
