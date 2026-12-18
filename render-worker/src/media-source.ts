// Where a job's media comes from. Run input is written by tenant members, so a link is
// read only from the project's private uploads (inside the run's tenant folder) or from an
// allowed https media host.
import { assertTenantPath } from "./guard.ts";
import type { SupabaseRest } from "./supabaseRest.ts";

/** The hosts of this project's API: SUPABASE_URL and its custom domain PUBLIC_API_URL (https://api.aios.co.il). */
function projectHosts(
  urls: Array<unknown> = [process.env.SUPABASE_URL, process.env.PUBLIC_API_URL],
) {
  return urls.map(hostOf).filter(Boolean);
}

/** The project's hosts plus the extra media hosts in MEDIA_URL_HOSTS. */
function defaultHosts() {
  return [
    ...projectHosts(),
    ...String(process.env.MEDIA_URL_HOSTS ?? "")
      .split(",")
      .map((host) => host.trim())
      .filter(Boolean),
  ];
}

/** The host of a URL, or "" when it is unset or not a URL. */
function hostOf(url: unknown) {
  try {
    return url ? new URL(String(url)).host : "";
  } catch {
    return "";
  }
}

/**
 * The bucket and path behind a link to this project's private entity-attachments bucket, or null.
 * The app keeps uploads as entity-attachments links that nobody can fetch as they are, and
 * signs them when it reads them (src/components/marketing/lib/resolveCreativeImageUrl.ts).
 * The worker downloads them with its own key instead. The browser builds these links from
 * VITE_SUPABASE_URL, which on Production is the custom domain, so both project hosts count.
 */
export function privateStorageObject(
  url: unknown,
  projectUrls: Array<string | undefined> = [
    process.env.SUPABASE_URL,
    process.env.PUBLIC_API_URL,
  ],
): StoredObject | null {
  let link: URL;
  try {
    link = new URL(String(url));
  } catch {
    return null;
  }
  if (!projectHosts(projectUrls).includes(link.host)) {
    return null;
  }
  const match = link.pathname.match(
    /^\/storage\/v1\/object\/(?:public|sign)\/entity-attachments\/(.+)$/,
  );
  if (!match) {
    return null;
  }
  try {
    return { bucket: "entity-attachments", path: decodeURIComponent(match[1]) };
  } catch {
    return null;
  }
}

/** https only, on the Supabase project (SUPABASE_URL or PUBLIC_API_URL), *.supabase.co, or MEDIA_URL_HOSTS. */
export function assertMediaUrl(url: unknown, hosts = defaultHosts()) {
  let parsed: URL;
  try {
    parsed = new URL(String(url));
  } catch {
    throw new Error("media url is not a valid URL");
  }
  const allowed =
    parsed.protocol === "https:" &&
    (hosts.includes(parsed.host) || parsed.hostname.endsWith(".supabase.co"));
  if (!allowed) {
    throw new Error(`media host not allowed: ${parsed.host}`);
  }
  return parsed.toString();
}

/**
 * The storage object behind a file a job reads: a `bucket` path, or a link to the project's
 * private entity-attachments bucket (a user's upload). null: another https link.
 */
export function storedObject(
  pathOrUrl: unknown,
  bucket: string,
): StoredObject | null {
  const value = String(pathOrUrl ?? "");
  return /^https?:\/\//.test(value)
    ? privateStorageObject(value)
    : { bucket, path: value };
}

/**
 * The bytes of a file a job reads: a `bucket` path in the run's tenant folder, a link to the
 * project's private entity-attachments bucket (a user's upload, read with the worker's key and
 * only from the tenant folder), or an https link on an allowed media host.
 */
export async function readMedia(
  db: Pick<SupabaseRest, "download">,
  tenantId: string,
  pathOrUrl: unknown,
  bucket: string,
) {
  const value = String(pathOrUrl ?? "");
  const stored = storedObject(value, bucket);
  if (stored) {
    return db.download(stored.bucket, assertTenantPath(tenantId, stored.path));
  }
  const response = await fetch(assertMediaUrl(value));
  if (!response.ok) {
    throw new Error(
      `media download ${response.status}: ${value.slice(0, 200)}`,
    );
  }
  return new Uint8Array(await response.arrayBuffer());
}

/** A file in a storage bucket. */
export interface StoredObject {
  bucket: string;
  path: string;
}
