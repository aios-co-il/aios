import { FileText, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

/** What the review will do with the chosen emails, and the button that starts it. */
export function ProcessIntro({
  messageCount,
  processing,
  onProcess,
}: {
  messageCount: number;
  processing: boolean;
  onProcess: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-4">
      <FileText className="h-16 w-16 text-muted-foreground" />
      <p className="text-sm text-muted-foreground text-center">
        {messageCount} אימיילים נבחרו לעיבוד.
        <br />
        הסוכן ישלוף קבצים מצורפים, יחלץ נתונים עם AI, ויתאים לספקים.
        <br />
        הקבצים המצורפים נשלחים ל-OpenAI לצורך חילוץ הנתונים, ונשמרים במערכת רק
        עבור חשבוניות שתשמרו.
      </p>
      <Button onClick={onProcess} disabled={processing} size="lg">
        {processing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin me-2" />
            מעבד...
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4 me-2" />
            התחל עיבוד
          </>
        )}
      </Button>
    </div>
  );
}
