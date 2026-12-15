import { assertEquals } from "jsr:@std/assert@1";
import { importMailbox, MAX_MESSAGES_PER_RUN } from "./import-mailbox.ts";
import {
  deps,
  EXTRACTED,
  logoPart,
  memoryStore,
  message,
  pdfPart,
  TENANT,
  textPart,
} from "./import-mailbox.test-fixture.ts";
import { BODY_PART_ID } from "./mailbox-types.ts";

Deno.test(
  "a PDF invoice is stored with its file, extracted fields and Gmail ids",
  async () => {
    const memory = memoryStore();

    const result = await importMailbox(
      deps(
        [
          message("m1", "Vercel <invoices@vercel.com>", [
            textPart("hi"),
            pdfPart("1"),
            logoPart,
          ]),
        ],
        memory.store,
      ),
    );

    assertEquals(result, {
      messagesRead: 1,
      invoicesSaved: 1,
      needsReview: 0,
      errors: [],
    });
    assertEquals(memory.rows.length, 1);
    const row = memory.rows[0];
    assertEquals(row.supplier_id, "s-vercel");
    assertEquals(row.gmail_message_id, "m1");
    assertEquals(row.gmail_part_id, "1");
    assertEquals(row.invoice_amount, 20);
    assertEquals(row.vat_amount, 0);
    assertEquals(row.currency, "USD");
    assertEquals(row.invoice_month, "2026-11");
    assertEquals(row.needs_review, false);
    assertEquals(row.file_path, `${TENANT}/gmail-invoices/f0.pdf`);
  },
);

Deno.test("messages that already have a row are not read again", async () => {
  const memory = memoryStore(["m1"]);

  const result = await importMailbox(
    deps(
      [message("m1", "Vercel <invoices@vercel.com>", [pdfPart("1")])],
      memory.store,
    ),
  );

  assertEquals(result.messagesRead, 0);
  assertEquals(memory.rows, []);
});

Deno.test(
  "a part another run already wrote leaves no second row and no orphan file",
  async () => {
    const memory = memoryStore();
    const mail = [
      message("m1", "Vercel <invoices@vercel.com>", [pdfPart("1")]),
    ];
    await importMailbox(deps(mail, memory.store));

    // A second run that raced the first: the message looks new to it.
    const raced = {
      ...memory.store,
      importedMessageIds: async () => new Set<string>(),
    };
    const result = await importMailbox(deps(mail, raced));

    assertEquals(memory.rows.length, 1);
    assertEquals(result.invoicesSaved, 0);
    assertEquals(memory.removed, [`${TENANT}/gmail-invoices/f1.pdf`]);
  },
);

Deno.test(
  "a receipt with no file is saved from its body and marked for review",
  async () => {
    const memory = memoryStore();
    const body =
      "Receipt from Some Tool. Amount paid $49.00. View receipt: https://pay.stripe.com/receipts/abc";

    const result = await importMailbox(
      deps(
        [message("m2", "Some Tool <receipts@stripe.com>", [textPart(body)])],
        memory.store,
        (source) =>
          source.kind === "text"
            ? { ...EXTRACTED, supplierName: "Some Tool", totalAmount: 49 }
            : null,
      ),
    );

    assertEquals(result.needsReview, 1);
    const row = memory.rows[0];
    assertEquals(row.gmail_part_id, BODY_PART_ID);
    assertEquals(row.file_path, null);
    assertEquals(row.needs_review, true);
    assertEquals(row.invoice_amount, 49);
    assertEquals(
      row.notes.includes("https://pay.stripe.com/receipts/abc"),
      true,
    );
    assertEquals(memory.created, [
      { name: "Some Tool", type: "software", email: null },
    ]);
  },
);

Deno.test(
  "a picture the model calls no invoice is skipped and the body is used",
  async () => {
    const memory = memoryStore();

    await importMailbox(
      deps(
        [
          message("m3", "Vercel <invoices@vercel.com>", [
            textPart("Paid $20"),
            logoPart,
          ]),
        ],
        memory.store,
        (source) =>
          source.kind === "file"
            ? { ...EXTRACTED, isInvoice: false }
            : EXTRACTED,
      ),
    );

    assertEquals(
      memory.rows.map((row) => row.gmail_part_id),
      [BODY_PART_ID],
    );
  },
);

Deno.test(
  "without an AI answer the row is kept for review with the email's date",
  async () => {
    const memory = memoryStore();

    await importMailbox(
      deps(
        [message("m4", "New Vendor <billing@newvendor.io>", [pdfPart("1")])],
        memory.store,
        () => null,
      ),
    );

    const row = memory.rows[0];
    assertEquals(row.needs_review, true);
    assertEquals(row.ai_extracted, false);
    assertEquals(row.invoice_date, "2026-12-01");
    assertEquals(memory.created, [
      { name: "New Vendor", type: "other", email: "billing@newvendor.io" },
    ]);
  },
);

Deno.test("a run reads at most MAX_MESSAGES_PER_RUN messages", async () => {
  const memory = memoryStore();
  const mail = Array.from({ length: MAX_MESSAGES_PER_RUN + 3 }, (_, i) =>
    message(`m${i}`, "Vercel <invoices@vercel.com>", [pdfPart("1")]),
  );

  const result = await importMailbox(deps(mail, memory.store));

  assertEquals(result.messagesRead, MAX_MESSAGES_PER_RUN);
});
