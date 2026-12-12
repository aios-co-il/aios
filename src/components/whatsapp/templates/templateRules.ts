import type { MetaTemplate } from "./templateTypes";

/** The template's header component, if any. */
export function templateHeader(template: MetaTemplate) {
  return template.components?.find(
    (component) => component.type.toUpperCase() === "HEADER",
  );
}

/** A short label for the template's header, or null without one. */
export function templateHeaderLabel(template: MetaTemplate) {
  const header = templateHeader(template);
  if (!header) {
    return null;
  }
  const format = String(header.format ?? "TEXT").toUpperCase();
  if (format === "TEXT") {
    return header.text ?? "כותרת טקסט";
  }
  if (format === "DOCUMENT") {
    return "📄 PDF";
  }
  if (format === "IMAGE") {
    return "🖼️ תמונה";
  }
  if (format === "VIDEO") {
    return "🎬 וידאו";
  }
  return format;
}

/** The distinct `{{n}}` numbers in `text`, ascending. */
export function variableIndexes(text: string) {
  return [...text.matchAll(/\{\{(\d+)\}\}/g)]
    .map((match) => Number(match[1]))
    .filter((value, index, values) => values.indexOf(value) === index)
    .sort((a, b) => a - b);
}

/** Whether `text` has a non-numeric `{{…}}` or a stray brace pair. */
export function hasInvalidVariableSyntax(text: string) {
  const tokens = [...text.matchAll(/\{\{([^{}]+)\}\}/g)];
  const remainder = text.replace(/\{\{[^{}]+\}\}/g, "");
  return (
    tokens.some((match) => !/^\d+$/.test(match[1])) ||
    remainder.includes("{{") ||
    remainder.includes("}}")
  );
}

/** The template's body text. */
export function templateBody(template: MetaTemplate) {
  return (
    template.components?.find(
      (component) => component.type.toUpperCase() === "BODY",
    )?.text ?? ""
  );
}

/**
 * Whether the quick send dialog can send this template: positional body
 * variables only, and a header that is plain text or a fixed media sample.
 */
export function supportsDirectSend(template: MetaTemplate) {
  if (template.parameter_format === "named") {
    return false;
  }
  if (
    !template.components?.every((component) =>
      ["HEADER", "BODY", "FOOTER", "BUTTONS"].includes(
        component.type.toUpperCase(),
      ),
    )
  ) {
    return false;
  }
  if (!headerSendable(template)) {
    return false;
  }
  const body = templateBody(template);
  const tokens = [...body.matchAll(/\{\{([^{}]+)\}\}/g)];
  const remainder = body.replace(/\{\{[^{}]+\}\}/g, "");
  return (
    tokens.every((match) => /^\d+$/.test(match[1])) &&
    !remainder.includes("{{") &&
    !remainder.includes("}}")
  );
}

/** Whether the header, if any, needs no value at send time. */
function headerSendable(template: MetaTemplate) {
  const header = templateHeader(template);
  if (!header) {
    return true;
  }
  const format = String(header.format ?? "TEXT").toUpperCase();
  if (format === "TEXT") {
    const headerText = header.text ?? "";
    return (
      variableIndexes(headerText).length === 0 &&
      !hasInvalidVariableSyntax(headerText)
    );
  }
  return ["IMAGE", "VIDEO", "DOCUMENT"].includes(format);
}
