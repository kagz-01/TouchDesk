import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDocumentEmailHtml,
  buildPasswordResetEmailHtml,
  sendEmail,
} from "./email.server.ts";
import { customerPortalRegistrationUrl } from "./customer-portal-url.ts";

test("password reset email escapes user data and link attributes", () => {
  const html = buildPasswordResetEmailHtml({
    email: '<script>alert("x")</script>@example.com',
    url: 'https://desk.example/reset?token=a&next="unsafe"',
  });

  assert.ok(html.includes("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"));
  assert.ok(html.includes("token=a&amp;next=&quot;unsafe&quot;"));
  assert.ok(!html.includes("<script>"));
});

test("configured platform contact is the default email reply and document contact", async () => {
  const originalApiKey = process.env.RESEND_API_KEY;
  const originalFromEmail = process.env.RESEND_FROM_EMAIL;
  const originalContactEmail = process.env.TOUCHDESK_CONTACT_EMAIL;
  const originalFetch = globalThis.fetch;
  let requestBody: Record<string, unknown> | undefined;

  process.env.RESEND_API_KEY = "re_test";
  process.env.RESEND_FROM_EMAIL = "TouchDesk <desk@example.test>";
  process.env.TOUCHDESK_CONTACT_EMAIL = "support@example.test";
  globalThis.fetch = async (_input, init) => {
    requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(JSON.stringify({ id: "email-test" }), { status: 200 });
  };

  try {
    const result = await sendEmail({
      to: "customer@example.test",
      subject: "TouchDesk test",
      html: "<p>Test</p>",
    });

    test("document email offers account tracking without removing the guest document link", () => {
      const portalUrl = customerPortalRegistrationUrl("customer@example.test");
      const html = buildDocumentEmailHtml({
        title: "Quotation QT-1",
        viewUrl: "https://desk.example.test/d/share-token",
        docType: "Quotation",
        portalUrl,
      });

      assert.ok(html.includes('href="https://desk.example.test/d/share-token"'));
      assert.ok(html.includes('href="https://touchlineltd.co.ke/account/register?division=hub#email=customer%40example.test"'));
      assert.ok(html.includes("You can still use the document link above without an account."));
    });
    assert.equal(result.ok, true);
    assert.equal(requestBody?.["reply_to"], "support@example.test");

    const html = buildDocumentEmailHtml({
      title: "Test document",
      viewUrl: "https://desk.example.test/share/test",
      docType: "quotation",
    });
    assert.ok(html.includes('mailto:support@example.test'));
  } finally {
    if (originalApiKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalApiKey;
    if (originalFromEmail === undefined) delete process.env.RESEND_FROM_EMAIL;
    else process.env.RESEND_FROM_EMAIL = originalFromEmail;
    if (originalContactEmail === undefined) delete process.env.TOUCHDESK_CONTACT_EMAIL;
    else process.env.TOUCHDESK_CONTACT_EMAIL = originalContactEmail;
    globalThis.fetch = originalFetch;
  }
});
