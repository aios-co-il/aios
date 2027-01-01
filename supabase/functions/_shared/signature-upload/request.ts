/** Reads create_signature_document's arguments; throws, naming the argument, when one is wrong. */
import { isEmailAddress } from "../broadcast/email-address.ts";
import {
  SIGNATURE_FIELD_OPTIONS,
  type SignatureFieldType,
} from "../signature/field-types.ts";

/** More signers than this would push the default signature places far up the page. */
export const MAX_SIGNERS = 6;
export const MAX_FIELDS = 50;
const MAX_TITLE = 200;

export type Signer = { name: string; email: string };

/** A field as asked for: percent of the page from its top left corner, and the signer's index. */
export type FieldRequest = {
  type: SignatureFieldType;
  page: number;
  x: number;
  y: number;
  width?: number;
  height?: number;
  signerIndex: number;
};

export type SignatureDocumentRequest = {
  title: string;
  signers: Array<Signer>;
  fields: Array<FieldRequest>;
};

/** `self` is the person asking: the only signer when no signers are named. */
export function readRequest(
  args: Record<string, unknown>,
  self: { name: string | null; email: string | null },
): SignatureDocumentRequest {
  const title = textOf(args.title);
  if (!title || title.length > MAX_TITLE) {
    throw new Error(`title must be 1 to ${MAX_TITLE} characters`);
  }
  const signers = readSigners(args.signers ?? [self]);
  return {
    title,
    signers,
    fields: readFields(args.fields, signers.length),
  };
}

/** The signers, in order; each address once, so that a link belongs to one signer. */
function readSigners(given: unknown): Array<Signer> {
  if (!Array.isArray(given) || !given.length || given.length > MAX_SIGNERS) {
    throw new Error(`signers must be a list of 1 to ${MAX_SIGNERS}`);
  }
  const signers = given.map((signer, index) => {
    const name = textOf(signer?.name);
    const email = textOf(signer?.email);
    if (!name || !isEmailAddress(email)) {
      throw new Error(`signers[${index}] needs a name and a valid email`);
    }
    return { name, email };
  });
  const addresses = signers.map(({ email }) => email.toLowerCase());
  if (new Set(addresses).size !== signers.length) {
    throw new Error("two signers have the same email");
  }
  return signers;
}

function readFields(given: unknown, signerCount: number): Array<FieldRequest> {
  if (given == null) {
    return [];
  }
  if (!Array.isArray(given) || given.length > MAX_FIELDS) {
    throw new Error(`fields must be a list of up to ${MAX_FIELDS}`);
  }
  return given.map((field, index) => readField(field, index, signerCount));
}

function readField(
  field: Record<string, unknown> | null,
  index: number,
  signerCount: number,
): FieldRequest {
  const type = field?.type ?? "signature";
  const known = SIGNATURE_FIELD_OPTIONS.find((option) => option.type === type);
  if (!known) {
    throw new Error(`fields[${index}].type is not a known field type`);
  }

  const { page, x, y, width, height, signer = 1 } = field ?? {};
  if (!isPercent(x) || !isPercent(y)) {
    throw new Error(`fields[${index}]: x and y are percents from 0 to 100`);
  }
  if (!isSize(width) || !isSize(height)) {
    throw new Error(`fields[${index}]: width and height are percents above 0`);
  }
  if (!isCount(page)) {
    throw new Error(`fields[${index}].page must be a page number, from 1`);
  }
  if (!isCount(signer) || signer > signerCount) {
    throw new Error(
      `fields[${index}].signer must be a signer's place in the list, from 1`,
    );
  }
  return {
    type: known.type,
    page,
    x,
    y,
    width,
    height,
    signerIndex: signer - 1,
  };
}

function textOf(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isPercent(value: unknown): value is number {
  return typeof value === "number" && value >= 0 && value <= 100;
}

function isSize(value: unknown): value is number | undefined {
  return value === undefined || (isPercent(value) && value > 0);
}

function isCount(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 1;
}
