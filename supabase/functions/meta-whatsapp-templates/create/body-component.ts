// The template's BODY (with one example per variable) and FOOTER.
import {
  distinctIndexes,
  isSequential,
  type Invalid,
} from "./template-rules.ts";

export type BodyParts = {
  body: Record<string, unknown>;
  footer: Record<string, unknown> | null;
  variableCount: number;
};

/** The body and footer components, or why they are invalid. */
export function bodyComponents(
  bodyText: string,
  footerText: string,
  examples: Array<string>,
): BodyParts | Invalid {
  if (!bodyText || bodyText.length > 1024) {
    return { invalid: "template_body_must_be_1_to_1024_characters" };
  }
  if (footerText.length > 60) {
    return { invalid: "footer_too_long" };
  }
  if (footerText.includes("{{") || footerText.includes("}}")) {
    return { invalid: "footer_variables_are_not_supported" };
  }
  if (!onlyPositionalVariables(bodyText)) {
    return {
      invalid: "only_positional_variables_like_double_brace_1_are_supported",
    };
  }
  const indexes = distinctIndexes(bodyText);
  if (!isSequential(indexes)) {
    return { invalid: "template_variables_must_be_sequential_from_1" };
  }
  if (examples.length !== indexes.length || examples.some((value) => !value)) {
    return { invalid: "one_non_empty_example_required_per_variable" };
  }
  const body: Record<string, unknown> = { type: "BODY", text: bodyText };
  if (examples.length) {
    body.example = { body_text: [examples] };
  }
  return {
    body,
    footer: footerText ? { type: "FOOTER", text: footerText } : null,
    variableCount: indexes.length,
  };
}

/** Every {{…}} holds a number, and no brace is left unpaired. */
function onlyPositionalVariables(text: string): boolean {
  const tokens = [...text.matchAll(/\{\{([^{}]+)\}\}/g)];
  const rest = text.replace(/\{\{[^{}]+\}\}/g, "");
  return (
    !tokens.some((match) => !/^\d+$/.test(match[1])) &&
    !rest.includes("{{") &&
    !rest.includes("}}")
  );
}
