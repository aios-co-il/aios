import { AlertCircle, Edit2, ExternalLink } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { GRAPH_EXPLORER_URL } from "./types";

/** Explains the permissions a token needs when it reaches no page. */
export function NoPagesAlert({ onManual }: { onManual: () => void }) {
  return (
    <Alert className="mt-2 bg-amber-50 border-amber-200">
      <AlertCircle className="h-4 w-4 text-amber-600" />
      <AlertTitle className="text-amber-800">לא נמצאו עמודים</AlertTitle>
      <AlertDescription className="text-amber-700 space-y-2">
        <p>וודא שה-Access Token כולל את כל ההרשאות הנדרשות:</p>
        <ul className="list-disc pr-5 text-sm space-y-1">
          <li>
            <strong>pages_show_list</strong> - לצפייה בעמודים
          </li>
          <li>
            <strong>pages_manage_metadata</strong> - לניהול הגדרות
          </li>
          <li>
            <strong>leads_retrieval</strong> - לקבלת לידים
          </li>
        </ul>
        <div className="flex flex-wrap gap-2 mt-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => window.open(GRAPH_EXPLORER_URL, "_blank")}
          >
            <ExternalLink className="h-4 w-4" />
            קבל Token חדש
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="gap-2"
            onClick={onManual}
          >
            <Edit2 className="h-4 w-4" />
            הזן Page ID ידנית
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
