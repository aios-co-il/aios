/** Checks content against a field tree, on write and again on read. */
import type {
  Field,
  GroupField,
  ListField,
  NumberField,
  TextField,
  ValueOf,
  VariantsField,
} from "./fields.ts";
import { isHexColor, isHref, isMediaFile, isSlug } from "./rules.ts";

export interface Issue {
  /** Where in the content, such as `sections[2].props.title`. */
  path: string;
  message: string;
}

export type ParseResult<T> =
  { ok: true; value: T } | { ok: false; issues: Array<Issue> };

/** The place being read, and where to record what is wrong with it. */
interface Spot {
  path: string;
  issues: Array<Issue>;
}

/**
 * Checks `input` against `field`. The value it returns is a copy that holds only what the tree
 * names, so a key the tree does not know never reaches a page.
 */
export function parseField<F extends Field>(
  field: F,
  input: unknown,
): ParseResult<ValueOf<F>> {
  const issues: Array<Issue> = [];
  const value = readField(field, input, { path: "", issues });

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  // readField returns the shape `field` describes whenever it records no issue; the compiler
  // cannot follow that through the switch on `kind`.
  return { ok: true, value: value as ValueOf<F> };
}

/** Reads one field, recording what is wrong with it at `spot`. */
function readField(field: Field, input: unknown, spot: Spot): unknown {
  switch (field.kind) {
    case "text":
      return readText(field, input, spot);
    case "markdown":
      return readString(input, spot, (text) => inLength(text, 1, field.max));
    case "slug":
      return readString(input, spot, isSlug);
    case "href":
      return readString(input, spot, isHref);
    case "color":
      return readString(input, spot, isHexColor);
    case "media":
      return readString(input, spot, (file) =>
        isMediaFile(file, field.accepts),
      );
    case "toggle":
      return typeof input === "boolean"
        ? input
        : fail(spot, "expected true or false");
    case "number":
      return readNumber(field, input, spot);
    case "choice":
      return field.options.some((option) => option.value === input)
        ? input
        : fail(spot, "expected one of the listed options");
    case "list":
      return readList(field, input, spot);
    case "group":
      return readGroup(field, input, spot);
    case "variants":
      return readVariant(field, input, spot);
  }
}

/** Records an issue at `spot`; the value read there is then `undefined`. */
function fail(spot: Spot, message: string): undefined {
  spot.issues.push({ path: spot.path || "(root)", message });

  return undefined;
}

/** The place of `key` inside the group or list at `spot`. */
function inside(spot: Spot, key: string | number): Spot {
  const step = typeof key === "number" ? `[${key}]` : key;
  const joint = spot.path && typeof key === "string" ? "." : "";

  return { path: `${spot.path}${joint}${step}`, issues: spot.issues };
}

/** A string that `allows` accepts. */
function readString(
  input: unknown,
  spot: Spot,
  allows: (value: string) => boolean,
) {
  if (typeof input !== "string") {
    return fail(spot, "expected text");
  }

  return allows(input) ? input : fail(spot, "this value is not allowed here");
}

/** Whether a text's length is inside the range. */
function inLength(text: string, min: number, max: number): boolean {
  return text.length >= min && text.length <= max;
}

/** A text inside its length range, on one line unless the field is multiline. */
function readText(field: TextField, input: unknown, spot: Spot) {
  if (typeof input !== "string") {
    return fail(spot, "expected text");
  }

  if (!field.multiline && input.includes("\n")) {
    return fail(spot, "expected a single line");
  }

  return inLength(input, field.min, field.max)
    ? input
    : fail(spot, `expected ${field.min} to ${field.max} characters`);
}

/** A finite number inside the field's range. */
function readNumber(field: NumberField, input: unknown, spot: Spot) {
  const inRange =
    typeof input === "number" &&
    Number.isFinite(input) &&
    input >= field.min &&
    input <= field.max;

  return inRange ? input : fail(spot, `expected ${field.min} to ${field.max}`);
}

/** Every entry of a list, each under its index. */
function readList(field: ListField, input: unknown, spot: Spot) {
  if (!Array.isArray(input)) {
    return fail(spot, "expected a list");
  }

  if (input.length < field.min || input.length > field.max) {
    fail(spot, `expected ${field.min} to ${field.max} entries`);
  }

  return input.map((entry, index) =>
    readField(field.item, entry, inside(spot, index)),
  );
}

/** The fields a group names; an optional one may be missing. */
function readGroup(field: GroupField, input: unknown, spot: Spot) {
  if (!isRecord(input)) {
    return fail(spot, "expected a group");
  }

  const value: Record<string, unknown> = {};

  for (const [key, child] of Object.entries(field.fields)) {
    if (input[key] !== undefined || !child.optional) {
      value[key] = readField(child, input[key], inside(spot, key));
    }
  }

  return value;
}

/** The group a value names under the field's tag, with the tag kept on the value. */
function readVariant(field: VariantsField, input: unknown, spot: Spot) {
  const tag = isRecord(input) ? input[field.tag] : undefined;
  const chosen = typeof tag === "string" ? field.variants[tag] : undefined;

  if (!chosen) {
    return fail(inside(spot, field.tag), "expected one of the known kinds");
  }

  return { [field.tag]: tag, ...readGroup(chosen, input, spot) };
}

/** Whether `input` is a plain object. */
function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === "object" && input !== null && !Array.isArray(input);
}
