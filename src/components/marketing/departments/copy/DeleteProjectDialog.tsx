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
import { Loader2 } from "lucide-react";
import type { ProjectActions } from "./useProjectActions";

/** Confirms deleting a project with its copy and history. */
export function DeleteProjectDialog({
  projects,
}: {
  projects: ProjectActions;
}) {
  return (
    <AlertDialog
      open={!!projects.deleteTarget}
      onOpenChange={(value) =>
        !value && !projects.deleting && projects.setDeleteTarget(null)
      }
    >
      <AlertDialogContent dir="rtl">
        <AlertDialogHeader>
          <AlertDialogTitle>למחוק את הפרויקט?</AlertDialogTitle>
          <AlertDialogDescription>
            {`"${projects.deleteTarget?.title || "בלי שם"}" יימחק לצמיתות, כולל הקופי וההיסטוריה שלו.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={projects.deleting}>
            ביטול
          </AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={projects.deleting}
            onClick={(event) => {
              event.preventDefault();
              void projects.deleteProject();
            }}
          >
            {projects.deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "מחק"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
