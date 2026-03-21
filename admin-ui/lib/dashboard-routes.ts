export type TabKey =
  | "overview"
  | "form_builder"
  | "forms"
  | "form_requests"
  | "follow_ups"
  | "orders"
  | "invoices"
  | "tasks"
  | "patients"
  | "catalog"
  | "ai_prompts"
  | "email_logs"
  | "sms_logs"
  | "api_logs"
  | "users";

export const TAB_ROUTES: Record<TabKey, string> = {
  overview: "/dashboard/overview",
  form_builder: "/dashboard/form-builder",
  forms: "/dashboard/forms",
  form_requests: "/dashboard/form-requests",
  follow_ups: "/dashboard/follow-ups",
  orders: "/dashboard/orders",
  invoices: "/dashboard/invoices",
  tasks: "/dashboard/tasks",
  patients: "/dashboard/patients",
  catalog: "/dashboard/catalog",
  ai_prompts: "/dashboard/ai-prompts",
  email_logs: "/dashboard/email-logs",
  sms_logs: "/dashboard/sms-logs",
  api_logs: "/dashboard/api-logs",
  users: "/dashboard/users"
};

export const MODULE_TO_TAB: Record<string, TabKey> = {
  overview: "overview",
  "form-builder": "form_builder",
  forms: "forms",
  "form-requests": "form_requests",
  "follow-ups": "follow_ups",
  orders: "orders",
  invoices: "invoices",
  tasks: "tasks",
  patients: "patients",
  catalog: "catalog",
  "ai-prompts": "ai_prompts",
  "email-logs": "email_logs",
  "sms-logs": "sms_logs",
  "api-logs": "api_logs",
  users: "users"
};
