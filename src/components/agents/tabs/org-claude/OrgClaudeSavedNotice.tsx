import type { OrgClaudeDraft } from "./useOrgClaude";

/**
 * After a save: what was saved, for as long as the emptied URL and token fields stay empty, so
 * empty fields are not read as a save that failed.
 */
export function OrgClaudeSavedNotice({
  saved,
  phones,
}: {
  saved: OrgClaudeDraft;
  /** Null when the connection was saved before and kept the phones it had. */
  phones: ReadonlyArray<string> | null;
}) {
  const whose = saved.owner ? ` על שם ${saved.owner.name}` : "";
  return (
    <div role="status" className="space-y-1 rounded-md border p-3 text-sm">
      <p className="font-medium">
        ✓ החיבור נשמר{whose}, עם מילת ההפעלה "{saved.wakeWord.trim()}".
      </p>
      <p>
        {phones ? (
          <>
            טלפונים מורשים: <bdi>{phones.join(", ")}</bdi>
          </>
        ) : (
          "מי שהיה מורשה בחיבור הזה נשאר מורשה, כמו ברשימה למעלה."
        )}
      </p>
      <p className="text-xs text-muted-foreground">
        שדות הכתובת והטוקן מתרוקנים אחרי השמירה, והטוקן לא מוצג שוב. אין צורך
        למלא אותם שוב, אלא אם פתחתם ב-Claude משימה חדשה.
      </p>
    </div>
  );
}
