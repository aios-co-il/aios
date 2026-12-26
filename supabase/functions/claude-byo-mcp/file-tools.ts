/**
 * The files of a member's own Claude: a link to upload one it made, so it can send it, and a look
 * at a picture the member sent it on WhatsApp. Both work only in the caller's own folder
 * (_shared/claude-byo/own-files.ts), for a read token too: neither sends anything.
 */
import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import { VIEW_PICTURE_TOOL } from "../_shared/claude-byo/fired-text.ts";
import {
  createOwnUpload,
  ownFilePath,
} from "../_shared/claude-byo/own-files.ts";
import { sniffImageMime } from "../_shared/image-data-url.ts";
import {
  PROJECT_FILES_BUCKET,
  type ProjectFileStore,
} from "../_shared/project-routes/files.ts";
import { MAX_REPLY_FILES } from "../_shared/project-routes/reply-files.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { Ctx } from "./store.ts";

export const UPLOAD_FILE_TOOL = "upload_file_to_send";

/** A picture over this can't be shown: Claude takes up to 5 MB as base64. */
const MAX_VIEW_BYTES = 3.7 * 1024 * 1024;

/** The `files` argument of the tools that send. */
export const FILES_PARAMETER = {
  type: "array",
  items: { type: "string" },
  maxItems: MAX_REPLY_FILES,
  description:
    `Up to ${MAX_REPLY_FILES} pictures, videos, audio files or PDFs to send after the text, 16 MB ` +
    `each: https links, or the "file" value from ${UPLOAD_FILE_TOOL} or of a picture you received.`,
};

export const FILE_TOOL_DEFS = [
  {
    name: UPLOAD_FILE_TOOL,
    description:
      "Get a link to upload a file you made (picture, video, audio or PDF, up to 16 MB), so you " +
      "can send it on WhatsApp. PUT the file's bytes to upload_url with its Content-Type, for " +
      "example: curl -X PUT -H 'Content-Type: image/png' --data-binary @picture.png '<upload_url>'. " +
      "Then pass the returned file value in files. This sends nothing. If the upload is blocked, " +
      "your environment's network settings must allow the upload_url's host.",
    inputSchema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description:
            'The file name the person will see, such as "offer.pdf".',
        },
      },
      required: ["name"],
    },
  },
  {
    name: VIEW_PICTURE_TOOL,
    description:
      "See a picture the user sent you on WhatsApp. Pass the file value from the message.",
    inputSchema: {
      type: "object",
      properties: {
        file: {
          type: "string",
          description: "The file value from the message (aios-file:…).",
        },
      },
      required: ["file"],
    },
  },
];

/** The upload link and the value that names the file once it is uploaded. */
export async function uploadFileToSend(
  sb: Pick<DbClient, "storage">,
  ctx: Ctx,
  args: Record<string, unknown>,
): Promise<{ file: string; upload_url: string } | { error: string }> {
  const name = typeof args.name === "string" ? args.name.trim() : "";
  if (!name || name.length > 120) {
    return { error: "name must be 1-120 characters" };
  }
  return await createOwnUpload(sb, ctx, name);
}

/** The picture a reference names, read from the caller's own folder. */
export async function viewPicture(
  store: Pick<ProjectFileStore, "download">,
  ctx: Ctx,
  args: Record<string, unknown>,
): Promise<
  { picture: { data: string; mimeType: string } } | { error: string }
> {
  const path =
    typeof args.file === "string" ? ownFilePath(ctx, args.file.trim()) : null;
  if (!path) {
    return { error: "file is not a value from a WhatsApp message" };
  }
  const { bytes } = await store
    .download(PROJECT_FILES_BUCKET, path)
    .catch((cause) => {
      console.error("[claude-byo-mcp] picture not read:", cause);
      throw new Error("picture not found");
    });
  const mimeType = sniffImageMime(bytes);
  if (!mimeType) {
    return { error: "this file is not a picture" };
  }
  if (bytes.length > MAX_VIEW_BYTES) {
    return { error: "the picture is too large to show; ask for a smaller one" };
  }
  return { picture: { data: encodeBase64(bytes), mimeType } };
}
