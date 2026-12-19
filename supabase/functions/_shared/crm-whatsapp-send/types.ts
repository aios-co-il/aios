import type { DbClient } from "../supabase-clients.ts";

export type AdminClient = DbClient;

export type CrmWaProvider =
  "green_api" | "manus_wa" | "meta_whatsapp" | "manychat";
