import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PILOT_DESIGN_STUDIOS } from "./siteTemplates";
import type { PublishingSite, VercelProject } from "./types";
import type { PublishingStudioState } from "./usePublishingStudio";

/** One PBN magazine with its Vercel deployment, domain and actions. */
export function PbnSiteRow({
  studio,
  site,
  project,
  primaryDomain,
}: {
  studio: PublishingStudioState;
  site: PublishingSite;
  project: VercelProject | null;
  primaryDomain: string | null;
}) {
  const { setDomainDialogOpen, setDomainName, setSelectedProject } = studio;

  return (
    <tr key={site.id} className="border-t">
      <td className="p-3">
        <div className="font-semibold">{site.name}</div>
        <div className="text-[11px] text-muted-foreground">{site.site_key}</div>
        {PILOT_DESIGN_STUDIOS[site.site_key] && (
          <div className="mt-1 text-[10px] text-emerald-700">
            {PILOT_DESIGN_STUDIOS[site.site_key]}
          </div>
        )}
      </td>
      <td className="p-3">
        {project ? (
          <>
            <div className="font-medium" dir="ltr">
              {project.name}
            </div>
            <div className="text-[10px] text-muted-foreground" dir="ltr">
              {project.id}
            </div>
          </>
        ) : (
          <Badge variant="outline" className="border-amber-300 text-amber-700">
            טרם נוצר ב-Vercel
          </Badge>
        )}
      </td>
      <td className="p-3">
        <Badge
          variant="outline"
          className={
            project?.deployment?.state === "READY"
              ? "border-emerald-300 text-emerald-700"
              : ""
          }
        >
          {project ? (project.deployment?.state ?? "טרם פורסם") : "—"}
        </Badge>
        {project?.deployment?.url && (
          <div
            className="mt-1 max-w-52 truncate text-[10px] text-muted-foreground"
            dir="ltr"
          >
            {project.deployment.url}
          </div>
        )}
      </td>
      <td className="p-3">
        {primaryDomain && project?.deployment?.state === "READY" ? (
          <a
            href={`https://${primaryDomain}`}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-emerald-700 hover:underline"
            dir="ltr"
          >
            {primaryDomain}
          </a>
        ) : (
          <span className="text-muted-foreground">
            {project?.deployment ? "ללא דומיין" : "ממתין לפרסום"}
          </span>
        )}
      </td>
      <td className="p-3">
        {project?.deployment?.state === "READY" ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSelectedProject(project);
              setDomainName(primaryDomain ?? "");
              setDomainDialogOpen(true);
            }}
          >
            דומיין
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">נדרש פרסום</span>
        )}
      </td>
    </tr>
  );
}
