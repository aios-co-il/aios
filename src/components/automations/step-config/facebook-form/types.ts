import type { FacebookFormField } from "../../facebookFormTypes";

/** The connection, page and form the user picked. */
export interface FacebookFormSelection {
  integrationId: string;
  pageId: string;
  pageName: string;
  formId: string;
  formName: string;
  formFields: Array<FacebookFormField>;
}

/** The trigger settings the picker starts from. */
export interface FacebookFormSettings {
  facebook_integration_id?: string;
  facebook_page_id?: string;
  facebook_form_id?: string;
}
