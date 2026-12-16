#!/usr/bin/env node
/**
 * Quick script to test Resend email delivery.
 * Usage: node scripts/test-email.mjs [recipient@email.com]
 */

import { readFile } from "node:fs/promises";

async function loadEnv() {
  try {
    const raw = await readFile(".env", "utf8");
    const env = {};
    for (const line of raw.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
      env[key] = val;
    }
    return env;
  } catch {
    return process.env;
  }
}

async function main() {
  const env = await loadEnv();
  const apiKey = env.RESEND_API_KEY;
  const toEmail = process.argv[2] || env.TOUCHDESK_CONTACT_EMAIL || "info@touchlinebrandingltd.co.ke";

  console.log("==================================================");
  console.log(" TouchDesk Resend Email Test");
  console.log("==================================================");

  if (!apiKey || apiKey.includes("PASTE")) {
    console.log("✘ RESEND_API_KEY is not configured in .env yet.");
    console.log("  1. Create a free account at https://resend.com");
    console.log("  2. Generate an API Key (starts with re_)");
    console.log("  3. Paste it into .env under RESEND_API_KEY");
    process.exit(1);
  }

  const from = env.RESEND_FROM_EMAIL || "TouchDesk <onboarding@resend.dev>";
  console.log(`Sending test email from: ${from}`);
  console.log(`Sending test email to:   ${toEmail}\n`);

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [toEmail],
        subject: "TouchDesk Email Test - Touchline Branding",
        html: `
          <div style="font-family: sans-serif; padding: 20px; max-width: 500px; margin: auto; border: 1px solid #e5e7eb; border-radius: 12px;">
            <h2 style="color: #0f172a; margin-top: 0;">Touchline Branding Limited</h2>
            <p style="color: #4b5563;">Hello! This is a test confirmation from TouchDesk Resend integration.</p>
            <p style="color: #4b5563;">Your email service is active and ready to deliver quotations, invoices, and receipts!</p>
            <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
            <small style="color: #94a3b8;">Sent from TouchDesk &bull; desk.touchlineltd.co.ke</small>
          </div>
        `,
      }),
    });

    const data = await res.json();
    if (res.ok) {
      console.log("✔ SUCCESS: Test email sent via Resend!");
      console.log("  Email ID:", data.id);
    } else {
      console.log("✘ Resend API returned an error:", data.message || data);
    }
  } catch (err) {
    console.log("✘ Failed to connect to Resend API:", err.message);
  }
}

main();

