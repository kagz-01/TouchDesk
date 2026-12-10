import assert from "node:assert/strict";
import test from "node:test";
import {
  newAlarmNotifications,
  readNotificationPreferences,
  saveNotificationPreferences,
} from "./browser-notifications.ts";
import type { AlarmItem } from "./types.ts";

class MemoryStorage {
  #values = new Map<string, string>();

  getItem(key: string) {
    return this.#values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.#values.set(key, value);
  }

  clear() {
    this.#values.clear();
  }
}

const storage = new MemoryStorage();
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

const scope = { email: "worker@example.com", companyId: "company-1" };
const alarm = (id: string, category: AlarmItem["category"] = "invoice"): AlarmItem => ({
  id,
  category,
  severity: "warning",
  title: "Private invoice details",
  detail: "Sensitive client and amount information",
  href: "/invoices/one",
});

test("notification preferences are scoped to a company and user", () => {
  storage.clear();
  assert.equal(readNotificationPreferences(scope).enabled, false);
  saveNotificationPreferences(scope, { enabled: true, categories: ["job"] });

  assert.deepEqual(readNotificationPreferences(scope), { enabled: true, categories: ["job"] });
  assert.equal(readNotificationPreferences({ ...scope, companyId: "company-2" }).enabled, false);
});

test("new alarm notifications baseline existing alerts, filter categories, and deduplicate", () => {
  storage.clear();
  saveNotificationPreferences(scope, { enabled: true, categories: ["invoice"] });

  assert.deepEqual(newAlarmNotifications(scope, [alarm("existing")]), []);
  assert.deepEqual(
    newAlarmNotifications(scope, [alarm("existing"), alarm("new"), alarm("job", "job")]).map(({ id }) => id),
    ["new"],
  );
  assert.deepEqual(newAlarmNotifications(scope, [alarm("existing"), alarm("new")]), []);
  assert.deepEqual(newAlarmNotifications(scope, [alarm("new")]), []);
  assert.deepEqual(newAlarmNotifications(scope, [alarm("new"), alarm("reopened")]).map(({ id }) => id), ["reopened"]);
});

test("disabled preferences and informational alarms never produce notifications", () => {
  storage.clear();
  assert.deepEqual(newAlarmNotifications(scope, [alarm("baseline")]), []);
  saveNotificationPreferences(scope, { enabled: true, categories: ["invoice"] });

  const infoAlarm = { ...alarm("info"), severity: "info" as const };
  assert.deepEqual(newAlarmNotifications(scope, [alarm("baseline"), infoAlarm]), []);

  saveNotificationPreferences(scope, { enabled: false, categories: ["invoice"] });
  assert.deepEqual(newAlarmNotifications(scope, [alarm("baseline"), alarm("disabled")]), []);
});
