import { useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTenantPath } from "@/hooks/useTenantPath";
import type { FlowEditorProps } from "./types";

/**
 * Where the editor sits: the automation id (prop, else route), its height,
 * and what "back" does (close the host, else go to the automations list).
 */
export function useEditorFrame({
  automationId: automationIdProp,
  onClose,
}: FlowEditorProps) {
  const { automationId: routeAutomationId } = useParams<{
    automationId: string;
  }>();
  // Embedded (e.g. inside a full-screen Dialog): fill the container instead of
  // assuming we sit under the app shell's 4rem header, and never leave the host screen.
  const embedded = !!onClose || automationIdProp !== undefined;
  const { buildPath } = useTenantPath();
  const navigate = useNavigate();
  const handleBack = useCallback(() => {
    if (onClose) {
      onClose();
      return;
    }
    navigate(buildPath("/automations"));
  }, [onClose, navigate, buildPath]);
  return {
    automationId: automationIdProp ?? routeAutomationId,
    heightClass: embedded ? "h-full" : "h-[calc(100vh-4rem)]",
    handleBack,
    backLabel: onClose ? "סגירה" : "חזרה לרשימת אוטומציות",
  };
}
