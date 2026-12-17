import { Button } from "@/components/ui/button";

/** Tenant slug could not be loaded (network/RLS); distinct from an unknown slug. */
export function TenantSlugLookupError({
  onRetry,
  retrying = false,
}: {
  onRetry: () => void;
  retrying?: boolean;
}) {
  return (
    <div
      dir="rtl"
      className="min-h-screen flex flex-col items-center justify-center gap-4 p-8 text-center"
    >
      {retrying ? (
        <div
          className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"
          role="status"
          aria-label="טוען"
        />
      ) : null}
      <p className="text-muted-foreground">
        לא הצלחנו לטעון את פרטי הארגון. נסו שוב בעוד רגע.
      </p>
      <Button
        type="button"
        variant="outline"
        onClick={onRetry}
        disabled={retrying}
      >
        ניסיון חוזר
      </Button>
    </div>
  );
}
