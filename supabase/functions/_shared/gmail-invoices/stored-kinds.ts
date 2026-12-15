/** Bytes a file of a kind carries at a fixed place, written as text. */
type Marker = { at: number; bytes: string };

/** A file kind an invoice may be stored as. A file is of the kind when it carries every marker of one of `signatures`. */
type StoredKind = {
  contentType: string;
  extension: string;
  signatures: Array<Array<Marker>>;
};

const WEBP_FORMAT_AT = 8;

const STORED_KINDS: Array<StoredKind> = [
  {
    contentType: "application/pdf",
    extension: "pdf",
    signatures: [[{ at: 0, bytes: "%PDF" }]],
  },
  {
    contentType: "image/png",
    extension: "png",
    signatures: [[{ at: 0, bytes: "\x89PNG\r\n\x1a\n" }]],
  },
  {
    contentType: "image/jpeg",
    extension: "jpg",
    signatures: [[{ at: 0, bytes: "\xff\xd8\xff" }]],
  },
  {
    contentType: "image/gif",
    extension: "gif",
    signatures: [[{ at: 0, bytes: "GIF8" }]],
  },
  {
    contentType: "image/webp",
    extension: "webp",
    signatures: [
      [
        { at: 0, bytes: "RIFF" },
        { at: WEBP_FORMAT_AT, bytes: "WEBP" },
      ],
    ],
  },
  {
    contentType: "image/tiff",
    extension: "tiff",
    signatures: [[{ at: 0, bytes: "II*\x00" }], [{ at: 0, bytes: "MM\x00*" }]],
  },
  {
    contentType: "image/bmp",
    extension: "bmp",
    signatures: [[{ at: 0, bytes: "BM" }]],
  },
];

/** Extensions a name may carry for a kind above, besides the kind's own. */
const EXTENSION_ALIASES = new Map([
  ["jpeg", "jpg"],
  ["tif", "tiff"],
]);

const NAME_EXTENSION = /\.([a-z0-9]+)$/i;

/**
 * The kind the file is stored as: by its type when that is a kind we keep,
 * else by its name's extension. The sender never picks the stored type
 * freely, and anything else is not stored. The full name stays on the row.
 */
export function storedKind(attachment: {
  filename: string;
  mimeType: string;
}): StoredKind | null {
  const named = NAME_EXTENSION.exec(attachment.filename)?.[1]?.toLowerCase();
  const extension = named ? (EXTENSION_ALIASES.get(named) ?? named) : null;

  return (
    STORED_KINDS.find((kind) => kind.contentType === attachment.mimeType) ??
    STORED_KINDS.find((kind) => kind.extension === extension) ??
    null
  );
}

/** Whether the file's own bytes are of the kind its type or name claims. */
export function isOfKind(bytes: Uint8Array, kind: StoredKind): boolean {
  return kind.signatures.some((markers) =>
    markers.every((marker) => hasMarker(bytes, marker)),
  );
}

function hasMarker(bytes: Uint8Array, marker: Marker): boolean {
  return Array.from(marker.bytes).every(
    (character, index) => bytes[marker.at + index] === character.charCodeAt(0),
  );
}
