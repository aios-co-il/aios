import { ShopifyDashboard } from "@/components/dynamic-tables/ShopifyDashboard";

type Props = {
  clientId: string;
  tenantId: string;
  dateFilter: string;
  customFrom?: string;
  customTo?: string;
};

export function DashboardViewShopifyTab(props: Props) {
  return <ShopifyDashboard {...props} />;
}
