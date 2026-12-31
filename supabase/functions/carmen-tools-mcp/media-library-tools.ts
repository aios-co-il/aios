/**
 * The WhatsApp gateway's media library (its Media tab) for a coding agent: upload pictures and
 * videos, list them and take permanent links for automations. Unlike get_file_upload_links,
 * these files are public by link, because the WhatsApp line and Make fetch them by URL.
 */
import { MAX_SEND_FILES } from "../_shared/agent-uploads/store.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { givenFileNames } from "./file-upload-tool.ts";
import {
  addToLibrary,
  libraryUploadLinks,
  listLibrary,
} from "./media-library-store.ts";

export const MEDIA_LIBRARY_TOOLS = [
  {
    name: "get_media_library_upload_links",
    description:
      "Step 1 of putting local files (png, jpg, webp, gif, mp4, pdf) in the WhatsApp gateway's media library, for a permanent PUBLIC link that automations (Make, a WhatsApp line sending a video or picture by url) can use. For each name you get a path and an upload_url. Upload with: curl -X PUT -H 'Content-Type: video/mp4' --data-binary @clip.mp4 '<upload_url>' (the Content-Type must be the file's own). Then call add_to_media_library with the path. An upload link works once, for 2 hours. Anyone with the final link can open the file: never put private material there. To only send a file in a message, use get_file_upload_links instead.",
    inputSchema: {
      type: "object",
      required: ["file_names"],
      properties: {
        file_names: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: MAX_SEND_FILES,
          description: "Names with their ending, e.g. clip.mp4",
        },
      },
    },
  },
  {
    name: "add_to_media_library",
    description:
      "Puts one file in the WhatsApp gateway's media library and returns its permanent PUBLIC url, for automations. Give either path (from get_media_library_upload_links, after the upload) or media_id (a client's file, from save_media_from_chat or list_client_media; it is copied, and the original stays private). Pictures, mp4 and pdf only. Repeating the call gives the same url. Only for files that may be public by link, and only when the user asked for the link: deleting the file in the Media tab does not close a link already given.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string" },
        media_id: { type: "string" },
        name: {
          type: "string",
          description: "The name shown in the Media tab, any language",
        },
      },
    },
  },
  {
    name: "list_media_library",
    description:
      "The files in the WhatsApp gateway's media library (the Media tab), newest first, each with its permanent public url.",
    inputSchema: {
      type: "object",
      properties: {
        search: { type: "string", description: "Part of the file's name" },
        limit: { type: "integer", description: "1 to 100, default 30" },
      },
    },
  },
];

/** Whether this module runs the named tool. */
export function isMediaLibraryTool(name: string): boolean {
  return MEDIA_LIBRARY_TOOLS.some((tool) => tool.name === name);
}

/** Runs one media library tool for the connection's own user and organization. */
export async function callMediaLibraryTool(
  sb: Pick<DbClient, "storage" | "from" | "rpc">,
  caller: { tenantId: string; userId: string },
  name: string,
  args: Record<string, unknown>,
) {
  if (name === "get_media_library_upload_links") {
    return {
      files: await libraryUploadLinks(sb, caller, givenFileNames(args)),
    };
  }
  if (name === "add_to_media_library") {
    return await addToLibrary(sb, caller, {
      path: text(args.path),
      mediaId: text(args.media_id),
      name: text(args.name),
    });
  }
  return {
    files: await listLibrary(
      sb,
      caller,
      text(args.search),
      Number(args.limit) || 30,
    ),
  };
}

/** The argument as trimmed text, or empty. */
function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
