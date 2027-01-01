import {
  assertEquals,
  assertMatch,
  assertRejects,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import { putUpForSigning } from "./put-up-for-signing.ts";
import { readRequest } from "./request.ts";
import {
  samplePdf,
  signatureWorld,
  TENANT,
  USER,
} from "./signature-world.test-fixture.ts";

const OWNER = { tenantId: TENANT, userId: USER };
const DANA = { name: "Dana Cohen", email: "dana@example.com" };
const NOAM = { name: "Noam Levi", email: "noam@example.com" };

/** Puts `pdf` up with these arguments over an empty org. */
async function putUp(
  world: ReturnType<typeof signatureWorld>,
  more: Record<string, unknown> = {},
  pdf?: Uint8Array,
) {
  const args = { title: "Service agreement", signers: [DANA], ...more };
  return await putUpForSigning(world.db, OWNER, readRequest(args, DANA), {
    bytes: pdf ?? (await samplePdf()),
    fileName: "offer.pdf",
  });
}

/** No document, signer or copy of the file is left. */
function assertNothingKept({
  tables,
  files,
}: Pick<ReturnType<typeof signatureWorld>, "tables" | "files">) {
  assertEquals(tables.signature_documents, []);
  assertEquals(
    Object.keys(files).filter((key) => key.startsWith("signature-documents/")),
    [],
  );
}

Deno.test("an uploaded PDF becomes a document open for signing", async () => {
  const world = signatureWorld({});
  const pdf = await samplePdf();
  const made = await putUp(world, {}, pdf);

  const [document] = world.tables.signature_documents;
  assertEquals(document.tenant_id, TENANT);
  assertEquals(document.created_by, USER);
  assertEquals(document.status, "pending");
  assertMatch(String(document.file_url), new RegExp(`^${TENANT}/.+\\.pdf$`));
  assertEquals(world.files[`signature-documents/${document.file_url}`], pdf);

  const [signer] = world.tables.signature_recipients;
  assertEquals(signer.tenant_id, TENANT);
  assertEquals(signer.document_id, document.id);
  assertEquals(signer.signature_data, undefined);
  assertEquals(made.document_id, document.id);
  assertEquals(made.pages, 2);
  assertEquals(made.signers.length, 1);
  assertStringIncludes(
    made.signers[0].signing_link,
    `/sign/${signer.sign_token}`,
  );
});

Deno.test("no email goes out, and the links are logged as links", async () => {
  const world = signatureWorld({});
  const realFetch = globalThis.fetch;
  const requests: Array<unknown> = [];
  globalThis.fetch = (request) => {
    requests.push(request);
    return Promise.reject(new Error("no network"));
  };
  try {
    const made = await putUp(world);
    assertEquals(made.sent, false);
  } finally {
    globalThis.fetch = realFetch;
  }
  assertEquals(requests, []);
  const events = world.calls.filter(
    ({ name }) => name === "log_signature_event",
  );
  assertEquals(
    events.map(({ args }) => (args._metadata as { channel: string }).channel),
    ["link"],
  );
});

Deno.test("without fields each signer signs on the last page", async () => {
  const { fields } = await putUp(
    signatureWorld({}),
    { signers: [DANA, NOAM] },
    await samplePdf(3),
  );
  assertEquals(
    fields.map(({ type, signer, page }) => ({ type, signer, page })),
    [
      { type: "signature", signer: 1, page: 3 },
      { type: "signature", signer: 2, page: 3 },
    ],
  );
  const [first, second] = fields;
  assertEquals(first.x + first.width <= second.x, true);
  // The signed file's AIOS stamp starts about 73% from the left of an A4 page.
  assertEquals(second.x + second.width <= 73, true);
});

Deno.test("asked fields keep their place and their signer", async () => {
  const world = signatureWorld({});
  const { fields } = await putUp(world, {
    signers: [DANA, NOAM],
    fields: [
      { page: 1, x: 10, y: 70, signer: 2 },
      { type: "full_name", page: 1, x: 50, y: 20, width: 30, height: 4 },
    ],
  });
  assertEquals(fields.slice(0, 2), [
    {
      type: "signature",
      signer: 2,
      page: 1,
      x: 10,
      y: 70,
      width: 28,
      height: 10,
    },
    {
      type: "full_name",
      signer: 1,
      page: 1,
      x: 50,
      y: 20,
      width: 30,
      height: 4,
    },
  ]);
  assertEquals(
    fields.slice(2).map(({ type, signer }) => ({ type, signer })),
    [{ type: "signature", signer: 1 }],
  );

  const [dana, noam] = world.tables.signature_recipients;
  assertEquals(Object.values(dana.field_values as object), [DANA.name]);
  assertEquals((noam.signature_position as { x: number }).x, 10);
});

Deno.test("a file that can't be signed right is refused", async () => {
  const cases: Array<[Uint8Array, string]> = [
    [new TextEncoder().encode("not a pdf"), "not a PDF"],
    [await samplePdf(2, [2]), "page 2 is turned"],
  ];
  for (const [pdf, message] of cases) {
    const world = signatureWorld({});
    await assertRejects(() => putUp(world, {}, pdf), Error, message);
    assertNothingKept(world);
  }
});

Deno.test("a turned page without fields doesn't matter", async () => {
  const pdf = await samplePdf(2, [1]);
  const { fields } = await putUp(signatureWorld({}), {}, pdf);
  assertEquals(fields[0].page, 2);
});

Deno.test("a failed step takes the saved file and document back", async () => {
  for (const failOn of ["signature_documents", "signature_recipients"]) {
    const world = signatureWorld({}, { failOn });
    await assertRejects(() => putUp(world), Error, "insert refused");
    assertNothingKept(world);
  }
});
