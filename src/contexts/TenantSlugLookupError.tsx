import { Button } from "@/components/ui/button";

/** Tenant slug could not be loaded (network/RLS); distinct from an unknown slug. */
export function TenantSlugLookupError({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      dir="rtl"
      className="min-h-screen flex flex-col items-center justify-center gap-4 p-8 text-center"
    >
      <p className="text-muted-foreground">
        לא הצלחנו לטעון את פרטי הארגון. נסו שוב בעוד רגע.
      </p>
      <Button type="button" variant="outline" onClick={onRetry}>
        ניסיון חוזר
      </Button>
    </div>
  );
}
