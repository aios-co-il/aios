import {
  createClientInputSchema,
  updateClientInputSchema,
  updateClientStatusInputSchema,
} from "./client-records-input.ts";
import type { ClientToolContext } from "./client-contracts.ts";
import type { TablesUpdate } from "../../_shared/database.types.ts";
import { assertCallerCanAccessClient } from "../../_shared/auth-helpers.ts";

type ClientRecordRequest =
  | {
      name: "create_client";
      args: ClientFields & { name: string; agency_id?: string };
    }
  | { name: "update_client"; args: ClientFields & { client_id: string } }
  | {
      name: "update_client_status";
      args: { client_id: string; status: NonNullable<ClientFields["status"]> };
    };

/** Executes client record operations without changing guard order. */
export async function executeClientRecordTool(
  request: ClientRecordRequest,
  context: ClientToolContext,
) {
  const { name, args } = request;
  const { supabase, tenantId, accessibleTenantIds, callerScope } = context;
  switch (name) {
    case "create_client": {
      const input = createClientInputSchema.parse(args);

      const { data: defaultAgency } = await supabase
        .from("agencies")
        .select("id")
        .in("tenant_id", accessibleTenantIds)
        .limit(1)
        .single();
      const agencyId = input.agency_id || defaultAgency?.id;
      if (agencyId == null) {
        throw new Error("clients.agency_id is required");
      }
      const { data, error } = await supabase
        .from("clients")
        .insert({
          name: input.name,
          contact_name: input.contact_name || null,
          phone: input.phone || null,
          email: input.email || null,
          notes: input.notes || null,
          tenant_id: tenantId,
          agency_id: agencyId,
          status: "active",
        })
        .select("id, name, status")
        .single();
      if (error) {
        throw error;
      }
      return { client_id: data.id, name: data.name, status: data.status };
    }
    case "update_client": {
      const input = updateClientInputSchema.parse(args);

      await assertCallerCanAccessClient(
        supabase,
        input.client_id ?? "",
        callerScope,
      );
      const updates: TablesUpdate<"clients"> = {};
      if (args.name) {
        updates.name = String(args.name);
      }
      if (input.contact_name !== undefined) {
        updates.contact_name = input.contact_name;
      }
      if (input.phone !== undefined) {
        updates.phone = input.phone;
      }
      if (input.email !== undefined) {
        updates.email = input.email;
      }
      if (input.status) {
        updates.status = input.status;
      }
      if (input.notes !== undefined) {
        updates.notes = input.notes;
      }
      if (input.follow_up_date !== undefined) {
        updates.follow_up_date = input.follow_up_date;
      }
      const { data, error } = await supabase
        .from("clients")
        .update(updates)
        .eq("id", input.client_id ?? "")
        .in("tenant_id", accessibleTenantIds)
        .select("id, name, status")
        .single();
      if (error) {
        throw error;
      }
      return data;
    }
    case "update_client_status": {
      const input = updateClientStatusInputSchema.parse(args);

      const clientId = input.client_id ?? "";
      await assertCallerCanAccessClient(supabase, clientId, callerScope);
      const { data, error } = await supabase
        .from("clients")
        .update({
          status: input.status,
        })
        .eq("id", clientId)
        .in("tenant_id", accessibleTenantIds)
        .select("id, name, status")
        .single();
      if (error) {
        throw error;
      }
      return data;
    }
  }
}
