import type { ToolExecutionContext } from "../tool-context.ts";

type CreateSalesPersonArgs = {
  full_name: string;
  phone?: string;
  email?: string;
};

/** Preserves the existing create_sales_person executor and side-effect order. */
export async function executeCreateSalesPerson(
  args: CreateSalesPersonArgs,
  context: ToolExecutionContext,
) {
  void args;
  void context;
  throw new Error(
    "create_sales_person is unavailable: it cannot create sales people (sales_people needs agency_id). Tell the user to add the sales person in the app.",
  );
}
