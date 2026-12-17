export interface InventoryHandoffPayload {
  brand?: string;
  fullName: string;
  phone?: string;
  email?: string;
  service?: string;
  preferredDate?: string | null;
  location?: string | null;
  message?: string | null;
}

/**
 * Sends an approved job/quote from TouchDesk to T-Inventory.
 * No-ops gracefully if INVENTORY_PLATFORM_URL or INTEGRATION_API_KEY are not configured.
 */
export async function handoffToInventory(
  payload: InventoryHandoffPayload
): Promise<{ ok: boolean; taskId?: string; skipped?: boolean; error?: string }> {
  const inventoryUrl = process.env.INVENTORY_PLATFORM_URL;
  const apiKey = process.env.INTEGRATION_API_KEY;

  if (!inventoryUrl || !apiKey) {
    return { ok: true, skipped: true };
  }

  try {
    const res = await fetch(`${inventoryUrl.replace(/\/$/, "")}/api/integrations/leads`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return {
        ok: false,
        error: body.error || `Inventory platform returned ${res.status}`,
      };
    }

    const data = (await res.json()) as { taskId?: string };
    return { ok: true, taskId: data.taskId };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to reach T-Inventory",
    };
  }
}
