import { Loader2, Sparkles } from "lucide-react";

const IDEAS = [
  "סרטון קצר של כרמן ליד מחשב",
  "מודעה לסטורי ולפיד לחג",
  "קמפיין לפתיחת סניף חדש",
];

/** A board with no pages: a spinner while they load, else an invitation with ideas. */
export function EmptyBoard({
  loading,
  hasProject,
}: {
  loading: boolean;
  hasProject: boolean;
}) {
  return (
    <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center gap-3 text-center">
      {loading && hasProject ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      ) : (
        <>
          <Sparkles className="h-6 w-6 text-pink-500" />
          <p className="text-base font-medium">
            {hasProject ? "עוד אין כאן תוצרים" : "תכתבי לכרמן מה בא לך ליצור"}
          </p>
          <p className="text-sm text-muted-foreground">
            משפט אחד מספיק. היא תחליט על הגודל, הסגנון והאורך, ותציג כאן כל תוצר
            בגדול.
          </p>
          <ul className="space-y-1 text-sm text-muted-foreground">
            {IDEAS.map((idea) => (
              <li key={idea}>״{idea}״</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
