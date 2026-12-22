// What agent-url-file needs from the database and from Storage, so the handler can be tested
// without either. adapters.ts implements both with the service client.

/** One agent_url_files row, as far as the function reads it. */
export type KeptFile = {
  id: string;
  tenant_id: string;
  source_url: string;
  /** agent-url-files for downloaded files; carmen-media for a project file linked in place. */
  bucket_id: string;
  file_name: string;
  status: "pending" | "fetching" | "stored" | "failed" | "expired";
  bucket_path: string | null;
  updated_at: string;
};

/** The agent_url_files rows the function reads and changes. */
export interface FileRows {
  /** Moves a pending file to fetching and returns it, or null when it is not pending. */
  claim(fileId: string): Promise<KeptFile | null>;
  /** Records the kept file. */
  stored(
    fileId: string,
    kept: { path: string; mime: string; size: number },
  ): Promise<void>;
  /** Records why the file was not kept. */
  failed(fileId: string, reason: string): Promise<void>;
  /** The file an unexpired link of the tenant points to, or null. */
  byToken(tenantId: string, tokenHash: string): Promise<KeptFile | null>;
  /** Up to `limit` files whose links expired and that are not marked expired yet. */
  expired(limit: number): Promise<Array<KeptFile>>;
  /** The agent_url_file_hosts entries: a host, or `.domain` for every host under it. */
  allowedHosts(): Promise<Array<string>>;
  /** Marks files expired once their bytes are gone. */
  markExpired(fileIds: Array<string>): Promise<void>;
}

/** The private agent-url-files bucket (uploads, deletes) and signing in the buckets links point to. */
export interface FileBucket {
  /** Streams `body` into `path`; `size` is the declared length. */
  upload(
    path: string,
    body: ReadableStream<Uint8Array>,
    mime: string,
    size: number,
  ): Promise<void>;
  /** A short signed URL of `path` in `bucketId`, on the public API domain. */
  signedUrl(bucketId: string, path: string): Promise<string>;
  /** Deletes the objects at `paths`. */
  remove(paths: Array<string>): Promise<void>;
}

/** The `fetch` the download calls; tests pass a fake. */
export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;
