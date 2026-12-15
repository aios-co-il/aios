import { Navigate } from "react-router-dom";

/** Unknown subpath under /t/:slug — stay in shell, redirect to home (avoids global 404 flash). */
export function TenantUnknownRoute() {
  return <Navigate to="home" replace />;
}
