/** Stand-ins for dnd-kit's drop and drag hooks, answering from the seeded drag state. */
import { dnd, out } from "./dayWorld.test-fixture";

/** Stands in for dnd-kit's useDroppable. */
export function useDroppable({ id }: { id: string }) {
  return { setNodeRef: () => undefined, isOver: dnd.over.has(id) };
}

/** Stands in for dnd-kit's useDraggable. */
export function useDraggable({ id, data }: { id: string; data: unknown }) {
  return {
    attributes: { "data-drag": id, "data-drag-data": JSON.stringify(data) },
    listeners: { onPointerDown: () => out.log.push(`pointer ${id}`) },
    setNodeRef: () => undefined,
    transform: dnd.transforms[id] ?? null,
    isDragging: dnd.dragging.has(id),
  };
}
