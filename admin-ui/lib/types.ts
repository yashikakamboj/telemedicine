export type FormStatus = "draft" | "active" | "archived";

export interface SelectOption {
  value: string;
  label: string;
  auto_select?: boolean;
  auto_select_if?: string;
}

export interface FormField {
  id: string;
  type: string;
  label?: string;
  placeholder?: string;
  required?: boolean;
  options?: SelectOption[];
}

export interface NextLogicRule {
  if?: string;
  go_to?: string;
  else?: string;
}

export interface FormScreen {
  id: string;
  type: string;
  title?: string;
  headline?: string;
  body?: string;
  next?: string;
  next_logic?: NextLogicRule[];
  phase?: string;
  required?: boolean;
  options?: SelectOption[];
  fields?: FormField[];
  requires_auth?: boolean;
  requires_payment?: boolean;
}

export interface FormSchema {
  meta?: Record<string, unknown>;
  settings?: Record<string, unknown>;
  screens: FormScreen[];
  eligibility_rules?: Array<Record<string, unknown>>;
}

export interface FormRecord {
  id?: string;
  slug: string;
  name: string;
  description?: string;
  status: FormStatus;
  service_type_id?: string;
  service_type?: {
    id: string;
    name: string;
    slug: string;
  };
  version?: number;
  schema: FormSchema;
  settings?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  published_at?: string | null;
  updated_at?: string;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta: Record<string, unknown>;
  errors: Array<{ message: string; code?: string; details?: unknown }>;
}
