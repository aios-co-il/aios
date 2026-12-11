import { AiosOrbMark } from "@/components/brand/AiosOrbMark";
import { useTheme } from "@/contexts/ThemeContext";

/** The tenant's logo, or the AIOS mark when it has none. */
export function SidebarLogo({ className }: { className: string }) {
  const { logoUrl } = useTheme();
  if (!logoUrl) {
    return <AiosOrbMark />;
  }
  return <img src={logoUrl} alt="Logo" className={className} />;
}
