/**
 * Who may send a message into a Claude project (aios#1624). A message that lands in a project's
 * cloud session reads as if the route's owner typed it, and the session holds their mail,
 * calendar and Drive. So a route takes only its owner's own messages:
 * - in the app (or app voice): a turn signed in as the owner, never a service call;
 * - on WhatsApp: a private chat from a phone the route lists, matched to the owner.
 * Automations, groups, other users and other phones never reach a project. Pure.
 */
import { normalizeNotifyPhone } from "../../_shared/carmen-notify-target.ts";
import type { CarmenWaNotify } from "../../_shared/carmen-session-identity.ts";
import type { ProjectRoute } from "./match.ts";

/** The verified caller of a turn, as run-ai-agent resolved it. */
export type ProjectCaller =
  | {
      /** A signed-in app turn (user JWT, in-app chat surface). */
      channel: "app";
      userId: string | null;
    }
  | {
      /** A WhatsApp turn from the webhook (service call). */
      channel: "whatsapp";
      /** The user the sender's phone resolved to (phone → campaigner → profile). */
      userId: string | null;
      /** The sender's phone (service-only lead_data.phone). */
      phone: string | null;
      isGroup: boolean;
    };

/**
 * The caller of a turn that may reach a project at all, or null: the user's own signed-in app
 * chat, or a WhatsApp chat whose sender's phone resolved to a person (callerCampaignerId).
 * The WhatsApp line owner's id never stands in for an unknown sender.
 */
export function projectCallerOf(turn: {
  /** A signed-in user typed this turn in an AIOS chat (not a service call). */
  appChatUser: boolean;
  surface: string | null | undefined;
  waNotify: CarmenWaNotify | null | undefined;
  callerCampaignerId: string | null | undefined;
  callerUserId: string | null;
  callerPhone: string | null | undefined;
}): ProjectCaller | null {
  if (turn.appChatUser) {
    return { channel: "app", userId: turn.callerUserId };
  }
  if (turn.surface === "whatsapp" && turn.waNotify && turn.callerCampaignerId) {
    return {
      channel: "whatsapp",
      userId: turn.callerUserId,
      phone: turn.callerPhone ?? null,
      isGroup: turn.waNotify.is_group,
    };
  }
  return null;
}

/** Whether this caller may send to this route. */
export function mayRouteToProject(
  route: ProjectRoute,
  caller: ProjectCaller,
): boolean {
  if (!caller.userId || caller.userId !== route.owner_user_id) {
    return false;
  }
  if (caller.channel === "app") {
    return true;
  }
  return !caller.isGroup && phoneListed(caller.phone, route.allowed_phones);
}

/** Whether the phone is one of the listed ones, compared in full international form. */
function phoneListed(
  phone: string | null,
  listed: ReadonlyArray<string>,
): boolean {
  const sender = normalizeNotifyPhone(phone);
  if (!sender || sender.length < 9) {
    return false;
  }
  return listed.some((entry) => normalizeNotifyPhone(entry) === sender);
}
