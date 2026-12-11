import { useEffect, useMemo, useState } from "react";
import { hasInvalidVariableSyntax, variableIndexes } from "./templateRules";
import type { TemplateForm } from "./templateTypes";

const EMPTY_FORM: TemplateForm = {
  name: "",
  category: "UTILITY",
  language: "he",
  headerType: "NONE",
  headerText: "",
  headerExample: "",
  body: "",
  footer: "",
  withOptInButton: false,
};

/** The create dialog's fields, examples and whether Meta would accept them. */
export function useTemplateForm() {
  const [form, setForm] = useState<TemplateForm>(EMPTY_FORM);
  const [headerFile, setHeaderFile] = useState<File | null>(null);
  const [examples, setExamples] = useState<Array<string>>([]);

  const formHeaderVariables = useMemo(
    () => variableIndexes(form.headerText),
    [form.headerText],
  );
  const formVariables = useMemo(() => variableIndexes(form.body), [form.body]);
  const formVariableKey = formVariables.join(",");

  useEffect(() => {
    setExamples(formVariables.map(() => ""));
  }, [formVariableKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Clears every field after a successful create. */
  function reset() {
    setForm({ ...EMPTY_FORM });
    setHeaderFile(null);
    setExamples([]);
  }

  return {
    form,
    setForm,
    headerFile,
    setHeaderFile,
    examples,
    setExamples,
    formHeaderVariables,
    formVariables,
    canCreate: canCreate(
      form,
      headerFile,
      examples,
      formVariables,
      formHeaderVariables,
    ),
    reset,
  };
}

/** The create dialog's state `useTemplateForm` returns. */
export type TemplateFormState = ReturnType<typeof useTemplateForm>;

/** Whether the fields make a template Meta would review. */
function canCreate(
  form: TemplateForm,
  headerFile: File | null,
  examples: Array<string>,
  formVariables: Array<number>,
  formHeaderVariables: Array<number>,
) {
  const headerMediaReady =
    form.headerType === "NONE" ||
    form.headerType === "TEXT" ||
    Boolean(headerFile);
  const headerTextReady =
    form.headerType !== "TEXT" ||
    (form.headerText.trim().length > 0 &&
      !hasInvalidVariableSyntax(form.headerText) &&
      formHeaderVariables.every((value, index) => value === index + 1) &&
      formHeaderVariables.length <= 1 &&
      (formHeaderVariables.length === 0 || Boolean(form.headerExample.trim())));
  return (
    /^[a-z0-9_]+$/.test(form.name) &&
    form.body.trim().length > 0 &&
    !hasInvalidVariableSyntax(form.body) &&
    !form.footer.includes("{{") &&
    !form.footer.includes("}}") &&
    formVariables.every((value, index) => value === index + 1) &&
    examples.length === formVariables.length &&
    examples.every(Boolean) &&
    headerMediaReady &&
    headerTextReady
  );
}
