import { lazyWithRetry as lazy } from "@/lib/lazyWithRetry";
import { Route } from "react-router-dom";

const CardDrafts = lazy(() => import("@/pages/CardDrafts"));
const ClientAccess = lazy(() => import("@/pages/ClientAccess"));

/** Pages where an admin approves or rejects what waits for them. */
export function approvalRoutes() {
  return (
    <>
      <Route path="card-drafts" element={<CardDrafts />} />
      <Route path="client-access" element={<ClientAccess />} />
    </>
  );
}
