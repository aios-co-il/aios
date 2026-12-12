import { useState, type RefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { copyToClipboard } from "@/lib/copyToClipboard";
import {
  createSeoMonthlyReportPdf,
  downloadPdfBlob,
} from "@/lib/seoMonthlyPdf";
import { archiveSeoMonthlyPdf } from "@/lib/seoMonthlyPdfArchive";
import type { SeoMonthlyShareSnapshot } from "@/lib/seoMonthlyShareSnapshot";
import { SHARE_ORIGIN } from "./monthlyWorkTypes";
import { monthlyPdfFilename, shareErrorMessage } from "./shareErrorMessage";

/** Inputs of the open-report, copy-link and PDF actions. */
export interface MonthlyActionsInput {
  captureRef: RefObject<HTMLDivElement>;
  currentTenantId?: string | null;
  clientId: string;
  selectedMonth: string;
  monthLabel: string;
  dirty: boolean;
  save: () => Promise<unknown>;
  upsertShare: () => Promise<string>;
  snapshot: SeoMonthlyShareSnapshot;
}

/** Report actions; each saves unsaved edits first. */
export function useMonthlyActions(input: MonthlyActionsInput) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [exportingPdf, setExportingPdf] = useState(false);
  const [openingDeck, setOpeningDeck] = useState(false);
  const { clientId, selectedMonth, currentTenantId } = input;
  const shareKey = ["seo-monthly-share", clientId, selectedMonth];

  /** Renders the offscreen report to PDF and archives it in the client's files. */
  async function buildAndArchivePdf(): Promise<Blob> {
    await new Promise((r) => setTimeout(r, 100));
    if (!input.captureRef.current) {
      throw new Error("אין דוח ליצוא");
    }
    if (!currentTenantId) {
      throw new Error("חסר טננט לשמירת הקובץ");
    }
    const pdf = await createSeoMonthlyReportPdf(input.captureRef.current);
    await archiveSeoMonthlyPdf({
      blob: pdf,
      tenantId: currentTenantId,
      clientId,
      month: selectedMonth,
      monthLabel: input.monthLabel,
    });
    queryClient.invalidateQueries({ queryKey: ["clients", currentTenantId] });
    return pdf;
  }
  /** Saves edits when there are any. */
  async function saveIfDirty() {
    if (input.dirty) {
      await input.save();
    }
  }
  /** Persist edits, refresh the public page, archive its PDF, then open it. */
  async function openPresentation() {
    setOpeningDeck(true);
    try {
      await saveIfDirty();
      const token = await input.upsertShare();
      await buildAndArchivePdf();
      queryClient.invalidateQueries({ queryKey: shareKey });
      navigate(`/shared/seo-monthly/${token}`, {
        state: {
          fromApp: true,
          returnTo: `${location.pathname}${location.search}${location.hash}`,
        },
      });
    } catch (err) {
      toast.error(shareErrorMessage(err, "שגיאה בפתיחת המצגת"));
    } finally {
      setOpeningDeck(false);
    }
  }
  /** Publishes the share and copies its link. */
  async function copyShareLink() {
    setOpeningDeck(true);
    try {
      await saveIfDirty();
      const token = await input.upsertShare();
      const url = `${SHARE_ORIGIN}/shared/seo-monthly/${token}`;
      queryClient.invalidateQueries({ queryKey: shareKey });
      await copyToClipboard(
        url,
        "קישור השיתוף הועתק — נפתח תמיד עם העדכונים האחרונים",
      );
    } catch (err) {
      toast.error(shareErrorMessage(err, "שגיאה ביצירת קישור"));
    } finally {
      setOpeningDeck(false);
    }
  }
  /** Downloads the report PDF and archives it. */
  async function exportPdf() {
    setExportingPdf(true);
    try {
      await saveIfDirty();
      const { clientName, monthLabel } = input.snapshot;
      const filename = monthlyPdfFilename(clientName, monthLabel);
      const pdf = await buildAndArchivePdf();
      downloadPdfBlob(pdf, filename);
      toast.success("ה־PDF הורד ונשמר אוטומטית בקבצי הלקוח");
    } catch (err) {
      console.error(err);
      toast.error((err as { message?: string })?.message || "שגיאה ביצוא PDF");
    } finally {
      setExportingPdf(false);
    }
  }
  return {
    exportingPdf,
    openingDeck,
    openPresentation,
    copyShareLink,
    exportPdf,
  };
}
