import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeCustomFormTemplate,
  normalizeCustomFormValues,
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
