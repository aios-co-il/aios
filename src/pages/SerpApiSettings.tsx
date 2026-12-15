import { Search } from "lucide-react";
import { SerpApiConnectionCard } from "@/components/integration-settings/serpapi/SerpApiConnectionCard";
import { SerpApiInfoCard } from "@/components/integration-settings/serpapi/SerpApiInfoCard";

/** DataForSEO (serpapi-auth) connection settings. */
export default function SerpApiSettings() {
  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center gap-3">
        <Search className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">הגדרות DataForSEO</h1>
          <p className="text-muted-foreground">
            חיבור ל-DataForSEO למעקב דירוגים בזמן אמת
          </p>
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <SerpApiConnectionCard />
        <SerpApiInfoCard />
      </div>
    </div>
  );
}
