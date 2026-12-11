import { useEffect } from "react";

/** Delete or Backspace removes the selected layer while editing, unless the user is typing. */
export function useDeleteKey(
  isEditing: boolean,
  selectedLayerId: string | null,
  removeLayer: (layerId: string) => void,
) {
  useEffect(() => {
    if (!isEditing) {
      return;
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Delete" && event.key !== "Backspace") {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (selectedLayerId) {
        event.preventDefault();
        removeLayer(selectedLayerId);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isEditing, selectedLayerId, removeLayer]);
}
