import { FileText, Loader2, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AhrefsProjectSelect } from "./AhrefsProjectSelect";
import { GaPropertySelect } from "./GaPropertySelect";
import { GscSiteSelect } from "./GscSiteSelect";
import { SeoIntegrationSelect } from "./SeoIntegrationSelect";
import type { SeoReportDialogState } from "./useSeoReportDialog";

/** The form shown when the client has no report yet: pick sources, create one. */
export function NewSeoReportCard({ state }: { state: SeoReportDialogState }) {
  const { form, sources, actions } = state;
  return (
    <Card className="p-6 space-y-5">
      <div className="text-center space-y-1">
        <FileText className="h-10 w-10 mx-auto text-muted-foreground" />
        <h3 className="font-semibold text-lg">צור דוח SEO חדש</h3>
        <p className="text-muted-foreground text-sm">
          בחר את המקורות שיתחברו ללקוח. ניתן לחבר Ahrefs, Google Search Console
          ו-Google Analytics יחד לטבלת דוח אחת.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5 md:col-span-2">
          <Label>דומיין / אתר הלקוח</Label>
          <Input
            value={form.domainInput}
            onChange={(e) => form.setDomainInput(e.target.value)}
            placeholder="example.co.il"
            dir="ltr"
          />
          {!state.domain.selectedClientObj?.website && (
            <p className="text-xs text-muted-foreground">
              ללקוח אין אתר מוגדר במערכת — הזן ידנית.
            </p>
          )}
        </div>
        <AhrefsProjectSelect
          value={form.selectedAhrefsProject}
          onChange={form.setSelectedAhrefsProject}
          projects={sources.ahrefsProjects}
          loading={sources.ahrefsProjectsLoading}
        />
        <SeoIntegrationSelect
          label="חיבור Google Search Console"
          fallbackName="GSC"
          value={form.selectedGscIntegrationId}
          onChange={form.setSelectedGscIntegrationId}
          integrations={sources.gscIntegrations}
        />
        {form.selectedGscIntegrationId !== "none" &&
          form.gscAvailableSites.length > 0 && (
            <GscSiteSelect
              value={form.selectedGscSite}
              onChange={form.setSelectedGscSite}
              sites={form.gscAvailableSites}
            />
          )}
        <SeoIntegrationSelect
          label="חיבור Google Analytics"
          fallbackName="GA"
          value={form.selectedGaIntegrationId}
          onChange={form.setSelectedGaIntegrationId}
          integrations={sources.gaIntegrations}
        />
        {form.selectedGaIntegrationId !== "none" &&
          form.gaAvailableProperties.length > 0 && (
            <GaPropertySelect
              value={form.selectedGaProperty}
              onChange={form.setSelectedGaProperty}
              properties={form.gaAvailableProperties}
            />
          )}
      </div>

      <div className="flex justify-center">
        <Button
          onClick={actions.handleCreateReport}
          disabled={!actions.canCreate || actions.isCreatingReport}
          className="gap-2"
        >
          {actions.isCreatingReport ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <PlusCircle className="h-4 w-4" />
          )}
          {actions.isCreatingReport ? "יוצר דוח..." : "צור דוח SEO"}
        </Button>
      </div>
    </Card>
  );
}
