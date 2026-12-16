/** Shown when /t/:slug exists in the URL but not in this Supabase environment. */
export function TenantSlugNotFound({ slug }: { slug: string }) {
  return (
    <div
      dir="rtl"
      className="min-h-screen flex items-center justify-center p-8 text-center"
    >
      <p className="text-muted-foreground">
        הארגון בשם <span className="font-medium">{slug}</span> לא נמצא בסביבה
        הזו.
      </p>
    </div>
  );
}
