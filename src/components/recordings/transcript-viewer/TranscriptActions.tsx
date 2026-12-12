/** The transcript's actions: copy, download, and a detailed re-summary when allowed. */
import { Copy, Download, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TranscriptActions(props: {
  hasTranscript: boolean;
  canSummarize: boolean;
  summarizing: boolean;
  onCopy: () => void;
  onDownload: () => void;
  onSummarize: () => void;
}) {
  const { hasTranscript, summarizing } = props;
  return (
    <div className="flex gap-2">
      <Button
        size="sm"
        variant="outline"
        onClick={props.onCopy}
        disabled={!hasTranscript}
      >
        <Copy className="h-4 w-4 ml-1" />
        העתק
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={props.onDownload}
        disabled={!hasTranscript}
      >
        <Download className="h-4 w-4 ml-1" />
        הורד TXT
      </Button>
      {props.canSummarize && (
        <Button
          size="sm"
          onClick={props.onSummarize}
          disabled={summarizing}
          title="יוצר סיכום מפורט מהתמלול, לפי מתודת הסיכום הנוכחית"
        >
          {summarizing ? (
            <Loader2 className="h-4 w-4 ml-1 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4 ml-1" />
          )}
          {summarizing ? "מסכם מחדש..." : "סכם מחדש מפורט"}
        </Button>
      )}
    </div>
  );
}
