import { supabase } from "@/integrations/supabase/client";

/** The error body `meta-whatsapp-templates` answers with. */
type TemplatesErrorBody = {
  error?: string;
  guidance?: string;
  meta_error?: { error_user_msg?: string };
};

/** Calls one `meta-whatsapp-templates` action; errors carry the server's text. */
export async function invokeMetaTemplates(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke(
    "meta-whatsapp-templates",
    { body },
  );
  if (!error) {
    if (data?.error) {
      throw withGuidance(String(data.error), data.guidance);
    }
    return data;
  }
  const payload = await errorBody<TemplatesErrorBody>(error);
  if (payload?.error) {
    throw withGuidance(payload.error, payload.guidance);
  }
  throw error;
}

/** The JSON body of a failed function call, or null. */
export async function errorBody<T>(error: unknown): Promise<T | null> {
  const response = (error as { context?: Response }).context;
  try {
    return await response?.clone().json();
  } catch {
    return null;
  }
}

/** An error whose `guidance` keeps the server's advice. */
function withGuidance(message: string, guidance: unknown) {
  const err = new Error(message);
  (err as Error & { guidance?: string }).guidance = guidance as string;
  return err;
}

/** The text a toast shows for a failed Meta call. */
export function friendlyError(error: unknown, data?: TemplatesErrorBody) {
  if (data?.guidance) {
    return `${data.error ?? "שגיאה"}\n${data.guidance}`;
  }
  if (data?.meta_error?.error_user_msg) {
    return data.meta_error.error_user_msg;
  }
  if (data?.error) {
    return data.error;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "אירעה שגיאה מול Meta";
}

/** Reads `file` as a data URL for the upload call. */
export function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("לא ניתן לקרוא את הקובץ"));
    reader.readAsDataURL(file);
  });
}
