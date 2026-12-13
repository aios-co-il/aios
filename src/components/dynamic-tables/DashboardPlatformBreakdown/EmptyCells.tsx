import { TableCell } from "@/components/ui/table";

/** Dashes for the columns a row's goal is not measured on. */
export function EmptyCells({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <TableCell key={index}>-</TableCell>
      ))}
    </>
  );
}
