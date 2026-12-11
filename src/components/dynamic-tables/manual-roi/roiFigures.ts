/** The ROI figures of an ad table from its spend, leads and entered results. */
export function roiFigures(input: {
  spend: number;
  leads: number;
  closures: string;
  revenue: string;
}) {
  const { spend, leads } = input;
  const closures = parseFloat(input.closures) || 0;
  const revenue = parseFloat(input.revenue) || 0;
  const profit = revenue - spend;
  return {
    closures,
    revenue,
    hasData: input.closures !== "" || input.revenue !== "",
    closingRate: leads > 0 ? (closures / leads) * 100 : 0,
    costPerClosure: closures > 0 ? spend / closures : 0,
    profit,
    roi: spend > 0 ? (profit / spend) * 100 : 0,
  };
}

/** The stored manual_roi value of the inputs: empty is null, junk is 0. */
export function manualRoiPayload(closures: string, revenue: string) {
  return {
    closures: closures === "" ? null : parseFloat(closures) || 0,
    revenue: revenue === "" ? null : parseFloat(revenue) || 0,
  };
}

/** Green for a gain, red for a loss, muted at zero. */
export function signColor(value: number): string {
  if (value > 0) {
    return "text-green-600";
  }
  return value < 0 ? "text-red-600" : "text-muted-foreground";
}

/** An input's text for a stored number; empty when unset. */
export function inputText(value: number | null | undefined): string {
  return value != null ? String(value) : "";
}
