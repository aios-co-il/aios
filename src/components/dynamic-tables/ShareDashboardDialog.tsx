import { useState } from "react";
import { Plus, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SLUG_REGEX } from "@/lib/share-slug";

import { ShareLinkCard } from "./share-dashboard/ShareLinkCard";
import { useDashboardShares } from "./share-dashboard/useDashboardShares";

interface ShareDashboardDialogProps {
  dashboardId: string;
  dashboardName: string;
  tenantId: string;
}

/** Creates and manages a dashboard's public share links. */
export function ShareDashboardDialog({
  dashboardId,
  dashboardName,
  tenantId,
}: ShareDashboardDialogProps) {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState("");
  const { sharesQuery, createShare, toggleActive, updateSlug, deleteShare } =
    useDashboardShares(
      { id: dashboardId, name: dashboardName, tenantId },
      open,
      cancelEditing,
    );
  const shares = sharesQuery.data ?? [];

  /** Leaves slug editing. */
  function cancelEditing() {
    setEditingId(null);
    setEditingValue("");
  }

  /** Saves the edited slug when it is a valid one. */
  function saveSlug(shareId: string) {
    const trimmed = editingValue.trim();
    if (!SLUG_REGEX.test(trimmed)) {
      toast.error(
        "סלאג חייב להיות 3-64 תווים: אותיות באנגלית, מספרים, מקפים או קווים תחתונים",
      );
      return;
    }
    updateSlug.mutate({ shareId, slug: trimmed });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Share2 className="ml-2 h-4 w-4" />
          שתף דשבורד
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-w-lg max-h-[85vh] overflow-y-auto"
        dir="rtl"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="h-5 w-5" />
            שיתוף דשבורד: {dashboardName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <Button
            onClick={() => createShare.mutate()}
            disabled={createShare.isPending}
          >
            <Plus className="ml-2 h-4 w-4" />
            צור קישור שיתוף חדש
          </Button>

          {shares.length === 0 && !sharesQuery.isLoading && (
            <p className="text-sm text-muted-foreground text-center py-4">
              אין קישורי שיתוף פעילים. צור קישור חדש כדי לשתף את הדשבורד.
            </p>
          )}

          {shares.map((share) => (
            <ShareLinkCard
              key={share.id}
              share={share}
              slug={{
                draft: editingId === share.id ? editingValue : null,
                isSaving: updateSlug.isPending,
                onDraftChange: setEditingValue,
                onStartEditing: () => {
                  setEditingId(share.id);
                  setEditingValue(share.share_token);
                },
                onSave: () => saveSlug(share.id),
                onCancel: cancelEditing,
              }}
              onToggle={(isActive) =>
                toggleActive.mutate({ shareId: share.id, isActive })
              }
              onDelete={() => deleteShare.mutate(share.id)}
            />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
