/** Shown for a /t/:slug the signed-in user cannot open (missing or no access). */
export function TenantSlugNotFound({ slug }: { slug: string }) {
  return (
    <div
      dir="rtl"
      className="min-h-screen flex items-center justify-center p-8 text-center"
    >
      <p className="text-muted-foreground">
        לא ניתן לגשת לארגון <span className="font-medium">{slug}</span> בסביבה
        הזו.
      </p>
    </div>
  );
}
