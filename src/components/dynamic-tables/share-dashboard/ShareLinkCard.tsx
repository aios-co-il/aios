import type { ComponentProps } from "react";
import { Copy, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { buildSharedDashboardUrl } from "@/lib/appEnv";
import { copyToClipboard } from "@/lib/copyToClipboard";

import { SlugField } from "./SlugField";

interface ShareLinkCardProps {
  share: { share_token: string; is_active: boolean };
  slug: Omit<ComponentProps<typeof SlugField>, "token">;
  onToggle: (isActive: boolean) => void;
  onDelete: () => void;
}

/** One share link: slug, public URL, copy, on/off switch and delete. */
export function ShareLinkCard({
  share,
  slug,
  onToggle,
  onDelete,
}: ShareLinkCardProps) {
  const url = buildSharedDashboardUrl(share.share_token);
  return (
    <div className="border rounded-lg p-4 space-y-3">
      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">
          סלאג (מזהה הקישור)
        </Label>
        <SlugField token={share.share_token} {...slug} />
        <p className="text-xs text-muted-foreground text-left" dir="ltr">
          {url}
        </p>
      </div>

      <div className="flex items-center gap-2 justify-end">
        <Button
          variant="default"
          size="sm"
          onClick={() => void copyToClipboard(url, "הקישור הועתק ללוח")}
          className="shrink-0"
        >
          <Copy className="ml-1 h-4 w-4" />
          העתק קישור
        </Button>
      </div>

      <div className="flex items-center justify-between">
        <Label className="text-sm">קישור פעיל</Label>
        <Switch checked={share.is_active} onCheckedChange={onToggle} />
      </div>

      <p className="text-xs text-muted-foreground">
        כל מי שיש לו את הקישור יכול לצפות בדשבורד.
      </p>

      <div className="flex justify-end">
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          onClick={onDelete}
        >
          <Trash2 className="ml-1 h-4 w-4" />
          מחק קישור
        </Button>
      </div>
    </div>
  );
}
