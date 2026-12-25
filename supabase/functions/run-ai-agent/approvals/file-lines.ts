/** A "📎 link" line for each file of a send that waits for approval, so the approver can open it. */
export function fileLines(files: unknown): Array<string> {
  return Array.isArray(files) ? files.map((file) => `📎 ${String(file)}`) : [];
}
