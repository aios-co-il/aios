/* eslint-disable @typescript-eslint/no-explicit-any -- client rows come untyped from several lists */
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useClientAdLinks } from "@/hooks/useClientAdLinks";
import {
  type ClientFormValues,
  clientFormDefaults,
  clientFormSchema,
} from "./schema";

/** The client form, with the saved ad-account links loaded into it. */
export function useClientForm(client: any) {
  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
    defaultValues: clientFormDefaults(client),
  });
  // Reading dirtyFields here subscribes the form to it, so the link fields'
  // edited state is current where the loader and the save check it.
  const { dirtyFields } = form.formState;
  const savedAdLinks = useClientAdLinks(client?.id);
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
