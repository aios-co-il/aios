export interface SubscribeBody {
  integration_id: string;
  page_id: string;
  // Optional: explicit page access token (otherwise we fetch via Graph from the user token)
  page_access_token?: string;
  action?: "subscribe" | "unsubscribe";
}
