import type { ReactNode } from "react";
import { CardContent } from "@/components/ui/card";

/** One centered muted line under the card header. */
export function GscNotice({ children }: { children: ReactNode }) {
  return (
    <CardContent className="px-4 pb-3 pt-0">
      <p className="text-xs text-muted-foreground text-center">{children}</p>
    </CardContent>
  );
}
