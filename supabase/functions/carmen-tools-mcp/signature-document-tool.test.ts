import {
  assertEquals,
  assertMatch,
  assertRejects,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import { FILE_UPLOAD_TOOLS } from "./file-upload-tool.ts";
import { SERVER_INSTRUCTIONS } from "./instructions.ts";
import { isLocalTool, LOCAL_TOOLS } from "./local-tools.ts";
import { NAME } from "./signature-document/tool-schema.ts";
import { createSignatureDocument } from "./signature-document-tool.ts";
import {
  OTHER_TENANT,
  samplePdf,
  signatureWorld,
  TENANT,
  uploadedPath,
  USER,
} from "./signature-document-tool.test-fixture.ts";

const CTX = { tenantId: TENANT, userId: USER };
const DANA = { name: "Dana Cohen", email: "dana@example.com" };
const NOAM = { name: "Noam Levi", email: "noam@example.com" };

const asked = (more: Record<string, unknown> = {}) => ({
  file_path: uploadedPath(),
  title: "Service agreement",
  signers: [DANA],
  ...more,
});

async function worldWithPdf(
  pdf?: Uint8Array,
  options?: Parameters<typeof signatureWorld>[1],
) {
  const bytes = pdf ?? (await samplePdf());
  return signatureWorld({ [`carmen-media/${uploadedPath()}`]: bytes }, options);
}

/** Only the upload itself is left: no document, signer or copy of the file. */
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
  const world = await worldWithPdf();
  const made = await createSignatureDocument(world.db, CTX, asked());

  const [document] = world.tables.signature_documents;
  assertEquals(document.tenant_id, TENANT);
  assertEquals(document.created_by, USER);
  assertEquals(document.status, "pending");
  assertMatch(String(document.file_url), new RegExp(`^${TENANT}/.+\\.pdf$`));
  assertEquals(
    world.files[`signature-documents/${document.file_url}`],
    world.files[`carmen-media/${uploadedPath()}`],
  );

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
  const world = await worldWithPdf();
  const realFetch = globalThis.fetch;
  const requests: Array<unknown> = [];
  globalThis.fetch = (request) => {
    requests.push(request);
    return Promise.reject(new Error("no network"));
  };
  try {
    const made = await createSignatureDocument(world.db, CTX, asked());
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
  const world = await worldWithPdf(await samplePdf(3));
  const { fields } = await createSignatureDocument(
    world.db,
    CTX,
    asked({ signers: [DANA, NOAM] }),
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
  const world = await worldWithPdf();
  const { fields } = await createSignatureDocument(
    world.db,
    CTX,
    asked({
      signers: [DANA, NOAM],
      fields: [
        { page: 1, x: 10, y: 70, signer: 2 },
        { type: "full_name", page: 1, x: 50, y: 20, width: 30, height: 4 },
      ],
    }),
  );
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

Deno.test("another org's upload and other addresses are refused", async () => {
  const pdf = await samplePdf();
  const other = uploadedPath(OTHER_TENANT);
  const world = signatureWorld({
    [`carmen-media/${other}`]: pdf,
    [`carmen-media/${uploadedPath(TENANT, "photo.png")}`]: pdf,
  });
  for (const file_path of [
    other,
    uploadedPath(TENANT, "photo.png"),
    `agent-uploads/${TENANT}/../${OTHER_TENANT}/offer.pdf`,
    "https://example.com/offer.pdf",
    undefined,
  ]) {
    await assertRejects(
      () => createSignatureDocument(world.db, CTX, asked({ file_path })),
      Error,
      "file_path",
    );
  }
  assertNothingKept(world);
});

Deno.test("an org named in the arguments changes nothing", async () => {
  const world = await worldWithPdf();
  await createSignatureDocument(
    world.db,
    CTX,
    asked({ tenant_id: OTHER_TENANT, organization_id: OTHER_TENANT }),
  );
  assertEquals(world.tables.signature_documents[0].tenant_id, TENANT);
});

Deno.test("a user outside the org creates nothing", async () => {
  const world = await worldWithPdf(undefined, { member: false });
  await assertRejects(
    () => createSignatureDocument(world.db, CTX, asked()),
    Error,
    "no access",
  );
  assertNothingKept(world);
});

Deno.test("a file that can't be signed right is refused", async () => {
  const cases: Array<[Uint8Array, string]> = [
    [new TextEncoder().encode("not a pdf"), "not a PDF"],
    [new Uint8Array(), "not uploaded"],
    [await samplePdf(2, [2]), "page 2 is turned"],
  ];
  for (const [pdf, message] of cases) {
    const world = await worldWithPdf(pdf);
    await assertRejects(
      () => createSignatureDocument(world.db, CTX, asked()),
      Error,
      message,
    );
    assertNothingKept(world);
  }
});

Deno.test("a turned page without fields doesn't matter", async () => {
  const world = await worldWithPdf(await samplePdf(2, [1]));
  const { fields } = await createSignatureDocument(world.db, CTX, asked());
  assertEquals(fields[0].page, 2);
});

Deno.test("a failed step takes the saved file and document back", async () => {
  for (const failOn of ["signature_documents", "signature_recipients"]) {
    const world = await worldWithPdf(undefined, { failOn });
    await assertRejects(
      () => createSignatureDocument(world.db, CTX, asked()),
      Error,
      "insert refused",
    );
    assertNothingKept(world);
  }
});

Deno.test("the connection lists the tool and its guides name it", () => {
  assertEquals(isLocalTool(NAME), true);
  assertEquals(
    LOCAL_TOOLS.some((tool) => tool.name === NAME),
    true,
  );
  assertStringIncludes(SERVER_INSTRUCTIONS, NAME);
  assertStringIncludes(FILE_UPLOAD_TOOLS[0].description, NAME);
});
