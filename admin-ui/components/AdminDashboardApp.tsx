"use client";

import Link from "next/link";
import {
  ClipboardList,
  Database,
  ExternalLink,
  FileHeart,
  FileSearch,
  FileText,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Pill,
  RefreshCw,
  Shield,
  SquareCheckBig,
  UserCog,
  Users,
  X
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  approveFormRequest,
  createAiPrompt,
  createTask,
  DASHBOARD_TOKEN_STORAGE_KEY,
  dashboardLogin,
  deleteAiPrompt,
  dispatchOrder,
  fetchAiPrompt,
  fetchAiPromptKeyCatalog,
  fetchAiPrompts,
  fetchApiLog,
  fetchApiLogs,
  fetchBuilderForms,
  fetchCatalog,
  fetchDashboardMe,
  fetchEmailLog,
  fetchEmailLogs,
  fetchFollowUpForm,
  fetchFollowUpForms,
  fetchFormRequests,
  fetchInvoices,
  fetchOrders,
  fetchPatients,
  fetchSmsLog,
  fetchSmsLogs,
  fetchSummary,
  fetchTasks,
  fetchUser,
  fetchUsers,
  getErrorMessage,
  runFollowUpAi,
  runFormRequestAi,
  updateAiPrompt,
  updateTask,
  type AiPromptKeyCatalog,
  type AiPromptRecord,
  type ApiLogRecord,
  type BuilderFormSummary,
  type CatalogPayload,
  type DashboardUser,
  type EmailLogRecord,
  type FollowUpRecord,
  type FormRequestRecord,
  type InvoiceRecord,
  type OrderRecord,
  type PatientRecord,
  type SmsLogRecord,
  type SummaryPayload,
  type TaskRecord
} from "@/lib/dashboard-api";
import { emptyAiPromptDraft, toAiPromptDraft, toAiPromptPayload, type AiPromptBindingDraft, type AiPromptDraft } from "@/lib/ai-prompt-helpers";
import { TAB_ROUTES, type TabKey } from "@/lib/dashboard-routes";

interface TabConfig {
  key: TabKey;
  label: string;
  description: string;
  icon: LucideIcon;
}

const TABS: TabConfig[] = [
  { key: "overview", label: "Dashboard", description: "Live analytics and queue health", icon: LayoutDashboard },
  { key: "form_builder", label: "Form Builder", description: "Build and publish dynamic forms", icon: Shield },
  { key: "forms", label: "Forms", description: "Template listing and builder access", icon: Shield },
  { key: "form_requests", label: "Form Requests", description: "Intake submissions", icon: ClipboardList },
  { key: "follow_ups", label: "Follow-ups", description: "Ongoing treatment updates", icon: FileHeart },
  { key: "orders", label: "Orders", description: "Fulfillment and dispatch", icon: Package },
  { key: "invoices", label: "Invoices", description: "Payment lifecycle", icon: FileText },
  { key: "tasks", label: "Tasks", description: "Admin and consultant tasks", icon: SquareCheckBig },
  { key: "patients", label: "Patients", description: "Patient profiles", icon: Users },
  { key: "catalog", label: "Catalog", description: "Products and pharmacy availability", icon: Pill },
  { key: "ai_prompts", label: "AI Prompts", description: "Prompt versions and runs", icon: FileSearch },
  { key: "email_logs", label: "Email Logs", description: "Outbound email delivery", icon: Mail },
  { key: "sms_logs", label: "SMS Logs", description: "Outbound SMS delivery", icon: MessageSquare },
  { key: "api_logs", label: "API Logs", description: "Provider/API requests", icon: Database },
  { key: "users", label: "Users", description: "Admins and consultants", icon: UserCog }
];

interface LoginFormState {
  email: string;
  password: string;
}

interface TaskDraftState {
  title: string;
  body: string;
  priority: string;
}

interface DetailState {
  title: string;
  loading: boolean;
  data: Record<string, unknown> | null;
}


function formatDate(value?: string): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function formatCurrency(cents?: number): string {
  const value = Number(cents || 0);
  return `$${(value / 100).toFixed(2)}`;
}

function statusClasses(status: string): string {
  const normalized = status.toLowerCase();
  if (["approved", "paid", "completed", "active", "submitted", "delivered", "sent"].includes(normalized)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (["pending", "created", "in_progress", "processing", "draft", "queued", "running"].includes(normalized)) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (["failed", "blocked", "rejected", "canceled", "archived", "exception"].includes(normalized)) {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
}

function initialsForUser(user: DashboardUser | null): string {
  if (!user) return "A";
  const first = (user.first_name || "").charAt(0).toUpperCase();
  const last = (user.last_name || "").charAt(0).toUpperCase();
  const value = `${first}${last}`.trim();
  return value || user.email.charAt(0).toUpperCase() || "A";
}

function matchesFilter(values: Array<string | undefined>, q: string): boolean {
  if (!q.trim()) return true;
  const needle = q.trim().toLowerCase();
  return values.some((v) => (v || "").toLowerCase().includes(needle));
}

function renderValue(value: unknown): React.ReactNode {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  return (
    <pre className="max-h-80 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-700">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

export default function AdminDashboardApp({ initialTab = "overview", initialFormId }: { initialTab?: TabKey; initialFormId?: string }) {
  const [token, setToken] = useState("");
  const [user, setUser] = useState<DashboardUser | null>(null);
  const [loginForm, setLoginForm] = useState<LoginFormState>({ email: "", password: "" });

  const [summary, setSummary] = useState<SummaryPayload | null>(null);
  const [builderForms, setBuilderForms] = useState<BuilderFormSummary[]>([]);
  const [formRequests, setFormRequests] = useState<FormRequestRecord[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [catalog, setCatalog] = useState<CatalogPayload | null>(null);
  const [aiPrompts, setAiPrompts] = useState<AiPromptRecord[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLogRecord[]>([]);
  const [smsLogs, setSmsLogs] = useState<SmsLogRecord[]>([]);
  const [apiLogs, setApiLogs] = useState<ApiLogRecord[]>([]);
  const [users, setUsers] = useState<DashboardUser[]>([]);

  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [taskDraft, setTaskDraft] = useState<TaskDraftState>({ title: "", body: "", priority: "normal" });
  const [filters, setFilters] = useState<Record<string, string>>({
    forms: "",
    form_requests: "",
    follow_ups: "",
    orders: "",
    invoices: "",
    patients: "",
    tasks: "",
    users: "",
    ai_prompts: "",
    email_logs: "",
    sms_logs: "",
    api_logs: "",
    catalog: ""
  });

  const [detail, setDetail] = useState<DetailState | null>(null);
  const [selectedAiPromptId, setSelectedAiPromptId] = useState<string | null>(null);
  const [selectedAiPromptDetailLoading, setSelectedAiPromptDetailLoading] = useState(false);
  const [aiPromptDraft, setAiPromptDraft] = useState<AiPromptDraft>(emptyAiPromptDraft());
  const [aiPromptCatalog, setAiPromptCatalog] = useState<AiPromptKeyCatalog | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    const storedToken = window.localStorage.getItem(DASHBOARD_TOKEN_STORAGE_KEY) || "";
    if (storedToken) setToken(storedToken);
  }, []);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const persistToken = (nextToken: string) => {
    setToken(nextToken);
    if (nextToken) {
      window.localStorage.setItem(DASHBOARD_TOKEN_STORAGE_KEY, nextToken);
    } else {
      window.localStorage.removeItem(DASHBOARD_TOKEN_STORAGE_KEY);
    }
  };

  const loadAll = useCallback(async () => {
    if (!token) return;

    setLoading(true);
    setErrorMessage("");

    const results = await Promise.allSettled([
      fetchDashboardMe(token),
      fetchSummary(token),
      fetchBuilderForms(token),
      fetchFormRequests(token),
      fetchFollowUpForms(token),
      fetchOrders(token),
      fetchInvoices(token),
      fetchTasks(token),
      fetchPatients(token),
      fetchCatalog(token),
      fetchAiPrompts(token),
      fetchEmailLogs(token),
      fetchSmsLogs(token),
      fetchApiLogs(token),
      fetchUsers(token),
      fetchAiPromptKeyCatalog(token)
    ]);

    const failures = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");
    if (failures.length > 0) {
      setErrorMessage(getErrorMessage(failures[0].reason));
    }

    if (results[0].status === "fulfilled") setUser(results[0].value);
    if (results[1].status === "fulfilled") setSummary(results[1].value);
    if (results[2].status === "fulfilled") setBuilderForms(results[2].value || []);
    if (results[3].status === "fulfilled") setFormRequests(results[3].value || []);
    if (results[4].status === "fulfilled") setFollowUps(results[4].value || []);
    if (results[5].status === "fulfilled") setOrders(results[5].value || []);
    if (results[6].status === "fulfilled") setInvoices(results[6].value || []);
    if (results[7].status === "fulfilled") setTasks(results[7].value || []);
    if (results[8].status === "fulfilled") setPatients(results[8].value || []);
    if (results[9].status === "fulfilled") setCatalog(results[9].value);
    if (results[10].status === "fulfilled") setAiPrompts(results[10].value || []);
    if (results[11].status === "fulfilled") setEmailLogs(results[11].value || []);
    if (results[12].status === "fulfilled") setSmsLogs(results[12].value || []);
    if (results[13].status === "fulfilled") setApiLogs(results[13].value || []);
    if (results[14].status === "fulfilled") setUsers(results[14].value || []);
    if (results[15].status === "fulfilled") setAiPromptCatalog(results[15].value || null);

    setLoading(false);
  }, [token]);

  useEffect(() => {
    if (!token) return;
    loadAll().catch(() => undefined);
  }, [token, loadAll]);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage("");
    setMessage("");

    try {
      const payload = await dashboardLogin(loginForm.email, loginForm.password);
      persistToken(payload.token);
      setUser(payload.user);
      setMessage("Signed in successfully.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    }
  };

  const handleSignOut = () => {
    persistToken("");
    setUser(null);
    setSummary(null);
    setBuilderForms([]);
    setFormRequests([]);
    setFollowUps([]);
    setOrders([]);
    setInvoices([]);
    setTasks([]);
    setPatients([]);
    setCatalog(null);
    setAiPrompts([]);
    setEmailLogs([]);
    setSmsLogs([]);
    setApiLogs([]);
    setUsers([]);
    setAiPromptCatalog(null);
    setDetail(null);
    setSelectedAiPromptId(null);
    setAiPromptDraft(emptyAiPromptDraft());
    setMessage("");
    setErrorMessage("");
  };

  const runAction = async (key: string, callback: () => Promise<void>, successMessage: string) => {
    setActionLoading(key);
    setErrorMessage("");
    setMessage("");

    try {
      await callback();
      setMessage(successMessage);
      await loadAll();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setActionLoading(null);
    }
  };

  const openDetail = async (title: string, loader: () => Promise<unknown>) => {
    setDetail({ title, loading: true, data: null });
    try {
      const loaded = await loader();
      const data = (loaded && typeof loaded === "object" ? loaded : { value: loaded }) as Record<string, unknown>;
      setDetail({ title, loading: false, data });
    } catch (error) {
      setDetail({
        title,
        loading: false,
        data: { error: getErrorMessage(error) }
      });
    }
  };

  const openAiPromptEditor = async (id: string) => {
    setSelectedAiPromptId(id);
    setSelectedAiPromptDetailLoading(true);
    try {
      const data = await fetchAiPrompt(token, id);
      setAiPromptDraft(toAiPromptDraft(data));
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setSelectedAiPromptDetailLoading(false);
    }
  };

  const createNewAiPromptDraft = (targetType = "form_request") => {
    setSelectedAiPromptId(null);
    setAiPromptDraft(emptyAiPromptDraft(targetType));
    setMessage("New prompt draft ready.");
    setErrorMessage("");
  };

  const updateBindingDraft = (index: number, next: Partial<AiPromptBindingDraft>) => {
    setAiPromptDraft((current) => ({
      ...current,
      bindings: current.bindings.map((binding, idx) => (idx === index ? { ...binding, ...next } : binding))
    }));
  };

  const saveAiPromptDraft = async () => {
    if (!aiPromptDraft.name.trim() || !aiPromptDraft.prompt_template.trim()) {
      setErrorMessage("Prompt name and template are required.");
      return;
    }

    const payload = toAiPromptPayload(aiPromptDraft);
    const bindings = payload.bindings;

    if (!bindings.length) {
      setErrorMessage("Add at least one output key binding.");
      return;
    }

    await runAction(
      `save-ai-prompt-${aiPromptDraft.id || "new"}`,
      async () => {
        const saved = aiPromptDraft.id
          ? await updateAiPrompt(token, aiPromptDraft.id, payload)
          : await createAiPrompt(token, payload);

        setSelectedAiPromptId(saved.id);
        await openAiPromptEditor(saved.id);
      },
      aiPromptDraft.id ? "AI prompt updated" : "AI prompt created"
    );
  };

  const removeAiPrompt = async () => {
    if (!aiPromptDraft.id) return;
    if (!window.confirm("Delete this AI prompt?")) return;

    await runAction(
      `delete-ai-prompt-${aiPromptDraft.id}`,
      async () => {
        await deleteAiPrompt(token, aiPromptDraft.id!);
        setSelectedAiPromptId(null);
        setAiPromptDraft(emptyAiPromptDraft());
      },
      "AI prompt deleted"
    );
  };

  const activeTabConfig = useMemo(() => TABS.find((tab) => tab.key === activeTab) || TABS[0], [activeTab]);

  const userDisplayName = useMemo(() => {
    const full = [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim();
    return full || user?.email || "Admin";
  }, [user]);

  const queueSnapshots = useMemo(() => {
    if (!summary?.queues) return [];
    return Object.entries(summary.queues).map(([key, statuses]) => {
      const rows = Object.entries(statuses || {}).map(([status, count]) => ({ status, count: Number(count || 0) }));
      const total = rows.reduce((sum, item) => sum + item.count, 0);
      const max = Math.max(...rows.map((item) => item.count), 1);
      return { key, rows, total, max };
    });
  }, [summary]);

  const metrics = useMemo(
    () => [
      { label: "Pending form requests", value: summary?.kpis.pending_form_requests ?? 0, accent: "from-sky-500 to-cyan-500" },
      { label: "Pending follow-ups", value: summary?.kpis.pending_follow_up_forms ?? 0, accent: "from-violet-500 to-indigo-500" },
      { label: "Pending orders", value: summary?.kpis.pending_orders ?? 0, accent: "from-fuchsia-500 to-pink-500" },
      { label: "Open tasks", value: summary?.kpis.open_tasks ?? 0, accent: "from-amber-500 to-orange-500" },
      { label: "Submissions today", value: summary?.kpis.submissions_today ?? 0, accent: "from-emerald-500 to-teal-500" },
      { label: "Paid invoices (30d)", value: formatCurrency(summary?.kpis.paid_invoices_30d_cents), accent: "from-slate-700 to-slate-900" }
    ],
    [summary]
  );

  const filteredFormRequests = useMemo(
    () => formRequests.filter((x) => matchesFilter([x.patient_email, x.status, x.request_type], filters.form_requests || "")),
    [formRequests, filters.form_requests]
  );
  const filteredFollowUps = useMemo(
    () => followUps.filter((x) => matchesFilter([x.patient_email, x.status], filters.follow_ups || "")),
    [followUps, filters.follow_ups]
  );
  const filteredBuilderForms = useMemo(
    () => builderForms.filter((x) => matchesFilter([x.name, x.slug, x.status, x.service_type?.name], filters.forms || "")),
    [builderForms, filters.forms]
  );
  const filteredOrders = useMemo(
    () => orders.filter((x) => matchesFilter([x.patient_name, x.patient_email, x.status, x.fulfillment_status, x.pharmacy_name], filters.orders || "")),
    [orders, filters.orders]
  );
  const filteredInvoices = useMemo(
    () => invoices.filter((x) => matchesFilter([x.number, x.patient_email, x.status], filters.invoices || "")),
    [invoices, filters.invoices]
  );
  const filteredTasks = useMemo(
    () => tasks.filter((x) => matchesFilter([x.title, x.body, x.status, x.priority, x.assigned_to_name], filters.tasks || "")),
    [tasks, filters.tasks]
  );
  const filteredPatients = useMemo(
    () => patients.filter((x) => matchesFilter([x.email, x.phone, x.status, x.first_name, x.last_name], filters.patients || "")),
    [patients, filters.patients]
  );
  const filteredUsers = useMemo(
    () => users.filter((x) => matchesFilter([x.email, x.first_name, x.last_name, (x.roles || []).join(" ")], filters.users || "")),
    [users, filters.users]
  );
  const filteredAiPrompts = useMemo(
    () => aiPrompts.filter((x) => matchesFilter([x.name, x.target_type, String(x.version), x.active ? "active" : "inactive"], filters.ai_prompts || "")),
    [aiPrompts, filters.ai_prompts]
  );
  const filteredEmailLogs = useMemo(
    () => emailLogs.filter((x) => matchesFilter([x.patient_email, x.template_key, x.status, x.invoice_number], filters.email_logs || "")),
    [emailLogs, filters.email_logs]
  );
  const filteredSmsLogs = useMemo(
    () => smsLogs.filter((x) => matchesFilter([x.patient_email, x.template_key, x.status, x.invoice_number], filters.sms_logs || "")),
    [smsLogs, filters.sms_logs]
  );
  const filteredApiLogs = useMemo(
    () => apiLogs.filter((x) => matchesFilter([x.provider, x.endpoint, x.kind, String(x.status_code || "")], filters.api_logs || "")),
    [apiLogs, filters.api_logs]
  );

  const medicationsById = useMemo(() => {
    const map = new Map<string, string>();
    (catalog?.medications || []).forEach((m) => map.set(m.id, m.name));
    return map;
  }, [catalog]);

  if (!token) {
    return (
      <main className="min-h-screen bg-[radial-gradient(circle_at_top,#f0f6ff_0%,#f8fafc_48%,#ffffff_100%)] px-4 py-10 sm:px-8">
        <section className="mx-auto w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-[0_30px_80px_rgba(15,23,42,0.12)]">
          <div className="mb-6 flex items-center gap-3">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#0f172a_0%,#1e293b_100%)] text-white">
              <Shield className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Telemedicine Admin</h1>
              <p className="text-sm text-slate-500">Sign in to access operations and analytics</p>
            </div>
          </div>

          <form className="space-y-4" onSubmit={handleLogin}>
            <label className="block text-sm font-medium text-slate-700">
              Email
              <input
                type="email"
                value={loginForm.email}
                onChange={(event) => setLoginForm((prev) => ({ ...prev, email: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none ring-0 transition focus:border-slate-400"
                required
              />
            </label>

            <label className="block text-sm font-medium text-slate-700">
              Password
              <input
                type="password"
                value={loginForm.password}
                onChange={(event) => setLoginForm((prev) => ({ ...prev, password: event.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none ring-0 transition focus:border-slate-400"
                required
              />
            </label>

            <button className="inline-flex w-full items-center justify-center rounded-xl bg-[linear-gradient(135deg,#0f172a_0%,#1e293b_100%)] px-4 py-2.5 text-sm font-semibold text-white" type="submit">
              Login
            </button>
          </form>

          {errorMessage ? <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{errorMessage}</p> : null}
          {message ? <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p> : null}
        </section>
      </main>
    );
  }

  return (
    <>
      <main className="min-h-screen bg-[#f3f5f9] p-3 sm:p-5">
        <div className="mx-auto flex w-full max-w-[1800px] gap-4">
          {mobileSidebarOpen ? <button type="button" className="fixed inset-0 z-30 bg-slate-950/45 lg:hidden" onClick={() => setMobileSidebarOpen(false)} aria-label="Close sidebar overlay" /> : null}
          <aside
            className={`fixed inset-y-3 left-3 z-40 h-[calc(100vh-1.5rem)] shrink-0 overflow-hidden rounded-3xl border border-white/10 bg-[radial-gradient(circle_at_top,#1e293b_0%,#111827_50%,#0f172a_100%)] p-3 text-slate-100 shadow-[0_25px_80px_rgba(15,23,42,0.45)] transition-all duration-300 ${
              mobileSidebarOpen ? "translate-x-0" : "-translate-x-[115%]"
            } lg:sticky lg:left-0 lg:inset-y-auto lg:top-3 lg:z-auto lg:translate-x-0 ${sidebarCollapsed ? "w-[94px] lg:w-[94px]" : "w-[290px] lg:w-[290px]"}`}
          >
            <div className="mb-4 flex items-start justify-between gap-2">
              <div className={sidebarCollapsed ? "hidden" : "block"}>
                <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400">Telemedicine</p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">Admin Console</h2>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed((prev) => !prev)}
                  className="hidden h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-slate-100 hover:bg-white/20 lg:inline-flex"
                  aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                  title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                >
                  {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-slate-100 hover:bg-white/20 lg:hidden"
                  aria-label="Close sidebar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <div className={`flex items-center ${sidebarCollapsed ? "justify-center" : "gap-3"}`}>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-sm font-semibold">{initialsForUser(user)}</span>
                <div className={`min-w-0 ${sidebarCollapsed ? "hidden" : "block"}`}>
                  <p className="truncate text-sm font-semibold">{userDisplayName}</p>
                  <p className="truncate text-xs text-slate-300">{user?.email || ""}</p>
                </div>
              </div>
              <div className={`mt-2 flex flex-wrap gap-1.5 ${sidebarCollapsed ? "hidden" : ""}`}>
                {(user?.roles || []).map((role) => (
                  <span key={role} className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.08em]">
                    {role}
                  </span>
                ))}
              </div>
            </div>

            <nav className="mt-5 h-[calc(100vh-22rem)] space-y-1.5 overflow-auto pr-1">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.key;
                return (
                  <Link
                    key={tab.key}
                    href={TAB_ROUTES[tab.key]}
                    onClick={() => {
                      setActiveTab(tab.key);
                      setMobileSidebarOpen(false);
                    }}
                    className={`flex w-full items-center rounded-xl px-3 py-2.5 text-left text-sm transition ${
                      sidebarCollapsed ? "justify-center gap-0" : "gap-3"
                    } ${
                      active ? "bg-white text-slate-900 shadow-[0_8px_30px_rgba(15,23,42,0.25)]" : "bg-white/0 text-slate-200 hover:bg-white/10"
                    }`}
                    title={tab.label}
                  >
                    <Icon className="h-4 w-4" />
                    <span className={`truncate ${sidebarCollapsed ? "hidden" : "inline"}`}>{tab.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="absolute bottom-4 left-4 right-4 space-y-2">
              <a href="http://127.0.0.1:8000" target="_blank" rel="noreferrer" className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white hover:bg-white/15" title="Open Public Site">
                <ExternalLink className="h-4 w-4" />
                <span className={sidebarCollapsed ? "hidden" : "inline"}>Open Public Site</span>
              </a>
              <button type="button" onClick={handleSignOut} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-300/30 bg-rose-500/15 px-3 py-2 text-sm text-rose-100 hover:bg-rose-500/25" title="Sign out">
                <LogOut className="h-4 w-4" />
                <span className={sidebarCollapsed ? "hidden" : "inline"}>Sign out</span>
              </button>
            </div>
          </aside>

          <section className="min-w-0 flex-1 space-y-4">
            <div className="lg:hidden">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm"
              >
                <Menu className="h-4 w-4" />
                Menu
              </button>
            </div>
            <header className="rounded-3xl border border-slate-200 bg-white px-5 py-4 shadow-[0_14px_44px_rgba(15,23,42,0.06)]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.12em] text-slate-500">Operations</p>
                  <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{activeTabConfig.label}</h1>
                  <p className="text-sm text-slate-500">{activeTabConfig.description}</p>
                </div>
                <button type="button" onClick={() => loadAll()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-60">
                  <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                  {loading ? "Refreshing" : "Refresh"}
                </button>
              </div>
              <div className="mt-3 text-xs text-slate-500">Last sync: {formatDate(summary?.generated_at)} · Assigned tasks: {summary?.mine.assigned_tasks ?? 0}</div>
            </header>

            {errorMessage ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{errorMessage}</div> : null}
            {message ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null}

            {activeTab === "overview" ? (
              <>
                <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {metrics.map((metric) => (
                    <article key={metric.label} className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
                      <div className={`absolute right-0 top-0 h-16 w-16 rounded-bl-[24px] bg-gradient-to-br ${metric.accent} opacity-20`} />
                      <p className="text-xs uppercase tracking-[0.11em] text-slate-500">{metric.label}</p>
                      <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{metric.value}</p>
                    </article>
                  ))}
                </section>

                <section className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
                  <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
                    <h2 className="text-lg font-semibold tracking-tight text-slate-900">Queue health</h2>
                    <p className="mt-1 text-sm text-slate-500">Status distribution across core workflow queues.</p>
                    <div className="mt-4 space-y-4">
                      {queueSnapshots.map((queue) => (
                        <div key={queue.key} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                          <div className="mb-2 flex items-center justify-between">
                            <p className="text-sm font-semibold text-slate-800">{queue.key.replace(/_/g, " ")}</p>
                            <p className="text-xs text-slate-500">Total: {queue.total}</p>
                          </div>
                          <div className="space-y-2">
                            {queue.rows.map((row) => (
                              <div key={`${queue.key}-${row.status}`}>
                                <div className="mb-1 flex items-center justify-between text-xs text-slate-600">
                                  <span>{row.status}</span>
                                  <span>{row.count}</span>
                                </div>
                                <div className="h-2 rounded-full bg-slate-200">
                                  <div className="h-2 rounded-full bg-[linear-gradient(135deg,#0f172a_0%,#3b82f6_100%)]" style={{ width: `${Math.max((row.count / queue.max) * 100, row.count > 0 ? 8 : 0)}%` }} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                      {!queueSnapshots.length ? <p className="text-sm text-slate-500">No queue data available yet.</p> : null}
                    </div>
                  </article>

                  <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
                    <h2 className="text-lg font-semibold tracking-tight text-slate-900">System snapshot</h2>
                    <p className="mt-1 text-sm text-slate-500">High-level coverage of intake and operations.</p>
                    <div className="mt-4 space-y-3">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs uppercase tracking-[0.11em] text-slate-500">Catalog coverage</p>
                        <p className="mt-1 text-sm text-slate-700">{catalog?.packages.length || 0} packages · {catalog?.medications.length || 0} medications · {catalog?.pharmacies.length || 0} pharmacies</p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs uppercase tracking-[0.11em] text-slate-500">Patient base</p>
                        <p className="mt-1 text-sm text-slate-700">{patients.length} recently active patient records loaded</p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs uppercase tracking-[0.11em] text-slate-500">Operational logs</p>
                        <p className="mt-1 text-sm text-slate-700">{apiLogs.length} API logs · {emailLogs.length} emails · {smsLogs.length} SMS</p>
                      </div>
                    </div>
                  </article>
                </section>
              </>
            ) : null}

            {activeTab === "form_builder" ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
                <iframe
                  title="Form Builder"
                  src={initialFormId ? `/builder?formId=${encodeURIComponent(initialFormId)}` : "/builder"}
                  className="h-[calc(100vh-12rem)] w-full rounded-xl border border-slate-200"
                />
              </section>
            ) : null}

            {activeTab !== "overview" && activeTab !== "form_builder" ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900">{activeTabConfig.label}</h2>
                  <div className="flex w-full max-w-xl items-center justify-end gap-2">
                    {activeTab === "patients" ? (
                      <Link href="/dashboard/patients/new" className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white">
                        Add New Patient
                      </Link>
                    ) : activeTab === "orders" ? (
                      <Link href="/dashboard/orders/new" className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white">
                        Create Order
                      </Link>
                    ) : null}
                    <input
                      value={filters[activeTab] || ""}
                      onChange={(event) => setFilters((prev) => ({ ...prev, [activeTab]: event.target.value }))}
                      placeholder="Filter"
                      className="w-full max-w-xs rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {activeTab === "form_requests" ? (
                  <div className="space-y-3">
                    {filteredFormRequests.map((item) => (
                      <article key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{item.patient_email || "Unknown patient"}</p>
                          <span className={`rounded-full border px-2 py-0.5 text-xs ${statusClasses(item.status)}`}>{item.status}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">{item.request_type} · submitted {formatDate(item.submitted_at)}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Link className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700" href={`/dashboard/form-requests/${item.id}`}>
                            Open review page
                          </Link>
                          <button className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700" type="button" onClick={() => runAction(`form-ai-${item.id}`, () => runFormRequestAi(token, item.id), "AI analysis completed")}
                            disabled={actionLoading === `form-ai-${item.id}`}>
                            Run AI
                          </button>
                          <button className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white" type="button" onClick={() => runAction(`form-approve-${item.id}`, () => approveFormRequest(token, item.id), "Form request approved")}
                            disabled={actionLoading === `form-approve-${item.id}`}>
                            Approve
                          </button>
                        </div>
                      </article>
                    ))}
                    {!filteredFormRequests.length ? <p className="text-sm text-slate-500">No form requests found.</p> : null}

                  </div>
                ) : null}

                {activeTab === "forms" ? (
                  <div className="space-y-3">
                    {filteredBuilderForms.map((item) => (
                      <article key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{item.name}</p>
                          <span className={`rounded-full border px-2 py-0.5 text-xs ${statusClasses(item.status)}`}>{item.status}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">/{item.slug} · {item.service_type?.name || "No service type"} · v{item.version || 1}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Link href={`/dashboard/form-builder?formId=${item.id}`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700">
                            Open in Form Builder
                          </Link>
                          <a href={`http://127.0.0.1:8000/forms/${item.slug}`} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700">
                            Open Live Form
                          </a>
                        </div>
                      </article>
                    ))}
                    {!filteredBuilderForms.length ? <p className="text-sm text-slate-500">No forms found.</p> : null}
                  </div>
                ) : null}

                {activeTab === "follow_ups" ? (
                  <div className="space-y-3">
                    {filteredFollowUps.map((item) => (
                      <article key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{item.patient_email || "Unknown patient"}</p>
                          <span className={`rounded-full border px-2 py-0.5 text-xs ${statusClasses(item.status)}`}>{item.status}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">submitted {formatDate(item.submitted_at)}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700" type="button" onClick={() => openDetail("Follow-up details", () => fetchFollowUpForm(token, item.id))}>
                            View details
                          </button>
                          <button className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700" type="button" onClick={() => runAction(`followup-ai-${item.id}`, () => runFollowUpAi(token, item.id), "Follow-up AI analysis completed")}
                            disabled={actionLoading === `followup-ai-${item.id}`}>
                            Run AI
                          </button>
                        </div>
                      </article>
                    ))}
                    {!filteredFollowUps.length ? <p className="text-sm text-slate-500">No follow-up forms found.</p> : null}
                  </div>
                ) : null}

                {activeTab === "orders" ? (
                  <div className="space-y-3">
                    {filteredOrders.map((item) => (
                      <article key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{item.patient_name || item.patient_email || "Unknown patient"}</p>
                          <span className={`rounded-full border px-2 py-0.5 text-xs ${statusClasses(item.status)}`}>{item.status}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">{item.fulfillment_status} · {formatCurrency(item.total_cents)} · {item.pharmacy_name || "No pharmacy"}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Link className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700" href={`/dashboard/orders/${item.id}`}>
                            Open order page
                          </Link>
                          <button className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700" type="button" onClick={() => runAction(`dispatch-${item.id}`, () => dispatchOrder(token, item.id), "Dispatch queued")}
                            disabled={actionLoading === `dispatch-${item.id}`}>
                            Queue dispatch
                          </button>
                        </div>
                      </article>
                    ))}
                    {!filteredOrders.length ? <p className="text-sm text-slate-500">No orders found.</p> : null}
                  </div>
                ) : null}

                {activeTab === "invoices" ? (
                  <div className="space-y-3">
                    {filteredInvoices.map((item) => (
                      <article key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{item.number}</p>
                          <span className={`rounded-full border px-2 py-0.5 text-xs ${statusClasses(item.status)}`}>{item.status}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">{item.patient_email || "Unknown patient"}</p>
                        <p className="text-sm text-slate-600">Due {formatCurrency(item.amount_due_cents)} · Paid {formatCurrency(item.amount_paid_cents)}</p>
                        <div className="mt-3">
                          <Link href={`/dashboard/invoices/${item.id}`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700">
                            Open invoice page
                          </Link>
                        </div>
                      </article>
                    ))}
                    {!filteredInvoices.length ? <p className="text-sm text-slate-500">No invoices found.</p> : null}
                  </div>
                ) : null}

                {activeTab === "tasks" ? (
                  <div className="space-y-4">
                    <article className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <h3 className="font-semibold text-slate-900">Create task</h3>
                      <div className="mt-3 grid gap-3 md:grid-cols-2">
                        <input value={taskDraft.title} onChange={(event) => setTaskDraft((prev) => ({ ...prev, title: event.target.value }))} placeholder="Task title" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
                        <select value={taskDraft.priority} onChange={(event) => setTaskDraft((prev) => ({ ...prev, priority: event.target.value }))} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                          <option value="low">low</option>
                          <option value="normal">normal</option>
                          <option value="high">high</option>
                          <option value="urgent">urgent</option>
                        </select>
                        <textarea rows={2} value={taskDraft.body} onChange={(event) => setTaskDraft((prev) => ({ ...prev, body: event.target.value }))} placeholder="Task details" className="md:col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
                      </div>
                      <button className="mt-3 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white" type="button" onClick={() => runAction("task-create", async () => {
                        if (!taskDraft.title.trim()) throw new Error("Task title is required");
                        await createTask(token, { title: taskDraft.title, body: taskDraft.body, priority: taskDraft.priority, status: "created" });
                        setTaskDraft({ title: "", body: "", priority: "normal" });
                      }, "Task created")} disabled={actionLoading === "task-create"}>
                        Create task
                      </button>
                    </article>

                    {filteredTasks.map((item) => (
                      <article key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{item.title}</p>
                          <span className={`rounded-full border px-2 py-0.5 text-xs ${statusClasses(item.status)}`}>{item.status}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">{item.priority} · {item.assigned_to_name || "Unassigned"}</p>
                        {item.body ? <p className="text-sm text-slate-600">{item.body}</p> : null}
                        <div className="mt-3">
                          <select value={item.status} onChange={(event) => {
                            const nextStatus = event.target.value;
                            void runAction(`task-update-${item.id}`, () => updateTask(token, item.id, { status: nextStatus }), "Task updated");
                          }} disabled={actionLoading === `task-update-${item.id}`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700">
                            {["created", "in_progress", "blocked", "completed", "closed"].map((status) => (
                              <option key={status} value={status}>{status}</option>
                            ))}
                          </select>
                        </div>
                      </article>
                    ))}
                    {!filteredTasks.length ? <p className="text-sm text-slate-500">No tasks found.</p> : null}
                  </div>
                ) : null}

                {activeTab === "patients" ? (
                  <div className="space-y-3">
                    {filteredPatients.map((item) => (
                      <article key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{[item.first_name, item.last_name].filter(Boolean).join(" ").trim() || item.email}</p>
                          <span className={`rounded-full border px-2 py-0.5 text-xs ${statusClasses(item.status)}`}>{item.status}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">{item.email} · {item.phone || "No phone"}</p>
                        <div className="mt-3">
                          <Link href={`/dashboard/patients/${item.id}`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700">
                            Open profile
                          </Link>
                        </div>
                      </article>
                    ))}
                    {!filteredPatients.length ? <p className="text-sm text-slate-500">No patients found.</p> : null}
                  </div>
                ) : null}

                {activeTab === "catalog" ? (
                  <div className="grid gap-4 lg:grid-cols-3">
                    <article className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">Packages ({catalog?.packages.length || 0})</h3>
                        <Link href="/dashboard/packages/new" className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700">
                          Add package
                        </Link>
                      </div>
                      <div className="mt-3 space-y-2">
                        {(catalog?.packages || []).filter((pkg) => matchesFilter([pkg.name, pkg.pharmacy], filters.catalog || "")).map((pkg) => (
                          <div key={pkg.id} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                            <div className="font-semibold text-slate-900">{pkg.name}</div>
                            <div>{formatCurrency(pkg.base_price_cents)} · {pkg.pharmacy || "No pharmacy"} · {(pkg.items || []).length} items</div>
                            <Link href={`/dashboard/packages/${pkg.id}`} className="mt-2 inline-flex rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700">
                              Open package
                            </Link>
                          </div>
                        ))}
                      </div>
                    </article>

                    <article className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <h3 className="text-sm font-semibold text-slate-900">Medications ({catalog?.medications.length || 0})</h3>
                      <div className="mt-3 space-y-2">
                        {(catalog?.medications || []).filter((m) => matchesFilter([m.name], filters.catalog || "")).map((m) => (
                          <div key={m.id} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">{m.name}</div>
                        ))}
                      </div>
                    </article>

                    <article className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <h3 className="text-sm font-semibold text-slate-900">Pharmacies ({catalog?.pharmacies.length || 0})</h3>
                      <div className="mt-3 space-y-2">
                        {(catalog?.pharmacies || []).filter((p) => matchesFilter([p.name, p.fulfillment_mode, (p.states || []).join(" ")], filters.catalog || "")).map((pharmacy) => (
                          <div key={pharmacy.id} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                            <div className="font-semibold text-slate-900">{pharmacy.name}</div>
                            <div>{pharmacy.fulfillment_mode || "n/a"} · {(pharmacy.states || []).length} states · {(pharmacy.medication_ids || []).length} medications</div>
                            <button className="mt-2 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs" onClick={() => setDetail({
                              title: `${pharmacy.name} availability`,
                              loading: false,
                              data: {
                                fulfillment_mode: pharmacy.fulfillment_mode,
                                state_codes: pharmacy.states,
                                medications: (pharmacy.medication_ids || []).map((id) => medicationsById.get(id) || "Unknown")
                              }
                            })}>
                              View availability
                            </button>
                          </div>
                        ))}
                      </div>
                    </article>
                  </div>
                ) : null}

                {activeTab === "ai_prompts" ? (
                  <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
                    <article className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">Prompt Library</h3>
                        <button
                          type="button"
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
                          onClick={() => createNewAiPromptDraft(aiPromptDraft.target_type || "form_request")}
                        >
                          New prompt
                        </button>
                      </div>
                      <div className="space-y-2">
                        {filteredAiPrompts.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => openAiPromptEditor(item.id)}
                            className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${
                              selectedAiPromptId === item.id ? "border-slate-900 bg-white" : "border-slate-200 bg-white/70"
                            }`}
                          >
                            <p className="font-semibold text-slate-900">{item.name}</p>
                            <p className="text-xs text-slate-600">
                              {item.target_type} · v{item.version} · {item.binding_count || 0} bindings
                            </p>
                          </button>
                        ))}
                        {!filteredAiPrompts.length ? <p className="text-sm text-slate-500">No AI prompts found.</p> : null}
                      </div>
                    </article>

                    <article className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="grid gap-3 md:grid-cols-2">
                        <label className="text-sm">
                          <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Prompt name</span>
                          <input
                            className="w-full rounded-lg border border-slate-300 px-3 py-2"
                            value={aiPromptDraft.name}
                            onChange={(event) => setAiPromptDraft((current) => ({ ...current, name: event.target.value }))}
                            placeholder="Initial consultation summary"
                          />
                        </label>
                        <label className="text-sm">
                          <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Target type</span>
                          <select
                            className="w-full rounded-lg border border-slate-300 px-3 py-2"
                            value={aiPromptDraft.target_type}
                            onChange={(event) =>
                              setAiPromptDraft((current) => ({ ...current, target_type: event.target.value, bindings: current.bindings.map((b) => ({ ...b, form_template_ids: [] })) }))
                            }
                          >
                            {(aiPromptCatalog?.target_types || ["form_request", "follow_up_form"]).map((type) => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-sm md:col-span-2">
                          <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Prompt template</span>
                          <textarea
                            className="min-h-32 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                            value={aiPromptDraft.prompt_template}
                            onChange={(event) => setAiPromptDraft((current) => ({ ...current, prompt_template: event.target.value }))}
                            placeholder={"Summarize for clinician:\n{{form_data.ic_hpi}}\n{{form_data.ic_pmh}}"}
                          />
                        </label>
                      </div>

                      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <h4 className="text-sm font-semibold text-slate-900">Bindings</h4>
                          <button
                            type="button"
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
                            onClick={() =>
                              setAiPromptDraft((current) => ({
                                ...current,
                                bindings: [
                                  ...current.bindings,
                                  { output_key: "", priority: 100, active: true, form_template_ids: [], output_schema: {} }
                                ]
                              }))
                            }
                          >
                            Add binding
                          </button>
                        </div>
                        <div className="space-y-3">
                          {aiPromptDraft.bindings.map((binding, index) => (
                            <div key={`${binding.id || "new"}-${index}`} className="rounded-lg border border-slate-200 bg-white p-3">
                              <div className="grid gap-3 md:grid-cols-2">
                                <label className="text-sm">
                                  <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Output key</span>
                                  <input
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                                    value={binding.output_key}
                                    onChange={(event) => updateBindingDraft(index, { output_key: event.target.value })}
                                    placeholder="intake_summary"
                                  />
                                </label>
                                <label className="text-sm">
                                  <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Priority</span>
                                  <input
                                    type="number"
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                                    value={binding.priority}
                                    onChange={(event) => updateBindingDraft(index, { priority: Number(event.target.value || 100) })}
                                  />
                                </label>
                                <label className="text-sm md:col-span-2">
                                  <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Assigned forms (optional)</span>
                                  <div className="mt-2 flex flex-wrap gap-1">
                                    {builderForms.map((form) => (
                                      <button
                                        key={form.id}
                                        type="button"
                                        className={`rounded-full border px-2 py-0.5 text-[11px] ${
                                          binding.form_template_ids.includes(form.id) ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-slate-50 text-slate-600"
                                        }`}
                                        onClick={() => {
                                          const exists = binding.form_template_ids.includes(form.id);
                                          updateBindingDraft(index, {
                                            form_template_ids: exists
                                              ? binding.form_template_ids.filter((id) => id !== form.id)
                                              : Array.from(new Set([...(binding.form_template_ids || []), form.id]))
                                          });
                                        }}
                                      >
                                        {form.name}
                                      </button>
                                    ))}
                                  </div>
                                </label>
                                <label className="text-sm md:col-span-2">
                                  <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Output schema JSON</span>
                                  <textarea
                                    className="min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                                    value={JSON.stringify(binding.output_schema || {}, null, 2)}
                                    onChange={(event) => {
                                      try {
                                        updateBindingDraft(index, { output_schema: JSON.parse(event.target.value || "{}") });
                                      } catch {
                                        // ignore while typing invalid json
                                      }
                                    }}
                                  />
                                </label>
                              </div>
                              <div className="mt-3 flex items-center justify-between">
                                <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                                  <input
                                    type="checkbox"
                                    checked={binding.active}
                                    onChange={(event) => updateBindingDraft(index, { active: event.target.checked })}
                                  />
                                  Active
                                </label>
                                <button
                                  type="button"
                                  className="rounded-lg border border-rose-300 bg-rose-50 px-2 py-1 text-xs text-rose-700"
                                  onClick={() =>
                                    setAiPromptDraft((current) => ({
                                      ...current,
                                      bindings: current.bindings.filter((_, idx) => idx !== index)
                                    }))
                                  }
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
                          onClick={saveAiPromptDraft}
                          disabled={selectedAiPromptDetailLoading || Boolean(actionLoading && actionLoading.includes("ai-prompt"))}
                        >
                          Save prompt
                        </button>
                        {aiPromptDraft.id ? (
                          <button
                            type="button"
                            className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700"
                            onClick={removeAiPrompt}
                            disabled={Boolean(actionLoading && actionLoading.includes("ai-prompt"))}
                          >
                            Delete prompt
                          </button>
                        ) : null}
                        <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm">
                          <input
                            type="checkbox"
                            checked={aiPromptDraft.active}
                            onChange={(event) => setAiPromptDraft((current) => ({ ...current, active: event.target.checked }))}
                          />
                          Active
                        </label>
                      </div>
                    </article>
                  </div>
                ) : null}

                {activeTab === "email_logs" ? (
                  <div className="space-y-3">
                    {filteredEmailLogs.map((item) => (
                      <article key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{item.template_key || "template"}</p>
                          <span className={`rounded-full border px-2 py-0.5 text-xs ${statusClasses(item.status)}`}>{item.status}</span>
                        </div>
                        <p className="text-sm text-slate-600">{item.patient_email || "Unknown patient"} · {formatDate(item.created_at)}</p>
                        <button className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700" onClick={() => openDetail("Email log details", () => fetchEmailLog(token, item.id))}>
                          View details
                        </button>
                      </article>
                    ))}
                    {!filteredEmailLogs.length ? <p className="text-sm text-slate-500">No email logs found.</p> : null}
                  </div>
                ) : null}

                {activeTab === "sms_logs" ? (
                  <div className="space-y-3">
                    {filteredSmsLogs.map((item) => (
                      <article key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{item.template_key || "template"}</p>
                          <span className={`rounded-full border px-2 py-0.5 text-xs ${statusClasses(item.status)}`}>{item.status}</span>
                        </div>
                        <p className="text-sm text-slate-600">{item.patient_email || "Unknown patient"} · {formatDate(item.created_at)}</p>
                        <button className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700" onClick={() => openDetail("SMS log details", () => fetchSmsLog(token, item.id))}>
                          View details
                        </button>
                      </article>
                    ))}
                    {!filteredSmsLogs.length ? <p className="text-sm text-slate-500">No SMS logs found.</p> : null}
                  </div>
                ) : null}

                {activeTab === "api_logs" ? (
                  <div className="space-y-3">
                    {filteredApiLogs.map((item) => (
                      <article key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{item.provider || "provider"}</p>
                          <span className={`rounded-full border px-2 py-0.5 text-xs ${statusClasses(String(item.status_code || ""))}`}>{item.status_code || "-"}</span>
                        </div>
                        <p className="text-sm text-slate-600">{item.kind} · {item.endpoint || "-"} · {item.latency_ms || 0} ms</p>
                        <button className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700" onClick={() => openDetail("API log details", () => fetchApiLog(token, item.id))}>
                          View details
                        </button>
                      </article>
                    ))}
                    {!filteredApiLogs.length ? <p className="text-sm text-slate-500">No API logs found.</p> : null}
                  </div>
                ) : null}

                {activeTab === "users" ? (
                  <div className="space-y-3">
                    {filteredUsers.map((item) => (
                      <article key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{[item.first_name, item.last_name].filter(Boolean).join(" ") || item.email}</p>
                          <span className={`rounded-full border px-2 py-0.5 text-xs ${statusClasses(item.active ? "active" : "inactive")}`}>{item.active ? "active" : "inactive"}</span>
                        </div>
                        <p className="text-sm text-slate-600">{item.email} · {(item.roles || []).join(", ") || "no roles"}</p>
                        <button className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700" onClick={() => openDetail("User details", () => fetchUser(token, item.id))}>
                          View details
                        </button>
                      </article>
                    ))}
                    {!filteredUsers.length ? <p className="text-sm text-slate-500">No users found.</p> : null}
                  </div>
                ) : null}
              </section>
            ) : null}
          </section>
        </div>
      </main>

      {detail ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={() => setDetail(null)}>
          <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h3 className="text-lg font-semibold text-slate-900">{detail.title}</h3>
              <button className="rounded-md border border-slate-200 px-2 py-1 text-sm" onClick={() => setDetail(null)}>Close</button>
            </div>
            <div className="max-h-[70vh] overflow-auto p-4">
              {detail.loading ? <p className="text-sm text-slate-500">Loading details...</p> : null}
              {detail.data && !detail.loading ? (
                <div className="space-y-3">
                  {Object.entries(detail.data)
                    .filter(([key]) => !key.endsWith("_id") && key !== "id")
                    .map(([key, value]) => (
                      <div key={key} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="mb-1 text-xs uppercase tracking-[0.1em] text-slate-500">{key.replace(/_/g, " ")}</p>
                        <div className="text-sm text-slate-800">{renderValue(value)}</div>
                      </div>
                    ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
