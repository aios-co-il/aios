import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import type { ToolExecutionContext } from "../../tool-context.ts";
import { clientRecordRoute } from "../../tool-execution/client-record-route.ts";
import {
  CAMPAIGNER_SCOPE,
  executorClient,
  MANAGER_SCOPE,
} from "../executor-client.test-fixture.ts";

const NEW = { name: "New", phone: "0501234567" };
const MINE = { id: "mine", name: "Mine", agency_name: "A", status: "active" };
const OTHER = {
  id: "other",
  name: "Secret name",
  agency_name: "B",
  status: "active",
};

type World = {
  similar?: Array<typeof MINE>;
  /** Clients user_can_access_client lets the requester see. */
  access?: Array<string>;
  /** The requester's campaigner card, per profiles, and the tenant's cards. */
  profileCard?: string;
  tenantCards?: Array<string>;
  teamStatus?: number;
};

/** Answers create_client's requests from `world`. */
async function respond(request: Request, world: World): Promise<unknown> {
  const { pathname, searchParams } = new URL(request.url);
  switch (`${request.method} ${pathname.replace("/rest/v1/", "")}`) {
    case "POST rpc/get_tenant_home_agency_id":
      return Response.json("agency-home");
    case "POST rpc/find_similar_clients":
      return world.similar ?? [];
    case "POST rpc/user_can_access_client": {
      const { _client_id: id } = await request.json();
      return Response.json((world.access ?? []).includes(id));
    }
    case "GET clients":
      return (world.similar ?? []).map(({ id }) => ({ id }));
    case "GET profiles":
      return [{ campaigner_id: world.profileCard ?? null }];
    case "GET campaigners":
      return (world.tenantCards ?? [])
        .filter((id) => searchParams.get("id") === `eq.${id}`)
        .map((id) => ({ id }));
    case "POST client_team":
      return Response.json(
        { message: "down" },
        { status: world.teamStatus ?? 201 },
      );
    case "POST clients":
      return { id: "client-1", name: "New", status: "active" };
    default:
      throw new Error(`Unexpected request: ${request.method} ${pathname}`);
  }
}

async function create(
  world: World,
  caller: Partial<ToolExecutionContext>,
  args: Record<string, unknown> = NEW,
) {
  const { calls, context } = executorClient(
    (request) => respond(request, world),
    200,
    { ...caller, name: "create_client" },
  );
  const result = (await clientRecordRoute(args, context)) as Record<
    string,
    unknown
  >;
  function sent(path: string) {
    return calls.filter((call) =>
      call.url.split("?")[0].endsWith(`/v1/${path}`),
    );
  }
  return {
    result,
    search: sent("rpc/find_similar_clients").map((call) => call.body),
    opened: sent("clients").filter((call) => call.method === "POST").length,
    team: sent("client_team").map((call) => call.body),
  };
}

describe("create_client when a similar client exists", () => {
  it("names it to a manager and opens nothing", async () => {
    const { result, opened, search } = await create(
      { similar: [OTHER] },
      MANAGER_SCOPE,
    );

    assertEquals(opened, 0);
    assertEquals(result.created, false);
    assertEquals(result.similar_clients, [OTHER]);
    assertEquals(result.hidden_similar_client, false);
    assertEquals(search, [
      { p_tenant_id: "t1", p_name: "New", p_phone: "0501234567" },
    ]);
  });

  it("tells a campaigner only that the one they may not see exists", async () => {
    const { result, opened } = await create(
      { similar: [MINE, OTHER], access: ["mine"] },
      { ...CAMPAIGNER_SCOPE, humanRequesterUserId: "user-1" },
    );

    assertEquals(opened, 0);
    assertEquals(result.similar_clients, [MINE]);
    assertEquals(result.hidden_similar_client, true);
    assertEquals(JSON.stringify(result).includes(OTHER.name), false);
    assertEquals(JSON.stringify(result).includes(OTHER.id), false);
  });

  it("names nothing to a requester it can't identify", async () => {
    const { result } = await create(
      { similar: [OTHER], access: ["other"] },
      {},
    );

    assertEquals(result.similar_clients, []);
    assertEquals(result.hidden_similar_client, true);
  });

  it("opens it once the requester confirmed", async () => {
    const { result, opened } = await create(
      { similar: [OTHER] },
      {},
      {
        ...NEW,
        open_anyway: true,
      },
    );

    assertEquals(opened, 1);
    assertEquals(result.client_id, "client-1");
  });
});

describe("create_client assigns the person who asked", () => {
  it("by the campaigner card of the caller", async () => {
    const { result, team } = await create(
      { tenantCards: ["camp1"] },
      { ...CAMPAIGNER_SCOPE, callerCampaignerId: "camp1" },
    );

    assertEquals(team, [{ client_id: "client-1", campaigner_id: "camp1" }]);
    assertEquals(result.assigned, true);
  });

  it("by the card on the requester's profile", async () => {
    const { team } = await create(
      { profileCard: "camp2", tenantCards: ["camp2"] },
      { ...MANAGER_SCOPE, humanRequesterUserId: "user-1" },
    );

    assertEquals(team, [{ client_id: "client-1", campaigner_id: "camp2" }]);
  });

  it("not the line's owner when a WhatsApp caller is unknown", async () => {
    const { result, team } = await create(
      { profileCard: "owner", tenantCards: ["owner"] },
      {
        ...MANAGER_SCOPE,
        surface: "whatsapp",
        humanRequesterUserId: "user-1",
      },
    );

    assertEquals(team, []);
    assertEquals(result.assigned, false);
  });

  it("not when the card belongs to another organization", async () => {
    const { result, team } = await create(
      { profileCard: "elsewhere", tenantCards: ["camp2"] },
      { ...MANAGER_SCOPE, actorUserId: "user-1" },
    );

    assertEquals(team, []);
    assertEquals(result.assigned, false);
  });

  it("keeps the client when the assignment fails", async () => {
    const { result } = await create(
      { tenantCards: ["camp1"], teamStatus: 500 },
      { ...CAMPAIGNER_SCOPE, callerCampaignerId: "camp1" },
    );

    assertEquals(result.client_id, "client-1");
    assertEquals(result.assigned, false);
  });
});
