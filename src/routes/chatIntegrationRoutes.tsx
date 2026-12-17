import { Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "@/lib/lazyWithRetry";

const ChatIntegrations = lazy(() => import("@/pages/ChatIntegrations"));
const ManyChatSettings = lazy(() => import("@/pages/ManyChatSettings"));
const GreenAPISettings = lazy(() => import("@/pages/GreenAPISettings"));
const ManusWhatsAppSettings = lazy(
  () => import("@/pages/ManusWhatsAppSettings"),
);
const MetaWhatsAppSettings = lazy(() => import("@/pages/MetaWhatsAppSettings"));
const TelegramSettings = lazy(() => import("@/pages/TelegramSettings"));
const ShopifySettings = lazy(() => import("@/pages/ShopifySettings"));
const WaGateway = lazy(() => import("@/pages/WaGateway"));

/** Chat channel settings and the WhatsApp gateway module, under the tenant shell. */
export function chatIntegrationRoutes() {
  return (
    <>
      <Route path="chat-integrations" element={<ChatIntegrations />} />
      <Route path="manychat-settings" element={<ManyChatSettings />} />
      <Route path="green-api-settings" element={<GreenAPISettings />} />
      <Route path="manus-wa-settings" element={<ManusWhatsAppSettings />} />
      <Route path="wa-gateway" element={<WaGateway />} />
      <Route path="meta-whatsapp-settings" element={<MetaWhatsAppSettings />} />
      <Route path="telegram-settings" element={<TelegramSettings />} />
      <Route path="shopify-settings" element={<ShopifySettings />} />
    </>
  );
}
