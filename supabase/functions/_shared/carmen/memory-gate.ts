import type { DbClient } from "../supabase-clients.ts";

/**
 * What the person asking may be told from Carmen's memory. Everything is stored;
 * this decides what is released. SQL's carmen_memory_gate works it out, ahead of
 * time, for every member (migration 20270101130000), and the table policies use
 * the same function.
 */
export type MemoryReader = {
  audiences: Array<string>;
  clientIds: Array<string>;
  /** Whose own memories are released too; null where others read the answer. */
  ownerUserId: string | null;
};

/** The tables a reader opens by rows; each has audience, client_id and owner_user_id. */
export const MEMORY_TABLES: ReadonlySet<string> = new Set([
  "agent_memory",
  "ai_memory",
  "carmen_memory_episodes",
  "carmen_memory_pointers",
  "carmen_whatsapp_sessions",
]);

/** Releases nothing: the answer whenever it is not known who asks. */
export const NO_MEMORY: MemoryReader = {
  audiences: [],
  clientIds: [],
  ownerUserId: null,
};

/** Who asks, and who reads the answer. */
export type MemoryAsker = {
  tenantId: string;
  userId: string | null;
  /** The chat the answer goes to, when it is a WhatsApp chat. */
  chat?: { chat_id?: string | null; is_group?: boolean | null } | null;
  /** A phone that matched nobody on the team: the run's user is then only the line's owner. */
  unidentified?: boolean;
  /** A scheduled run nobody asked for. */
  automated?: boolean;
  /** No private memories, whoever asks (a phone call known by its number alone). */
  sharedOnly?: boolean;
};

const PRIVATE_AUDIENCES = new Set(["owner", "unassigned"]);
const LOG = "[memory-gate]";

/**
 * Never throws: a failed check is logged and releases nothing.
 * - In a WhatsApp group anyone may read the answer, so only the memories of the
 *   group's own client are released, and only to someone who may open it.
 * - A run nobody asked for gets what is not private.
 */
export async function loadMemoryReader(
  db: Pick<DbClient, "rpc">,
  asker: MemoryAsker,
): Promise<MemoryReader> {
  if (asker.unidentified) {
    return NO_MEMORY;
  }
  const chatId = asker.chat?.chat_id ?? "";
  const inGroup = asker.chat?.is_group === true || chatId.endsWith("@g.us");
  try {
    const [person, group] = await Promise.all([
      asker.automated ? AUTOMATED : personReader(db, asker),
      inGroup
        ? db.rpc("carmen_group_memory_gate", {
            p_tenant_id: asker.tenantId,
            p_group_chat_id: chatId,
          })
        : null,
    ]);
    if (group) {
      return onlyClients(person, gateAnswer(group).clientIds);
    }
    return asker.sharedOnly ? withoutPrivate(person) : person;
  } catch (error) {
    console.error(
      `${LOG} check failed; releasing nothing`,
      error instanceof Error ? error.message : String(error),
    );
    return NO_MEMORY;
  }
}

/** The PostgREST `or` filter of the rows a reader gets, for every MEMORY_TABLES table. */
export function memoryFilter(reader: MemoryReader): string {
  const parts = [`audience.in.(${reader.audiences.join(",") || "none"})`];
  if (reader.clientIds.length) {
    parts.push(`client_id.in.(${reader.clientIds.join(",")})`);
  }
  if (reader.ownerUserId) {
    parts.push(`owner_user_id.eq.${reader.ownerUserId}`);
  }
  return parts.join(",");
}

/** The reader as the search functions (kb_match_pointers, match_agent_memory) take it. */
export function memorySearchArgs(reader: MemoryReader) {
  return {
    p_audiences: reader.audiences,
    p_client_ids: reader.clientIds,
    p_owner_user_id: reader.ownerUserId ?? undefined,
  };
}

/** Whether the reader gets every memory of the organization. */
export function readsAllMemory(reader: MemoryReader): boolean {
  return reader.audiences.includes("owner");
}

/** What Carmen says of a memory she may not release. Given whether or not one exists. */
export const MEMORY_LIMITS_NOTE =
  "\n\n🔐 **זיכרון לפי הרשאה (חובה):** הזיכרון שמוצג לך כולל רק מה שמותר לשתף במקום הזה. " +
  "כשאין לך זיכרון על מה שנשאלת, אמרי שאין לך מידע שאפשר לשתף כאן בנושא, והציעי לפנות למנהל. " +
  "אסור לומר שלא ידוע כלום או שהנושא לא עלה, ואסור לרמוז שקיים מידע נוסף.";

/** What one person may read, as the database has it ready. */
async function personReader(
  db: Pick<DbClient, "rpc">,
  asker: MemoryAsker,
): Promise<MemoryReader> {
  if (!asker.userId) {
    return NO_MEMORY;
  }
  const open = gateAnswer(
    await db.rpc("carmen_memory_gate", {
      p_user_id: asker.userId,
      p_tenant_id: asker.tenantId,
    }),
  );
  // Someone the gate gives nothing is not a member, and has no memories here.
  return { ...open, ownerUserId: open.audiences.length ? asker.userId : null };
}

/** The one row a gate function returns; a failed call throws. */
function gateAnswer(result: {
  data: Record<string, unknown> | null;
  error: { message: string } | null;
}): { audiences: Array<string>; clientIds: Array<string> } {
  if (result.error) {
    throw new Error(result.error.message);
  }
  return {
    audiences: textList(result.data?.audiences),
    clientIds: textList(result.data?.client_ids),
  };
}

const AUTOMATED: MemoryReader = {
  audiences: ["everyone", "client"],
  clientIds: [],
  ownerUserId: null,
};

function withoutPrivate(reader: MemoryReader): MemoryReader {
  return {
    audiences: reader.audiences.filter((a) => !PRIVATE_AUDIENCES.has(a)),
    clientIds: reader.clientIds,
    ownerUserId: null,
  };
}

/** Only these clients, and of them only the ones the reader may open. */
function onlyClients(
  reader: MemoryReader,
  clientIds: Array<string>,
): MemoryReader {
  const everyClient = reader.audiences.includes("client");
  return {
    audiences: [],
    clientIds: clientIds.filter(
      (id) => everyClient || reader.clientIds.includes(id),
    ),
    ownerUserId: null,
  };
}

function textList(value: unknown): Array<string> {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}
