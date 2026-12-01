import type { ToolExecutionContext } from "../tool-context.ts";

type CreateOnboardingArgs = {
  title: string;
  client_id: string;
  campaigner_id?: string;
  notes?: string;
};

/** Preserves the existing create_onboarding executor and side-effect order. */
export async function executeCreateOnboarding(
  args: CreateOnboardingArgs,
  context: ToolExecutionContext,
) {
  void args;
  void context;
  throw new Error(
    "create_onboarding is unavailable: it cannot create onboarding records (client_onboarding needs agency_id and a valid onboarding_status). Tell the user to add the onboarding in the app.",
  );
}
