// What Meta says about a token: its type, scopes and the WABAs it was granted.
import { unique } from "../respond.ts";
import { graphJson } from "./graph-api.ts";

export type TokenDebug = {
  type: string;
  scopes: Array<string>;
  wabaIds: Array<string>;
};

type DebugPayload = {
  data?: {
    type?: string;
    scopes?: Array<string>;
    granular_scopes?: Array<{ scope?: string; target_ids?: Array<string> }>;
  };
};

const WHATSAPP_SCOPES = [
  "whatsapp_business_management",
  "whatsapp_business_messaging",
];

/** Reads the token metadata Meta exposes, including the assets it was granted. */
export async function inspectToken(
  token: string,
  appToken: string,
  graphVersion: string,
): Promise<TokenDebug> {
  try {
    const debug = await graphJson<DebugPayload>(
      `debug_token?input_token=${encodeURIComponent(token)}`,
      appToken,
      undefined,
      graphVersion,
    );
    const granular = debug?.data?.granular_scopes ?? [];
    return {
      type: String(debug?.data?.type ?? ""),
      scopes: debug?.data?.scopes ?? [],
      wabaIds: unique(
        granular
          .filter((entry) => WHATSAPP_SCOPES.includes(entry?.scope ?? ""))
          .flatMap((entry) => entry?.target_ids ?? []),
      ),
    };
  } catch {
    return { type: "", scopes: [], wabaIds: [] };
  }
}
