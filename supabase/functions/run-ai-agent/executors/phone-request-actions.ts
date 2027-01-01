/** What a phone is asked to do: the app's own tool, its arguments, and what the phone must support. */
export type PhoneAction = {
  tool: string;
  arguments: Record<string, string>;
  needs: string;
};

export const MEDIA_ACTIONS = [
  "play",
  "pause",
  "next",
  "previous",
  "volume_up",
  "volume_down",
];
export const TIDY_KINDS = [
  "contacts",
  "photos",
  "videos",
  "files",
  "call_recordings",
];
const MAX_APP_NAME = 80;

/**
 * The actions that may be asked of a phone from outside the app, each in the arguments its tool
 * takes there (PhoneActions.kt). Each ends on the person's own screen and deletes, sends and dials
 * nothing by itself; a tool that could isn't listed, and the phone keeps its own list too.
 */
const ACTIONS: Record<
  string,
  (args: Record<string, unknown>) => PhoneAction | { error: string }
> = {
  open_app: ({ app_name }) => {
    const name =
      typeof app_name === "string"
        ? app_name.trim().slice(0, MAX_APP_NAME)
        : "";
    return name
      ? plain("open_app", { app_name: name })
      : { error: "חסר app_name: איזו אפליקציה לפתוח." };
  },
  media_control: ({ media_action }) => {
    const action = MEDIA_ACTIONS.find((known) => known === media_action);
    return action
      ? plain("media_control", { action })
      : { error: `חסר media_action: ${MEDIA_ACTIONS.join(", ")}.` };
  },
  turn_on_gps: () => plain("turn_on_gps", {}),
  tidy_phone: ({ tidy }) => {
    const what = TIDY_KINDS.find((known) => known === tidy);
    return what
      ? { tool: "tidy_phone", arguments: { what }, needs: `tidy_phone:${what}` }
      : { error: `חסר tidy: ${TIDY_KINDS.join(", ")}.` };
  },
};

export const REMOTE_PHONE_TOOLS = Object.keys(ACTIONS);

/** The action the model asked for, or what is missing in it. */
export function readPhoneAction(
  args: Record<string, unknown>,
): PhoneAction | { error: string } {
  const name = REMOTE_PHONE_TOOLS.find((known) => known === args.action);
  return name
    ? ACTIONS[name](args)
    : { error: `אין פעולה כזאת. אפשר: ${REMOTE_PHONE_TOOLS.join(", ")}.` };
}

function plain(tool: string, args: Record<string, string>): PhoneAction {
  return { tool, arguments: args, needs: tool };
}
