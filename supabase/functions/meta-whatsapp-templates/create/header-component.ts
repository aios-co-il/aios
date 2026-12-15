// The optional HEADER: text with at most one variable, or a media sample.
import {
  distinctIndexes,
  isSequential,
  type Invalid,
} from "./template-rules.ts";

export type HeaderInput = {
  format: string;
  text: string;
  example: string;
  handle: string;
};

/** The header component (null for NONE), or why it is invalid. */
export function headerComponent(
  header: HeaderInput,
): Record<string, unknown> | null | Invalid {
  if (header.format === "NONE") {
    return null;
  }
  if (header.format === "TEXT") {
    return textHeader(header);
  }
  if (["IMAGE", "VIDEO", "DOCUMENT"].includes(header.format)) {
    if (!header.handle) {
      return { invalid: "header_handle_required_for_media" };
    }
    return {
      type: "HEADER",
      format: header.format,
      example: { header_handle: [header.handle] },
    };
  }
  return { invalid: "unsupported_header_format" };
}

/** A text header of 1-60 characters. */
function textHeader(header: HeaderInput): Record<string, unknown> | Invalid {
  const { text, example } = header;
  if (!text || text.length > 60) {
    return { invalid: "header_text_must_be_1_to_60_characters" };
  }
  const indexes = distinctIndexes(text);
  if (!isSequential(indexes)) {
    return { invalid: "header_variables_must_be_sequential_from_1" };
  }
  if (indexes.length > 1) {
    return { invalid: "header_supports_at_most_one_variable" };
  }
  if (indexes.length === 1 && !example) {
    return { invalid: "header_example_required_for_variable" };
  }
  const component: Record<string, unknown> = {
    type: "HEADER",
    format: "TEXT",
    text,
  };
  if (example) {
    component.example = { header_text: [example] };
  }
  return component;
}
