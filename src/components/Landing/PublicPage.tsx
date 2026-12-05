import type { ReactNode } from "react";
import { LandingFooter } from "./ClosingSections";
import { LandingNav } from "./LandingNav";
import { usePageScroll } from "./usePageScroll";

/** Header, content and footer shared by the public marketing pages. */
export function PublicPage({ children }: { children: ReactNode }) {
  usePageScroll();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingNav />
      <main>{children}</main>
      <LandingFooter />
    </div>
  );
}
