import type {
  FacebookFormField,
  ManualLeadInput,
  TestTriggerConfig,
} from "./types";

type FbFieldMap = Record<
  "fb_phone" | "fb_full_name" | "fb_email" | "fb_company_name",
  string
>;

/** Maps each generic fb_ field to the form's own field key, by field type. */
function facebookFieldMap(formFields: Array<FacebookFormField> | undefined) {
  const fieldMap: FbFieldMap = {
    fb_phone: "fb_phone",
    fb_full_name: "fb_full_name",
    fb_email: "fb_email",
    fb_company_name: "fb_company_name",
  };
  if (!formFields || !(formFields.length > 0)) {
    return fieldMap;
  }
  for (const field of formFields) {
    const fbKey = `fb_${field.label || field.key}`;
    const fieldType = (field.type || "").toUpperCase();
    if (fieldType === "PHONE" || fieldType.includes("PHONE")) {
      fieldMap.fb_phone = fbKey;
    } else if (fieldType === "FULL_NAME" || fieldType.includes("NAME")) {
      fieldMap.fb_full_name = fbKey;
    } else if (fieldType === "EMAIL" || fieldType.includes("EMAIL")) {
      fieldMap.fb_email = fbKey;
    } else if (fieldType === "COMPANY_NAME" || fieldType.includes("COMPANY")) {
      fieldMap.fb_company_name = fbKey;
    }
  }
  return fieldMap;
}

/** Adds fb_ fields (and their notes lines) so the input looks like a real FB lead. */
function addFacebookFields(
  testData: Record<string, unknown>,
  manual: ManualLeadInput,
  triggerConfig: TestTriggerConfig,
) {
  const fieldMap = facebookFieldMap(triggerConfig?.facebook_form_fields);
  if (manual.phone) {
    testData[fieldMap.fb_phone] = manual.phone;
  }
  if (manual.contact_name) {
    testData[fieldMap.fb_full_name] = manual.contact_name;
  }
  if (manual.email) {
    testData[fieldMap.fb_email] = manual.email;
  }
  if (manual.company_name) {
    testData[fieldMap.fb_company_name] = manual.company_name;
  }
  const fbEntries = [
    manual.contact_name && `${fieldMap.fb_full_name}: ${manual.contact_name}`,
    manual.phone && `${fieldMap.fb_phone}: ${manual.phone}`,
    manual.email && `${fieldMap.fb_email}: ${manual.email}`,
    manual.company_name &&
      `${fieldMap.fb_company_name}: ${manual.company_name}`,
  ].filter(Boolean);
  if (fbEntries.length > 0) {
    testData.notes =
      (testData.notes ? testData.notes + "\n" : "") + fbEntries.join("\n");
  }
}

/** The test data a manual run sends; Facebook/webhook triggers get fb_ fields. */
export function buildManualTestData(
  manual: ManualLeadInput,
  triggerConfig: TestTriggerConfig,
  isFacebookTrigger: boolean,
) {
  const testData: Record<string, unknown> = {
    test: true,
    manual: true,
    contact_name: manual.contact_name || manual.company_name,
    company_name: manual.company_name,
    phone: manual.phone,
    email: manual.email,
    source: manual.source || (isFacebookTrigger ? "facebook" : ""),
    notes: manual.notes || "",
    timestamp: new Date().toISOString(),
  };
  if (isFacebookTrigger) {
    addFacebookFields(testData, manual, triggerConfig);
  }
  return testData;
}
