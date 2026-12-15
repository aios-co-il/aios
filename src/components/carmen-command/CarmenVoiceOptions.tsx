import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import { carmenVoiceGroups, defaultVoiceLabel } from "./carmenVoices";

/** The voice picker's options: the assistant's default, then voices under one heading per provider. */
export function CarmenVoiceOptions() {
  const { name } = useCarmenIdentity();
  return (
    <>
      <option value="">{defaultVoiceLabel(name)}</option>
      {carmenVoiceGroups().map((group) => (
        <optgroup key={group.provider} label={group.label}>
          {group.voices.map((voice) => (
            <option key={voice.id} value={voice.id}>
              {voice.label}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}
