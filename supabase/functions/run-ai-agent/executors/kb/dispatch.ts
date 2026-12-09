import { bindToolRoute, type ToolRoute } from "../../tool-execution/route.ts";
import { executeKbListFolder } from "./list-folder.ts";
import { executeKbSearch } from "./search.ts";
import { executeKbOpen } from "./open.ts";
import { executeKbRecallConversation } from "./recall-conversation.ts";
import { executeKbLearn } from "./learn.ts";

export const knowledgeRoutes: Record<string, ToolRoute> = {
  kb_list_folder: bindToolRoute(executeKbListFolder),
  kb_search: bindToolRoute(executeKbSearch),
  kb_open: bindToolRoute(executeKbOpen),
  kb_recall_conversation: bindToolRoute(executeKbRecallConversation),
  kb_learn: bindToolRoute(executeKbLearn),
};
