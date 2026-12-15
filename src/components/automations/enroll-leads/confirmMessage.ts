/**
 * The confirm warning: how many leads get the first messages now, and how many
 * of them already went through the flow and will get them again.
 */
export function confirmMessage(
  selected: ReadonlySet<string>,
  reachedLeadIds: ReadonlySet<string>,
): string {
  const again = [...selected].filter((id) => reachedLeadIds.has(id)).length;
  const repeat = again
    ? ` ${again} מהם כבר עברו את הפלואו ויקבלו את ההודעות שוב.`
    : "";
  return `ההודעות הראשונות של הפלואו יישלחו עכשיו ל־${selected.size} לידים.${repeat} להמשיך?`;
}
