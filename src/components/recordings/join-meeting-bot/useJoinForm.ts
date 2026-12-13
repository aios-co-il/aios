import { useEffect, useState } from "react";
import {
  defaultAgencyId,
  type AgencyOption,
  type MeetingTargetType,
} from "./joinTypes";

/** The meeting link, topic and summary target; an agency meeting starts on the default agency. */
export function useJoinForm(
  agencies: Array<AgencyOption>,
  defaultClientId?: string,
) {
  const [meetingUrl, setMeetingUrl] = useState("");
  const [meetingTopic, setMeetingTopic] = useState("");
  const [targetType, setTargetType] = useState<MeetingTargetType>(
    defaultClientId ? "client" : "agency",
  );
  const [targetId, setTargetId] = useState(defaultClientId || "");

  useEffect(() => {
    if (targetType === "agency" && !targetId && agencies.length > 0) {
      setTargetId(defaultAgencyId(agencies));
    }
  }, [agencies, targetId, targetType]);

  return {
    meetingUrl,
    setMeetingUrl,
    meetingTopic,
    setMeetingTopic,
    targetType,
    targetId,
    setTargetId,
    /** Picks a target type; an agency meeting starts on the default agency, others on none. */
    pickTargetType: (value: MeetingTargetType) => {
      setTargetType(value);
      setTargetId(value === "agency" ? defaultAgencyId(agencies) : "");
    },
    reset: () => {
      setMeetingUrl("");
      setMeetingTopic("");
      setTargetType(defaultClientId ? "client" : "agency");
      setTargetId(defaultClientId || "");
    },
  };
}

export type JoinForm = ReturnType<typeof useJoinForm>;
