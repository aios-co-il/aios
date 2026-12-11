import { DRAWERS, UI_ACTIONS, type UiAction } from "./options.ts";
import { loadScenes, sceneAt } from "./scenes-db.ts";
import { isVideo, pick, text, type StudioCall } from "./values.ts";

/** studio_ui_action: asks the open studio to run one of its own buttons. */
export async function studioUiAction({
  supabase,
  tenantId,
  itemId,
  payload,
  args,
}: StudioCall) {
  const action = pick(UI_ACTIONS, args.action) as UiAction | undefined;
  if (!action) {
    return { error: "action לא תקין" };
  }
  const videoOnly: Array<UiAction> = [
    "produce_video",
    "regenerate_frame",
    "animate_scene",
    "focus_scene",
  ];
  const staticOnly: Array<UiAction> = [
    "generate_variations",
    "single_variation",
    "revise_variation",
    "focus_variation",
  ];
  if (videoOnly.includes(action) && !isVideo(payload)) {
    return { error: "הפעולה הזו היא לסרטון, והפרויקט סטטי" };
  }
  if (staticOnly.includes(action) && isVideo(payload)) {
    return { error: "הפעולה הזו היא לפוסט סטטי, והפרויקט סרטון" };
  }

  const uiAction: Record<string, unknown> = { type: action, item_id: itemId };
  if (["regenerate_frame", "animate_scene", "focus_scene"].includes(action)) {
    const scenes = await loadScenes(supabase, tenantId, itemId);
    const scene = sceneAt(scenes, args.scene_number);
    if (!scene) {
      return { error: `אין סצנה ${args.scene_number}` };
    }
    uiAction.scene_id = scene.id;
  }
  if (["revise_variation", "focus_variation"].includes(action)) {
    const variations = Array.isArray(payload.variations)
      ? (payload.variations as Array<Record<string, unknown>>)
      : [];
    const id = text(args.variation_id, 80);
    if (!id || !variations.some((variation) => variation.id === id)) {
      return { error: "variation_id לא נמצא בפרויקט" };
    }
    uiAction.variation_id = id;
  }
  const note = text(args.note, 1000);
  if (note) {
    uiAction.note = note;
  }
  if (typeof args.text_as_layers === "boolean") {
    uiAction.text_as_layers = args.text_as_layers;
  }
  if (typeof args.mixed_structure === "boolean") {
    uiAction.mixed_structure = args.mixed_structure;
  }
  const drawer = pick(DRAWERS, args.drawer);
  if (action === "open_drawer") {
    if (!drawer) {
      return { error: "drawer לא תקין" };
    }
    uiAction.drawer = drawer;
  }
  const paid = [
    "produce_video",
    "generate_variations",
    "single_variation",
    "revise_variation",
    "regenerate_frame",
    "animate_scene",
  ].includes(action);
  return {
    sent_to_studio: true,
    ui_action: uiAction,
    message: paid
      ? "נפתח על המסך חלון עם העלות לאישור. הפעולה תרוץ רק אחרי שהמשתמש יאשר שם."
      : "בוצע בסטודיו.",
  };
}
