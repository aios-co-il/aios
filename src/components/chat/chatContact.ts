/** A row of the Chat page's contact list. */
export interface ChatContact {
  id: string;
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  agency_id: string | null;
  agency_name: string | null;
  manychat_subscriber_id: string | null;
  active_chat_provider: string | null;
  unread_count: number;
  contact_type: "client" | "lead" | "group" | "unknown" | "telegram";
  last_message_at: string | null;
  sender_phone?: string;
  is_blocked?: boolean;
  has_messages?: boolean;
  whatsapp_avatar_url?: string | null;
  telegram_chat_id?: string;
}
