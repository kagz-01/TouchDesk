/**
 * Resend Email Service for TouchDesk.
 * Uses native fetch against the Resend REST API (zero extra dependencies).
 */

export type SendEmailOptions = {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
};

export type SendEmailResult = {
  ok: boolean;
  id?: string;
  error?: string;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function defaultContactEmail(): string {
  return process.env.TOUCHDESK_CONTACT_EMAIL?.trim() || "info@touchlinebrandingltd.co.ke";
}

export async function sendEmail({
  to,
  subject,
  html,
  text,
  replyTo,
}: SendEmailOptions): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      error: "RESEND_API_KEY is not set in environment variables.",
    };
  }

  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || "TouchDesk <onboarding@resend.dev>";

  const recipients = Array.isArray(to) ? to : [to];

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: recipients,
        subject,
        html,
        text,
        reply_to: replyTo || defaultContactEmail(),
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
      name?: string;
    };

    if (!res.ok) {
      return {
        ok: false,
        error: data.message || `Resend error: ${res.status} ${res.statusText}`,
      };
    }

    return {
      ok: true,
      id: data.id,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to connect to Resend",
    };
  }
}

export function buildPasswordResetEmailHtml({ url, email }: { url: string; email: string }): string {
  const safeUrl = escapeHtml(url);
  const safeEmail = escapeHtml(email);
  return `<!doctype html>
<html lang="en">
  <body style="font-family: Arial, sans-serif; color: #1c1914; line-height: 1.5;">
    <h1>Reset your TouchDesk password</h1>
    <p>A password reset was requested for ${safeEmail}.</p>
    <p><a href="${safeUrl}">Reset your password</a></p>
    <p>This link expires in one hour. If you did not request it, you can ignore this email.</p>
  </body>
</html>`;
}

export function buildMagicLinkEmailHtml({
  url,
  email,
  companyName = "Touchline Branding Limited",
}: {
  url: string;
  email: string;
  companyName?: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sign in to TouchDesk</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f6f8fa; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1f2937;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f6f8fa; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 540px; background-color: #ffffff; border-radius: 16px; border: 1px solid #e5e7eb; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
          <tr>
            <td style="padding: 28px 32px; background-color: #0f172a; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 800; letter-spacing: 0.5px;">${companyName}</h1>
              <p style="margin: 6px 0 0; color: #94a3b8; font-size: 11px; letter-spacing: 2.5px; text-transform: uppercase;">YOUR IMAGE . YOUR SUCCESS</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 36px 32px 24px;">
              <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 700; color: #0f172a;">Sign in to TouchDesk</h2>
              <p style="margin: 0 0 24px; font-size: 15px; line-height: 1.6; color: #4b5563;">
                Click the button below to sign in directly as <strong>${email}</strong>. This login link will expire in 10 minutes.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 28px 0 24px;">
                <tr>
                  <td align="center" style="border-radius: 8px; background-color: #0f172a;">
                    <a href="${url}" target="_blank" style="display: inline-block; padding: 14px 28px; font-size: 15px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 8px;">
                      Sign In to TouchDesk &rarr;
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin: 0; font-size: 13px; color: #6b7280; line-height: 1.5;">
                Or copy and paste this link in your browser:<br>
                <a href="${url}" style="color: #2563eb; word-break: break-all;">${url}</a>
              </p>
              <p style="margin: 24px 0 0; font-size: 13px; color: #9ca3af; line-height: 1.5;">
                If you did not request this link, you can safely ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 20px 32px; background-color: #fafafa; font-size: 12px; color: #64748b; line-height: 1.6; text-align: center;">
              <strong>${companyName}</strong> &bull; <a href="https://touchlineltd.co.ke" style="color: #64748b;">touchlineltd.co.ke</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Builds a clean, branded HTML email template for Touchline documents.
 */
export function buildDocumentEmailHtml({
  title,
  message,
  viewUrl,
  docType,
  companyName = "Touchline Branding Limited",
  phone = "+254 722 668 696 / +254 700 485 400",
  email = defaultContactEmail(),
  portalUrl,
}: {
  title: string;
  message?: string;
  viewUrl: string;
  docType: string;
  companyName?: string;
  phone?: string;
  email?: string;
  portalUrl?: string;
}): string {
  const safePortalUrl = portalUrl ? escapeHtml(portalUrl) : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f6f8fa; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1f2937;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f6f8fa; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 580px; background-color: #ffffff; border-radius: 16px; border: 1px solid #e5e7eb; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
          
          <!-- Header -->
          <tr>
            <td style="padding: 28px 32px; background-color: #0f172a; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 800; letter-spacing: 0.5px;">${companyName}</h1>
              <p style="margin: 6px 0 0; color: #94a3b8; font-size: 11px; letter-spacing: 2.5px; text-transform: uppercase;">YOUR IMAGE . YOUR SUCCESS</p>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding: 36px 32px 24px;">
              <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 700; color: #0f172a;">${title}</h2>
              ${
                message
                  ? `<p style="margin: 0 0 24px; font-size: 15px; line-height: 1.6; color: #4b5563;">${message.replace(/\n/g, "<br>")}</p>`
                  : ""
              }

              <!-- Button CTA -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 28px 0 24px;">
                <tr>
                  <td align="center" style="border-radius: 8px; background-color: #0f172a;">
                    <a href="${viewUrl}" target="_blank" style="display: inline-block; padding: 14px 28px; font-size: 15px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 8px;">
                      View ${docType} Online &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 0; font-size: 13px; color: #6b7280; line-height: 1.5;">
                Or copy and paste this link in your browser:<br>
                <a href="${viewUrl}" style="color: #2563eb; word-break: break-all;">${viewUrl}</a>
              </p>
              ${
                portalUrl
                  ? `<div style="margin-top: 28px; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px; background-color: #fafafa;">
                      <h3 style="margin: 0 0 8px; font-size: 16px; color: #1f2937;">Keep your Touchline records in one place</h3>
                      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #4b5563;">
                        Create an account with this email address to find this document alongside your other shared records and updates. You can still use the document link above without an account.
                      </p>
                      <a href="${safePortalUrl}" style="display: inline-block; padding: 11px 18px; border-radius: 8px; background-color: #d6aa52; color: #1c1914; font-size: 14px; font-weight: 700; text-decoration: none;">
                        Create your account
                      </a>
                    </div>`
                  : ""
              }
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding: 0 32px;">
              <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 0;">
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 24px 32px; background-color: #fafafa; font-size: 12px; color: #64748b; line-height: 1.6;">
              <strong>${companyName}</strong><br>
              P.O. Box 43903 - 00100, Nairobi, Kenya<br>
              Phone: ${phone}<br>
              Email: <a href="mailto:${email}" style="color: #64748b;">${email}</a> &bull; Web: <a href="https://touchlineltd.co.ke" style="color: #64748b;">touchlineltd.co.ke</a>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

