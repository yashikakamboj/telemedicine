import type { ApiEnvelope, LiveFormDefinition, LiveSessionPayload } from "@/lib/live-types";

interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  sessionToken?: string;
  authToken?: string;
}

function normalizeServerError(raw: string, status: number): string {
  const text = raw.toString();
  const lower = text.toLowerCase();

  const isHtml = lower.includes("<!doctype html") || lower.includes("<html");
  if (isHtml) {
    if (lower.includes("cannot find module") || lower.includes("/_document")) {
      return "The app needs a quick refresh. Please reload the page and try again.";
    }

    return "Something went wrong while processing your request. Please try again.";
  }

  const cleaned = text.trim();
  if (!cleaned) return `Request failed (${status})`;
  if (cleaned.length > 240) return `Request failed (${status}). Please try again.`;

  return cleaned;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Unexpected error";
}

async function requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`/api/rails${path}`, {
    method: options.method || "GET",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(options.sessionToken ? { "X-Form-Session-Token": options.sessionToken } : {}),
      ...(options.authToken ? { Authorization: `Bearer ${options.authToken}` } : {})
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
    const firstError = parsed?.errors?.[0];
    throw new Error(firstError?.message || `Request failed (${response.status})`);
  }

  return parsed.data;
}

export async function fetchPublishedForms(): Promise<
  Array<{
    id: string;
    slug: string;
    name: string;
    description?: string;
    version?: number;
    first_screen_id?: string;
    metadata?: Record<string, unknown>;
    settings?: Record<string, unknown>;
  }>
> {
  const data = await requestJson<{
    forms: Array<{
      id: string;
      slug: string;
      name: string;
      description?: string;
      version?: number;
      first_screen_id?: string;
      metadata?: Record<string, unknown>;
      settings?: Record<string, unknown>;
    }>;
  }>("/api/v1/portfolio/forms");

  return data.forms || [];
}

export async function fetchPatientMe(authToken: string): Promise<{
  id: string;
  email?: string;
  phone?: string;
  status?: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  full_name?: string;
  avatar_url?: string;
  profile_picture_url?: string;
}> {
  const data = await requestJson<{
    patient: {
      id: string;
      email?: string;
      phone?: string;
      status?: string;
      name?: string;
      first_name?: string;
      last_name?: string;
      full_name?: string;
      avatar_url?: string;
      profile_picture_url?: string;
    };
  }>("/api/v1/patient/auth/me", {
    authToken
  });

  return data.patient;
}

export async function fetchFormDefinition(slug: string): Promise<LiveFormDefinition> {
  const data = await requestJson<{ form: LiveFormDefinition }>(`/api/v1/portfolio/forms/${slug}`);
  return data.form;
}

export async function createFormSession(slug: string, authToken?: string): Promise<LiveSessionPayload> {
  return requestJson<LiveSessionPayload>(`/api/v1/portfolio/forms/${slug}/sessions`, {
    method: "POST",
    authToken,
    body: {}
  });
}

export async function fetchSessionState(
  sessionId: string,
  sessionToken: string,
  authToken?: string
): Promise<LiveSessionPayload> {
  return requestJson<LiveSessionPayload>(`/api/v1/portfolio/form_sessions/${sessionId}`, {
    sessionToken,
    authToken
  });
}

export async function submitSessionAnswers(
  sessionId: string,
  sessionToken: string,
  screenId: string,
  answers: Record<string, unknown>,
  authToken?: string
): Promise<LiveSessionPayload> {
  return requestJson<LiveSessionPayload>(`/api/v1/portfolio/form_sessions/${sessionId}/answer`, {
    method: "POST",
    sessionToken,
    authToken,
    body: {
      screen_id: screenId,
      answers
    }
  });
}

export async function completeSession(
  sessionId: string,
  sessionToken: string,
  authToken?: string
): Promise<{
  form_request_id: string;
  status: string;
  submitted_at?: string;
}> {
  return requestJson<{
    form_request_id: string;
    status: string;
    submitted_at?: string;
  }>(`/api/v1/portfolio/form_sessions/${sessionId}/complete`, {
    method: "POST",
    sessionToken,
    authToken,
    body: {}
  });
}

export async function submitAuthGate(
  sessionId: string,
  sessionToken: string,
  payload: {
    mode: "auto" | "login" | "register";
    email: string;
    phone?: string;
    password: string;
    password_confirmation?: string;
  },
  authToken?: string
): Promise<LiveSessionPayload> {
  return requestJson<LiveSessionPayload>(`/api/v1/portfolio/form_sessions/${sessionId}/auth`, {
    method: "POST",
    sessionToken,
    authToken,
    body: {
      auth: payload
    }
  });
}

export async function createPaymentSetupIntent(
  sessionId: string,
  sessionToken: string,
  authToken?: string
): Promise<{
  setup_intent: {
    setup_intent_id: string;
    client_secret: string;
    customer_id: string;
    status: string;
  };
  session: {
    id: string;
    status: string;
    gate_state: Record<string, unknown>;
  };
}> {
  return requestJson<{
    setup_intent: {
      setup_intent_id: string;
      client_secret: string;
      customer_id: string;
      status: string;
    };
    session: {
      id: string;
      status: string;
      gate_state: Record<string, unknown>;
    };
  }>(`/api/v1/portfolio/form_sessions/${sessionId}/payment/setup_intent`, {
    method: "POST",
    sessionToken,
    authToken,
    body: {}
  });
}

export async function confirmPaymentSetupIntent(
  sessionId: string,
  sessionToken: string,
  setupIntentId: string,
  authToken?: string
): Promise<LiveSessionPayload> {
  return requestJson<LiveSessionPayload>(`/api/v1/portfolio/form_sessions/${sessionId}/payment/confirm`, {
    method: "POST",
    sessionToken,
    authToken,
    body: {
      payment: {
        setup_intent_id: setupIntentId
      }
    }
  });
}

export function getErrorMessage(error: unknown): string {
  return errorMessage(error);
}
