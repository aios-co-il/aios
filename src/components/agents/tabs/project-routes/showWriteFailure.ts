import { toast } from "sonner";

/** Shows a refused or failed write; RLS refusals arrive here. */
export function showWriteFailure(e: Error) {
  toast.error(`הפעולה נכשלה: ${e.message}`);
}
