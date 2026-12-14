/**
 * agent-url-file keeps files agents asked for with agent_url_file_link() and serves their links.
 *
 * - `POST { file_id }` (Postgres, right after the RPC): downloads the pending file into the
 *   bucket (download.ts) and records the outcome. A repeated call does nothing.
 * - `POST { cleanup: true }` (daily cron): deletes the files whose links expired.
 * - `GET ?tenant=<id>&t=<token>` (the link): an unexpired token of that tenant gets a redirect to
 *   a short signed URL of the kept file; a file still downloading gets 503 with Retry-After, and
 *   one whose download has not finished in 15 minutes gets 404.
 *
 * POSTs need CLAUDE_MCP_BEARER or the service-role key (fails closed). verify_jwt is off because
 * the link itself is the credential for a GET.
 */
import { authorizeNotifyRequest } from "../claude-notify/auth.ts";
import { AGENT_URL_FILES_BUCKET, keepFile } from "./download.ts";
import type { Fetcher, FileBucket, FileRows } from "./ports.ts";

export type AgentUrlFileDeps = {
  rows: FileRows;
  bucket: FileBucket;
  serviceRoleKey: string;
  bearerSecret?: string | null;
  fetcher?: Fetcher;
};

/** Expired files deleted per cleanup run. */
const CLEANUP_BATCH = 500;
/** A download not finished after this long is reported as failed, in milliseconds. */
const STALE_DOWNLOAD_MS = 15 * 60 * 1000;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const TOKEN = /^[0-9a-f]{64}$/;

/** The agent-url-file request handler, with the database, bucket and fetch injected. */
export function createAgentUrlFileHandler(deps: AgentUrlFileDeps) {
  return async function handle(req: Request): Promise<Response> {
    try {
      if (req.method === "GET") {
        return await serveLink(deps, new URL(req.url));
      }
      if (req.method !== "POST") {
        return text("method not allowed", 405);
      }
      const auth = authorizeNotifyRequest({
        authorization: req.headers.get("authorization"),
        bearerSecret: deps.bearerSecret,
        serviceRoleKey: deps.serviceRoleKey,
      });
      if (!auth.ok) {
        return json({ error: "unauthorized" }, 401);
      }

      const body = await req.json().catch(() => null);
      if (body?.cleanup === true) {
        return json({ deleted: await cleanup(deps) });
      }
      if (typeof body?.file_id === "string" && UUID.test(body.file_id)) {
        return json(await fetchPending(deps, body.file_id));
      }
      return json({ error: "file_id or cleanup is required" }, 400);
    } catch (cause) {
      console.error(
        `[agent-url-file] ${cause instanceof Error ? cause.message : cause}`,
      );
      return text("error", 500);
    }
  };
}

/** Downloads one pending file and records whether it was kept. */
async function fetchPending(
  deps: AgentUrlFileDeps,
  fileId: string,
): Promise<{ status: string; reason?: string }> {
  const file = await deps.rows.claim(fileId);
  if (!file) {
    return { status: "not_pending" };
  }

  const hosts = await deps.rows.allowedHosts();
  const kept = await keepFile(file, hosts, deps.bucket, deps.fetcher);
  if (!kept.ok) {
    console.warn(`[agent-url-file] ${fileId} not kept: ${kept.reason}`);
    await deps.rows.failed(fileId, kept.reason);
    return { status: "failed", reason: kept.reason };
  }
  await deps.rows.stored(fileId, kept);
  console.log(
    `[agent-url-file] ${fileId} kept for tenant ${file.tenant_id}: ${kept.mime}, ${kept.size} bytes`,
  );

  return { status: "stored" };
}

/** Deletes the bytes of expired files and marks them expired; returns how many. */
async function cleanup(deps: AgentUrlFileDeps): Promise<number> {
  const files = await deps.rows.expired(CLEANUP_BATCH);
  // Only downloaded copies are deleted; a project file linked in place stays where it is.
  const paths = files.flatMap((f) =>
    f.bucket_path && f.bucket_id === AGENT_URL_FILES_BUCKET
      ? [f.bucket_path]
      : [],
  );
  if (paths.length > 0) {
    await deps.bucket.remove(paths);
  }
  await deps.rows.markExpired(files.map((f) => f.id));

  return files.length;
}

/** Answers one link: the kept file, a wait, or the same 404 for any unknown link. */
async function serveLink(deps: AgentUrlFileDeps, url: URL): Promise<Response> {
  const tenantId = url.searchParams.get("tenant") ?? "";
  const token = url.searchParams.get("t") ?? "";
  if (!UUID.test(tenantId) || !TOKEN.test(token)) {
    return notFound();
  }

  const file = await deps.rows.byToken(tenantId, await sha256Hex(token));
  if (!file) {
    return notFound();
  }
  if (file.status === "stored" && file.bucket_path) {
    console.log(
      `[agent-url-file] ${file.id} opened (tenant ${file.tenant_id})`,
    );
    return redirect(
      await deps.bucket.signedUrl(file.bucket_id, file.bucket_path),
    );
  }
  const downloading = file.status === "pending" || file.status === "fetching";
  const stale = Date.now() - Date.parse(file.updated_at) > STALE_DOWNLOAD_MS;
  if (downloading && !stale) {
    return new Response("still downloading, try again in a minute", {
      status: 503,
      headers: { "Retry-After": "60", "Cache-Control": "no-store" },
    });
  }

  return text("file not available", 404);
}

/** The lowercase hex SHA-256 of a token, as agent_url_file_link stores it. */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );

  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** A redirect that no cache keeps: the signed URL it points to expires. */
function redirect(location: string): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: location, "Cache-Control": "no-store" },
  });
}

/** The same answer for a malformed, unknown or expired link. */
function notFound(): Response {
  return text("link not found or expired", 404);
}

/** A plain-text answer. */
function text(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

/** A JSON answer. */
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
