import { vi } from "vitest";

interface HandleProps {
  type: string;
  position: string;
  id?: string;
  style?: Record<string, unknown>;
}

vi.mock("@xyflow/react", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  function Handle({ type, position, id, style }: HandleProps) {
    return (
      <div
        data-handle={type}
        data-position={position}
        data-handle-id={id}
        data-style={JSON.stringify(style)}
      />
    );
  }
  return { ...actual, Handle };
});
