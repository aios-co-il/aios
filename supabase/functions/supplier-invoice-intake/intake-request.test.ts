import { assertEquals } from "jsr:@std/assert@1";
import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import { invoiceAttachments } from "../_shared/gmail-invoices/gmail-attachments.ts";
import { messageHeader } from "./gmail-messages.ts";
import { buildMessage, intakeRequestSchema } from "./intake-request.ts";
import { messageText } from "./message-text.ts";

const PDF = new TextEncoder().encode("%PDF-1.7 invoice");

Deno.test(
  "a sent message reads like a Gmail message with its file and body",
  () => {
    const request = intakeRequestSchema.parse({
      messages: [
        {
          message_id: "18c0ffee",
          subject: "Your Vercel invoice",
          from: "Vercel <invoices@vercel.com>",
          date: "Tue, 01 Dec 2026 09:00:00 +0200",
          body_text: "קבלה על סך 20$",
          files: [
            {
              part_id: "1",
              filename: "invoice.pdf",
              mime_type: "application/pdf",
              data_base64: encodeBase64(PDF),
            },
          ],
        },
      ],
    });

    const built = buildMessage(request.messages[0]);

    assertEquals(
      messageHeader(built.message, "From"),
      "Vercel <invoices@vercel.com>",
    );
    assertEquals(messageText(built.message), "קבלה על סך 20$");
    assertEquals(invoiceAttachments(built.message.payload), [
      {
        partId: "1",
        filename: "invoice.pdf",
        mimeType: "application/pdf",
        attachmentId: "1",
      },
    ]);
    assertEquals(built.files.get("1"), PDF);
  },
);

Deno.test("a file that is not base64 is left out", () => {
  const built = buildMessage(
    intakeRequestSchema.parse({
      messages: [
        {
          message_id: "m1",
          files: [
            { part_id: "1", filename: "a.pdf", data_base64: "%%%not base64" },
          ],
        },
      ],
    }).messages[0],
  );

  assertEquals(built.files.size, 0);
  assertEquals(invoiceAttachments(built.message.payload), []);
});

Deno.test("ids that are not Gmail ids and empty calls are refused", () => {
  assertEquals(
    intakeRequestSchema.safeParse({ messages: [{ message_id: "../x" }] })
      .success,
    false,
  );
  assertEquals(intakeRequestSchema.safeParse({ messages: [] }).success, false);
});
