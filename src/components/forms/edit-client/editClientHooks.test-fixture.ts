/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { createElement, useState } from "react";
import { StubView } from "./editClientStubs.test-fixture";
export { FakePicker } from "./editClientStubs.test-fixture";
import { ec, rec } from "./editClientDb.test-fixture";

const SLOTS = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"];

/** A stateful stand-in for useMeetingScheduler that records what it gets. */
export function useFakeMeetingScheduler(tenantId?: string) {
  const [meetingDate, setDate] = useState<Date | undefined>();
  const [meetingTime, setMeetingTime] = useState("");
  const [meetingEndTime, setMeetingEndTime] = useState("");
  const [meetingSubject, setMeetingSubject] = useState("");
  const [meetingLocation, setMeetingLocation] = useState("");
  const [personalMessage, setPersonalMessage] = useState("");
  const busy: Array<string> = ec.c.busy;
  return {
    tenantId,
    meetingDate,
    handleDateSelect: (d?: Date) => {
      rec("meeting.date", d ? d.toISOString() : null);
      setDate(d);
    },
    meetingTime,
    setMeetingTime,
    meetingEndTime,
    setMeetingEndTime,
    meetingSubject,
    setMeetingSubject,
    meetingLocation,
    setMeetingLocation,
    personalMessage,
    setPersonalMessage,
    isLoadingCalendar: ec.c.calendarLoading,
    isSchedulingMeeting: ec.c.scheduling,
    getAvailableTimeSlots: () =>
      SLOTS.map((time) => ({ time, available: !busy.includes(time) })),
    getAvailableEndTimeSlots: () =>
      !meetingDate || !meetingTime
        ? []
        : SLOTS.filter((t) => t > meetingTime).map((time) => ({
            time,
            available: !busy.includes(time),
          })),
    scheduleMeeting: async (p: any) => {
      rec("meeting.schedule", {
        ...p,
        onSuccess: typeof p.onSuccess,
        meetingSubject,
        meetingLocation,
        personalMessage,
      });
      p.onSuccess?.();
    },
  };
}

/** The useFolderLinksAndAttachments stand-in. */
export function fakeFiles() {
  return {
    folderLinks: ec.c.folderLinks,
    setFolderLinks: (v: unknown) => rec("setFolderLinks", v),
    attachments: ec.c.attachments,
    setAttachments: (v: unknown) => rec("setAttachments", v),
    filesCount: ec.c.filesCount,
  };
}

/** The useClientCampaigners stand-in. */
export function fakeCampaigners(clientId: string) {
  return {
    data: ec.c.campaigners,
    refetch: () => rec("refetchAssigned", clientId),
  };
}

/** The useUserPermissions stand-in. */
export function fakePermissions() {
  return {
    canViewFinance: () => ec.c.canView,
    canEditFinance: () => ec.c.canEdit,
  };
}

/** A child component stand-in that shows the props it was given. */
export function stub(name: string) {
  return function Stub(props: any) {
    return createElement(StubView, { name, props });
  };
}
