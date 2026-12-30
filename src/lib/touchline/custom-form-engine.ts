export const CUSTOM_FORM_FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "date",
  "checkbox",
  "select",
] as const;

export type CustomFormFieldType = (typeof CUSTOM_FORM_FIELD_TYPES)[number];
export type CustomFormValue = string | number | boolean;

export type CustomFormField = {
  id: string;
  sectionId: string;
  label: string;
  type: CustomFormFieldType;
  required: boolean;
  helpText: string;
  options: string[];
};

export type CustomFormSection = {
  id: string;
  label: string;
};

export type CustomFormTemplate = {
  id: string;
  name: string;
  category: string;
  description: string;
  active: boolean;
  published: boolean;
  sections: CustomFormSection[];
  fields: CustomFormField[];
};

export type CustomFormSubmission = {
  id: string;
  companyId: string;
  number: string;
  status: "draft" | "submitted" | "approved" | "rejected" | "cancelled";
  template: CustomFormTemplate;
  values: Record<string, CustomFormValue>;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  submittedBy: string;
  submittedAt: string;
  approvedByName: string;
  approvedAt: string;
  rejectedReason: string;
  cancelledReason: string;
};

export type CustomFormTemplateInput = Omit<CustomFormTemplate, "id"> & { id?: string };

export type CustomFormTemplateContent = Pick<
  CustomFormTemplate,
  "name" | "category" | "description" | "sections" | "fields"
>;

export type CustomFormTemplateVersion = {
  version: number;
  template: CustomFormTemplateContent;
  changedByName: string;
  changedAt: string;
};

export function draftFromCustomFormVersion(
  current: CustomFormTemplate,
  version: CustomFormTemplateVersion,
): CustomFormTemplateInput {
  return {
    ...current,
    name: version.template.name,
    category: version.template.category,
    description: version.template.description,
    sections: version.template.sections.map((section) => ({ ...section })),
    fields: version.template.fields.map((field) => ({ ...field, options: [...field.options] })),
  };
}

const FIELD_ID = /^[a-z0-9][a-z0-9_-]{0,47}$/;
const SECTION_ID = /^section-[a-z0-9_-]{1,39}$/;
const TEMPLATE_ID = /^[a-zA-Z0-9_-]{1,80}$/;
const knownFieldTypes = new Set<string>(CUSTOM_FORM_FIELD_TYPES);
const MAX_FORM_VALUE_LENGTH = 20_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown, label: string, maximum: number, allowEmpty = false): string {
  if (typeof value !== "string") throw new Error(`${label} must be text.`);
  const result = value.trim();
  const hasControl = [...result].some((character) => {
    const point = character.codePointAt(0) ?? 0;
    return point < 0x20 && point !== 0x09 && point !== 0x0a || point === 0x7f;
  });
  if ((!allowEmpty && !result) || result.length > maximum || hasControl) {
    throw new Error(`${label} must be ${allowEmpty ? "at most" : "between 1 and"} ${maximum} characters.`);
  }
  return result;
}

export function normalizeCustomFormTemplate(input: unknown): CustomFormTemplateInput {
  if (!isRecord(input) || !Array.isArray(input.fields)) {
    throw new Error("Custom form template is incomplete.");
  }
  if (input.fields.length < 1 || input.fields.length > 40) {
    throw new Error("A custom form must have between 1 and 40 fields.");
  }
  if (input.active !== undefined && typeof input.active !== "boolean") {
    throw new Error("Custom form availability must be selected.");
  }
  if (input.published !== undefined && typeof input.published !== "boolean") {
    throw new Error("Custom form publication status must be selected.");
  }
  const rawSections = input.sections === undefined
    ? [{ id: "section-general", label: "General" }]
    : input.sections;
  if (!Array.isArray(rawSections) || rawSections.length < 1 || rawSections.length > 12) {
    throw new Error("A custom form must have between 1 and 12 sections.");
  }
  const sectionIds = new Set<string>();
  const sections = rawSections.map((rawSection): CustomFormSection => {
    if (!isRecord(rawSection)) throw new Error("A custom form section is incomplete.");
    const id = text(rawSection.id, "Section identifier", 48);
    if (!SECTION_ID.test(id) || sectionIds.has(id)) {
      throw new Error("Custom form section identifiers must be unique and valid.");
    }
    sectionIds.add(id);
    return { id, label: text(rawSection.label, "Section name", 48) };
  });
  const ids = new Set<string>();
  const fields = input.fields.map((rawField): CustomFormField => {
    if (!isRecord(rawField)) throw new Error("A custom form field is incomplete.");
    const id = text(rawField.id, "Field identifier", 48);
    if (!FIELD_ID.test(id) || ids.has(id)) throw new Error("Custom form field identifiers must be unique and valid.");
    ids.add(id);
    if (typeof rawField.type !== "string" || !knownFieldTypes.has(rawField.type)) {
      throw new Error("Choose a supported custom form field type.");
    }
    const sectionId = rawField.sectionId === undefined
      ? sections[0]!.id
      : text(rawField.sectionId, "Field section", 48);
    if (!sectionIds.has(sectionId)) {
      throw new Error("Every custom form field must belong to an existing section.");
    }
    if (typeof rawField.required !== "boolean") throw new Error("Choose whether the field is required.");
    const options = rawField.type === "select"
      ? (() => {
          if (!Array.isArray(rawField.options) || rawField.options.length < 2 || rawField.options.length > 20) {
            throw new Error("Choice fields must have between 2 and 20 options.");
          }
          const normalized = rawField.options.map((option) => text(option, "Choice option", 80));
          if (new Set(normalized.map((option) => option.toLowerCase())).size !== normalized.length) {
            throw new Error("Choice options must be unique.");
          }
          return normalized;
        })()
      : [];
    return {
      id,
      sectionId,
      label: text(rawField.label, "Field label", 80),
      type: rawField.type as CustomFormFieldType,
      required: rawField.required,
      helpText: text(rawField.helpText ?? "", "Field help text", 240, true),
      options,
    };
  });
  const id = input.id === undefined || input.id === "" ? undefined : text(input.id, "Template identifier", 80);
  if (id && !TEMPLATE_ID.test(id)) throw new Error("Custom form template identifier is invalid.");
  return {
    ...(id ? { id } : {}),
    name: text(input.name, "Form name", 80),
    category: text(input.category || "General", "Form category", 48),
    description: text(input.description ?? "", "Form description", 240, true),
    active: input.active ?? true,
    published: input.published ?? false,
    sections,
    fields,
  };
}

export function normalizeCustomFormValues(
  fields: CustomFormField[],
  input: unknown,
): Record<string, CustomFormValue> {
  if (!isRecord(input)) throw new Error("Enter values for the custom form.");
  const allowed = new Set(fields.map((field) => field.id));
  if (Object.keys(input).some((key) => !allowed.has(key))) {
    throw new Error("Custom form values include an unsupported field.");
  }
  const values: Record<string, CustomFormValue> = {};
  for (const field of fields) {
    const raw = input[field.id];
    if (field.type === "checkbox") {
      if (raw !== undefined && typeof raw !== "boolean") throw new Error(`${field.label} must be checked or unchecked.`);
      const value = raw === true;
      if (field.required && !value) throw new Error(`${field.label} is required.`);
      values[field.id] = value;
      continue;
    }
    if (field.type === "number") {
      const rawNumber = typeof raw === "string" ? raw.trim() : raw;
      if (rawNumber === undefined || rawNumber === "" || rawNumber === null) {
        if (field.required) throw new Error(`${field.label} is required.`);
        values[field.id] = "";
        continue;
      }
      const value = typeof rawNumber === "number" ? rawNumber : typeof rawNumber === "string" ? Number(rawNumber) : Number.NaN;
      if (!Number.isFinite(value)) throw new Error(`${field.label} must be a valid number.`);
      values[field.id] = value;
      continue;
    }
    if (raw === undefined || raw === null) {
      if (field.required) throw new Error(`${field.label} is required.`);
      values[field.id] = "";
      continue;
    }
    const value = text(raw, field.label, MAX_FORM_VALUE_LENGTH, !field.required);
    if (field.required && !value) throw new Error(`${field.label} is required.`);
    if (field.type === "date" && value) {
      const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00.000Z`) : undefined;
      if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
        throw new Error(`${field.label} must be a valid date.`);
      }
    }
    if (field.type === "select" && value && !field.options.includes(value)) {
      throw new Error(`Choose a valid option for ${field.label}.`);
    }
    values[field.id] = value;
  }
  if (JSON.stringify(values).length > MAX_FORM_VALUE_LENGTH) {
    throw new Error("Custom form responses are too large.");
  }
  return values;
}

export function parseCustomFormJson<T>(value: unknown, label: string): T {
  if (typeof value !== "string") throw new Error(`${label} is missing.`);
  try {
    return JSON.parse(value) as T;
  } catch {
    throw new Error(`${label} is not valid JSON.`);
  }
}

export function parseStoredCustomFormSchema(value: unknown): {
  sections?: unknown;
  fields: unknown;
} {
  const parsed = parseCustomFormJson<unknown>(value, "Custom form fields");
  if (Array.isArray(parsed)) return { fields: parsed };
  if (!isRecord(parsed)) throw new Error("Custom form schema is invalid.");
  return { sections: parsed.sections, fields: parsed.fields };
}

export function parseCustomFormTemplateContent(value: unknown): CustomFormTemplateContent {
  const parsed = typeof value === "string"
    ? parseCustomFormJson<unknown>(value, "Custom form version")
    : value;
  const template = normalizeCustomFormTemplate(parsed);
  return {
    name: template.name,
    category: template.category,
    description: template.description,
    sections: template.sections,
    fields: template.fields,
  };
}
