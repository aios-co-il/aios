// Fills a template's {{key}} placeholders: an exact key first, then the key
// with case, spaces and punctuation ignored; unknown placeholders stay as is.

/** `template` with every known {{key}} replaced from `variables`. */
export function fillTemplate(
  template: string,
  variables: Record<string, string>,
): string {
  const normalizeTemplateKey = (key: string) =>
    key
      .trim()
      .toLowerCase()
      .replace(/[\s_\-־״"'`.,:;!?؟،()[\]{}<>/\\|]+/g, "");
  const normalizedVariables = new Map<string, string>();
  for (const [key, value] of Object.entries(variables)) {
    normalizedVariables.set(normalizeTemplateKey(key), value);
  }

  return template.replace(
    /\{\{([^}]+)\}\}/g,
    (match: string, rawKey: string) => {
      const key = rawKey.trim();
      if (variables[key] !== undefined) {
        return variables[key];
      }
      const normalizedValue = normalizedVariables.get(
        normalizeTemplateKey(key),
      );
      if (normalizedValue !== undefined) {
        return normalizedValue;
      }
      return match;
    },
  );
}
