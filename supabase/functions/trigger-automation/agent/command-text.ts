import type { AgentNodeConfig, AgentPayload } from "./types.ts";

const FORMAT_SUFFIX: Record<string, string> = {
  json: "\n\nחשוב: החזר את התשובה בפורמט JSON בלבד, ללא טקסט נוסף.",
  single_value: "\n\nחשוב: החזר ערך בודד בלבד, ללא הסברים או טקסט נוסף.",
  single_reply:
    '\n\nחשוב מאוד: החזר תשובה אחת ישירה בלבד, במשפט קצר, ללא רשימות, ללא חלופות, ללא הומור וללא ניסוחים כמו "הנה כמה אפשרויות".',
};

function present(value: unknown) {
  return value !== undefined && value !== null;
}

/**
 * The agent node's instruction with {{variable}} placeholders filled from the
 * step data, then the payload; an unknown placeholder stays as written.
 * `[^}]+` (not `\w+`) keeps Hebrew and symbols in variable names.
 */
export function buildAgentCommand(
  stepConfig: AgentNodeConfig,
  stepData: Record<string, unknown>,
  payloadData: AgentPayload | null | undefined,
): { commandText: string; temperature: number | undefined } {
  let commandText: string =
    stepConfig.step_instruction ||
    payloadData?.command_text ||
    payloadData?.text ||
    "הפעל את האוטומציה";
  commandText = commandText.replace(
    /\{\{([^}]+)\}\}/g,
    (match: string, key: string) => {
      const trimmedKey = key.trim();
      if (present(stepData[trimmedKey])) {
        return String(stepData[trimmedKey]);
      }
      if (present(payloadData?.[trimmedKey])) {
        return String(payloadData?.[trimmedKey]);
      }
      return match;
    },
  );
  const outputFormat = stepConfig.output_format;
  if (
    typeof outputFormat === "string" &&
    Object.hasOwn(FORMAT_SUFFIX, outputFormat)
  ) {
    return {
      commandText: commandText + FORMAT_SUFFIX[outputFormat],
      temperature: 0.1,
    };
  }
  return { commandText, temperature: undefined };
}
