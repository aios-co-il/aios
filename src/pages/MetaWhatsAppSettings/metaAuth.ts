import { supabase } from "@/integrations/supabase/client";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
/** The one Meta webhook address every organization shares. */
export const webhookUrl = `${SUPABASE_URL}/functions/v1/meta-whatsapp-webhook`;

/** Whether `pin` is a six-digit Cloud API PIN. */
export function isPin(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

/** Cloud API registration is required when Meta still reports On-Premise. */
export function needsCloudRegistration(phone: {
  platform_type: string | null;
  is_on_biz_app: boolean;
}) {
  const platform = String(phone.platform_type ?? "").toUpperCase();
  if (platform === "ON_PREMISE") {
    return true;
  }
  if (phone.is_on_biz_app) {
    return false;
  }
  return platform !== "CLOUD_API";
}

/** An error meta-whatsapp-auth reported, with its code and guidance. */
export class MetaAuthError extends Error {
  code?: string;
  details?: unknown;
  guidance?: string;
  constructor(
    message: string,
    code?: string,
    details?: unknown,
    guidance?: string,
  ) {
    super(message);
    this.code = code;
    this.details = details;
    this.guidance = guidance;
  }
}

/**
 * supabase-js reports every non-2xx response as a bare "non-2xx status code"
 * error and discards the body, which hides the reason Meta rejected the
 * connection. Read the body so the operator sees the real failure.
 */
export async function invokeMetaAuth(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke(
    "meta-whatsapp-auth",
    { body },
  );
  if (!error) {
    if (data?.error) {
      throw new MetaAuthError(
        String(data.error),
        data.code,
        data.discovery,
        data.guidance,
      );
    }
    return data;
  }

  const response = (error as { context?: Response }).context;
  if (response?.status === 401) {
    throw new MetaAuthError(
      "ההתחברות למערכת פגה. רעננו את הדף, התחברו מחדש ונסו שוב.",
      "unauthorized",
    );
  }
  let payload: {
    error?: string;
    code?: string;
    discovery?: unknown;
    guidance?: string;
  } | null = null;
  try {
    payload = await response?.clone().json();
  } catch {
    payload = null;
  }
  if (payload?.error) {
    throw new MetaAuthError(
      String(payload.error),
      payload.code,
      payload.discovery,
      payload.guidance,
    );
  }
  throw error;
}
