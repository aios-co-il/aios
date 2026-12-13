import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  fetchSeoIntakePreview,
  type SeoIntakePreview,
} from "@/lib/seoGeoClientIntake";
import { message } from "./intakeMessage";

/** How the brief is made: from a prior brief, by Carmen, or from five manual answers. */
export type IntakePath = "pick_brief" | "carmen" | "manual";

/** The intake form's state; opening resets it and choosing a client loads its site, WordPress and briefs. */
export function useIntakeForm(
  open: boolean,
  tenantId: string,
  defaultClientId: string | null | undefined,
) {
  const [clientId, setClientId] = useState<string | null>(
    defaultClientId ?? null,
  );
  const [title, setTitle] = useState("");
  const [websiteOverride, setWebsiteOverride] = useState("");
  const [preview, setPreview] = useState<SeoIntakePreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [path, setPath] = useState<IntakePath>("carmen");
  const [selectedBriefId, setSelectedBriefId] = useState<string | null>(null);
  const [carmenPrompt, setCarmenPrompt] = useState("");
  const [manualAnswers, setManualAnswers] = useState<Record<string, string>>(
    {},
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setClientId(defaultClientId ?? null);
      setPath("carmen");
      setSelectedBriefId(null);
      setManualAnswers({});
      setCarmenPrompt("");
    }
  }, [defaultClientId, open]);

  useEffect(() => {
    if (!open || !clientId) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingPreview(true);
      try {
        const data = await fetchSeoIntakePreview(tenantId, clientId);
        if (!cancelled) {
          setPreview(data);
          setWebsiteOverride(data.website ?? "");
          if (data.priorBriefs.length > 0) {
            setPath("pick_brief");
            setSelectedBriefId(data.priorBriefs[0].id);
          } else {
            setPath("carmen");
          }
        }
      } catch (error: unknown) {
        if (!cancelled) {
          toast.error(message(error, "טעינת נתוני לקוח נכשלה"));
        }
      } finally {
        if (!cancelled) {
          setLoadingPreview(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clientId, open, tenantId]);

  const activeWp = useMemo(
    () =>
      preview?.wordpressSites.find((s) => s.is_active !== false) ??
      preview?.wordpressSites[0],
    [preview],
  );
  return {
    clientId,
    setClientId,
    title,
    setTitle,
    websiteOverride,
    setWebsiteOverride,
    preview,
    loadingPreview,
    path,
    setPath,
    selectedBriefId,
    setSelectedBriefId,
    carmenPrompt,
    setCarmenPrompt,
    manualAnswers,
    setManualAnswers,
    saving,
    setSaving,
    activeWp,
  };
}
