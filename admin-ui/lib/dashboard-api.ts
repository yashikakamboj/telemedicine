export const DASHBOARD_TOKEN_STORAGE_KEY = "dashboard_token";

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta: Record<string, unknown>;
  errors: Array<{ message: string; code?: string; details?: unknown }>;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  token?: string;
}

export interface DashboardUser {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  active?: boolean;
  roles: string[];
  last_login_at?: string;
  created_at?: string;
}

export interface SummaryPayload {
  generated_at: string;
  kpis: {
    pending_form_requests: number;
    pending_follow_up_forms: number;
    pending_orders: number;
    open_tasks: number;
    submissions_today: number;
    paid_invoices_30d_cents: number;
  };
  queues: Record<string, Record<string, number>>;
  mine: {
    assigned_tasks: number;
    reviewed_form_requests: number;
  };
}

export interface AiRunSummary {
  status: string;
  prompt_name?: string;
  llm_model?: string;
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
  error_message?: string;
  created_at?: string;
  completed_at?: string;
}

export interface AiNoteSummary {
  note_type: string;
  content: string;
  prompt_name?: string;
  created_by_email?: string;
  created_at?: string;
}

export interface FormRequestRecord {
  id: string;
  patient_id: string;
  patient_email?: string;
  request_type: string;
  status: string;
  submitted_at?: string;
  reviewed_at?: string;
  created_at?: string;
}

export interface FormRequestDetail extends FormRequestRecord {
  form_data?: Record<string, unknown>;
  derived_data?: Record<string, unknown>;
  clinical_notes?: string;
  message_to_patient?: string;
  contraindications?: string;
  reviewed_by_user_email?: string;
  ai_runs?: AiRunSummary[];
  ai_notes?: AiNoteSummary[];
}

export interface FollowUpRecord {
  id: string;
  patient_id: string;
  patient_email?: string;
  status: string;
  submitted_at?: string;
  reviewed_at?: string;
  created_at?: string;
}

export interface FollowUpDetail extends FollowUpRecord {
  form_data?: Record<string, unknown>;
  derived_data?: Record<string, unknown>;
  clinical_notes?: string;
  message_to_patient?: string;
  reviewed_by_user_email?: string;
  ai_runs?: AiRunSummary[];
  ai_notes?: AiNoteSummary[];
}

export interface OrderRecord {
  id: string;
  patient_id: string;
  patient_name?: string;
  patient_email?: string;
  patient_phone?: string;
  pharmacy_id?: string;
  pharmacy_name?: string;
  status: string;
  fulfillment_status: string;
  total_cents: number;
  placed_at?: string;
  created_at?: string;
}

export interface OrderDetail extends OrderRecord {
  metadata?: Record<string, unknown>;
  order_items?: Array<{
    id?: string;
    package_id?: string;
    medication_id?: string;
    parent_order_item_id?: string;
    item_type: string;
    is_primary?: boolean;
    title_snapshot?: string;
    sku_snapshot?: string;
    quantity?: number;
    unit_price_cents?: number;
    discount_cents?: number;
    total_cents?: number;
    metadata?: Record<string, unknown>;
  }>;
  dispatches?: Array<{
    status: string;
    external_order_id?: string;
    attempt_count?: number;
    dispatched_at?: string;
    last_error?: string;
  }>;
}

export interface OrderUpsertPayload {
  patient_id?: string;
  form_request_id?: string;
  follow_up_form_id?: string;
  renewal_request_id?: string;
  subscription_id?: string;
  pharmacy_id?: string;
  status?: string;
  fulfillment_status?: string;
  currency?: string;
  discount_code?: string;
  state_code?: string;
  auto_dispatch?: boolean;
  subtotal_cents?: number;
  discount_cents?: number;
  tax_cents?: number;
  shipping_cents?: number;
  total_cents?: number;
  placed_at?: string;
  metadata?: Record<string, unknown>;
  items?: Array<{
    id?: string;
    package_id?: string;
    medication_id?: string;
    parent_order_item_id?: string;
    item_type?: "package" | "medication" | "addon" | string;
    is_primary?: boolean;
    sku_snapshot?: string;
    title_snapshot?: string;
    quantity?: number;
    unit_price_cents?: number;
    discount_cents?: number;
    total_cents?: number;
    metadata?: Record<string, unknown>;
  }>;
}

export interface InvoiceRecord {
  id: string;
  number: string;
  patient_id: string;
  patient_name?: string;
  patient_email?: string;
  patient_phone?: string;
  status: string;
  amount_due_cents: number;
  amount_paid_cents: number;
  refunded_cents?: number;
  currency?: string;
  due_at?: string;
  created_at?: string;
}

export interface InvoiceDetail extends InvoiceRecord {
  form_request_id?: string;
  order_id?: string;
  subscription_id?: string;
  paid_at?: string;
  canceled_at?: string;
  fulfilled_at?: string;
  external_processor_id?: string;
  billing_snapshot?: Record<string, unknown>;
  processor_payload?: Record<string, unknown>;
}

export interface TaskRecord {
  id: string;
  title: string;
  body?: string;
  status: string;
  priority: string;
  assigned_to_user_id?: string;
  assigned_to_name?: string;
  due_at?: string;
  created_at?: string;
}

export interface PatientRecord {
  id: string;
  email: string;
  phone?: string;
  status: string;
  first_name?: string;
  last_name?: string;
  date_of_birth?: string;
  created_at?: string;
}

export interface PatientDetail extends PatientRecord {
  date_of_birth?: string;
  profile_data?: Record<string, unknown>;
  preferences?: Record<string, unknown>;
  addresses?: Array<{
    id?: string;
    address_type?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state_code?: string;
    postal_code?: string;
    country_code?: string;
    is_primary?: boolean;
    active?: boolean;
  }>;
  tags?: string[];
  subscriptions?: Array<{
    status: string;
    next_billing_at?: string;
  }>;
  weight_entries?: Array<{
    id: string;
    logged_on: string;
    weight_lbs: number;
    source?: string;
    notes?: string;
    created_at?: string;
  }>;
}

export interface CatalogPayload {
  packages: Array<{
    id: string;
    name: string;
    service_type?: string;
    base_price_cents?: number;
    pharmacy_id?: string;
    pharmacy?: string;
    pharmacy_thumbnail_url?: string;
    items: Array<{
      id: string;
      item_type: string;
      title: string;
      medication_id?: string;
      medication_name?: string;
      medication_thumbnail_url?: string;
      unit_price_cents?: number;
    }>;
  }>;
  medications: Array<{ id: string; name: string; slug: string; thumbnail_url?: string }>;
  pharmacies: Array<{ id: string; name: string; fulfillment_mode?: string; thumbnail_url?: string; medication_ids?: string[]; states?: string[] }>;
}

export interface PackageDetail {
  id: string;
  name: string;
  service_type?: string;
  base_price_cents?: number;
  starter_package?: boolean;
  active?: boolean;
  pharmacy_id?: string;
  pharmacy_name?: string;
  pharmacy?: {
    id: string;
    name: string;
    thumbnail_url?: string;
    fulfillment_mode?: string;
  };
  items: Array<{
    id?: string;
    item_type: string;
    title: string;
    sku?: string;
    quantity?: number;
    is_primary?: boolean;
    position?: number;
    medication_id?: string;
    unit_price_cents?: number;
    metadata?: Record<string, unknown>;
    medication?: {
      id: string;
      name: string;
      slug?: string;
      thumbnail_url?: string;
    };
  }>;
}

export interface AiPromptRecord {
  id: string;
  name: string;
  target_type: string;
  version: number;
  active: boolean;
  updated_at?: string;
  binding_count?: number;
}

export interface AiPromptDetail extends AiPromptRecord {
  prompt_template?: string;
  metadata?: Record<string, unknown>;
  bindings?: Array<{
    id?: string;
    target_type?: string;
    output_key?: string;
    priority?: number;
    active?: boolean;
    form_template_ids?: string[];
    output_schema?: Record<string, unknown>;
  }>;
  run_stats?: {
    total_runs?: number;
    completed_runs?: number;
    failed_runs?: number;
  };
  recent_runs?: AiRunSummary[];
}

export interface AiPromptKeyCatalog {
  target_types: string[];
}

export interface BuilderFormSummary {
  id: string;
  slug: string;
  name: string;
  description?: string;
  status: string;
  version?: number;
  service_type_id?: string;
  service_type?: {
    id: string;
    name: string;
    slug: string;
  };
  updated_at?: string;
}

export interface EmailLogRecord {
  id: string;
  status: string;
  template_key?: string;
  patient_email?: string;
  order_number?: string;
  invoice_number?: string;
  provider_message_id?: string;
  sent_at?: string;
  created_at?: string;
  payload?: Record<string, unknown>;
}

export interface SmsLogRecord {
  id: string;
  status: string;
  template_key?: string;
  patient_email?: string;
  order_number?: string;
  invoice_number?: string;
  provider_message_id?: string;
  sent_at?: string;
  created_at?: string;
  payload?: Record<string, unknown>;
}

export interface ApiLogRecord {
  id: string;
  kind: string;
  provider?: string;
  endpoint?: string;
  status_code?: number;
  latency_ms?: number;
  request_id?: string;
  created_at?: string;
  idempotency_key?: string;
  request_payload?: Record<string, unknown>;
  response_payload?: Record<string, unknown>;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Unexpected error";
}

function normalizeServerError(raw: string, status: number): string {
  const text = raw.toString();
  const lower = text.toLowerCase();

  const isHtml = lower.includes("<!doctype html") || lower.includes("<html");
  if (isHtml) {
    if (status >= 500) return "Server error while loading dashboard data. Please try again.";
    if (status === 404) return "Requested dashboard endpoint was not found.";
    return "Could not process this request right now. Please try again.";
  }

  const cleaned = text.trim();
  if (!cleaned) return `Request failed (${status})`;
  if (cleaned.length > 260) return `Request failed (${status}).`;
  return cleaned;
}

function qs(params: Record<string, string | number | undefined | null>): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    query.set(key, String(value));
  });
  const out = query.toString();
  return out ? `?${out}` : "";
}

async function requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`/api/rails${path}`, {
    method: options.method || "GET",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const raw = await response.text();
  let parsed: ApiEnvelope<T> | null = null;

  try {
    parsed = raw ? (JSON.parse(raw) as ApiEnvelope<T>) : null;
  } catch {
    throw new Error(normalizeServerError(raw, response.status));
  }

  if (!response.ok || !parsed?.success) {
    const first = parsed?.errors?.[0];
    throw new Error(first?.message || `Request failed (${response.status})`);
  }

  return parsed.data;
}

export async function dashboardLogin(email: string, password: string): Promise<{ token: string; user: DashboardUser }> {
  return requestJson<{ token: string; user: DashboardUser }>("/api/v1/dashboard/auth/login", {
    method: "POST",
    body: { auth: { email, password } }
  });
}

export async function fetchDashboardMe(token: string): Promise<DashboardUser> {
  const data = await requestJson<{ user: DashboardUser }>("/api/v1/dashboard/auth/me", { token });
  return data.user;
}

export async function fetchSummary(token: string): Promise<SummaryPayload> {
  return requestJson<SummaryPayload>("/api/v1/dashboard/summary", { token });
}

export async function fetchFormRequests(token: string, filters: { status?: string; request_type?: string; per_page?: number } = {}): Promise<FormRequestRecord[]> {
  return requestJson<FormRequestRecord[]>(`/api/v1/dashboard/form_requests${qs({ per_page: filters.per_page || 50, status: filters.status, request_type: filters.request_type })}`, { token });
}

export async function fetchFormRequest(token: string, id: string): Promise<FormRequestDetail> {
  return requestJson<FormRequestDetail>(`/api/v1/dashboard/form_requests/${id}`, { token });
}

export async function fetchFollowUpForms(token: string, filters: { status?: string; per_page?: number } = {}): Promise<FollowUpRecord[]> {
  return requestJson<FollowUpRecord[]>(`/api/v1/dashboard/follow_up_forms${qs({ per_page: filters.per_page || 50, status: filters.status })}`, { token });
}

export async function fetchFollowUpForm(token: string, id: string): Promise<FollowUpDetail> {
  return requestJson<FollowUpDetail>(`/api/v1/dashboard/follow_up_forms/${id}`, { token });
}

export async function fetchOrders(token: string, filters: { status?: string; per_page?: number } = {}): Promise<OrderRecord[]> {
  return requestJson<OrderRecord[]>(`/api/v1/dashboard/orders${qs({ per_page: filters.per_page || 50, status: filters.status })}`, { token });
}

export async function fetchOrder(token: string, id: string): Promise<OrderDetail> {
  return requestJson<OrderDetail>(`/api/v1/dashboard/orders/${id}`, { token });
}

export async function createOrder(token: string, payload: OrderUpsertPayload): Promise<OrderDetail> {
  return requestJson<OrderDetail>("/api/v1/dashboard/orders", {
    method: "POST",
    token,
    body: { order: payload }
  });
}

export async function updateOrder(token: string, id: string, payload: OrderUpsertPayload): Promise<OrderDetail> {
  return requestJson<OrderDetail>(`/api/v1/dashboard/orders/${id}`, {
    method: "PATCH",
    token,
    body: { order: payload }
  });
}

export async function fetchInvoices(token: string, filters: { status?: string; per_page?: number } = {}): Promise<InvoiceRecord[]> {
  return requestJson<InvoiceRecord[]>(`/api/v1/dashboard/invoices${qs({ per_page: filters.per_page || 50, status: filters.status })}`, { token });
}

export async function fetchInvoice(token: string, id: string): Promise<InvoiceDetail> {
  return requestJson<InvoiceDetail>(`/api/v1/dashboard/invoices/${id}`, { token });
}

export async function updateInvoice(
  token: string,
  id: string,
  payload: {
    status?: string;
    amount_due_cents?: number;
    due_at?: string;
    billing_snapshot?: Record<string, unknown>;
    processor_payload?: Record<string, unknown>;
  }
): Promise<InvoiceDetail> {
  return requestJson<InvoiceDetail>(`/api/v1/dashboard/invoices/${id}`, {
    method: "PATCH",
    token,
    body: { invoice: payload }
  });
}

export async function fetchTasks(token: string, filters: { status?: string; per_page?: number } = {}): Promise<TaskRecord[]> {
  return requestJson<TaskRecord[]>(`/api/v1/dashboard/tasks${qs({ per_page: filters.per_page || 50, status: filters.status })}`, { token });
}

export async function fetchPatients(token: string, filters: { status?: string; q?: string; per_page?: number } = {}): Promise<PatientRecord[]> {
  return requestJson<PatientRecord[]>(`/api/v1/dashboard/patients${qs({ per_page: filters.per_page || 50, status: filters.status, q: filters.q })}`, { token });
}

export async function fetchPatient(token: string, id: string): Promise<PatientDetail> {
  return requestJson<PatientDetail>(`/api/v1/dashboard/patients/${id}`, { token });
}

export async function createPatient(
  token: string,
  payload: {
    email: string;
    phone?: string;
    status?: string;
    date_of_birth?: string;
    password?: string;
    password_confirmation?: string;
    profile_data?: Record<string, unknown>;
    preferences?: Record<string, unknown>;
    address?: {
      address_type?: string;
      line1: string;
      line2?: string;
      city: string;
      state_code: string;
      postal_code: string;
      country_code?: string;
    };
  }
): Promise<PatientDetail> {
  return requestJson<PatientDetail>("/api/v1/dashboard/patients", {
    method: "POST",
    token,
    body: { patient: payload }
  });
}

export async function updatePatient(
  token: string,
  id: string,
  payload: {
    email?: string;
    phone?: string;
    status?: string;
    date_of_birth?: string;
    password?: string;
    password_confirmation?: string;
    profile_data?: Record<string, unknown>;
    preferences?: Record<string, unknown>;
    address?: {
      address_type?: string;
      line1: string;
      line2?: string;
      city: string;
      state_code: string;
      postal_code: string;
      country_code?: string;
    };
  }
): Promise<PatientDetail> {
  return requestJson<PatientDetail>(`/api/v1/dashboard/patients/${id}`, {
    method: "PATCH",
    token,
    body: { patient: payload }
  });
}

export async function addPatientWeight(
  token: string,
  patientId: string,
  payload: {
    logged_on: string;
    weight_lbs: number | string;
    source?: string;
    notes?: string;
  }
): Promise<{
  id: string;
  logged_on: string;
  weight_lbs: number;
  source?: string;
  notes?: string;
  created_at?: string;
}> {
  return requestJson(`/api/v1/dashboard/patients/${patientId}/weights`, {
    method: "POST",
    token,
    body: { weight_entry: payload }
  });
}

export async function createPatientAddress(
  token: string,
  patientId: string,
  payload: {
    address_type?: string;
    line1: string;
    line2?: string;
    city: string;
    state_code: string;
    postal_code: string;
    country_code?: string;
    is_primary?: boolean;
  }
): Promise<NonNullable<PatientDetail["addresses"]>[number]> {
  return requestJson(`/api/v1/dashboard/patients/${patientId}/addresses`, {
    method: "POST",
    token,
    body: { address: payload }
  });
}

export async function updatePatientAddress(
  token: string,
  patientId: string,
  addressId: string,
  payload: {
    address_type?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state_code?: string;
    postal_code?: string;
    country_code?: string;
    is_primary?: boolean;
  }
): Promise<NonNullable<PatientDetail["addresses"]>[number]> {
  return requestJson(`/api/v1/dashboard/patients/${patientId}/addresses/${addressId}`, {
    method: "PATCH",
    token,
    body: { address: payload }
  });
}

export async function setPrimaryPatientAddress(token: string, patientId: string, addressId: string): Promise<void> {
  await requestJson(`/api/v1/dashboard/patients/${patientId}/addresses/${addressId}/set_primary`, {
    method: "PATCH",
    token,
    body: {}
  });
}

export async function deletePatientAddress(token: string, patientId: string, addressId: string): Promise<void> {
  await requestJson(`/api/v1/dashboard/patients/${patientId}/addresses/${addressId}`, {
    method: "DELETE",
    token
  });
}

export async function fetchCatalog(token: string): Promise<CatalogPayload> {
  return requestJson<CatalogPayload>("/api/v1/dashboard/catalog", { token });
}

export async function fetchPackage(token: string, id: string): Promise<PackageDetail> {
  return requestJson<PackageDetail>(`/api/v1/dashboard/packages/${id}`, { token });
}

export async function createPackage(
  token: string,
  payload: {
    name: string;
    service_type?: string;
    base_price_cents?: number;
    starter_package?: boolean;
    active?: boolean;
    pharmacy_id: string;
    items: Array<{
      id?: string;
      item_type?: string;
      title?: string;
      sku?: string;
      quantity?: number;
      is_primary?: boolean;
      position?: number;
      medication_id?: string;
      unit_price_cents?: number;
      _destroy?: boolean;
      metadata?: Record<string, unknown>;
    }>;
  }
): Promise<PackageDetail> {
  return requestJson<PackageDetail>("/api/v1/dashboard/packages", {
    method: "POST",
    token,
    body: { package: payload }
  });
}

export async function updatePackage(
  token: string,
  id: string,
  payload: {
    name?: string;
    service_type?: string;
    base_price_cents?: number;
    starter_package?: boolean;
    active?: boolean;
    pharmacy_id?: string;
    items?: Array<{
      id?: string;
      item_type?: string;
      title?: string;
      sku?: string;
      quantity?: number;
      is_primary?: boolean;
      position?: number;
      medication_id?: string;
      unit_price_cents?: number;
      _destroy?: boolean;
      metadata?: Record<string, unknown>;
    }>;
  }
): Promise<PackageDetail> {
  return requestJson<PackageDetail>(`/api/v1/dashboard/packages/${id}`, {
    method: "PATCH",
    token,
    body: { package: payload }
  });
}

export async function fetchUsers(token: string, filters: { active?: string; q?: string; per_page?: number } = {}): Promise<DashboardUser[]> {
  return requestJson<DashboardUser[]>(`/api/v1/dashboard/users${qs({ per_page: filters.per_page || 50, active: filters.active, q: filters.q })}`, { token });
}

export async function fetchUser(token: string, id: string): Promise<DashboardUser & { metrics?: Record<string, number> }> {
  return requestJson<DashboardUser & { metrics?: Record<string, number> }>(`/api/v1/dashboard/users/${id}`, { token });
}

export async function fetchAiPrompts(token: string, filters: { target_type?: string; active?: string; q?: string; per_page?: number } = {}): Promise<AiPromptRecord[]> {
  return requestJson<AiPromptRecord[]>(`/api/v1/dashboard/ai_prompts${qs({ per_page: filters.per_page || 50, target_type: filters.target_type, active: filters.active, q: filters.q })}`, { token });
}

export async function fetchAiPrompt(token: string, id: string): Promise<AiPromptDetail> {
  return requestJson<AiPromptDetail>(`/api/v1/dashboard/ai_prompts/${id}`, { token });
}

export async function fetchAiPromptKeyCatalog(token: string): Promise<AiPromptKeyCatalog> {
  return requestJson<AiPromptKeyCatalog>("/api/v1/dashboard/ai_prompts/key_catalog", { token });
}

export async function createAiPrompt(
  token: string,
  payload: {
    name: string;
    target_type: string;
    version?: number;
    active?: boolean;
    prompt_template: string;
    metadata?: Record<string, unknown>;
    bindings: Array<{
      target_type?: string;
      output_key: string;
      priority?: number;
      active?: boolean;
      form_template_ids?: string[];
      output_schema?: Record<string, unknown>;
    }>;
  }
): Promise<AiPromptDetail> {
  return requestJson<AiPromptDetail>("/api/v1/dashboard/ai_prompts", {
    method: "POST",
    token,
    body: { ai_prompt: payload }
  });
}

export async function updateAiPrompt(
  token: string,
  id: string,
  payload: {
    name?: string;
    target_type?: string;
    version?: number;
    active?: boolean;
    prompt_template?: string;
    metadata?: Record<string, unknown>;
    bindings?: Array<{
      id?: string;
      target_type?: string;
      output_key: string;
      priority?: number;
      active?: boolean;
      form_template_ids?: string[];
      output_schema?: Record<string, unknown>;
    }>;
  }
): Promise<AiPromptDetail> {
  return requestJson<AiPromptDetail>(`/api/v1/dashboard/ai_prompts/${id}`, {
    method: "PATCH",
    token,
    body: { ai_prompt: payload }
  });
}

export async function deleteAiPrompt(token: string, id: string): Promise<void> {
  await requestJson(`/api/v1/dashboard/ai_prompts/${id}`, {
    method: "DELETE",
    token
  });
}

export async function fetchEmailLogs(token: string, filters: { status?: string; template_key?: string; per_page?: number } = {}): Promise<EmailLogRecord[]> {
  return requestJson<EmailLogRecord[]>(`/api/v1/dashboard/email_logs${qs({ per_page: filters.per_page || 50, status: filters.status, template_key: filters.template_key })}`, { token });
}

export async function fetchEmailLog(token: string, id: string): Promise<EmailLogRecord> {
  return requestJson<EmailLogRecord>(`/api/v1/dashboard/email_logs/${id}`, { token });
}

export async function fetchSmsLogs(token: string, filters: { status?: string; template_key?: string; per_page?: number } = {}): Promise<SmsLogRecord[]> {
  return requestJson<SmsLogRecord[]>(`/api/v1/dashboard/sms_logs${qs({ per_page: filters.per_page || 50, status: filters.status, template_key: filters.template_key })}`, { token });
}

export async function fetchSmsLog(token: string, id: string): Promise<SmsLogRecord> {
  return requestJson<SmsLogRecord>(`/api/v1/dashboard/sms_logs/${id}`, { token });
}

export async function fetchApiLogs(token: string, filters: { kind?: string; provider?: string; endpoint?: string; per_page?: number } = {}): Promise<ApiLogRecord[]> {
  return requestJson<ApiLogRecord[]>(`/api/v1/dashboard/api_logs${qs({ per_page: filters.per_page || 50, kind: filters.kind, provider: filters.provider, endpoint: filters.endpoint })}`, { token });
}

export async function fetchApiLog(token: string, id: string): Promise<ApiLogRecord> {
  return requestJson<ApiLogRecord>(`/api/v1/dashboard/api_logs/${id}`, { token });
}

export async function fetchBuilderForms(token: string, filters: { status?: string; service_type_id?: string; per_page?: number } = {}): Promise<BuilderFormSummary[]> {
  const payload = await requestJson<{ forms: BuilderFormSummary[] }>(
    `/api/v1/dashboard/form_builder/forms${qs({ per_page: filters.per_page || 100, status: filters.status, service_type_id: filters.service_type_id })}`,
    { token }
  );
  return payload.forms || [];
}

export async function runFormRequestAi(token: string, id: string): Promise<void> {
  await requestJson(`/api/v1/dashboard/form_requests/${id}/run_ai`, {
    method: "POST",
    token,
    body: {}
  });
}

export async function approveFormRequest(token: string, id: string): Promise<void> {
  await requestJson(`/api/v1/dashboard/form_requests/${id}/approve`, {
    method: "POST",
    token,
    body: {}
  });
}

export async function updateFormRequest(
  token: string,
  id: string,
  payload: {
    status?: string;
    clinical_notes?: string;
    message_to_patient?: string;
    contraindications?: string;
    derived_data?: Record<string, unknown>;
  }
): Promise<void> {
  await requestJson(`/api/v1/dashboard/form_requests/${id}`, {
    method: "PATCH",
    token,
    body: { form_request: payload }
  });
}

export async function runFollowUpAi(token: string, id: string): Promise<void> {
  await requestJson(`/api/v1/dashboard/follow_up_forms/${id}/run_ai`, {
    method: "POST",
    token,
    body: {}
  });
}

export async function dispatchOrder(token: string, id: string, options: { force?: boolean } = {}): Promise<void> {
  await requestJson(`/api/v1/dashboard/orders/${id}/dispatch`, {
    method: "POST",
    token,
    body: { force: Boolean(options.force) }
  });
}

export async function createTask(
  token: string,
  payload: {
    title: string;
    body?: string;
    status?: string;
    priority?: string;
    assigned_to_user_id?: string;
    due_at?: string;
  }
): Promise<void> {
  await requestJson("/api/v1/dashboard/tasks", {
    method: "POST",
    token,
    body: { task: payload }
  });
}

export async function updateTask(
  token: string,
  id: string,
  payload: {
    status?: string;
    priority?: string;
    assigned_to_user_id?: string;
  }
): Promise<void> {
  await requestJson(`/api/v1/dashboard/tasks/${id}`, {
    method: "PATCH",
    token,
    body: { task: payload }
  });
}

export { getErrorMessage };
