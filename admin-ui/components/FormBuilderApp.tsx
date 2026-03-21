"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  ApiEnvelope,
  FormField,
  FormRecord,
  FormSchema,
  FormScreen,
  NextLogicRule,
  SelectOption
} from "@/lib/types";

const SCREEN_TYPES = [
  "content",
  "single_select",
  "multi_select",
  "autocomplete",
  "composite",
  "text",
  "number",
  "date",
  "consent",
  "interstitial",
  "review",
  "terminal",
  "auth_gate",
  "payment_gate"
];

const FIELD_TYPES = [
  "text",
  "email",
  "password",
  "number",
  "single_select",
  "multi_select",
  "checkbox",
  "consent_item"
];

const DASHBOARD_TOKEN_STORAGE_KEY = "dashboard_token";
const PUBLIC_FORMS_BASE_URL = (process.env.NEXT_PUBLIC_PUBLIC_FORMS_BASE_URL || "http://127.0.0.1:8000").replace(
  /\/$/,
  ""
);

const DEFAULT_SCHEMA: FormSchema = {
  meta: {
    product: "New Program",
    version: "1.0.0"
  },
  screens: [
    {
      id: "welcome",
      type: "content",
      headline: "Welcome",
      body: "Start building your backend-driven form flow.",
      cta_primary: { label: "Continue" },
      next: "complete"
    } as FormScreen,
    {
      id: "complete",
      type: "terminal",
      title: "Done",
      body: "Submission complete"
    } as FormScreen
  ]
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function createEmptyForm(): FormRecord {
  return {
    slug: "",
    name: "",
    description: "",
    status: "draft",
    schema: clone(DEFAULT_SCHEMA),
    settings: {},
    metadata: {}
  };
}

function getApiErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Unexpected error";
}

interface LoginForm {
  email: string;
  password: string;
}

interface CatalogMedication {
  id: string;
  name: string;
  slug: string;
}

interface CatalogPackageItem {
  id: string;
  item_type: string;
  title: string;
  sku?: string;
  quantity?: number;
  is_primary?: boolean;
  medication_id?: string;
  unit_price_cents?: number;
}

interface CatalogPackage {
  id: string;
  name: string;
  service_type?: string;
  base_price_cents?: number;
  pharmacy?: string;
  items: CatalogPackageItem[];
}

interface DashboardCatalog {
  packages: CatalogPackage[];
  medications: CatalogMedication[];
  pharmacies: Array<{ id: string; name: string; fulfillment_mode?: string }>;
}

interface CatalogAssignments {
  package_ids: string[];
  medication_ids: string[];
  upsell_item_ids: string[];
}

interface ServiceTypeOption {
  id: string;
  name: string;
  slug: string;
  active?: boolean;
}

function normalizeStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || "").trim()).filter(Boolean);
  }

  if (!value) return [];
  return String(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function FormBuilderApp({ initialFormId }: { initialFormId?: string }) {
  const [token, setToken] = useState("");
  const [loginForm, setLoginForm] = useState<LoginForm>({ email: "", password: "" });
  const [forms, setForms] = useState<FormRecord[]>([]);
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null);
  const [draft, setDraft] = useState<FormRecord | null>(null);
  const [catalog, setCatalog] = useState<DashboardCatalog | null>(null);
  const [serviceTypes, setServiceTypes] = useState<ServiceTypeOption[]>([]);
  const [schemaText, setSchemaText] = useState("");
  const [settingsText, setSettingsText] = useState("{}");
  const [metadataText, setMetadataText] = useState("{}");
  const [loadingForms, setLoadingForms] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [loadingServiceTypes, setLoadingServiceTypes] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const selectedSummary = useMemo(
    () => forms.find((item) => item.id === selectedFormId) || null,
    [forms, selectedFormId]
  );

  const catalogAssignments = useMemo<CatalogAssignments>(() => {
    if (!draft) {
      return {
        package_ids: [],
        medication_ids: [],
        upsell_item_ids: []
      };
    }

    const settings = (draft.settings || {}) as Record<string, unknown>;
    const raw = (settings.catalog_assignments || {}) as Record<string, unknown>;

    return {
      package_ids: normalizeStringArray(raw.package_ids),
      medication_ids: normalizeStringArray(raw.medication_ids),
      upsell_item_ids: normalizeStringArray(raw.upsell_item_ids)
    };
  }, [draft]);

  const catalogUpsells = useMemo(() => {
    if (!catalog?.packages?.length) return [];

    const rows: Array<{
      id: string;
      title: string;
      package_name: string;
      package_id: string;
      unit_price_cents?: number;
    }> = [];

    catalog.packages.forEach((pkg) => {
      (pkg.items || [])
        .filter((item) => item.item_type === "addon")
        .forEach((item) => {
          rows.push({
            id: item.id,
            title: item.title,
            package_name: pkg.name,
            package_id: pkg.id,
            unit_price_cents: item.unit_price_cents
          });
        });
    });

    return rows;
  }, [catalog]);

  useEffect(() => {
    const stored = window.localStorage.getItem(DASHBOARD_TOKEN_STORAGE_KEY) || "";
    if (stored) setToken(stored);
  }, []);

  useEffect(() => {
    if (!draft) {
      setSchemaText("");
      setSettingsText("{}");
      setMetadataText("{}");
      return;
    }

    setSchemaText(JSON.stringify(draft.schema || { screens: [] }, null, 2));
    setSettingsText(JSON.stringify(draft.settings || {}, null, 2));
    setMetadataText(JSON.stringify(draft.metadata || {}, null, 2));
  }, [draft]);

  const apiRequest = useCallback(
    async <T,>(
      path: string,
      options?: {
        method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
        body?: unknown;
        authToken?: string;
      }
    ): Promise<ApiEnvelope<T>> => {
      const method = options?.method || "GET";
      const authToken = options?.authToken ?? token;
      const response = await fetch(`/api/rails${path}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
        },
        body: options?.body ? JSON.stringify(options.body) : undefined,
        cache: "no-store"
      });

      const raw = await response.text();
      let json: ApiEnvelope<T> | null = null;

      try {
        json = raw ? (JSON.parse(raw) as ApiEnvelope<T>) : null;
      } catch {
        throw new Error(raw || `Request failed (${response.status})`);
      }

      if (!response.ok || !json?.success) {
        const firstError = json?.errors?.[0];
        throw new Error(firstError?.message || `Request failed (${response.status})`);
      }

      return json;
    },
    [token]
  );

  const resetNotifications = () => {
    setMessage("");
    setErrorMessage("");
  };

  const persistToken = (value: string) => {
    setToken(value);
    if (value) {
      window.localStorage.setItem(DASHBOARD_TOKEN_STORAGE_KEY, value);
    } else {
      window.localStorage.removeItem(DASHBOARD_TOKEN_STORAGE_KEY);
    }
  };

  const handleLogout = () => {
    persistToken("");
    setForms([]);
    setCatalog(null);
    setDraft(null);
    setSelectedFormId(null);
    resetNotifications();
  };

  const fetchForms = useCallback(async () => {
    if (!token) return;

    try {
      setLoadingForms(true);
      const payload = await apiRequest<{ forms: FormRecord[] }>("/api/v1/dashboard/form_builder/forms");
      setForms(payload.data.forms || []);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setLoadingForms(false);
    }
  }, [apiRequest, token]);

  const fetchCatalog = useCallback(async () => {
    if (!token) return;

    try {
      setLoadingCatalog(true);
      const payload = await apiRequest<DashboardCatalog>("/api/v1/dashboard/catalog");
      setCatalog(payload.data);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setLoadingCatalog(false);
    }
  }, [apiRequest, token]);

  const fetchServiceTypes = useCallback(async () => {
    if (!token) return;

    try {
      setLoadingServiceTypes(true);
      const payload = await apiRequest<ServiceTypeOption[]>("/api/v1/dashboard/service_types?per_page=100");
      setServiceTypes(payload.data || []);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setLoadingServiceTypes(false);
    }
  }, [apiRequest, token]);

  const fetchFormDetails = useCallback(
    async (id: string) => {
      resetNotifications();
      try {
        const payload = await apiRequest<{ form: FormRecord }>(`/api/v1/dashboard/form_builder/forms/${id}`);
        const item = payload.data.form;
        setDraft({
          ...item,
          schema: item.schema || { screens: [] },
          settings: item.settings || {},
          metadata: item.metadata || {}
        });
        setSelectedFormId(item.id || null);
      } catch (error) {
        setErrorMessage(getApiErrorMessage(error));
      }
    },
    [apiRequest]
  );

  useEffect(() => {
    if (!token) return;
    fetchForms().catch(() => undefined);
    fetchCatalog().catch(() => undefined);
    fetchServiceTypes().catch(() => undefined);
  }, [token, fetchForms, fetchCatalog, fetchServiceTypes]);

  useEffect(() => {
    if (!initialFormId || !forms.length) return;
    const exists = forms.some((item) => item.id === initialFormId);
    if (!exists) return;
    if (selectedFormId === initialFormId) return;
    fetchFormDetails(initialFormId).catch(() => undefined);
  }, [initialFormId, forms, selectedFormId, fetchFormDetails]);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    resetNotifications();

    try {
      const payload = await apiRequest<{ token: string }>("/api/v1/dashboard/auth/login", {
        method: "POST",
        authToken: "",
        body: {
          auth: {
            email: loginForm.email,
            password: loginForm.password
          }
        }
      });

      const nextToken = payload.data.token;
      if (!nextToken) throw new Error("No token returned from login");

      persistToken(nextToken);
      setMessage("Logged in. You can now load and edit builder forms.");
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    }
  };

  const initializeNewForm = () => {
    resetNotifications();
    const next = createEmptyForm();
    next.name = "Untitled Form";
    next.slug = `untitled-form-${Date.now()}`;
    next.service_type_id = serviceTypes[0]?.id;
    setDraft(next);
    setSelectedFormId(null);
  };

  const duplicateCurrentForm = () => {
    if (!draft) return;

    resetNotifications();
    const next = clone(draft);
    next.id = undefined;
    next.status = "draft";
    next.version = undefined;
    next.published_at = null;
    next.slug = `${next.slug || slugify(next.name || "new-form")}-copy-${Date.now()}`;
    next.name = `${next.name || "Untitled"} Copy`;
    setDraft(next);
    setSelectedFormId(null);
  };

  const updateDraft = (updater: (current: FormRecord) => FormRecord) => {
    setDraft((previous) => {
      if (!previous) return previous;
      return updater(clone(previous));
    });
  };

  const toggleCatalogAssignment = (
    key: keyof CatalogAssignments,
    value: string,
    checked: boolean
  ) => {
    updateDraft((current) => {
      const settings = (current.settings || {}) as Record<string, unknown>;
      const raw = (settings.catalog_assignments || {}) as Record<string, unknown>;
      const currentIds = normalizeStringArray(raw[key]);

      const nextIds = checked
        ? Array.from(new Set([ ...currentIds, value ]))
        : currentIds.filter((entry) => entry !== value);

      current.settings = {
        ...settings,
        catalog_assignments: {
          ...raw,
          [key]: nextIds
        }
      };

      return current;
    });
  };

  const parseRawEditors = (): {
    schema: FormSchema;
    settings: Record<string, unknown>;
    metadata: Record<string, unknown>;
  } | null => {
    try {
      const parsedSchema = JSON.parse(schemaText) as FormSchema;
      const parsedSettings = JSON.parse(settingsText || "{}") as Record<string, unknown>;
      const parsedMetadata = JSON.parse(metadataText || "{}") as Record<string, unknown>;

      if (!Array.isArray(parsedSchema.screens) || parsedSchema.screens.length === 0) {
        throw new Error("schema.screens must be a non-empty array");
      }

      return {
        schema: parsedSchema,
        settings: parsedSettings,
        metadata: parsedMetadata
      };
    } catch (error) {
      setErrorMessage(`JSON parse error: ${getApiErrorMessage(error)}`);
      return null;
    }
  };

  const applyRawJsonEditors = (): boolean => {
    if (!draft) return false;

    const parsed = parseRawEditors();
    if (!parsed) return false;

    setDraft((previous) => {
      if (!previous) return previous;
      const next = clone(previous);
      next.schema = parsed.schema;
      next.settings = parsed.settings;
      next.metadata = parsed.metadata;
      return next;
    });
    setMessage("Raw JSON applied to visual editor.");
    return true;
  };

  const saveDraft = async () => {
    if (!draft) return;

    resetNotifications();
    if (!draft.name.trim()) {
      setErrorMessage("Form name is required");
      return;
    }

    if (!draft.slug.trim()) {
      setErrorMessage("Form slug is required");
      return;
    }

    const parsed = parseRawEditors();
    if (!parsed) return;

    const current = clone(draft);
    current.schema = parsed.schema;
    current.settings = parsed.settings;
    current.metadata = parsed.metadata;

    try {
      setSaving(true);

      const payload = {
        form: {
          slug: current.slug,
          name: current.name,
          description: current.description,
          status: current.status,
          service_type_id: current.service_type_id,
          schema: current.schema,
          settings: current.settings || {},
          metadata: current.metadata || {}
        }
      };

      const response = current.id
        ? await apiRequest<{ form: FormRecord }>(`/api/v1/dashboard/form_builder/forms/${current.id}`, {
            method: "PATCH",
            body: payload
          })
        : await apiRequest<{ form: FormRecord }>("/api/v1/dashboard/form_builder/forms", {
            method: "POST",
            body: payload
          });

      const saved = response.data.form;
      setDraft({
        ...saved,
        schema: saved.schema || { screens: [] },
        settings: saved.settings || {},
        metadata: saved.metadata || {}
      });
      setSelectedFormId(saved.id || null);
      setMessage("Form saved.");
      await fetchForms();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const changeFormStatus = async (action: "publish" | "archive") => {
    if (!draft?.id) {
      setErrorMessage("Save the form first.");
      return;
    }

    resetNotifications();
    try {
      setSaving(true);
      const response = await apiRequest<{ form: FormRecord }>(
        `/api/v1/dashboard/form_builder/forms/${draft.id}/${action}`,
        {
          method: "POST"
        }
      );

      const next = response.data.form;
      setDraft((previous) => {
        if (!previous) return previous;
        return {
          ...previous,
          ...next,
          schema: previous.schema,
          settings: previous.settings || {},
          metadata: previous.metadata || {}
        };
      });
      setMessage(action === "publish" ? "Form published." : "Form archived.");
      await fetchForms();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const addScreen = (type = "single_select") => {
    updateDraft((current) => {
      const id = `${type}_${Date.now()}`;
      const base: FormScreen = {
        id,
        type,
        title: "",
        next: ""
      };

      if (type === "content") {
        base.headline = "";
        base.body = "";
      }

      if (["single_select", "multi_select", "autocomplete"].includes(type)) {
        base.required = true;
        base.options = [
          {
            value: "option_1",
            label: "Option 1"
          }
        ];
      }

      if (type === "composite") {
        base.fields = [];
      }

      current.schema.screens.push(base);
      return current;
    });
  };

  const updateScreen = (screenIndex: number, updater: (screen: FormScreen) => FormScreen) => {
    updateDraft((current) => {
      current.schema.screens[screenIndex] = updater(current.schema.screens[screenIndex]);
      return current;
    });
  };

  const removeScreen = (screenIndex: number) => {
    updateDraft((current) => {
      current.schema.screens.splice(screenIndex, 1);
      return current;
    });
  };

  const moveScreen = (screenIndex: number, direction: -1 | 1) => {
    updateDraft((current) => {
      const targetIndex = screenIndex + direction;
      if (targetIndex < 0 || targetIndex >= current.schema.screens.length) return current;
      const screens = current.schema.screens;
      [screens[screenIndex], screens[targetIndex]] = [screens[targetIndex], screens[screenIndex]];
      return current;
    });
  };

  const addOption = (screenIndex: number) => {
    updateScreen(screenIndex, (screen) => {
      const next = clone(screen);
      if (!next.options) next.options = [];
      const nextNumber = next.options.length + 1;
      next.options.push({ value: `option_${nextNumber}`, label: `Option ${nextNumber}` });
      return next;
    });
  };

  const updateOption = (
    screenIndex: number,
    optionIndex: number,
    key: keyof SelectOption,
    value: string | boolean
  ) => {
    updateScreen(screenIndex, (screen) => {
      const next = clone(screen);
      if (!next.options) next.options = [];
      const option = next.options[optionIndex] || { value: "", label: "" };
      next.options[optionIndex] = {
        ...option,
        [key]: value
      };
      return next;
    });
  };

  const removeOption = (screenIndex: number, optionIndex: number) => {
    updateScreen(screenIndex, (screen) => {
      const next = clone(screen);
      if (!next.options) return next;
      next.options.splice(optionIndex, 1);
      return next;
    });
  };

  const addNextLogicRule = (screenIndex: number) => {
    updateScreen(screenIndex, (screen) => {
      const next = clone(screen);
      if (!next.next_logic) next.next_logic = [];
      next.next_logic.push({ if: "", go_to: "" } as NextLogicRule);
      return next;
    });
  };

  const updateNextLogicRule = (
    screenIndex: number,
    ruleIndex: number,
    key: keyof NextLogicRule,
    value: string
  ) => {
    updateScreen(screenIndex, (screen) => {
      const next = clone(screen);
      if (!next.next_logic) next.next_logic = [];
      const rule = next.next_logic[ruleIndex] || {};
      next.next_logic[ruleIndex] = {
        ...rule,
        [key]: value
      };
      return next;
    });
  };

  const removeNextLogicRule = (screenIndex: number, ruleIndex: number) => {
    updateScreen(screenIndex, (screen) => {
      const next = clone(screen);
      if (!next.next_logic) return next;
      next.next_logic.splice(ruleIndex, 1);
      return next;
    });
  };

  const addField = (screenIndex: number) => {
    updateScreen(screenIndex, (screen) => {
      const next = clone(screen);
      if (!next.fields) next.fields = [];
      next.fields.push({
        id: `field_${Date.now()}`,
        type: "text",
        label: "",
        required: false
      } as FormField);
      return next;
    });
  };

  const updateField = (
    screenIndex: number,
    fieldIndex: number,
    key: keyof FormField,
    value: string | boolean | SelectOption[]
  ) => {
    updateScreen(screenIndex, (screen) => {
      const next = clone(screen);
      if (!next.fields) next.fields = [];
      const field = next.fields[fieldIndex] || ({ id: "", type: "text" } as FormField);
      next.fields[fieldIndex] = {
        ...field,
        [key]: value
      };
      return next;
    });
  };

  const removeField = (screenIndex: number, fieldIndex: number) => {
    updateScreen(screenIndex, (screen) => {
      const next = clone(screen);
      if (!next.fields) return next;
      next.fields.splice(fieldIndex, 1);
      return next;
    });
  };

  const addFieldOption = (screenIndex: number, fieldIndex: number) => {
    updateScreen(screenIndex, (screen) => {
      const next = clone(screen);
      if (!next.fields) next.fields = [];
      const field = next.fields[fieldIndex] || ({ id: "", type: "single_select" } as FormField);
      if (!field.options) field.options = [];
      const number = field.options.length + 1;
      field.options.push({ value: `value_${number}`, label: `Option ${number}` });
      next.fields[fieldIndex] = field;
      return next;
    });
  };

  const updateFieldOption = (
    screenIndex: number,
    fieldIndex: number,
    optionIndex: number,
    key: keyof SelectOption,
    value: string
  ) => {
    updateScreen(screenIndex, (screen) => {
      const next = clone(screen);
      if (!next.fields) next.fields = [];
      const field = next.fields[fieldIndex] || ({ id: "", type: "single_select", options: [] } as FormField);
      if (!field.options) field.options = [];
      const option = field.options[optionIndex] || { value: "", label: "" };
      field.options[optionIndex] = {
        ...option,
        [key]: value
      };
      next.fields[fieldIndex] = field;
      return next;
    });
  };

  const removeFieldOption = (screenIndex: number, fieldIndex: number, optionIndex: number) => {
    updateScreen(screenIndex, (screen) => {
      const next = clone(screen);
      if (!next.fields) next.fields = [];
      const field = next.fields[fieldIndex];
      if (!field?.options) return next;
      field.options.splice(optionIndex, 1);
      return next;
    });
  };

  if (!token) {
    return (
      <main className="auth-shell">
        <section className="card auth-card">
          <h1>Form Builder UI</h1>
          <p>Sign in with dashboard credentials to create/update form templates in Rails.</p>
          <form onSubmit={handleLogin} className="stack">
            <label>
              Email
              <input
                type="email"
                value={loginForm.email}
                onChange={(event) =>
                  setLoginForm((previous) => ({
                    ...previous,
                    email: event.target.value
                  }))
                }
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={loginForm.password}
                onChange={(event) =>
                  setLoginForm((previous) => ({
                    ...previous,
                    password: event.target.value
                  }))
                }
                required
              />
            </label>
            <button type="submit" className="btn btn-primary">
              Login
            </button>
          </form>
          <p className="muted">
            Optional env: <code>RAILS_API_BASE_URL</code> for Next proxy target (default: <code>http://127.0.0.1:3000</code>)
          </p>
          {errorMessage ? <p className="error-box">{errorMessage}</p> : null}
        </section>
      </main>
    );
  }

  return (
    <main className="builder-shell">
      <header className="toolbar">
        <div>
          <h1>Telemedicine Form Builder</h1>
          <p>Build intake flows visually and save to Rails DB-backed templates.</p>
        </div>
        <div className="toolbar-actions">
          <a className="btn" href={`${PUBLIC_FORMS_BASE_URL}/forms`} target="_blank" rel="noreferrer">
            Live Routes
          </a>
          <button className="btn" onClick={() => fetchForms()} disabled={loadingForms}>
            Refresh
          </button>
          <button className="btn" onClick={initializeNewForm}>
            New Form
          </button>
          <button className="btn" onClick={duplicateCurrentForm} disabled={!draft}>
            Duplicate
          </button>
          <button className="btn btn-primary" onClick={saveDraft} disabled={!draft || saving}>
            {saving ? "Saving..." : "Save"}
          </button>
          <button className="btn" onClick={() => changeFormStatus("publish")} disabled={!draft?.id || saving}>
            Publish
          </button>
          <button className="btn" onClick={() => changeFormStatus("archive")} disabled={!draft?.id || saving}>
            Archive
          </button>
          <button className="btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {message ? <p className="message-box">{message}</p> : null}
      {errorMessage ? <p className="error-box">{errorMessage}</p> : null}

      <section className="grid-layout">
        <aside className="panel form-list-panel">
          <div className="panel-header">
            <h2>Forms</h2>
            <span>{loadingForms ? "Loading..." : `${forms.length} total`}</span>
          </div>
          <div className="list-scroll">
            {forms.map((item) => (
              <div key={item.id} className={`list-item ${selectedFormId === item.id ? "active" : ""}`}>
                <button className="link-button" onClick={() => item.id && fetchFormDetails(item.id)}>
                  <strong>{item.name || item.slug}</strong>
                  <small>{item.slug}</small>
                  <small>{item.service_type?.name || "Unassigned service"}</small>
                  <small>
                    {item.status} {item.version ? `v${item.version}` : ""}
                  </small>
                </button>
                <a
                  className="mini-link"
                  href={`${PUBLIC_FORMS_BASE_URL}/forms/${item.slug}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open live
                </a>
                <a
                  className="mini-link"
                  href={`${PUBLIC_FORMS_BASE_URL}/forms/${item.slug}/preview`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open preview
                </a>
              </div>
            ))}
            {!forms.length && <p className="muted">No forms found.</p>}
          </div>
        </aside>

        <section className="panel editor-panel">
          {!draft ? (
            <div className="empty-state">
              <p>Select a form from the left or click <strong>New Form</strong>.</p>
            </div>
          ) : (
            <>
              <div className="panel-header">
                <h2>{draft.name || "Untitled form"}</h2>
                <span>{draft.id ? `ID: ${draft.id}` : "Unsaved"}</span>
              </div>

              <div className="section">
                <h3>Form Metadata</h3>
                <div className="field-grid">
                  <label>
                    Name
                    <input
                      value={draft.name}
                      onChange={(event) =>
                        updateDraft((current) => {
                          current.name = event.target.value;
                          if (!current.slug) current.slug = slugify(event.target.value);
                          return current;
                        })
                      }
                    />
                  </label>

                  <label>
                    Slug
                    <input
                      value={draft.slug}
                      onChange={(event) =>
                        updateDraft((current) => {
                          current.slug = slugify(event.target.value);
                          return current;
                        })
                      }
                    />
                  </label>

                  <label>
                    Status
                    <select
                      value={draft.status}
                      onChange={(event) =>
                        updateDraft((current) => {
                          current.status = event.target.value as FormRecord["status"];
                          return current;
                        })
                      }
                    >
                      <option value="draft">draft</option>
                      <option value="active">active</option>
                      <option value="archived">archived</option>
                    </select>
                  </label>

                  <label>
                    Service Type
                    <select
                      value={draft.service_type_id || ""}
                      onChange={(event) =>
                        updateDraft((current) => {
                          current.service_type_id = event.target.value || undefined;
                          return current;
                        })
                      }
                    >
                      <option value="">{loadingServiceTypes ? "Loading..." : "Select service type"}</option>
                      {serviceTypes.map((serviceType) => (
                        <option key={serviceType.id} value={serviceType.id}>
                          {serviceType.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="full-width">
                    Description
                    <textarea
                      value={draft.description || ""}
                      rows={2}
                      onChange={(event) =>
                        updateDraft((current) => {
                          current.description = event.target.value;
                          return current;
                        })
                      }
                    />
                  </label>
                </div>
              </div>

              <div className="section">
                <div className="section-header">
                  <h3>Catalog Assignment</h3>
                  <div className="inline-actions">
                    <button className="btn btn-small" onClick={() => fetchCatalog()} disabled={loadingCatalog}>
                      {loadingCatalog ? "Refreshing..." : "Refresh Catalog"}
                    </button>
                  </div>
                </div>
                <p className="muted">
                  Assign medications, packages, and upsell products to this form. The live runtime will only show
                  assigned items.
                </p>

                {!catalog ? (
                  <p className="muted">Catalog not loaded yet.</p>
                ) : (
                  <div className="catalog-grid">
                    <div className="catalog-group">
                      <h4>Medications ({catalog.medications.length})</h4>
                      <div className="catalog-list">
                        {catalog.medications.map((medication) => (
                          <label key={medication.id} className="catalog-item">
                            <input
                              type="checkbox"
                              checked={catalogAssignments.medication_ids.includes(medication.id)}
                              onChange={(event) =>
                                toggleCatalogAssignment("medication_ids", medication.id, event.target.checked)
                              }
                            />
                            <span>{medication.name}</span>
                          </label>
                        ))}
                        {!catalog.medications.length ? <p className="muted">No medications found.</p> : null}
                      </div>
                    </div>

                    <div className="catalog-group">
                      <h4>Packages ({catalog.packages.length})</h4>
                      <div className="catalog-list">
                        {catalog.packages.map((pkg) => (
                          <label key={pkg.id} className="catalog-item">
                            <input
                              type="checkbox"
                              checked={catalogAssignments.package_ids.includes(pkg.id)}
                              onChange={(event) =>
                                toggleCatalogAssignment("package_ids", pkg.id, event.target.checked)
                              }
                            />
                            <span>
                              {pkg.name} ({pkg.service_type}) - ${(Number(pkg.base_price_cents || 0) / 100).toFixed(2)}
                            </span>
                          </label>
                        ))}
                        {!catalog.packages.length ? <p className="muted">No packages found.</p> : null}
                      </div>
                    </div>

                    <div className="catalog-group">
                      <h4>Upsell Products ({catalogUpsells.length})</h4>
                      <div className="catalog-list">
                        {catalogUpsells.map((upsell) => (
                          <label key={upsell.id} className="catalog-item">
                            <input
                              type="checkbox"
                              checked={catalogAssignments.upsell_item_ids.includes(upsell.id)}
                              onChange={(event) =>
                                toggleCatalogAssignment("upsell_item_ids", upsell.id, event.target.checked)
                              }
                            />
                            <span>
                              {upsell.title} ({upsell.package_name}) - $
                              {(Number(upsell.unit_price_cents || 0) / 100).toFixed(2)}
                            </span>
                          </label>
                        ))}
                        {!catalogUpsells.length ? <p className="muted">No upsell products found.</p> : null}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="section">
                <div className="section-header">
                  <h3>Screens</h3>
                  <div className="inline-actions">
                    <select id="add-screen-type" defaultValue="single_select">
                      {SCREEN_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                    <button
                      className="btn"
                      onClick={() => {
                        const picker = document.getElementById("add-screen-type") as HTMLSelectElement | null;
                        addScreen(picker?.value || "single_select");
                      }}
                    >
                      Add Screen
                    </button>
                  </div>
                </div>

                <div className="stack">
                  {draft.schema.screens.map((screen, screenIndex) => {
                    const isSelectScreen = ["single_select", "multi_select", "autocomplete"].includes(screen.type);
                    const isComposite = screen.type === "composite";

                    return (
                      <article key={`${screen.id}-${screenIndex}`} className="screen-card">
                        <div className="screen-head">
                          <strong>{screen.id || `screen_${screenIndex + 1}`}</strong>
                          <div className="inline-actions">
                            <button className="btn btn-small" onClick={() => moveScreen(screenIndex, -1)}>
                              ↑
                            </button>
                            <button className="btn btn-small" onClick={() => moveScreen(screenIndex, 1)}>
                              ↓
                            </button>
                            <button className="btn btn-small btn-danger" onClick={() => removeScreen(screenIndex)}>
                              Remove
                            </button>
                          </div>
                        </div>

                        <div className="field-grid">
                          <label>
                            Screen ID
                            <input
                              value={screen.id}
                              onChange={(event) =>
                                updateScreen(screenIndex, (current) => ({
                                  ...current,
                                  id: event.target.value
                                }))
                              }
                            />
                          </label>

                          <label>
                            Type
                            <select
                              value={screen.type}
                              onChange={(event) =>
                                updateScreen(screenIndex, (current) => ({
                                  ...current,
                                  type: event.target.value
                                }))
                              }
                            >
                              {SCREEN_TYPES.map((type) => (
                                <option key={type} value={type}>
                                  {type}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label>
                            Next Screen ID
                            <input
                              value={screen.next || ""}
                              onChange={(event) =>
                                updateScreen(screenIndex, (current) => ({
                                  ...current,
                                  next: event.target.value
                                }))
                              }
                            />
                          </label>

                          <label>
                            Phase
                            <input
                              value={screen.phase || ""}
                              onChange={(event) =>
                                updateScreen(screenIndex, (current) => ({
                                  ...current,
                                  phase: event.target.value
                                }))
                              }
                            />
                          </label>

                          <label>
                            Title
                            <input
                              value={screen.title || ""}
                              onChange={(event) =>
                                updateScreen(screenIndex, (current) => ({
                                  ...current,
                                  title: event.target.value
                                }))
                              }
                            />
                          </label>

                          <label>
                            Headline
                            <input
                              value={screen.headline || ""}
                              onChange={(event) =>
                                updateScreen(screenIndex, (current) => ({
                                  ...current,
                                  headline: event.target.value
                                }))
                              }
                            />
                          </label>

                          <label className="full-width">
                            Body
                            <textarea
                              rows={2}
                              value={screen.body || ""}
                              onChange={(event) =>
                                updateScreen(screenIndex, (current) => ({
                                  ...current,
                                  body: event.target.value
                                }))
                              }
                            />
                          </label>
                        </div>

                        <div className="inline-actions wrap">
                          <label className="check-label">
                            <input
                              type="checkbox"
                              checked={Boolean(screen.required)}
                              onChange={(event) =>
                                updateScreen(screenIndex, (current) => ({
                                  ...current,
                                  required: event.target.checked
                                }))
                              }
                            />
                            Required
                          </label>

                          <label className="check-label">
                            <input
                              type="checkbox"
                              checked={Boolean(screen.requires_auth)}
                              onChange={(event) =>
                                updateScreen(screenIndex, (current) => ({
                                  ...current,
                                  requires_auth: event.target.checked
                                }))
                              }
                            />
                            Requires Auth Gate
                          </label>

                          <label className="check-label">
                            <input
                              type="checkbox"
                              checked={Boolean(screen.requires_payment)}
                              onChange={(event) =>
                                updateScreen(screenIndex, (current) => ({
                                  ...current,
                                  requires_payment: event.target.checked
                                }))
                              }
                            />
                            Requires Payment Gate
                          </label>
                        </div>

                        {isSelectScreen ? (
                          <div className="sub-block">
                            <div className="sub-block-head">
                              <h4>Options</h4>
                              <button className="btn btn-small" onClick={() => addOption(screenIndex)}>
                                Add Option
                              </button>
                            </div>
                            {screen.options?.map((option, optionIndex) => (
                              <div key={`${screen.id}-option-${optionIndex}`} className="option-row">
                                <input
                                  placeholder="value"
                                  value={option.value}
                                  onChange={(event) =>
                                    updateOption(screenIndex, optionIndex, "value", event.target.value)
                                  }
                                />
                                <input
                                  placeholder="label"
                                  value={option.label}
                                  onChange={(event) =>
                                    updateOption(screenIndex, optionIndex, "label", event.target.value)
                                  }
                                />
                                <label className="check-label inline">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(option.auto_select)}
                                    onChange={(event) =>
                                      updateOption(screenIndex, optionIndex, "auto_select", event.target.checked)
                                    }
                                  />
                                  auto
                                </label>
                                <button
                                  className="btn btn-small btn-danger"
                                  onClick={() => removeOption(screenIndex, optionIndex)}
                                >
                                  Remove
                                </button>
                              </div>
                            ))}
                            {!screen.options?.length ? <p className="muted">No options yet.</p> : null}
                          </div>
                        ) : null}

                        <div className="sub-block">
                          <div className="sub-block-head">
                            <h4>Next Logic</h4>
                            <button className="btn btn-small" onClick={() => addNextLogicRule(screenIndex)}>
                              Add Rule
                            </button>
                          </div>
                          {screen.next_logic?.map((rule, ruleIndex) => (
                            <div key={`${screen.id}-rule-${ruleIndex}`} className="rule-row">
                              <input
                                placeholder="if condition"
                                value={rule.if || ""}
                                onChange={(event) =>
                                  updateNextLogicRule(screenIndex, ruleIndex, "if", event.target.value)
                                }
                              />
                              <input
                                placeholder="go_to"
                                value={rule.go_to || ""}
                                onChange={(event) =>
                                  updateNextLogicRule(screenIndex, ruleIndex, "go_to", event.target.value)
                                }
                              />
                              <input
                                placeholder="else"
                                value={rule.else || ""}
                                onChange={(event) =>
                                  updateNextLogicRule(screenIndex, ruleIndex, "else", event.target.value)
                                }
                              />
                              <button
                                className="btn btn-small btn-danger"
                                onClick={() => removeNextLogicRule(screenIndex, ruleIndex)}
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                          {!screen.next_logic?.length ? <p className="muted">No branching rules.</p> : null}
                        </div>

                        {isComposite ? (
                          <div className="sub-block">
                            <div className="sub-block-head">
                              <h4>Composite Fields</h4>
                              <button className="btn btn-small" onClick={() => addField(screenIndex)}>
                                Add Field
                              </button>
                            </div>
                            {screen.fields?.map((field, fieldIndex) => {
                              const fieldIsSelect = ["single_select", "multi_select"].includes(field.type);
                              return (
                                <div key={`${screen.id}-field-${fieldIndex}`} className="field-card">
                                  <div className="field-grid">
                                    <label>
                                      Field ID
                                      <input
                                        value={field.id}
                                        onChange={(event) =>
                                          updateField(screenIndex, fieldIndex, "id", event.target.value)
                                        }
                                      />
                                    </label>
                                    <label>
                                      Type
                                      <select
                                        value={field.type}
                                        onChange={(event) =>
                                          updateField(screenIndex, fieldIndex, "type", event.target.value)
                                        }
                                      >
                                        {FIELD_TYPES.map((type) => (
                                          <option key={type} value={type}>
                                            {type}
                                          </option>
                                        ))}
                                      </select>
                                    </label>
                                    <label>
                                      Label
                                      <input
                                        value={field.label || ""}
                                        onChange={(event) =>
                                          updateField(screenIndex, fieldIndex, "label", event.target.value)
                                        }
                                      />
                                    </label>
                                    <label>
                                      Placeholder
                                      <input
                                        value={field.placeholder || ""}
                                        onChange={(event) =>
                                          updateField(screenIndex, fieldIndex, "placeholder", event.target.value)
                                        }
                                      />
                                    </label>
                                  </div>
                                  <label className="check-label">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(field.required)}
                                      onChange={(event) =>
                                        updateField(screenIndex, fieldIndex, "required", event.target.checked)
                                      }
                                    />
                                    Required
                                  </label>
                                  <button
                                    className="btn btn-small btn-danger"
                                    onClick={() => removeField(screenIndex, fieldIndex)}
                                  >
                                    Remove Field
                                  </button>

                                  {fieldIsSelect ? (
                                    <div className="nested-list">
                                      <div className="sub-block-head">
                                        <h5>Field Options</h5>
                                        <button
                                          className="btn btn-small"
                                          onClick={() => addFieldOption(screenIndex, fieldIndex)}
                                        >
                                          Add Option
                                        </button>
                                      </div>
                                      {field.options?.map((option, optionIndex) => (
                                        <div key={`${field.id}-option-${optionIndex}`} className="option-row">
                                          <input
                                            placeholder="value"
                                            value={option.value}
                                            onChange={(event) =>
                                              updateFieldOption(
                                                screenIndex,
                                                fieldIndex,
                                                optionIndex,
                                                "value",
                                                event.target.value
                                              )
                                            }
                                          />
                                          <input
                                            placeholder="label"
                                            value={option.label}
                                            onChange={(event) =>
                                              updateFieldOption(
                                                screenIndex,
                                                fieldIndex,
                                                optionIndex,
                                                "label",
                                                event.target.value
                                              )
                                            }
                                          />
                                          <button
                                            className="btn btn-small btn-danger"
                                            onClick={() =>
                                              removeFieldOption(screenIndex, fieldIndex, optionIndex)
                                            }
                                          >
                                            Remove
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  ) : null}
                                </div>
                              );
                            })}
                            {!screen.fields?.length ? <p className="muted">No fields yet.</p> : null}
                          </div>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </section>

        <section className="panel json-panel">
          <div className="panel-header">
            <h2>Advanced JSON</h2>
            <button className="btn btn-small" onClick={applyRawJsonEditors} disabled={!draft}>
              Apply JSON
            </button>
          </div>
          <p className="muted">
            Use this panel for advanced scenarios like deep conditional display, complex eligibility rules, and custom
            attributes not exposed in the visual editor.
          </p>

          <label>
            Schema JSON
            <textarea
              className="code-area"
              value={schemaText}
              onChange={(event) => setSchemaText(event.target.value)}
              rows={16}
              disabled={!draft}
            />
          </label>

          <label>
            Settings JSON
            <textarea
              className="code-area"
              value={settingsText}
              onChange={(event) => setSettingsText(event.target.value)}
              rows={6}
              disabled={!draft}
            />
          </label>

          <label>
            Metadata JSON
            <textarea
              className="code-area"
              value={metadataText}
              onChange={(event) => setMetadataText(event.target.value)}
              rows={6}
              disabled={!draft}
            />
          </label>

          {selectedSummary ? (
            <p className="muted small">
              Selected: <strong>{selectedSummary.name}</strong> ({selectedSummary.slug})
            </p>
          ) : null}
        </section>
      </section>
    </main>
  );
}
