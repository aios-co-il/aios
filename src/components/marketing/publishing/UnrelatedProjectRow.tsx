import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { VercelProject } from "./types";
import type { PublishingStudioState } from "./usePublishingStudio";

/** A Vercel project no AIOS site serves, with the action that hides it. */
export function UnrelatedProjectRow({
  studio,
  project,
}: {
  studio: PublishingStudioState;
  project: VercelProject;
}) {
  const { hideVercelProject } = studio;

  return (
    <tr key={project.id} className="border-t bg-muted/20">
      <td className="p-3 text-muted-foreground">לא שויך ל-PBN</td>
      <td className="p-3 font-medium" dir="ltr">
        {project.name}
      </td>
      <td className="p-3">
        <Badge variant="outline">{project.deployment?.state ?? "—"}</Badge>
      </td>
      <td className="p-3 text-muted-foreground">—</td>
      <td className="p-3">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => hideVercelProject(project)}
        >
          הסתר
        </Button>
      </td>
    </tr>
  );
}
