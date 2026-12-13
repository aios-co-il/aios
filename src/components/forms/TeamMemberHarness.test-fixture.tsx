/* eslint-disable @typescript-eslint/no-explicit-any -- loose seeded cases */
import { useForm } from "react-hook-form";
import { Form, FormField } from "@/components/ui/form";
import { AddTaskTeamMemberSelector } from "./AddTaskTeamMemberSelector";

/** The selector inside a form, as AddTaskForm renders it. */
export function TeamMemberHarness({
  c,
  onSubmit,
}: {
  c: any;
  onSubmit: (values: unknown) => void;
}) {
  const form = useForm({ defaultValues: c.defaults });
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <FormField
          control={form.control}
          name="campaigner_id"
          render={({ field }) => (
            <AddTaskTeamMemberSelector
              field={field}
              form={form as any}
              visibleCampaigners={c.campaigners}
              salesPeople={c.sales}
              disabled={c.disabled}
              campaignerLabel="קמפיינרים"
              salesPersonLabel="מכירות"
            />
          )}
        />
        <button type="submit">בדוק שיוך</button>
      </form>
    </Form>
  );
}
