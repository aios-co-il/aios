// Seeded request bodies for the send-signature-from-template characterization
// test: recipient, title, links, contact and email options.
import { pick } from "../_shared/testing/seeded.ts";

function contact(rnd: () => number): Record<string, string> | undefined {
  if (rnd() < 0.3) {
    return undefined;
  }
  return {
    companyName: "Acme",
    firstName: "Dana",
    lastName: "Levi",
    phone: pick(rnd, ["050-1234567", ""]),
    idNumber: "123",
  };
}

export function body(rnd: () => number): string {
  if (rnd() < 0.04) {
    return "not json";
  }
  return JSON.stringify({
    templateDocumentId: rnd() < 0.06 ? "" : "tpl-1",
    recipientName: pick(
      rnd,
      ["Dana", "  Dana Levi ", "Dana", "Avi", "Dana", "  ", undefined].slice(
        0,
        rnd() < 0.9 ? 5 : 7,
      ),
    ),
    recipientEmail: pick(
      rnd,
      ["dana@example.com", " dana@example.com ", "a@b.co", "", undefined].slice(
        0,
        rnd() < 0.9 ? 3 : 5,
      ),
    ),
    documentTitle: pick(rnd, [undefined, "  Agreement ", "   "]),
    baseUrl: pick(rnd, [
      undefined,
      "https://app.aios.co.il",
      "https://evil.test",
    ]),
    sendEmail: pick(rnd, [true, true, false, undefined]),
    contactDetails: contact(rnd),
    leadId: pick(rnd, [undefined, "lead-1"]),
    clientId: pick(rnd, [undefined, "client-1"]),
    logoUrl: pick(rnd, [undefined, null, "https://cdn.test/logo.png"]),
    emailColors: pick(rnd, [
      undefined,
      null,
      { headerColor: "#123456", buttonText: "#ffffff" },
    ]),
    emailSubject: pick(rnd, [undefined, null, "Please sign"]),
    emailBody: pick(rnd, [undefined, "Hello {name}"]),
    fieldMap: pick(rnd, [undefined, null, { f1: "firstName" }]),
    fieldRequired: pick(rnd, [undefined, { f1: true }]),
  });
}
