/** Drag-and-drop of files onto a box: highlights while dragging over, uploads on drop. */
import { useState } from "react";

/** The drag state and the three handlers a drop box spreads. */
export function useDropTarget(upload: (files: FileList | null) => void) {
  const [dragOver, setDragOver] = useState(false);
  const dropHandlers = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(true);
    },
    onDragLeave: () => setDragOver(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      upload(e.dataTransfer.files);
    },
  };
  return { dragOver, dropHandlers };
}
