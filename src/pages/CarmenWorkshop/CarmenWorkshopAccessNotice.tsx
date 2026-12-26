export function CarmenWorkshopAccessNotice({
  allowed,
  loading,
}: {
  allowed: boolean;
  loading: boolean;
}) {
  if (loading || allowed) {
    return null;
  }
  return (
    <p className="shrink-0 border-b bg-amber-50 px-4 py-2 text-sm text-amber-900">
      כרמן לא פתוחה לחשבון הזה. אפשר לבקש גישה בהגדרות של כרמן, תחת הרשאות.
    </p>
  );
}
