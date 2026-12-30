/**
 * Lines on the AIOS WhatsApp gateway: opening one and handing out its scan link.
 * The gateway's tables live in this project's database, so both go through
 * service-role SQL functions (wa_gateway_open_line, wa_gateway_line_scan_token)
 * and the line's key never leaves it. index.ts checks the caller first.
 */
import { publicFunctionUrl } from "../_shared/public-api/url.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { lineGatewayUrl } from "../_shared/wa-gateway/line-gateway-url.ts";

/** How long a client or a campaigner has to scan; the longest link the gateway gives. */
const LINK_HOURS = 24;

type Db = Pick<DbClient, "rpc">;

type Reply = { status: number; body: Record<string, unknown> };

/** Opens a line in the tenant that turns on by itself once its QR is scanned. */
export async function openOwnGatewayLine(
  db: Db,
  line: { tenantId: string; displayName: string; countryCode?: string },
): Promise<Reply> {
  const gateway = environmentGateway();
  if (!gateway) {
    return NOT_CONFIGURED;
  }

  const { data, error } = await db.rpc("wa_gateway_open_line", {
    p_tenant_id: line.tenantId,
    p_name: line.displayName,
    p_webhook_url: publicFunctionUrl("manus-wa-webhook"),
    p_gateway_url: gateway,
    p_country_code: line.countryCode || "972",
  });
  if (error) {
    throw new Error(`wa_gateway_open_line: ${error.message}`);
  }

  const opened = data as OpenedLine;
  return {
    status: 200,
    body: {
      success: true,
      integrationId: opened.integration_id,
      instanceId: opened.instance_id,
      displayName: line.displayName,
      alreadyWaiting: opened.existing,
      message:
        "The line is open and waits for its scan. Use get_qr_link for the link; the line turns on by itself after the scan.",
    },
  };
}

/** The page where the line's phone scans its QR, for a line the tenant owns. */
export async function ownGatewayScanLink(
  db: Db,
  line: { id: string; tenant_id: string | null },
  lineBase: string,
): Promise<Reply> {
  if (!line.tenant_id) {
    return { status: 409, body: { error: "This line belongs to no org." } };
  }

  const { data, error } = await db.rpc("wa_gateway_line_scan_token", {
    p_tenant_id: line.tenant_id,
    p_integration_id: line.id,
    p_ttl_hours: LINK_HOURS,
  });
  if (error) {
    throw new Error(`wa_gateway_line_scan_token: ${error.message}`);
  }

  const scan = data as ScanToken;
  if (scan.result === "no_number") {
    console.error("[manage-manus-wa] line has no gateway number", line.id);
    return {
      status: 409,
      body: { error: "This line has no number on the AIOS WhatsApp gateway." },
    };
  }
  if (scan.result === "connected") {
    return {
      status: 200,
      body: {
        success: true,
        alreadyConnected: true,
        phoneNumber: scan.phone_number,
        message: "The line is already connected, there is nothing to scan.",
      },
    };
  }
  // People get the gateway's public address; the line may name its Vercel host.
  const qrUrl = `${environmentGateway() ?? lineBase}/qr/${scan.token}`;
  return {
    status: 200,
    body: {
      success: true,
      qrUrl,
      expiresAt: scan.expires_at,
      message: `QR scan link (valid ${LINK_HOURS} hours): ${qrUrl}`,
    },
  };
}

type OpenedLine = {
  integration_id: string;
  instance_id: string;
  existing: boolean;
};

type ScanToken =
  | { result: "no_number" }
  | { result: "connected"; phone_number: string | null }
  | { result: "token"; token: string; expires_at: string };

const NOT_CONFIGURED: Reply = {
  status: 503,
  body: {
    error: "The WhatsApp gateway is not configured in this environment.",
  },
};

/** This environment's gateway (WA_GATEWAY_URL), or null when unset or a host lines may not use. */
function environmentGateway(): string | null {
  const url = Deno.env.get("WA_GATEWAY_URL")?.trim();
  if (!url) {
    console.error("[manage-manus-wa] WA_GATEWAY_URL is not set");
    return null;
  }
  try {
    return lineGatewayUrl({ gateway_url: url });
  } catch (error) {
    // lineGatewayUrl logged the host it refused.
    console.error(
      "[manage-manus-wa] WA_GATEWAY_URL cannot serve lines",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}
