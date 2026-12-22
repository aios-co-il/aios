import type { CarmenContext } from "../carmen/whatsapp-session/contracts.ts";
import type { Row } from "../testing/fake-supabase-rows.ts";
import { answerLeadTurn } from "./answer.ts";
import { leadWorld } from "./lead-db.test-fixture.ts";
import {
  LINE,
  message,
  NOW,
  ORG,
  OWNER,
  PHONE,
} from "./lead-world.test-fixture.ts";
import { outside } from "./outside.test-fixture.ts";

export const ANSWER = {
  reply: "שלום דנה",
  note: "מחפשת ייעוץ",
  status: "contacted",
};

/** One inbound "היי, כמה עולה?" from PHONE on the line, run against the org. */
export async function turn(
  tables: Record<string, Array<Row>>,
  options: {
    recipient?: Row;
    ctx?: Partial<CarmenContext>;
    answer?: unknown;
    onModel?: () => void;
    failing?: Array<string>;
  } = {},
) {
  const text = "היי, כמה עולה?";
  tables.chat_messages.push(message("inbound", text, 1));
  const { db } = leadWorld(tables, options.recipient, {
    failing: options.failing,
  });
  const net = outside(options.answer ?? ANSWER, options.onModel);
  const ctx: CarmenContext = {
    supabase: db,
    tenantId: ORG,
    integrationId: LINE,
    connectionUserId: OWNER,
    chatId: `${PHONE}@c.us`,
    phoneNumber: PHONE,
    senderName: "דנה",
    messageText: text,
    isIncoming: true,
    isManualOutgoing: false,
    isGroup: false,
    sourceChannel: "own_instance",
    ...options.ctx,
  };
  const result = await answerLeadTurn(ctx, NOW, net.fetch);
  return { result, tables, net };
}
