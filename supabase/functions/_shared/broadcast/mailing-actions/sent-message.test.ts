import { assertEquals } from "jsr:@std/assert@1";
import { describeSentMessages, sentMessage } from "./sent-message.ts";

const vars = { first_name: "דנה", company_name: 'א"ב & בניו' };
const email = {
  channel: "email" as const,
  subject: "הצעה ל{{company_name}}",
  bodyText: null,
  bodyHtml: null,
  htmlMode: false,
  attachments: [],
};

Deno.test(
  "a WhatsApp message keeps its lines and gets the contact's fields",
  () => {
    assertEquals(
      sentMessage(
        {
          channel: "whatsapp",
          bodyText: "היי {{first_name}},\n\nמה שלומך?",
          mediaUrl: null,
        },
        vars,
      ),
      { channel: "whatsapp", subject: null, text: "היי דנה,\n\nמה שלומך?" },
    );
  },
);

Deno.test("an email without a text body is read from its HTML", () => {
  const bodyHtml =
    "<html><head><title>T</title><style>p{color:red}</style></head>" +
    "<body><p>היי {{first_name}}</p><p>{{company_name}}</p></body></html>";
  assertEquals(sentMessage({ ...email, bodyHtml }, vars), {
    channel: "email",
    subject: 'הצעה לא"ב & בניו',
    text: 'היי דנה\nא"ב & בניו',
  });
});

Deno.test("an email's own text body wins over its HTML", () => {
  assertEquals(
    sentMessage({ ...email, bodyText: "טקסט", bodyHtml: "<p>אחר</p>" }, vars)
      .text,
    "טקסט",
  );
});

Deno.test("the report lists every message under its channel", () => {
  assertEquals(
    describeSentMessages([
      { channel: "whatsapp", subject: null, text: "שלום" },
      { channel: "email", subject: "נושא", text: "" },
    ]),
    "וואטסאפ:\nשלום\n\nמייל:\nנושא: נושא\n(הודעה ללא טקסט)",
  );
  assertEquals(describeSentMessages([]), "לא נשלחה הודעה");
});
