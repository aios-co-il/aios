import { Link } from "react-router-dom";
import { Building2 } from "lucide-react";

export function ClientChildTenantLink({ slug }: { slug: string }) {
  return (
    <Link
      to={`/t/${slug}`}
      className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
    >
      <Building2 className="h-3.5 w-3.5" />
      לארגון הלקוח
    </Link>
  );
}
