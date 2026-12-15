import { Mail, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Shown instead of the inbox until the user connects Gmail. */
export function GmailNotConnected({
  onOpenSettings,
}: {
  onOpenSettings: () => void;
}) {
  return (
    <div
      className="container mx-auto p-6 flex flex-col items-center justify-center min-h-[60vh]"
      dir="rtl"
    >
      <Mail className="h-16 w-16 text-muted-foreground mb-4" />
      <h2 className="text-xl font-semibold mb-2">Gmail לא מחובר</h2>
      <p className="text-muted-foreground mb-4">
        חבר את חשבון הגוגל שלך כדי להתחיל
      </p>
      <Button onClick={onOpenSettings}>
        <Settings className="h-4 w-4 ml-2" />
        הגדרות Gmail
      </Button>
    </div>
  );
}
