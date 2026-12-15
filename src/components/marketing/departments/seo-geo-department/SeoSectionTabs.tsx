import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** The department's two workspaces. */
export type SeoWorkspace = "strategy" | "publishing";

/** Switch between the SEO/GEO strategy and the PBN publishing workspace. */
export function SeoSectionTabs({
  workspace,
  onWorkspaceChange,
}: {
  workspace: SeoWorkspace;
  onWorkspaceChange: (workspace: SeoWorkspace) => void;
}) {
  return (
    <Tabs
      value={workspace}
      onValueChange={(value) => onWorkspaceChange(value as SeoWorkspace)}
    >
      <TabsList className="h-auto w-full flex-wrap justify-start gap-1 sm:w-auto">
        <TabsTrigger value="strategy" className="flex-1 sm:flex-none">
          SEO / GEO
        </TabsTrigger>
        <TabsTrigger value="publishing" className="flex-1 sm:flex-none">
          ניהול PBN ומאמרים
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
