import { TableCell } from "@/components/ui/table";
import {
  formatGoalMoney,
  formatGoalRoas,
  type GoalMoneyPart,
} from "@/lib/dashboardGoalMoney";
import type { GoogleAdsFormatters } from "../GoogleAdsCampaignSection/types";

/** The sales cells of a total whose campaigns spent in several currencies. */
export function SplitSalesCells({
  figures,
  split,
  format,
  withValue,
}: {
  figures: { addToCart: number; addToCartTracked: boolean; purchases: number };
  split: Array<GoalMoneyPart>;
  format: GoogleAdsFormatters;
  withValue: boolean;
}) {
  return (
    <>
      <TableCell>
        {figures.addToCartTracked
          ? format.formatNumber(figures.addToCart)
          : "-"}
      </TableCell>
      <TableCell>{format.formatNumber(figures.purchases)}</TableCell>
      <TableCell>
        {formatGoalMoney(split, (m) => m.spend, { count: (m) => m.purchases })}
      </TableCell>
      {withValue && (
        <>
          <TableCell>{formatGoalMoney(split, (m) => m.revenue)}</TableCell>
          <TableCell>{formatGoalRoas(split)}</TableCell>
        </>
      )}
    </>
  );
}
