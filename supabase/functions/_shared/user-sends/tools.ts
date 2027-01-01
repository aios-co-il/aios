/**
 * The tools an assistant (Carmen, Lilo, a member's own Claude) sends WhatsApp with from an org's
 * own line, where the person who asked can't see the replies. Each such send is an
 * agent_approval_queue row with that person in requested_by, so a reply finds them
 * (manus-wa-webhook/reply-forward).
 */
export const USER_SEND_TOOLS = [
  "send_whatsapp_via_gateway",
  "send_whatsapp_to_staff",
  "send_message_to_campaigner",
  "send_whatsapp_list",
] as const;
