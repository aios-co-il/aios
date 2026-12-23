import { bindToolRoute, type ToolRoute } from "../route.ts";
import { executeSaveMediaFromChat } from "../../executors/save-media-from-chat.ts";
import { executeListClientMedia } from "../../executors/list-client-media.ts";
import { getWhatsappMediaLinkRoute } from "../media-link-route.ts";
import { transcribeRecordingRoute } from "../transcribe-recording-route.ts";

export const mediaRecordRoutes: Record<string, ToolRoute> = {
  save_media_from_chat: bindToolRoute(executeSaveMediaFromChat),
  list_client_media: bindToolRoute(executeListClientMedia),
  get_whatsapp_media_link: getWhatsappMediaLinkRoute,
  transcribe_recording: transcribeRecordingRoute,
};
