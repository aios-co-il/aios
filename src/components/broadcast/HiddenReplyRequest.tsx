import { Badge } from "@/components/ui/badge";

/** An unsubscribe reply from a hidden number, which a person has to block. */
export function HiddenReplyRequest({ name }: { name: string | null }) {
  return (
    <>
      <span className="min-w-0 flex-1 truncate">
        {name || "ללא שם"} · המספר מוסתר, צריך לחסום אותו ידנית
      </span>
      <Badge variant="destructive">עדיין לא חסום</Badge>
    </>
  );
}
