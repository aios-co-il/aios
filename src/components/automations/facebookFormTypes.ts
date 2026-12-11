export interface FacebookPage {
  id: string;
  name: string;
  access_token?: string;
}

export interface FacebookFormField {
  key: string;
  label: string;
  type?: string;
}

export interface FacebookForm {
  id: string;
  name: string;
  status: string;
  fields?: Array<FacebookFormField>;
}
