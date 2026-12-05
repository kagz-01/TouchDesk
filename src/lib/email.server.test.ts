import assert from "node:assert/strict";
import test from "node:test";
import { buildPasswordResetEmailHtml } from "./email.server.ts";

test("password reset email escapes user data and link attributes", () => {
  const html = buildPasswordResetEmailHtml({
    email: '<script>alert("x")</script>@example.com',
    url: 'https://desk.example/reset?token=a&next="unsafe"',
  });

  assert.ok(html.includes("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"));
  assert.ok(html.includes("token=a&amp;next=&quot;unsafe&quot;"));
  assert.ok(!html.includes("<script>"));
});
