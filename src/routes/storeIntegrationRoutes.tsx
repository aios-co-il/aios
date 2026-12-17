import { Route } from "react-router-dom";
import { ShopifySettings, WordPressSettings } from "./lazyStoreSettingsPages";

export function storeIntegrationRoutes() {
  return (
    <>
      <Route path="wordpress-settings" element={<WordPressSettings />} />
      <Route path="shopify-settings" element={<ShopifySettings />} />
    </>
  );
}
