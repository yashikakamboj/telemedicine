import type { AiPromptDetail } from "@/lib/dashboard-api";

export interface AiPromptBindingDraft {
  id?: string;
  output_key: string;
  priority: number;
  active: boolean;
  form_template_ids: string[];
  output_schema: Record<string, unknown>;
}

export interface AiPromptDraft {
  id?: string;
  name: string;
  target_type: string;
  version?: number;
  active: boolean;
  prompt_template: string;
  metadata: Record<string, unknown>;
  bindings: AiPromptBindingDraft[];
}

export function emptyAiPromptDraft(targetType = "form_request"): AiPromptDraft {
  return {
    name: "",
    target_type: targetType,
    active: true,
    prompt_template: "",
    metadata: {},
    bindings: [
      {
        output_key: "",
        priority: 100,
        active: true,
        form_template_ids: [],
        output_schema: {}
      }
    ]
  };
}

export function toAiPromptDraft(detail: AiPromptDetail): AiPromptDraft {
  return {
    id: detail.id,
    name: detail.name || "",
    target_type: detail.target_type || "form_request",
    version: detail.version,
    active: Boolean(detail.active),
    prompt_template: detail.prompt_template || "",
    metadata: (detail.metadata || {}) as Record<string, unknown>,
    bindings: (detail.bindings || []).map((binding) => ({
      id: binding.id,
      output_key: String(binding.output_key || ""),
      priority: Number(binding.priority || 100),
      active: Boolean(binding.active),
      form_template_ids: Array.isArray(binding.form_template_ids) ? binding.form_template_ids.map((x) => String(x)) : [],
      output_schema: (binding.output_schema || {}) as Record<string, unknown>
    }))
  };
}

export function toAiPromptPayload(draft: AiPromptDraft): {
  name: string;
  target_type: string;
  version?: number;
  active: boolean;
  prompt_template: string;
  metadata: Record<string, unknown>;
  bindings: Array<{
    id?: string;
    output_key: string;
    priority: number;
    active: boolean;
    form_template_ids: string[];
    output_schema: Record<string, unknown>;
  }>;
} {
  const bindings = draft.bindings
    .filter((binding) => binding.output_key.trim().length > 0)
    .map((binding) => ({
      id: binding.id,
      output_key: binding.output_key.trim(),
      priority: binding.priority || 100,
      active: binding.active,
      form_template_ids: binding.form_template_ids.filter((x) => x.trim().length > 0),
      output_schema: binding.output_schema || {}
    }));

  return {
    name: draft.name.trim(),
    target_type: draft.target_type,
    version: draft.version,
    active: draft.active,
    prompt_template: draft.prompt_template,
    metadata: draft.metadata || {},
    bindings
  };
}
