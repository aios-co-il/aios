import { assertEquals, assertMatch, assertRejects } from "jsr:@std/assert@1";
import {
  OTHER_TENANT,
  samplePdf,
  signatureWorld,
  TENANT,
  uploadedPath,
  USER,
} from "../../_shared/signature-upload/signature-world.test-fixture.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { executeCreateSignatureDocument } from "./create-signature-document.ts";
import type { SignaturePdfPorts } from "./signature-pdf.ts";

const NOA = { full_name: "Noa Bar", email: "noa@example.com" };
const SCREEN = {
  tenant_id: TENANT,
  user_id: USER,
  module: "signatures",
  can_access: true,
};
const MESSAGE = { title: "Agreement", message_id: "m1" };
const CHAT_PATH = `${USER}/1767225600000-offer.pdf`;
const CHAT_LINK = `https://api.example.com/storage/v1/object/sign/command-center-files/${CHAT_PATH}?token=t`;
const UPLOAD = { title: "Agreement", file_path: uploadedPath() };

type World = ReturnType<typeof signatureWorld>;

/** An org whose member Noa was given the signatures screen, and has one upload. */
async function org(options: { member?: boolean; screen?: boolean } = {}) {
  const { member = true, screen = true } = options;
  return signatureWorld(
    {
      [`carmen-media/${uploadedPath()}`]: await samplePdf(),
      [`command-center-files/${CHAT_PATH}`]: await samplePdf(),
    },
    {
      member,
      rows: {
        profiles: [{ id: USER, ...NOA }],
        user_permissions: screen ? [SCREEN] : [],
      },
    },
  );
}

/** Runs the tool as Noa in the app's chat, unless `turn` says otherwise. */
async function run(
  world: World,
  args: Record<string, unknown>,
  turn: Partial<ToolExecutionContext> = {},
  ports: Partial<SignaturePdfPorts> = {},
) {
  const context = {
    supabase: world.db,
    tenantId: TENANT,
    actorUserId: USER,
    callerPhone: null,
    surface: "internal_chat",
    isManagerRole: false,
    ...turn,
  } as unknown as ToolExecutionContext;
  const bytes = await samplePdf();
  return await executeCreateSignatureDocument(args, context, {
    messageMediaUrl: () => Promise.resolve({ url: "https://files.example/1" }),
    download: (url) =>
      Promise.resolve({
        ok: true,
        status: 200,
        url,
        contentType: "application/pdf",
        bytes,
      }),
    ...ports,
  });
}

/** The call is refused with `message`, and the org has no document. */
async function assertRefused(
  world: World,
  message: string,
  ...call: [
    args: Record<string, unknown>,
    turn?: Partial<ToolExecutionContext>,
    ports?: Partial<SignaturePdfPorts>,
  ]
) {
  await assertRejects(() => run(world, ...call), Error, message);
  assertEquals(world.tables.signature_documents, []);
}

Deno.test("a PDF from WhatsApp is put up for whoever asked", async () => {
  const world = await org();
  const made = await run(world, MESSAGE);

  assertEquals(
    made.signers.map(({ name, email }) => ({ name, email })),
    [{ name: NOA.full_name, email: NOA.email }],
  );
  assertMatch(made.signers[0].signing_link, /\/sign\//);
  assertEquals(made.sent, false);
  const [document] = world.tables.signature_documents;
  assertEquals([document.tenant_id, document.created_by], [TENANT, USER]);
});

Deno.test("an org named in the arguments changes nothing", async () => {
  const world = await org();
  await run(world, { ...MESSAGE, tenant_id: OTHER_TENANT });
  assertEquals(world.tables.signature_documents[0].tenant_id, TENANT);
});

Deno.test("signing links never go into a group", async () => {
  for (const turn of [
    { waChatScope: { chat_id: "1203630@g.us", is_group: null } },
    { waChatScope: { chat_id: null, is_group: true } },
    { waNotify: { chat_id: "1203630@g.us" } },
  ]) {
    await assertRefused(await org(), "private chat", MESSAGE, turn);
  }
});

Deno.test("only who may open the signatures screen is served", async () => {
  const noAccess = "no access";
  await assertRefused(await org({ screen: false }), noAccess, MESSAGE);
  await assertRefused(await org({ member: false }), noAccess, MESSAGE, {
    isManagerRole: true,
  });
  await assertRefused(await org(), "who is asking", MESSAGE, {
    surface: "whatsapp",
  });

  const made = await run(await org({ screen: false }), MESSAGE, {
    isManagerRole: true,
  });
  assertEquals(made.signers.length, 1);
});

Deno.test("a message that can't be read creates nothing", async () => {
  await assertRefused(
    await org(),
    "no such message",
    MESSAGE,
    {},
    { messageMediaUrl: () => Promise.resolve({ error: "no such message" }) },
  );
  await assertRefused(await org(), "name the PDF", { title: "Agreement" });
});

Deno.test(
  "a PDF attached in the chat is read by its link or path",
  async () => {
    for (const chat_file of [CHAT_LINK, CHAT_PATH]) {
      const made = await run(await org(), { title: "Agreement", chat_file });
      assertEquals(made.pages, 2);
    }
  },
);

Deno.test("the last PDF attached in the chat needs no link", async () => {
  const last = { title: "Agreement", chat_file: "last" };
  await assertRefused(await org(), "last hour", last);

  const world = await org();
  const newest = `${Date.now()}-lease.pdf`;
  for (const name of [`${Date.now() - 60_000}-old.pdf`, newest]) {
    world.files[`command-center-files/${USER}/${name}`] = await samplePdf();
  }
  world.files[`command-center-files/${USER}/${Date.now() + 1}-page.jpg`] =
    new Uint8Array(1);
  world.files[`command-center-files/other/${Date.now() + 1}-x.pdf`] =
    await samplePdf();
  assertEquals((await run(world, last)).file, newest);
});

Deno.test("only the asker's own chat files are read", async () => {
  const other = crypto.randomUUID();
  for (const chat_file of [
    CHAT_LINK.replace(USER, other),
    `${other}/1767225600000-offer.pdf`,
    `${USER}/../${other}/1767225600000-offer.pdf`,
    `${USER}/1767225600000-photo.png`,
    `https://example.com/${CHAT_PATH}`,
  ]) {
    await assertRefused(await org(), "chat_file", {
      title: "Agreement",
      chat_file,
    });
  }
});

Deno.test("an upload is taken from the MCP tools only", async () => {
  const made = await run(await org(), UPLOAD, { surface: "agent_direct" });
  assertEquals(made.pages, 2);
  await assertRefused(await org(), "name the PDF", UPLOAD);
});

Deno.test("another org's upload and other addresses are refused", async () => {
  for (const file_path of [
    uploadedPath(OTHER_TENANT),
    uploadedPath(TENANT, "photo.png"),
    `agent-uploads/${TENANT}/../${OTHER_TENANT}/offer.pdf`,
    "https://example.com/offer.pdf",
  ]) {
    await assertRefused(
      await org(),
      "file_path",
      { ...UPLOAD, file_path },
      { surface: "agent_direct" },
    );
  }
});
