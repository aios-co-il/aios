import { useQuery } from "@tanstack/react-query";
import { listMakeScenarios } from "./makeApi";
import { TemplateScenarioPicker } from "./TemplateScenarioPicker";
import type { MakeIntegrationState } from "./useMakeIntegration";

/** The Google Ads and Google Analytics template scenario pickers. */
export function MakeTemplatePickers({
  state,
}: {
  state: MakeIntegrationState;
}) {
  const { credentials, templates } = state;
  const { apiToken, teamId, region } = credentials;
  const hasToken = !!apiToken || state.hasSavedToken;
  const { data: scenarios, isLoading } = useQuery({
    queryKey: [
      "make-scenarios-template",
      state.tenantId,
      apiToken,
      teamId,
      region,
    ],
    queryFn: () => listMakeScenarios(credentials),
    enabled: hasToken && !!teamId && !!region,
  });
  const shared = { scenarios, isLoading, disabled: !hasToken || !teamId };

  return (
    <>
      <TemplateScenarioPicker
        {...shared}
        label="Google Ads Template Scenario"
        placeholder="בחר סנריו טמפלייט..."
        value={templates.googleAdsTemplateId}
        onChange={state.setGoogleAdsTemplateId}
        help={
          <>
            צור Scenario ב-Make.com עם 2 מודולים: Google Ads Report → HTTP POST,
            ובחר אותו מהרשימה.
            <br />
            המערכת תשכפל אותו אוטומטית לכל טבלת Google Ads חדשה.
          </>
        }
      />
      <TemplateScenarioPicker
        {...shared}
        label="Google Analytics Template Scenario"
        placeholder="בחר סנריו טמפלייט ל-GA..."
        value={templates.googleAnalyticsTemplateId}
        onChange={state.setGoogleAnalyticsTemplateId}
        help={
          <>
            צור Scenario ב-Make.com עם 2 מודולים: Google Analytics Report → HTTP
            POST, ובחר אותו מהרשימה.
            <br />
            המערכת תשכפל אותו אוטומטית לכל טבלת Google Analytics חדשה.
          </>
        }
      />
    </>
  );
}
