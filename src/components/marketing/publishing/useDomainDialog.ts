import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage } from "./errorMessage";
import { publishingDb as db } from "./publishingQueries";
import type { VercelProject } from "./types";

/** The dialog that connects a domain to a Vercel project and sets it as the site's address. */
export function useDomainDialog(tenantId: string) {
  const queryClient = useQueryClient();
  const [connectingDomain, setConnectingDomain] = useState(false);
  const [domainDialogOpen, setDomainDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<VercelProject | null>(
    null,
  );
  const [domainName, setDomainName] = useState("");

  /** Connects the typed domain to the chosen project and stores it on the matching sites. */
  async function assignDomain() {
    if (!selectedProject || !domainName.trim()) {
      return;
    }
    setConnectingDomain(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "domain-connections",
        {
          body: {
            tenant_id: tenantId,
            action: "connect",
            project_id: selectedProject.id,
            domain: domainName,
          },
        },
      );
      if (error) {
        throw error;
      }
      if (!data?.success) {
        throw new Error(data?.detail || data?.error || "שיוך הדומיין נכשל");
      }
      await db
        .from("publishing_sites")
        .update({ base_url: `https://${data.domain}`, status: "active" })
        .eq("tenant_id", tenantId)
        .eq("connection_id", selectedProject.id);
      setDomainDialogOpen(false);
      setDomainName("");
      await queryClient.invalidateQueries({
        queryKey: ["publishing-sites", tenantId],
      });
      toast.success(`${data.domain} שויך לאתר`);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "שיוך הדומיין נכשל"));
    } finally {
      setConnectingDomain(false);
    }
  }

  return {
    connectingDomain,
    domainDialogOpen,
    setDomainDialogOpen,
    selectedProject,
    setSelectedProject,
    domainName,
    setDomainName,
    assignDomain,
  };
}
