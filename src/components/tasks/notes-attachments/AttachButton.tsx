import { Button } from "@/components/ui/button";
import { Loader2, Paperclip } from "lucide-react";

/** Opens the file picker; shows a spinner while an upload runs. */
export function AttachButton(props: {
  label: string;
  uploading: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-7 gap-1"
      onClick={props.onClick}
      disabled={props.uploading}
    >
      {props.uploading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Paperclip className="h-4 w-4" />
      )}
      {props.label}
    </Button>
  );
}
