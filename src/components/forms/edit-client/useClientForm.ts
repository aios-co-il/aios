/* eslint-disable @typescript-eslint/no-explicit-any -- client rows come untyped from several lists */
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { useClientAdLinks } from "@/hooks/useClientAdLinks";
import {
  type ClientFormValues,
  buildClientFormSchema,
  clientFormDefaults,
} from "./schema";

/** The client form, with the saved ad-account links loaded into it. */
export function useClientForm(client: any) {
  const dirtyFieldsRef = useRef<
    Partial<Record<keyof ClientFormValues, unknown>>
  >({});
  const form = useForm<ClientFormValues>({
    resolver: (values, context, options) => {
      const validateTimelineDates = Boolean(
        dirtyFieldsRef.current.start_date || dirtyFieldsRef.current.end_date,
      );
      return zodResolver(
        buildClientFormSchema({
          validateTimelineRange: validateTimelineDates,
          validateTimelineFormat: validateTimelineDates,
        }),
      )(values, context, options);
    },
    defaultValues: clientFormDefaults(client),
  });
  // Reading dirtyFields here subscribes the form to it, so the link fields'
  // edited state is current where the loader and the save check it.
  const { dirtyFields } = form.formState;
  dirtyFieldsRef.current = dirtyFields;
  const savedAdLinks = useClientAdLinks(client?.id);
  const clientId = client?.id as string | undefined;
  const clientStartDate = client?.start_date as string | null | undefined;
  const clientEndDate = client?.end_date as string | null | undefined;
  useEffect(() => {
    for (const [field, value] of [
      ["start_date", clientStartDate],
      ["end_date", clientEndDate],
    ] as const) {
      if (!form.getFieldState(field).isDirty) {
        form.resetField(field, {
          defaultValue: value || "",
        });
      }
    }
  }, [form, clientId, clientStartDate, clientEndDate]);

  useEffect(() => {
    if (!savedAdLinks.loaded) {
      return;
    }
    // A field the user is editing keeps its unsaved value.
    for (const field of ["google_ads_url", "meta_ads_url"] as const) {
      if (!form.getFieldState(field).isDirty) {
        form.resetField(field, {
          defaultValue: savedAdLinks.links?.[field] ?? "",
        });
      }
    }
  }, [form, savedAdLinks.loaded, savedAdLinks.links]);
  return { form, dirtyFields };
}
