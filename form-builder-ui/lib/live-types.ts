export type LiveScreenType =
  | "content"
  | "single_select"
  | "multi_select"
  | "autocomplete"
  | "composite"
  | "text"
  | "number"
  | "date"
  | "consent"
  | "interstitial"
  | "review"
  | "terminal"
  | "auth_gate"
  | "payment_gate"
  | string;

export interface LiveOption {
  value: string;
  label: string;
  auto_select?: boolean;
  auto_select_if?: string;
  risk_level?: string;
}

export interface LiveValidation {
  pattern?: string;
  error?: string;
  min?: number;
  max?: number;
  min_age?: number;
  max_age?: number;
  less_than_field?: {
    field: string;
    error?: string;
  };
  greater_than_field?: {
    field: string;
    error?: string;
  };
  matches?: string;
}

export interface LiveConditionalOptions {
  based_on?: string;
  options_map?: Record<string, LiveOption[]>;
}

export interface LiveConditionalDisplay {
  show_if?: string;
}

export interface LiveLink {
  label: string;
  url: string;
}

export interface LiveField {
  id: string;
  type: string;
  label?: string;
  placeholder?: string;
  required?: boolean;
  help_text?: string;
  options?: LiveOption[];
  fields?: Array<LiveField | LiveField[]>;
  validation?: LiveValidation;
  conditional_options?: LiveConditionalOptions;
  conditional_display?: LiveConditionalDisplay;
  other_text_id?: string;
  other_text_placeholder?: string;
  auto_advance?: boolean;
  auto_select?: boolean;
  conditional_warnings?: Array<{
    show_if_value: string;
    title?: string;
    message: string;
    type?: "error" | "warning" | "info" | string;
  }>;
  links?: LiveLink[];
  min?: number;
  max?: number;
  suffix?: string;
  multiline?: boolean;
  rows?: number;
  mask?: string;
}

export interface LiveCta {
  label: string;
  url?: string;
  open_in_new_tab?: boolean;
}

export interface LiveScreen {
  id: string;
  type: LiveScreenType;
  title?: string;
  headline?: string;
  body?: string;
  help_text?: string;
  label?: string;
  placeholder?: string;
  phase?: string;
  next?: string;
  required?: boolean;
  field_id?: string;
  auto_advance?: boolean;
  options?: LiveOption[];
  fields?: Array<LiveField | LiveField[]>;
  items?: Array<LiveField | { id: string; label: string; required?: boolean; links?: LiveLink[] }>;
  consent_items?: Array<{ id: string; label: string; required?: boolean; links?: LiveLink[] }>;
  cta_primary?: LiveCta;
  status?: "success" | "warning" | "info" | string;
  variant?: string;
  requires_auth?: boolean;
  requires_payment?: boolean;
  blocking_gate?: "auth" | "payment" | null;
  other_text_id?: string;
  other_text_placeholder?: string;
  conditional_warnings?: Array<{
    show_if_value: string;
    title?: string;
    message: string;
    type?: "error" | "warning" | "info" | string;
  }>;
  validation?: LiveValidation;
  min?: number;
  max?: number;
  suffix?: string;
  multiline?: boolean;
  rows?: number;
}

export interface LiveFormSchema {
  screens: LiveScreen[];
  meta?: Record<string, unknown>;
  settings?: Record<string, unknown>;
}

export interface LiveFormDefinition {
  id: string;
  slug: string;
  name: string;
  description?: string;
  version?: number;
  schema: LiveFormSchema;
  settings?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  first_screen_id?: string;
}

export interface LiveSessionState {
  id: string;
  status: "initialized" | "in_progress" | "blocked" | "completed" | "submitted" | string;
  patient_id?: string | null;
  current_screen_id?: string | null;
  last_screen_id?: string | null;
  completed_at?: string | null;
  submitted_at?: string | null;
  expires_at?: string | null;
  flags?: string[];
  warnings?: Array<{
    field?: string;
    type?: string;
    title?: string;
    message?: string;
  }>;
  gate_state?: Record<string, unknown>;
}

export interface LiveFlowState {
  blocking_gate: "auth" | "payment" | null;
  requires_auth: boolean;
  requires_payment: boolean;
  completed: boolean;
}

export interface LiveCatalogMedication {
  id: string;
  name: string;
  slug: string;
}

export interface LiveCatalogPackageItem {
  id: string;
  title: string;
  item_type: string;
  is_primary?: boolean;
  quantity?: number;
  unit_price_cents?: number;
  medication?: LiveCatalogMedication | null;
}

export interface LiveCatalogPackage {
  id: string;
  name: string;
  service_type?: string;
  base_price_cents?: number;
  starter_package?: boolean;
  available_in_state?: boolean;
  pharmacy?: {
    id: string;
    name: string;
  } | null;
  items: LiveCatalogPackageItem[];
}

export interface LiveCatalogUpsellItem {
  id: string;
  package_id?: string;
  medication_id?: string;
  item_type?: string;
  title: string;
  sku?: string;
  quantity?: number;
  unit_price_cents?: number;
  medication?: LiveCatalogMedication | null;
}

export interface LiveCatalogPayload {
  assignments?: {
    package_ids?: string[];
    medication_ids?: string[];
    upsell_item_ids?: string[];
  };
  packages: LiveCatalogPackage[];
  medications: LiveCatalogMedication[];
  upsell_items: LiveCatalogUpsellItem[];
}

export interface LiveSessionPayload {
  form: {
    id: string;
    slug: string;
    name: string;
    version?: number;
  };
  session: LiveSessionState;
  flow: LiveFlowState;
  current_screen: LiveScreen | null;
  catalog?: LiveCatalogPayload;
  calculations: Record<string, unknown>;
  answers: Record<string, unknown>;
  session_token?: string;
  auth?: {
    token_type?: string;
    token?: string;
    patient?: {
      id?: string;
      name?: string;
      first_name?: string;
      last_name?: string;
      full_name?: string;
      avatar_url?: string;
      profile_picture_url?: string;
      email?: string;
      phone?: string;
      status?: string;
    };
  };
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta: Record<string, unknown>;
  errors: Array<{
    message: string;
    code?: string;
    details?: unknown;
  }>;
}
