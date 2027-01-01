/** An org's storage and signature tables in memory, and made-up PDFs, for the signature tool's tests. */
import { degrees, PDFDocument } from "https://esm.sh/pdf-lib@1.17.1";

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
export const USER = "33333333-3333-4333-8333-333333333333";
const UPLOAD = "44444444-4444-4444-8444-444444444444";

type Row = Record<string, unknown>;

export function uploadedPath(tenantId = TENANT, name = "offer.pdf"): string {
  return `agent-uploads/${tenantId}/${UPLOAD}/${name}`;
}

export async function samplePdf(
  pages = 2,
  turned: Array<number> = [],
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  for (let page = 1; page <= pages; page++) {
    const added = pdf.addPage([595, 842]);
    if (turned.includes(page)) {
      added.setRotation(degrees(90));
    }
  }
  return await pdf.save();
}

/** A service client over `files` (by bucket and path) and empty tables; `failOn` names a table whose insert fails. */
export function signatureWorld(
  files: Record<string, Uint8Array>,
  options: {
    member?: boolean;
    failOn?: string;
    /** Rows of other tables, by name. */
    rows?: Record<string, Array<Row>>;
  } = {},
) {
  const { member = true, failOn, rows } = options;
  const tables: Record<string, Array<Row>> = {
    tenant_users: member ? [{ tenant_id: TENANT, user_id: USER }] : [],
    signature_documents: [],
    signature_recipients: [],
    ...rows,
  };
  const calls: Array<{ name: string; args: Row }> = [];
  const db = {
    from: (table: string) => query((tables[table] ??= []), table === failOn),
    rpc(name: string, args: Row) {
      calls.push({ name, args });
      return Promise.resolve({ data: false, error: null });
    },
    storage: { from: (bucket: string) => bucketOf(files, bucket) },
  };
  return { db: db as never, tables, files, calls };
}

function bucketOf(files: Record<string, Uint8Array>, bucket: string) {
  return {
    /** The folder's files, the last name first. */
    list(folder: string) {
      const start = `${bucket}/${folder}/`;
      const data = Object.keys(files)
        .filter((path) => path.startsWith(start))
        .map((path) => ({ name: path.slice(start.length) }))
        .sort((a, b) => b.name.localeCompare(a.name));
      return Promise.resolve({ data, error: null });
    },
    download(path: string) {
      const bytes = files[`${bucket}/${path}`];
      return Promise.resolve(
        bytes
          ? { data: new Blob([bytes.slice()]), error: null }
          : { data: null, error: { message: "not found" } },
      );
    },
    upload(path: string, bytes: Uint8Array) {
      files[`${bucket}/${path}`] = bytes;
      return Promise.resolve({ error: null });
    },
    remove(paths: Array<string>) {
      paths.forEach((path) => delete files[`${bucket}/${path}`]);
      return Promise.resolve({ error: null });
    },
  };
}

/** The part of a PostgREST query the signing flow uses; a change is applied when awaited. */
function query(rows: Array<Row>, failInsert: boolean) {
  const filters: Array<[string, unknown]> = [];
  let change: (() => void) | null = null;
  let added: Array<Row> | null = null;
  let error: { message: string } | null = null;

  const matching = () =>
    added ?? rows.filter((row) => filters.every(([k, v]) => row[k] === v));
  function run() {
    change?.();
    change = null;
    return { data: error ? null : matching(), error };
  }
  function first() {
    const { data, error: failure } = run();
    return Promise.resolve({ data: data?.[0] ?? null, error: failure });
  }

  const builder = {
    select: () => builder,
    order: () => builder,
    limit: () => builder,
    eq(column: string, value: unknown) {
      filters.push([column, value]);
      return builder;
    },
    insert(given: Row | Array<Row>) {
      if (failInsert) {
        error = { message: "insert refused" };
        return builder;
      }
      added = [given].flat().map((row) => ({
        id: crypto.randomUUID(),
        sign_token: crypto.randomUUID(),
        ...row,
      }));
      rows.push(...added);
      return builder;
    },
    update(patch: Row) {
      change = () => matching().forEach((row) => Object.assign(row, patch));
      return builder;
    },
    delete() {
      change = () =>
        matching().forEach((row) => rows.splice(rows.indexOf(row), 1));
      return builder;
    },
    single: first,
    maybeSingle: first,
    then: (resolve: (result: unknown) => unknown) =>
      Promise.resolve(run()).then(resolve),
  };
  return builder;
}
