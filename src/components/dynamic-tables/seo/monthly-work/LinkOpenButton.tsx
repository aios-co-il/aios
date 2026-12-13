import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toExternalUrl } from "./workListEdits";

/** Opens the link in a new tab; disabled until the URL is valid http(s). */
export function LinkOpenButton({ url }: { url: string }) {
  const externalUrl = toExternalUrl(url);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-8 shrink-0 gap-1 px-2"
      disabled={!externalUrl}
      asChild={!!externalUrl}
    >
      {externalUrl ? (
        <a
          href={externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="פתח קישור לבדיקה"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          פתח
        </a>
      ) : (
        <span>
          <ExternalLink className="h-3.5 w-3.5" />
          פתח
        </span>
      )}
    </Button>
  );
}
