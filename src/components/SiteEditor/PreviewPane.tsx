import { useState } from "react";
import { Monitor, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePreviewToken } from "./useSiteEditor";

/**
 * The site showing drafts, in a frame with a desktop/mobile toggle. The site is served on the
 * app's own origin (the marketing paths are rewritten to it), unless VITE_SITE_ORIGIN names
 * another, as on a Preview deployment without the rewrite.
 */
export function PreviewPane(props: { path: string; reloadKey: number }) {
  const [mobile, setMobile] = useState(false);
  const token = usePreviewToken();
  const origin = import.meta.env.VITE_SITE_ORIGIN || window.location.origin;
  const src = token.data
    ? `${origin}/api/preview?token=${encodeURIComponent(token.data.token)}&path=${encodeURIComponent(props.path)}`
    : undefined;

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex gap-1">
        <Button
          variant={mobile ? "ghost" : "secondary"}
          size="sm"
          onClick={() => setMobile(false)}
        >
          <Monitor className="me-1 h-4 w-4" />
          מחשב
        </Button>
        <Button
          variant={mobile ? "secondary" : "ghost"}
          size="sm"
          onClick={() => setMobile(true)}
        >
          <Smartphone className="me-1 h-4 w-4" />
          טלפון
        </Button>
      </div>
      <div className="flex flex-1 justify-center overflow-hidden rounded-lg border bg-muted">
        {src ? (
          <iframe
            key={`${src}-${props.reloadKey}`}
            title="תצוגה מקדימה"
            src={src}
            className={cn(
              "h-full bg-background",
              mobile ? "w-[390px]" : "w-full",
            )}
          />
        ) : (
          <p className="self-center text-sm text-muted-foreground">
            {token.isError ? "התצוגה המקדימה לא זמינה" : "טוען תצוגה מקדימה…"}
          </p>
        )}
      </div>
    </div>
  );
}
