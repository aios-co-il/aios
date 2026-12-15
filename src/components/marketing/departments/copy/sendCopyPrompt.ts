import { chatCommand, chatSystemAddon, copyPromptContext } from "./copyPrompts";
import { copyAgentBody, readAgentOutput } from "./copyAgent";
import { insertCopyAsset, persistCopyPayload } from "./copyItemWrites";
import {
  hydrateCopyVariations,
  linkApprovedConceptsToCopy,
  parseCopyVariationsFromPayload,
} from "@/components/marketing/departments/creative/copyVariations";
import { asText, extractCopyDocument, readChat } from "./copyText";
import type { CopyItem } from "./types";
import type { SelectedCopy } from "./useSelectedCopy";
import { supabase } from "@/integrations/supabase/client";

/** Asks Carmen to write or revise the project's copy and saves her document, chat and variations. */
export async function sendCopyPrompt(params: {
  item: CopyItem;
  tenantId: string;
  view: SelectedCopy;
  prompt: string;
}): Promise<void> {
  const { item, tenantId, view, prompt } = params;
  const conversationId = asText(item.payload?.copy_conversation_id);
  const existing = asText(item.payload?.copy_text);
  const ctx = copyPromptContext(item, view);
  const body = copyAgentBody({
    commandText: chatCommand({
      ...ctx,
      approvedConcepts: view.approvedConcepts,
      existing,
      prompt,
    }),
    tenantId,
    clientId: item.client_id,
    systemAddon: chatSystemAddon({
      ...ctx,
      recordingTitle: asText(item.payload?.recording_title),
      approvedConcepts: view.approvedConcepts,
    }),
    conversation: {
      conversation_id: conversationId || undefined,
      conversation_history: readChat(item.payload).map((turn) => ({
        role: turn.role,
        content: turn.content,
      })),
    },
  });
  const { data, error } = await supabase.functions.invoke("run-ai-agent", {
    body,
  });
  const output = await readAgentOutput(data, error, "כרמן לא הצליחה לכתוב");
  const copyDocument = extractCopyDocument(output);
  const now = new Date().toISOString();
  const nextChat = [
    ...readChat(item.payload),
    { role: "user" as const, content: prompt, at: now },
    { role: "assistant" as const, content: copyDocument, at: now },
  ].slice(-40);
  const nextVariations = hydrateCopyVariations(
    copyDocument,
    parseCopyVariationsFromPayload(item.payload),
  );
  await persistCopyPayload(item, tenantId, {
    copy_text: copyDocument,
    copy_variations: nextVariations,
    copy_concepts: existing
      ? view.concepts
      : linkApprovedConceptsToCopy(view.concepts, nextVariations),
    copy_chat: nextChat,
    copy_prompt: prompt,
    last_skin_slug: "copywriter",
    copy_conversation_id: data?.conversation_id || conversationId || null,
  });
  await insertCopyAsset(item, tenantId, {
    type: "copy",
    content: copyDocument,
    meta: { source: "carmen_chat", skin_slug: "copywriter", prompt },
  });
}
