import { Constants } from "../../_shared/database.types.ts";
export const onboardingTools = [
  {
    name: "create_onboarding",
    description: "יצירת תהליך קליטת לקוח חדש",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        client_id: { type: "string" },
        campaigner_id: { type: "string" },
        notes: { type: "string" },
      },
      required: ["title", "client_id"],
    },
  },
  {
    name: "list_onboarding",
    description: "רשימת תהליכי קליטת לקוחות",
    parameters: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: Constants.public.Enums.onboarding_status,
        },
        limit: { type: "integer" },
      },
    },
  },
  {
    name: "update_onboarding_status",
    description: "עדכון סטטוס קליטת לקוח",
    parameters: {
      type: "object",
      properties: {
        onboarding_id: { type: "string" },
        status: {
          type: "string",
          enum: Constants.public.Enums.onboarding_status,
        },
      },
      required: ["onboarding_id", "status"],
    },
  },
];
