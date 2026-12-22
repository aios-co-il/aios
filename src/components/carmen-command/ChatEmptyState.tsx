import type { ReactNode } from "react";

/** What an empty chat says: the session panel, the shared space, or a direct chat with one agent. */
export function ChatEmptyState({
  kind,
  assistantName,
  portrait,
}: {
  kind: "sidecar" | "shared" | "direct";
  assistantName: string;
  /** The assistant's picture, in the middle of the empty chat. */
  portrait?: ReactNode;
}) {
  return (
    <>
      {portrait}
      <p className="py-8 text-center text-sm text-[var(--cc-text-dim)]">
        {kind === "sidecar"
          ? "אני כאן איתך. אפשר לכתוב לי או לשלוח הודעה קולית, ולהמשיך לעבוד במערכת."
          : kind === "shared"
            ? "מרחב משותף (קולבוריישן) — כולם שומעים, ורואים גם תקשורת בין האייג׳נטים. נפתח רק כאן."
            : `שיחה ישירה — רק אתה והאייג׳נט שנבחר. בלי הודעות מ${assistantName} או ממושבים אחרים.`}
      </p>
    </>
  );
}
