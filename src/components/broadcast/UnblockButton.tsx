import { Trash2 } from "lucide-react";
import { HIDDEN_REPLY_SOURCE, isSelfUnsubscribe } from "./blacklistSources";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { BlacklistEntry } from "@/hooks/useBroadcastBlacklist";

/** Owner-only unblock with a confirmation; warns when the contact unsubscribed themselves. */
export function UnblockButton({
  entry,
  disabled,
  onConfirm,
}: {
  entry: BlacklistEntry;
  disabled: boolean;
  onConfirm: () => void;
}) {
  const texts = confirmTexts(entry.source);
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          title={texts.action}
          disabled={disabled}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent dir="rtl">
        <AlertDialogHeader>
          <AlertDialogTitle>{texts.title}</AlertDialogTitle>
          <AlertDialogDescription>{texts.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>ביטול</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>
            {texts.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** What the confirmation says for an entry that came from `source`. */
function confirmTexts(source: string | null) {
  if (source === HIDDEN_REPLY_SOURCE) {
    return {
      action: "סמן כטופל",
      title: "הבקשה טופלה?",
      description:
        "הבקשה תרד מהרשימה. לפני כן יש לחסום כאן את המספר האמיתי, אחרת האדם ימשיך לקבל דיוורים.",
    };
  }
  return {
    action: "הסר חסימה",
    title: "להסיר את החסימה?",
    description: isSelfUnsubscribe(source)
      ? "הנמען ביקש בעצמו להסיר אותו מהדיוור. לאחר ביטול החסימה הוא יקבל שוב דיוורים – בטוח?"
      : "לאחר ביטול החסימה איש הקשר יקבל שוב דיוורים.",
  };
}
