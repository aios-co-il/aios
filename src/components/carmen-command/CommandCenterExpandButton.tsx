import { useNavigate } from "react-router-dom";
import { Maximize2 } from "lucide-react";
import { useTenantPath } from "@/hooks/useTenantPath";

/** Opens the work session as a full page, with its settings and tools, and closes the side column. */
export function CommandCenterExpandButton({
  name,
  onOpen,
}: {
  name: string;
  onOpen?: () => void;
}) {
  const navigate = useNavigate();
  const { buildPath, isReady } = useTenantPath();
  return (
    <button
      type="button"
      title="פתח במסך מלא — הגדרות וכלים"
      aria-label={`פתח את ${name} במסך מלא — הגדרות וכלים`}
      disabled={!isReady}
      onClick={() => {
        navigate(buildPath("command-center"));
        onOpen?.();
      }}
      className="cc-header-btn flex h-8 w-8 items-center justify-center rounded-md border border-[var(--cc-line)] text-[var(--cc-text-dim)] hover:border-[var(--cc-line-strong)] hover:text-[var(--cc-accent)] disabled:opacity-40"
    >
      <Maximize2 className="h-4 w-4" />
    </button>
  );
}
