import type { InputMode, ManualLeadInput } from "./types";

interface CanRunTestInput {
  isWhatsAppTrigger: boolean;
  hasMessage: boolean;
  inputMode: InputMode;
  manualData: ManualLeadInput;
  selectedCount: number;
}

/** Manual data needs a contact name, phone or company name to run. */
export function canRunManualTest(manualData: ManualLeadInput): boolean {
  return !!(
    manualData.contact_name ||
    manualData.phone ||
    manualData.company_name
  );
}

/** Whether the run button is enabled for the current trigger and tab. */
export function canRunTest(input: CanRunTestInput): boolean {
  if (input.isWhatsAppTrigger) {
    return input.hasMessage;
  }
  return input.inputMode === "manual"
    ? canRunManualTest(input.manualData)
    : input.selectedCount > 0;
}
