#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import pg from "pg";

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
  console.log("==================================================");
  console.log(" TouchDesk Connection Test");
  console.log("==================================================");

  // 1. Test Supabase API Keys
  const supabaseUrl = env.SUPABASE_URL || "https://ughjyddqqzezkznlvkxb.supabase.co";
  const pubKey = env.SUPABASE_PUBLISHABLE_KEY;

  if (pubKey && !pubKey.includes("PASTE")) {
    console.log("\n[1/2] Testing Supabase Publishable Key...");
    try {
      const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
        headers: { apikey: pubKey, Authorization: `Bearer ${pubKey}` },
      });
      if (res.ok) {
        console.log("  ✔ SUCCESS: Supabase project is active and Publishable Key is valid! (Status 200)");
      } else {
        console.log(`  ✘ FAILED: Supabase returned ${res.status} ${res.statusText}`);
      }
    } catch (e) {
      console.log("  ✘ Network error testing Supabase API:", e.message);
    }
  } else {
    console.log("\n[1/2] Supabase Publishable Key is not yet set in .env.");
  }

  // 2. Test PostgreSQL Connection
  const dbUrl = env.DATABASE_URL;
  console.log("\n[2/2] Testing PostgreSQL Database Connection...");
  if (!dbUrl || dbUrl.includes("PASTE")) {
    console.log("  ✘ DATABASE_URL is not configured in .env");
    return;
  }

  const pool = new pg.Pool({ connectionString: dbUrl, connectionTimeoutMillis: 5000 });
  try {
    const res = await pool.query("SELECT current_database(), current_user, now();");
    console.log("  ✔ SUCCESS: Connected to PostgreSQL!");
    console.log("    Database:", res.rows[0].current_database);
    console.log("    User:    ", res.rows[0].current_user);
    console.log("    Time:    ", res.rows[0].now);

    // Check if tables exist
    const tables = await pool.query(
      "SELECT count(*)::int AS count FROM information_schema.tables WHERE table_schema = 'public';",
    );
    console.log(`    Existing public tables: ${tables.rows[0].count}`);
  } catch (err) {
    console.log("  ✘ Database connection failed:", err.message);
    console.log("    Tip: If using Supabase, copy the 'Transaction Pooler' connection string");
    console.log("    via the green 'Connect' button in your Supabase dashboard.");
  } finally {
    await pool.end().catch(() => {});
  }
}

main();

