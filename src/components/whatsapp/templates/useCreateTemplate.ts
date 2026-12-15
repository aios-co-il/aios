import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { errorBody, friendlyError, readFileAsDataUrl } from "./templatesApi";
import {
  type MediaHeaderFormat,
  type TemplateForm,
  isMediaHeader,
} from "./templateTypes";
import type { TemplateFormState } from "./useTemplateForm";

type Line = { tenantId: string; integrationId: string };

/** Uploads the header sample if needed, then sends the template to Meta for review. */
export function useCreateTemplate(
  line: Line,
  state: TemplateFormState,
  onCreated: () => void,
) {
  return useMutation({
    mutationFn: async () => {
      const { form, headerFile, examples } = state;
      let headerHandle = "";
      if (isMediaHeader(form.headerType)) {
        if (!headerFile) {
          throw new Error("יש לבחור קובץ לכותרת");
        }
        headerHandle = await uploadHeaderMedia(
          line,
          headerFile,
          form.headerType,
        );
      }
      await createTemplate(line, form, examples, headerHandle);
    },
    onSuccess: () => {
      toast.success("התבנית נשלחה לאישור Meta");
      onCreated();
    },
    onError: (error) => toast.error(friendlyError(error)),
  });
}

/** Uploads a header sample to Meta and returns its handle. */
async function uploadHeaderMedia(
  { tenantId, integrationId }: Line,
  file: File,
  headerType: MediaHeaderFormat,
) {
  const dataUrl = await readFileAsDataUrl(file);
  const { data, error } = await supabase.functions.invoke(
    "meta-whatsapp-templates",
    {
      body: {
        action: "upload_media",
        tenant_id: tenantId,
        integration_id: integrationId,
        mime_type: file.type,
        file_name: file.name,
        file_base64: dataUrl,
      },
    },
  );
  if (error) {
    throw error;
  }
  if (!data?.success || !data?.handle) {
    throw new Error(data?.error || "העלאת הקובץ ל-Meta נכשלה");
  }
  if (String(data.format) !== headerType) {
    throw new Error("סוג הקובץ לא תואם לסוג הכותרת שנבחר");
  }
  return String(data.handle);
}

/** Sends the template to Meta; throws the server's error and guidance. */
async function createTemplate(
  { tenantId, integrationId }: Line,
  form: TemplateForm,
  examples: Array<string>,
  headerHandle: string,
) {
  const { data, error } = await supabase.functions.invoke(
    "meta-whatsapp-templates",
    {
      body: {
        action: "create",
        tenant_id: tenantId,
        integration_id: integrationId,
        template: templatePayload(form, examples, headerHandle),
      },
    },
  );
  if (error) {
    const payload = await errorBody<{ error?: string; guidance?: string }>(
      error,
    );
    const message = payload?.guidance
      ? `${payload.error}\n${payload.guidance}`
      : payload?.error || error.message;
    throw new Error(message);
  }
  if (!data?.success) {
    const message = data?.guidance
      ? `${data.error}\n${data.guidance}`
      : data?.error || "יצירת התבנית נכשלה";
    throw new Error(message);
  }
}

/** The template as the create action expects it. */
function templatePayload(
  form: TemplateForm,
  examples: Array<string>,
  headerHandle: string,
) {
  return {
    name: form.name,
    category: form.category,
    language: form.language,
    header_format: form.headerType,
    header_text: form.headerType === "TEXT" ? form.headerText : undefined,
    header_example: form.headerType === "TEXT" ? form.headerExample : undefined,
    header_handle: headerHandle || undefined,
    body_text: form.body,
    footer_text: form.footer,
    examples,
    ...(form.withOptInButton
      ? {
          quick_replies: [
            { text: "אני מאשר/ת קבלת לידים", payload: "LEAD_OPTIN_YES" },
          ],
        }
      : {}),
  };
}
