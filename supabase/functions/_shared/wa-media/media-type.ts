/** The type and file extension a kept WhatsApp file is stored with. */

/**
 * Types served as they are. Anything else, HTML and SVG included, is kept as
 * application/octet-stream, so a signed link on the API domain never renders a page.
 */
const SERVED_TYPES =
  /^(image\/(jpeg|png|webp|gif|heic)|video\/(mp4|quicktime|3gpp)|audio\/(ogg|mpeg|mp4|aac|amr|webm)|application\/pdf)$/;

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/3gpp": "3gp",
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/aac": "aac",
  "audio/amr": "amr",
  "audio/webm": "webm",
  "application/pdf": "pdf",
};

/** The type a file is kept as: its own when it is a served media type, else a download. */
export function servedType(mime: string): string {
  return SERVED_TYPES.test(mime) ? mime : "application/octet-stream";
}

/** The file extension for a kept type; "bin" for a download. */
export function extensionOf(mime: string): string {
  return EXTENSIONS[mime] ?? "bin";
}
