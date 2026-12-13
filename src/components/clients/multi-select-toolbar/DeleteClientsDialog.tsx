/** The confirmation before the selected clients are deleted. */
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/** Asks to delete `count` clients; `onConfirm` runs the delete. */
export function DeleteClientsDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  count: number;
  pending: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={props.open} onOpenChange={props.onOpenChange}>
      <AlertDialogContent dir="rtl">
        <AlertDialogHeader>
          <AlertDialogTitle>אישור מחיקת לקוחות</AlertDialogTitle>
          <AlertDialogDescription>
            האם אתה בטוח שברצונך למחוק <strong>{props.count}</strong> לקוחות?
            פעולה זו תמחק את כל הנתונים הקשורים ולא ניתן לבטל אותה.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>ביטול</AlertDialogCancel>
          <AlertDialogAction
            onClick={props.onConfirm}
            className="bg-destructive hover:bg-destructive/90"
            disabled={props.pending}
          >
            מחק {props.count} לקוחות
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
