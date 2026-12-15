import type { Clients, Db } from "./clients.ts";

/** An authenticated request: the caller's client and id. */
export type TableCall = {
  req: Request;
  supabase: Db;
  userId: string;
  clients: Clients;
};
