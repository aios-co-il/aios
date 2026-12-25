/**
 * Files a Claude sends with its answer: https links a project passed to claude_project_reply
 * (aios#1624), or an org's own Claude to whatsapp_reply and send_whatsapp_via_gateway. Each one
 * is downloaded with the guards below and copied into the org's project-files folder, so the chat
 * and WhatsApp get a link that keeps working. A link that is refused or fails is returned as sent.
 */
import type { ChannelAttachment } from "../agent-channel/types.ts";
import { isPrivateHost } from "../carmen/brain-connections/url.ts";
import { readCapped } from "../carmen/whatsapp-picture/fetch.ts";
import { type ProjectFileStore, shareFile } from "./files.ts";

/** The most files one answer may carry. */
export const MAX_REPLY_FILES = 4;
/** The largest file kept, in bytes: WhatsApp's own limit for a video. */
export const MAX_REPLY_FILE_BYTES = 16 * 1024 * 1024;
/** How long the chat's link to a kept file works: a year, like other chat files. */
export const REPLY_FILE_LINK_SECONDS = 365 * 24 * 60 * 60;
const MAX_REDIRECTS = 2;
const REQUEST_TIMEOUT_MS = 20_000;

/** The `fetch` this module calls; tests pass a fake. */
export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/** One file of the answer: kept under the answer, or only the link the project sent. */
export type ReplyFile =
  | { kept: true; attachment: ChannelAttachment; mime: string; path: string }
  | { kept: false; name: string; url: string };

/** The file links, none when absent, or null when they are not up to 4 https links. */
export function fileLinksOf(value: unknown): Array<string> | null {
  if (value == null) {
    return [];
  }
  if (!Array.isArray(value) || value.length > MAX_REPLY_FILES) {
    return null;
  }
  const links = value.filter(
    (link): link is string =>
      typeof link === "string" && /^https:\/\/\S+$/.test(link),
  );
  return links.length === value.length ? links : null;
}

/** The answer's files, in the order sent. Never rejects. */
export async function keepReplyFiles(
  store: ProjectFileStore,
  tenantId: string,
  links: ReadonlyArray<string>,
  fetcher: Fetcher = fetch,
): Promise<Array<ReplyFile>> {
  return await Promise.all(
    links.map(async (link): Promise<ReplyFile> => {
      const name = fileNameOf(link);
      try {
        const file = await download(link, fetcher);
        if (!file) {
          return { kept: false, name, url: link };
        }
        const shared = await shareFile(
          store,
          tenantId,
          { ...file, name },
          REPLY_FILE_LINK_SECONDS,
        );
        return {
          kept: true,
          mime: file.mime,
          path: shared.path ?? "",
          attachment: {
            name,
            url: shared.url,
            type: file.mime.startsWith("image/") ? "image" : "file",
            size: file.bytes.length,
          },
        };
      } catch (cause) {
        console.error(
          `[reply-files] file not kept: ${hostOf(link)}: ${String(cause).slice(0, 200)}`,
        );
        return { kept: false, name, url: link };
      }
    }),
  );
}

/** The text with a "📎 name: link" line for each file. */
export function withLinks(
  text: string,
  files: ReadonlyArray<ReplyFile>,
): string {
  const lines = files.map((file) =>
    file.kept
      ? `📎 ${file.attachment.name}: ${file.attachment.url}`
      : `📎 ${file.name}: ${file.url}`,
  );
  return [text, ...lines].join("\n");
}

/** Whether WhatsApp plays a file of this type as a voice note: ogg/opus only. */
export function isVoiceNoteMime(mime: string): boolean {
  return /^audio\/(ogg|opus)$/i.test(mime.split(";")[0].trim());
}

/** Whether a file of this type may be kept: pictures, sound, video and PDF. */
export function keepableMime(mime: string): boolean {
  return /^(image\/(png|jpeg|gif|webp)|audio\/[\w.+-]+|video\/[\w.+-]+|application\/pdf)$/i.test(
    mime,
  );
}

/**
 * The file at `url`, or null when it is refused: only https on a public host, redirects
 * checked the same way, a type keepableMime allows and at most MAX_REPLY_FILE_BYTES.
 */
async function download(
  url: string,
  fetcher: Fetcher,
): Promise<{ bytes: Uint8Array; mime: string } | null> {
  let target = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!allowedAddress(target)) {
      console.warn(`[reply-files] address refused: ${hostOf(target)}`);
      return null;
    }
    const response = await fetcher(target, {
      redirect: "manual",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const next = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && next) {
      await response.body?.cancel();
      target = new URL(next, target).toString();
      continue;
    }
    const mime = (response.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!response.ok || !keepableMime(mime)) {
      await response.body?.cancel();
      console.warn(
        `[reply-files] file refused: ${hostOf(target)}: HTTP ${response.status} ${mime || "no type"}`,
      );
      return null;
    }
    const body = await readCapped(response, MAX_REPLY_FILE_BYTES);
    return "bytes" in body ? { bytes: body.bytes, mime } : null;
  }
  return null;
}

/** Whether the address is https on a host that is not internal. */
function allowedAddress(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && !isPrivateHost(parsed.hostname);
  } catch {
    return false;
  }
}

/** The file's name from its link, or a generic one. A "#report.pdf" ending names it. */
function fileNameOf(url: string): string {
  try {
    const { hash, pathname } = new URL(url);
    const last = /\.[a-z0-9]{2,5}$/i.test(hash)
      ? hash.slice(1)
      : (pathname.split("/").pop() ?? "");
    const name = decodeURIComponent(last).replace(/[^\p{L}\p{N}._ -]/gu, "");
    return name.slice(0, 80) || "קובץ";
  } catch {
    return "קובץ";
  }
}

/** The host of an address, for a log line: never its path or query, which may be signed. */
function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "(not a url)";
  }
}
