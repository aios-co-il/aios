import { assertEquals } from "jsr:@std/assert@1";
import {
  loadMemoryReader,
  type MemoryAsker,
  memoryFilter,
  NO_MEMORY,
} from "./memory-gate.ts";

type Answer = { audiences: Array<string>; client_ids: Array<string> };

const CAMPAIGNER: Answer = { audiences: ["everyone"], client_ids: ["c1"] };
const OWNER: Answer = { audiences: ["everyone", "client"], client_ids: [] };
const SUPER_ADMIN: Answer = {
  audiences: ["everyone", "client", "owner", "unassigned"],
  client_ids: [],
};
const NOBODY: Answer = { audiences: [], client_ids: [] };
const GROUP = { chat_id: "1@g.us", is_group: true };

Deno.test(
  "a person gets what the gate opens and their own memories",
  async () => {
    assertEquals(await read(CAMPAIGNER, {}), {
      audiences: ["everyone"],
      clientIds: ["c1"],
      ownerUserId: "u1",
    });
  },
);

Deno.test(
  "a non-member gets nothing, not even as an owner of rows",
  async () => {
    assertEquals(await read(NOBODY, {}), NO_MEMORY);
  },
);

Deno.test("an unmatched phone and a failed check release nothing", async () => {
  assertEquals(await read(SUPER_ADMIN, { unidentified: true }), NO_MEMORY);
  assertEquals(await read("down", {}), NO_MEMORY);
});

Deno.test("a run without a person gets what is not private", async () => {
  assertEquals(await read(SUPER_ADMIN, { automated: true }), {
    audiences: ["everyone", "client"],
    clientIds: [],
    ownerUserId: null,
  });
});

Deno.test(
  "a caller known by number alone gets no private memories",
  async () => {
    assertEquals(await read(SUPER_ADMIN, { sharedOnly: true }), {
      audiences: ["everyone", "client"],
      clientIds: [],
      ownerUserId: null,
    });
  },
);

Deno.test("a group gets its own client only, whoever asks", async () => {
  const groupClient = { audiences: [], clientIds: ["c1"], ownerUserId: null };
  for (const person of [CAMPAIGNER, OWNER, SUPER_ADMIN]) {
    assertEquals(await read(person, { chat: GROUP }, ["c1"]), groupClient);
  }
  assertEquals(await read(SUPER_ADMIN, { chat: GROUP }, []), NO_MEMORY);
  assertEquals(await read(CAMPAIGNER, { chat: GROUP }, ["c2"]), NO_MEMORY);
  // A group is known by its id, also when the flag is missing.
  assertEquals(
    await read(SUPER_ADMIN, { chat: { chat_id: "1@g.us" } }, []),
    NO_MEMORY,
  );
});

Deno.test("the row filter of a reader, and of one that gets nothing", () => {
  assertEquals(
    memoryFilter({
      audiences: ["everyone"],
      clientIds: ["c1", "c2"],
      ownerUserId: "u1",
    }),
    "audience.in.(everyone),client_id.in.(c1,c2),owner_user_id.eq.u1",
  );
  assertEquals(memoryFilter(NO_MEMORY), "audience.in.(none)");
});

/** What the asker gets when the database answers so for the person and the group. */
function read(
  person: Answer | "down",
  asker: Partial<MemoryAsker>,
  groupClients: Array<string> = [],
) {
  const group = { audiences: [], client_ids: groupClients };
  const db = {
    rpc: (name: string) =>
      Promise.resolve(
        person === "down"
          ? { data: null, error: { message: "down" } }
          : {
              data: name === "carmen_group_memory_gate" ? group : person,
              error: null,
            },
      ),
  };
  return loadMemoryReader(
    db as unknown as Parameters<typeof loadMemoryReader>[0],
    { tenantId: "t1", userId: "u1", ...asker },
  );
}
