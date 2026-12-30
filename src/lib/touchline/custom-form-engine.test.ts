import assert from "node:assert/strict";
import test from "node:test";
import {
  draftFromCustomFormVersion,
  normalizeCustomFormTemplate,
  normalizeCustomFormValues,
  parseCustomFormTemplateContent,
  parseStoredCustomFormSchema,
} from "./custom-form-engine.ts";

const templateInput = {
  name: "Equipment Request",
  category: "Operations",
  description: "Request equipment for an upcoming job.",
  fields: [
    { id: "request-title", label: "Request title", type: "text", required: true, helpText: "", options: [] },
    { id: "quantity", label: "Quantity", type: "number", required: true, helpText: "", options: [] },
    { id: "needed-date", label: "Needed date", type: "date", required: false, helpText: "", options: [] },
    { id: "reason", label: "Reason", type: "textarea", required: true, helpText: "Explain the need.", options: [] },
    { id: "urgency", label: "Urgency", type: "select", required: true, helpText: "", options: ["Normal", "Urgent"] },
    { id: "confirmed", label: "Manager confirmed", type: "checkbox", required: false, helpText: "", options: [] },
  ],
};

test("custom form templates accept supported fields and normalize optional properties", () => {
  const template = normalizeCustomFormTemplate(templateInput);
  assert.equal(template.active, true);
  assert.equal(template.published, false);
  assert.equal(template.category, "Operations");
  assert.equal(template.fields.length, 6);
  assert.deepEqual(template.sections, [{ id: "section-general", label: "General" }]);
  assert.ok(template.fields.every((field) => field.sectionId === "section-general"));
});

test("custom form sections preserve their order and validate field assignments", () => {
  const template = normalizeCustomFormTemplate({
    ...templateInput,
    sections: [
      { id: "section-details", label: "Request details" },
      { id: "section-approval", label: "Approval" },
    ],
    fields: templateInput.fields.map((field, index) => ({
      ...field,
      sectionId: index === 5 ? "section-approval" : "section-details",
    })),
  });
  assert.deepEqual(template.sections.map((section) => section.label), ["Request details", "Approval"]);
  assert.ok(template.fields.slice(0, 5).every((field) => field.sectionId === "section-details"));
  assert.equal(template.fields[5]?.sectionId, "section-approval");

  const groupedField = normalizeCustomFormTemplate({
    ...templateInput,
    sections: [{ id: "section-approval", label: "Approval" }],
    fields: [{ ...templateInput.fields[0]!, sectionId: "section-approval" }],
  });
  assert.deepEqual(normalizeCustomFormValues(groupedField.fields, {
    "request-title": "Preserve response keys",
  }), { "request-title": "Preserve response keys" });

  assert.throws(() => normalizeCustomFormTemplate({
    ...templateInput,
    sections: [{ id: "section-details", label: "Details" }],
    fields: templateInput.fields.map((field) => ({ ...field, sectionId: "section-missing" })),
  }), /existing section/);
});

test("custom form sections reject duplicate identifiers, empty sets, and invalid bounds", () => {
  assert.throws(() => normalizeCustomFormTemplate({
    ...templateInput,
    sections: [
      { id: "section-details", label: "Details" },
      { id: "section-details", label: "Duplicate" },
    ],
  }), /identifiers must be unique/);
  assert.throws(() => normalizeCustomFormTemplate({ ...templateInput, sections: [] }), /between 1 and 12 sections/);
  assert.throws(() => normalizeCustomFormTemplate({
    ...templateInput,
    sections: Array.from({ length: 13 }, (_, index) => ({
      id: `section-${index}`,
      label: `Section ${index}`,
    })),
  }), /between 1 and 12 sections/);
});

test("stored custom form schemas read legacy field arrays and sectioned schemas", () => {
  const legacy = parseStoredCustomFormSchema(JSON.stringify(templateInput.fields));
  assert.deepEqual(legacy.fields, templateInput.fields);
  assert.equal(legacy.sections, undefined);

  const sectioned = {
    version: 1,
    sections: [{ id: "section-details", label: "Details" }],
    fields: [{ ...templateInput.fields[0], sectionId: "section-details" }],
  };
  assert.deepEqual(parseStoredCustomFormSchema(JSON.stringify(sectioned)), {
    sections: sectioned.sections,
    fields: sectioned.fields,
  });
  assert.throws(() => parseStoredCustomFormSchema("not json"), /not valid JSON/);
  assert.throws(() => parseStoredCustomFormSchema(JSON.stringify(null)), /schema is invalid/);
});

test("custom form version snapshots preserve the saved structure and reject invalid snapshots", () => {
  const content = {
    name: "Equipment Request",
    category: "Operations",
    description: "Request equipment.",
    sections: [{ id: "section-details", label: "Request details" }],
    fields: [{ ...templateInput.fields[0], sectionId: "section-details" }],
  };
  assert.deepEqual(parseCustomFormTemplateContent(JSON.stringify(content)), content);
  assert.throws(() => parseCustomFormTemplateContent("{"), /not valid JSON/);
  assert.throws(() => parseCustomFormTemplateContent({ ...content, fields: [] }), /between 1 and 40 fields/);
});

test("loading an earlier version preserves template identity and status for review before saving", () => {
  const normalizedCurrent = normalizeCustomFormTemplate({
    ...templateInput,
    id: "form-1",
    published: true,
  });
  if (!normalizedCurrent.id) throw new Error("Expected current template to have an id.");
  const current = { ...normalizedCurrent, id: normalizedCurrent.id };
  const earlier = normalizeCustomFormTemplate({
    ...templateInput,
    name: "Earlier form name",
    description: "Earlier description.",
    sections: [{ id: "section-details", label: "Details" }],
    fields: [{ ...templateInput.fields[0], sectionId: "section-details" }],
  });
  const draft = draftFromCustomFormVersion(current, {
    version: 1,
    template: parseCustomFormTemplateContent(earlier),
    changedByName: "Admin",
    changedAt: "2026-12-30T00:00:00.000Z",
  });
  assert.equal(draft.id, "form-1");
  assert.equal(draft.active, true);
  assert.equal(draft.published, true);
  assert.equal(draft.name, "Earlier form name");
  assert.equal(draft.fields[0]?.sectionId, "section-details");
  assert.notEqual(draft.fields[0]?.options, current.fields[0]?.options);
});

test("custom form publication is explicit and must be a boolean", () => {
  assert.equal(normalizeCustomFormTemplate({ ...templateInput, published: true }).published, true);
  assert.throws(
    () => normalizeCustomFormTemplate({ ...templateInput, published: "yes" }),
    /publication status must be selected/,
  );
});

test("custom form response validation enforces required and typed field values", () => {
  const template = normalizeCustomFormTemplate(templateInput);
  assert.deepEqual(normalizeCustomFormValues(template.fields, {
    "request-title": "Replace workshop lights",
    quantity: "3",
    "needed-date": "2027-01-15",
    reason: "Current lights are unsafe.",
    urgency: "Urgent",
    confirmed: true,
  }), {
    "request-title": "Replace workshop lights",
    quantity: 3,
    "needed-date": "2027-01-15",
    reason: "Current lights are unsafe.",
    urgency: "Urgent",
    confirmed: true,
  });
  assert.throws(() => normalizeCustomFormValues(template.fields, {
    quantity: "3",
    reason: "Missing title.",
    urgency: "Urgent",
  }), /Request title/);
  assert.throws(() => normalizeCustomFormValues(template.fields, {
    "request-title": "Request",
    quantity: "many",
    reason: "No numeric quantity.",
    urgency: "Urgent",
  }), /Quantity must be a valid number/);
  assert.throws(() => normalizeCustomFormValues(template.fields, {
    "request-title": "Request",
    quantity: "1",
    reason: "Bad option.",
    urgency: "Emergency",
  }), /Choose a valid option/);
});

test("custom form date and checkbox values are checked on the server", () => {
  const template = normalizeCustomFormTemplate(templateInput);
  const valid = {
    "request-title": "Request",
    quantity: 1,
    "needed-date": "2027-02-29",
    reason: "Leap day check.",
    urgency: "Normal",
  };
  assert.throws(() => normalizeCustomFormValues(template.fields, valid), /valid date/);
  assert.throws(() => normalizeCustomFormValues(template.fields, {
    ...valid,
    "needed-date": "",
    confirmed: "yes",
  }), /checked or unchecked/);
});

test("custom form schemas reject duplicate fields, empty choices, and unsafe payload keys", () => {
  const duplicate = structuredClone(templateInput);
  duplicate.fields[1] = { ...duplicate.fields[0]! };
  assert.throws(() => normalizeCustomFormTemplate(duplicate), /identifiers must be unique/);

  const noOptions = structuredClone(templateInput);
  noOptions.fields[4] = { ...noOptions.fields[4]!, options: ["Only one"] };
  assert.throws(() => normalizeCustomFormTemplate(noOptions), /between 2 and 20 options/);

  const template = normalizeCustomFormTemplate(templateInput);
  assert.throws(() => normalizeCustomFormValues(template.fields, {
    "request-title": "Request",
    quantity: 1,
    reason: "Unknown field.",
    urgency: "Normal",
    unexpected: "value",
  }), /unsupported field/);
});
