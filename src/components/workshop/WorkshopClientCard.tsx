import { Globe, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DEPARTMENTS,
  startsInWorkshop,
} from "../../../supabase/functions/_shared/workshop/departments.ts";
import { useWorkshopClientCard } from "./useWorkshopClientCard";
import { siteHref } from "@/lib/siteHref";
import { ClientBlocks } from "./WorkshopClientBlocks";

export function WorkshopClientCard({
  tenantId,
  clientId,
  onNewProject,
}: {
  tenantId: string | undefined;
  clientId: string;
  /** Starts a new project of this department in the chat (its label, as the card shows it). */
  onNewProject: (department: string) => void;
}) {
  const { client, sites, seoReport, ranks, gsc, pbn } = useWorkshopClientCard(
    tenantId,
    clientId,
  );

  const name = client.data?.name?.trim() || "לקוח";
  const website = client.data?.website?.trim();

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <section className="mx-auto w-full max-w-3xl rounded-xl border bg-card p-5 shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">כרטיס לקוח</p>
            <h2 className="truncate text-lg font-semibold">
              {client.isLoading ? "…" : name}
            </h2>
          </div>
          {website ? (
            <a
              href={siteHref(website)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
              dir="ltr"
            >
              <Globe className="h-4 w-4" />
              {website}
            </a>
          ) : null}
        </header>

        <ClientBlocks
          sites={sites}
          seoReport={seoReport}
          ranks={ranks}
          gsc={gsc}
          pbn={pbn}
        />

        <div className="mt-5">
          <h3 className="text-sm font-medium">פרויקט חדש</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {/* Every department starts here, in the chat and on the board; a department with no
                workshop tools yet (campaigns) is not offered. */}
            {DEPARTMENTS.map((dept) => {
              const { id, label } = dept;
              return startsInWorkshop(dept) ? (
                <Button
                  key={id}
                  size="sm"
                  variant={id === "creative" ? "default" : "outline"}
                  className="gap-1"
                  onClick={() => onNewProject(label)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {label}
                </Button>
              ) : (
                <Button key={id} size="sm" variant="outline" disabled>
                  {label} · בקרוב
                </Button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
