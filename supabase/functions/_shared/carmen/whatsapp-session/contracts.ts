import type { Tables } from "../../database.types.ts";
import type { CarmenSourceChannel } from "../group-scope.ts";
import type { CarmenConnectionRole } from "../../carmen-connection-role.ts";
import type { InboundPicture } from "../whatsapp-picture/turn.ts";

export type CarmenSessionRow = Tables<"carmen_whatsapp_sessions">;

export interface CarmenContext {
  supabase: any;
  tenantId: string;
  /** Row id of the tenant_integrations record that received this message. */
  integrationId: string;
  /** User who owns the integration (used as Carmen session owner); null when unowned. */
  connectionUserId: string | null;
  /**
   * True when the webhook vouches that a personal line may run on its owner's
   * stored brain (AIO-654): connectionUserId is the line's real owner and the
   * line's role was read, not guessed. Unset means no: a Meta line's user is
   * the tenant's oldest member, not an owner.
   */
  followOwnerBrain?: boolean;
  /** Provider chat id (e.g. "972501234567@c.us"). */
  chatId: string;
  /** Counterpart phone (digits only or with country code). */
  phoneNumber: string;
  /** Phone of the connected WhatsApp account/sender, when the provider exposes it. */
  sourcePhoneNumber?: string | null;
  /** Display name of the counterpart, if known. */
  senderName?: string | null;
  messageText: string;
  /** True for inbound messages received from the counterpart. */
  isIncoming: boolean;
  /** True for messages the operator typed in the WhatsApp app (not API sends). */
  isManualOutgoing: boolean;
  isGroup: boolean;
  /**
   * Which channel received this message: Carmen's OWN WhatsApp instance
   * ('own_instance', manus_wa webhook) vs the operator's mirrored personal phone
   * ('operator_mirror', green_api webhook). Open-member-groups mode only ever
   * activates on 'own_instance' — the operator mirror keeps the legacy
   * default-deny so Carmen never answers in the operator's private groups.
   */
  sourceChannel?: CarmenSourceChannel | null;
  /**
   * Role of the receiving connection. "secondary" (e.g. the owner's personal
   * phone) only wakes Carmen for a trigger-word message through an automation
   * pinned to this connection — see secondaryCarmenGate. Default: primary.
   */
  connectionRole?: CarmenConnectionRole;
  /** True when the inbound message was a voice note (transcribed audio). */
  isVoiceMessage?: boolean;
  /**
   * The picture sent with this message, not downloaded yet (AIO-683): read only when the
   * turn reaches Carmen's brain, from the receiving line's own provider.
   */
  picture?: InboundPicture | null;
  /** Optional transport voice sender — when set and the inbound was voice,
   * Carmen's replies are mirrored as voice notes (text is always sent too). */
  sendVoice?: (chatId: string, text: string) => Promise<boolean>;
  /**
   * Called once Carmen has taken the message and is about to answer it, so the line can put
   * 👀 on it. Never called for a message she leaves alone. May be called more than once.
   */
  onAnswering?: () => void;
}

export type CarmenHandleResult =
  | { handled: false; reason: string }
  | {
      handled: true;
      outcome:
        "ended" | "active" | "started" | "error" | "deferred_to_other_carmen";
    };
