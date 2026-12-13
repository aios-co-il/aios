export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  description?: string;
  colorId?: string;
  calendarId?: string;
}

export type EventSaveData = {
  summary: string;
  description: string;
  start: string;
  end: string;
};

export type TaskFromEventData = {
  title: string;
  notes: string;
  dueDate: string;
  dueTime: string;
  durationMinutes: number;
};

export interface CalendarEventEditDialogProps {
  event: CalendarEvent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (eventId: string, data: EventSaveData) => void;
  onDelete: (eventId: string) => void;
  onCreateTask?: (data: TaskFromEventData) => void;
  isLoading?: boolean;
}
