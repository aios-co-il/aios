import { fetchPublic } from "../../../_shared/public-fetch.ts";
import { ownOrgMediaUrl } from "../own-org-media-url.ts";
import type { ToolRoute } from "../route.ts";

export const signatureDocumentRoutes: Record<string, ToolRoute> = {
  create_signature_document: async (args, context) => {
    // Loaded on use: the PDF library is large, and only this tool needs it.
    const { executeCreateSignatureDocument } =
      await import("../../executors/create-signature-document.ts");
    return await executeCreateSignatureDocument(args, context, {
      messageMediaUrl: ownOrgMediaUrl(context),
      download: fetchPublic,
    });
  },
};
