import { Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "@/lib/lazyWithRetry";

const Gmail = lazy(() => import("@/pages/Gmail"));
const GmailSettings = lazy(() => import("@/pages/GmailSettings"));
const MicrosoftSettings = lazy(() => import("@/pages/MicrosoftSettings"));
const Signatures = lazy(() => import("@/pages/Signatures"));

/** Tenant mail pages: Gmail, its settings, Microsoft 365 and signatures. */
export function mailRoutes() {
  return (
    <>
      <Route path="gmail-settings" element={<GmailSettings />} />
      <Route path="microsoft-settings" element={<MicrosoftSettings />} />
      <Route path="gmail" element={<Gmail />} />
      <Route path="signatures" element={<Signatures />} />
    </>
  );
}
