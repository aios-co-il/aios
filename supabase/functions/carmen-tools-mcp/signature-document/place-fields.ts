/** Turns the asked fields into the document's fields and gives every signer a place to sign. */
import {
  createDocumentField,
  getDefaultFieldSize,
  isSignatureFieldType,
  type DocumentField,
} from "../../_shared/signature/field-types.ts";
import type { FieldRequest } from "./request.ts";

/**
 * Default signature places: the bottom of the last page, two in a row from the left, and the next
 * rows above. The bottom right stays free: the signed file gets the AIOS stamp there.
 */
const DEFAULT_COLUMNS = [6, 36];
const DEFAULT_BOTTOM_ROW = 85;
const DEFAULT_ROW_STEP = 12;

export function placeFields(
  requests: Array<FieldRequest>,
  signerCount: number,
  pageCount: number,
): Array<DocumentField> {
  const asked = requests.map((request, index) =>
    askedField(request, index, pageCount),
  );
  const unsigned = Array.from({ length: signerCount }, (_, i) => i).filter(
    (signer) => !asked.some((field) => isSignatureOf(field, signer)),
  );
  const added = unsigned.map((signer, place) =>
    defaultSignature(signer, place, pageCount),
  );
  return [...asked, ...added];
}

function askedField(
  request: FieldRequest,
  index: number,
  pageCount: number,
): DocumentField {
  const { type, page, x, y, signerIndex } = request;
  const size = getDefaultFieldSize(type);
  const width = request.width ?? size.width;
  const height = request.height ?? size.height;
  if (page > pageCount) {
    throw new Error(
      `fields[${index}].page is ${page}, and the file has ${pageCount} pages`,
    );
  }
  if (x + width > 100 || y + height > 100) {
    throw new Error(
      `fields[${index}] runs off the page: it is ${width}% wide and ${height}% high, from its top left corner`,
    );
  }
  return createDocumentField(type, { x, y, width, height, page }, signerIndex);
}

function defaultSignature(
  signer: number,
  place: number,
  pageCount: number,
): DocumentField {
  const row = Math.floor(place / DEFAULT_COLUMNS.length);
  return createDocumentField(
    "signature",
    {
      ...getDefaultFieldSize("signature"),
      x: DEFAULT_COLUMNS[place % DEFAULT_COLUMNS.length],
      y: DEFAULT_BOTTOM_ROW - row * DEFAULT_ROW_STEP,
      page: pageCount,
    },
    signer,
  );
}

function isSignatureOf(field: DocumentField, signer: number): boolean {
  return field.recipient_index === signer && isSignatureFieldType(field.type);
}
