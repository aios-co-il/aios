/** Graph account_status values other than 1, as the WhatsApp names them. */
const ACCOUNT_STATUS_LABELS: Record<number, string> = {
  2: "חשבון הפרסום הושבת",
  3: "חוב פתוח בחשבון הפרסום — התשלום לא הוסדר",
  7: "חשבון הפרסום בבדיקת סיכון של Meta",
  8: "חשבון הפרסום ממתין להסדר תשלום",
  9: "תשלום נכשל — חשבון הפרסום בתקופת חסד",
  100: "חשבון הפרסום בתהליך סגירה",
  101: "חשבון הפרסום נסגר",
};

/** The WhatsApp line for an account_status, or a generic one for an unknown value. */
export function accountStatusLabel(status: number): string {
  return (
    ACCOUNT_STATUS_LABELS[status] || `חשבון הפרסום אינו פעיל (סטטוס ${status})`
  );
}
