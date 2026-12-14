import { Button } from "@/components/ui/button";

/** Present the "Sign in with Microsoft" redirect action. */
export function MicrosoftSignInButton({
  loading,
  onClick,
  label = "התחבר עם Microsoft",
}: {
  loading: boolean;
  onClick: () => void;
  label?: string;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      className="w-full gap-2"
      onClick={onClick}
      disabled={loading}
    >
      <MicrosoftLogo />
      {label}
    </Button>
  );
}

/** The four-square Microsoft mark. */
function MicrosoftLogo() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 23 23" aria-hidden="true">
      <path fill="#f25022" d="M1 1h10v10H1z" />
      <path fill="#7fba00" d="M12 1h10v10H12z" />
      <path fill="#00a4ef" d="M1 12h10v10H1z" />
      <path fill="#ffb900" d="M12 12h10v10H12z" />
    </svg>
  );
}
