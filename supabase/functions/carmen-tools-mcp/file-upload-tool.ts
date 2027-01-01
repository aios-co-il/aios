/**
 * get_file_upload_links: a coding agent's file reaches a WhatsApp send or a signature document. The
 * agent PUTs the bytes straight to private storage, so they pass neither its context nor this
 * function, and then names the returned path in send_message or create_signature_document.
 */
import { newUploadPath } from "../_shared/agent-uploads/path.ts";
import { MAX_SEND_FILES, uploadLink } from "../_shared/agent-uploads/store.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

const NAME = "get_file_upload_links";

export const FILE_UPLOAD_TOOLS = [
  {
    name: NAME,
    description:
      "Upload links for local files (pictures, mp4 or PDF, up to 16MB each) that send_message will send or create_signature_document will put up for signature. Give the file names; for each one you get a path and an upload_url. Upload with: curl -X PUT -H 'Content-Type: image/png' --data-binary @file.png '<upload_url>'. Then pass the paths, in order, in `files` of send_message, or a PDF's path in `file_path` of create_signature_document. A link works once, for 2 hours. The files stay private. To repeat a send, use the same paths and don't upload again: that is how a duplicate is recognised. This tool sends nothing.",
    inputSchema: {
      type: "object",
      required: ["file_names"],
      properties: {
        file_names: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: MAX_SEND_FILES,
          description: "Names with their ending, e.g. report.png",
        },
      },
    },
  },
];

export function isFileUploadTool(name: string): boolean {
  return name === NAME;
}

/** A path and an upload link for each name; throws, giving no link, when one can't be taken. */
export async function fileUploadLinks(
  sb: Pick<DbClient, "storage">,
  tenantId: string,
  args: Record<string, unknown>,
): Promise<{ files: Array<{ path: string; upload_url: string }> }> {
  const paths = givenFileNames(args).map((name) => {
    const path = newUploadPath(tenantId, name);
    if (!path) {
      throw new Error(`${name}: only png, jpg, webp, gif, mp4 and pdf files`);
    }
    return path;
  });
  return {
    files: await Promise.all(
      paths.map(async (path) => ({
        path,
        upload_url: await uploadLink(sb, path),
      })),
    ),
  };
}

/** The names an agent asks links for, at most MAX_SEND_FILES. */
export function givenFileNames(args: Record<string, unknown>): Array<string> {
  const names = args.file_names;
  if (
    !Array.isArray(names) ||
    names.length === 0 ||
    names.length > MAX_SEND_FILES
  ) {
    throw new Error(`file_names must be a list of 1 to ${MAX_SEND_FILES}`);
  }
  return names.map(String);
}
