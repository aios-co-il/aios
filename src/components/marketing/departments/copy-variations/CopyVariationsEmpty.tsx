import { PenLine } from "lucide-react";

interface Props {
  generating?: boolean;
  generatingConceptName?: string | null;
}

/** Shown before any variation exists, or while Carmen writes the first ones. */
export function CopyVariationsEmpty({
  generating,
  generatingConceptName,
}: Props) {
  return (
    <div className="px-6 py-10 text-center">
      <PenLine className="mx-auto mb-2 h-7 w-7 text-muted-foreground/40" />
      <p className="text-sm text-muted-foreground">
        {generating
          ? generatingConceptName
            ? `כרמן כותבת 2 וריאציות ל«${generatingConceptName}»`
            : "כרמן כותבת קופי לקונספט"
          : "לחצו צור קופי על קונספט — ייווצרו 2 וריאציות על בסיס הרעיון הוויזואלי"}
      </p>
    </div>
  );
}
