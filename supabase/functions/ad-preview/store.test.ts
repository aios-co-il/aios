import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";

import {
  createFakeDb,
  fakeClient,
} from "../_shared/meeting-bot/fake-db.test-fixture.ts";
import { adPreviewStore } from "./store.ts";

const TOKEN = "d".repeat(24);
const INACTIVE_TOKEN = "e".repeat(24);
const CROSS_TENANT_TOKEN = "f".repeat(24);
const TABLE_ID = "6f1d2b3c-4a5b-4c6d-8e9f-0a1b2c3d4e5f";
const OTHER_CLIENT_TABLE_ID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

/**
 * TOKEN shares dash-1 (client-1, tenant-1), whose Facebook table was created
 * under another tenant; INACTIVE_TOKEN is switched off; CROSS_TENANT_TOKEN's
 * share names dash-2, which belongs to another tenant than the share.
 */
function store() {
  const db = createFakeDb({
    dashboard_shares: [
      share(TOKEN, "dash-1", "tenant-1"),
      { ...share(INACTIVE_TOKEN, "dash-1", "tenant-1"), is_active: false },
      share(CROSS_TENANT_TOKEN, "dash-2", "tenant-1"),
    ],
    crm_dashboards: [
      { id: "dash-1", tenant_id: "tenant-1", client_id: "client-1" },
      { id: "dash-2", tenant_id: "tenant-2", client_id: "client-2" },
    ],
    crm_tables: [
      table(TABLE_ID, "client-1", "tenant-agency"),
      table(OTHER_CLIENT_TABLE_ID, "client-2", "tenant-2"),
    ],
  });
  const client = fakeClient(db);
  return adPreviewStore(client, client);
}

/** A dashboard_shares row. */
function share(shareToken: string, dashboardId: string, tenantId: string) {
  return {
    id: `share-${shareToken}`,
    share_token: shareToken,
    is_active: true,
    dashboard_id: dashboardId,
    tenant_id: tenantId,
  };
}

/** A Facebook crm_tables row of a client. */
function table(id: string, clientId: string, tenantId: string) {
  return {
    id,
    client_id: clientId,
    tenant_id: tenantId,
    integration_type: "facebook_insights",
    integration_settings: { integration_id: "int-1" },
  };
}

describe("adPreviewStore.tableForDashboardShare", () => {
  it("returns a table of the shared dashboard's client, keyed by the table's own tenant", async () => {
    const found = await store().tableForDashboardShare(TOKEN, TABLE_ID);

    assertEquals(found, {
      id: TABLE_ID,
      tenantId: "tenant-agency",
      integrationType: "facebook_insights",
      integrationId: "int-1",
    });
  });

  it("refuses a table of another client", async () => {
    const found = await store().tableForDashboardShare(
      TOKEN,
      OTHER_CLIENT_TABLE_ID,
    );

    assertEquals(found, null);
  });

  it("refuses an inactive link", async () => {
    const found = await store().tableForDashboardShare(
      INACTIVE_TOKEN,
      TABLE_ID,
    );

    assertEquals(found, null);
  });

  it("refuses a link whose dashboard is outside the share's tenant", async () => {
    const found = await store().tableForDashboardShare(
      CROSS_TENANT_TOKEN,
      OTHER_CLIENT_TABLE_ID,
    );

    assertEquals(found, null);
  });

  it("refuses an unknown link", async () => {
    const found = await store().tableForDashboardShare(
      "0".repeat(24),
      TABLE_ID,
    );

    assertEquals(found, null);
  });
});
