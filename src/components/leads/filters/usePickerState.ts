import { useState } from "react";

export interface PickerState {
  search: string;
  setSearch: (search: string) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
}

/** Search text and popover state of one multi-select filter. */
export function usePickerState(): PickerState {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  return { search, setSearch, open, setOpen };
}
