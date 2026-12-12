/**
 * `text` with `{{fieldKey}}` inserted at `cursor`, or at the end when the
 * cursor is unknown.
 */
export function insertVariable(
  text: string,
  cursor: number | null,
  fieldKey: string,
): string {
  const pos = cursor ?? text.length;
  return text.slice(0, pos) + `{{${fieldKey}}}` + text.slice(pos);
}
