import {
  readSeoShareCacheFromDb,
  writeSeoShareCacheToDb,
} from "../../_shared/gscKeywords.ts";
import type { ShareDb } from "../http.ts";

const SEO_SHARE_CACHE_TTL_MS = 10 * 60 * 1000;
const seoShareResponseCache = new Map<
  string,
  { body: string; expiresAt: number }
>();

/** The cached SEO share body for `cacheKey`: this instance's copy first, then the table. */
export async function readSeoShareCache(
  supabase: ShareDb,
  cacheKey: string,
): Promise<string | null> {
  const local = readSeoShareCacheLocal(cacheKey);
  if (local) {
    return local;
  }
  const db = await readSeoShareCacheFromDb(supabase, cacheKey);
  if (db) {
    writeSeoShareCacheLocal(cacheKey, db);
  }
  return db;
}

/** Caches an SEO share body here and in the table for ten minutes. */
export async function writeSeoShareCache(
  supabase: ShareDb,
  cacheKey: string,
  body: string,
) {
  writeSeoShareCacheLocal(cacheKey, body);
  await writeSeoShareCacheToDb(
    supabase,
    cacheKey,
    body,
    SEO_SHARE_CACHE_TTL_MS,
  );
}

/** This instance's unexpired copy, if any. */
function readSeoShareCacheLocal(cacheKey: string): string | null {
  const hit = seoShareResponseCache.get(cacheKey);
  if (!hit) {
    return null;
  }
  if (Date.now() > hit.expiresAt) {
    seoShareResponseCache.delete(cacheKey);
    return null;
  }
  return hit.body;
}

/** Keeps a copy in this instance, dropping the oldest past 150 entries. */
function writeSeoShareCacheLocal(cacheKey: string, body: string) {
  seoShareResponseCache.set(cacheKey, {
    body,
    expiresAt: Date.now() + SEO_SHARE_CACHE_TTL_MS,
  });
  if (seoShareResponseCache.size > 150) {
    const oldest = seoShareResponseCache.keys().next().value;
    if (oldest) {
      seoShareResponseCache.delete(oldest);
    }
  }
}
