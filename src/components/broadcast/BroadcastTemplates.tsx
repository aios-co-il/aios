import { useState } from "react";
import {
  useMessageTemplates,
  type MessageTemplate,
  type TemplateChannel,
} from "@/hooks/useMessageTemplates";
import { TemplateCard } from "@/components/broadcast/TemplateCard";
import { TemplateEditorDialog } from "@/components/broadcast/TemplateEditorDialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Loader2, Mail, MessageSquare } from "lucide-react";

export { TemplateFieldPicker } from "@/components/broadcast/TemplateFieldPicker";

/** Each tab: the channel it lists, its tab label and its create button. */
const CHANNEL_TABS: Array<{
  channel: TemplateChannel;
  label: string;
  createLabel: string;
  Icon: typeof Mail;
}> = [
  { channel: "email", label: "מייל", createLabel: "טמפלייט מייל", Icon: Mail },
  {
    channel: "whatsapp",
    label: "וואטסאפ",
    createLabel: "טמפלייט וואטסאפ",
    Icon: MessageSquare,
  },
];

/** Saved message templates, one tab per channel. */
export function BroadcastTemplates() {
  const { list, archive, duplicate } = useMessageTemplates();
  const [editing, setEditing] = useState<
    MessageTemplate | { channel: TemplateChannel } | null
  >(null);
  const templates = list.data || [];

  return (
    <div className="space-y-4" dir="rtl">
      <Tabs defaultValue="email" dir="rtl">
        <TabsList>
          {CHANNEL_TABS.map(({ channel, label, Icon }) => (
            <TabsTrigger key={channel} value={channel}>
              <Icon className="ml-1 h-4 w-4" /> {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {CHANNEL_TABS.map(({ channel, createLabel, Icon }) => {
          const channelTemplates = templates.filter(
            (t) => t.channel === channel,
          );
          return (
            <TabsContent key={channel} value={channel} className="space-y-4">
              <Button onClick={() => setEditing({ channel })}>
                <Icon className="ml-1 h-4 w-4" /> {createLabel}
              </Button>
              {list.isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : channelTemplates.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground">
                  <FileText className="mx-auto mb-2 h-8 w-8 opacity-50" />
                  אין טמפלייטים עדיין. טמפלייט נשמר פעם אחת ונשלח לרשימות או
                  מאוטומציות.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {channelTemplates.map((t) => (
                    <TemplateCard
                      key={t.id}
                      template={t}
                      onEdit={setEditing}
                      onDuplicate={(template) => duplicate.mutate(template)}
                      onArchive={(id) => archive.mutate(id)}
                    />
                  ))}
                </div>
              )}
            </TabsContent>
          );
        })}
      </Tabs>

      {editing && (
        <TemplateEditorDialog
          template={"id" in editing ? editing : null}
          channel={editing.channel}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
