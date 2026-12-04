import type { ToolExecutionContext } from "../tool-context.ts";

type CreateSalesPersonArgs = {
  full_name: string;
  phone?: string;
  email?: string;
};

/** Keeps legacy creation disabled until AIO-703 repairs its database contract. */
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
