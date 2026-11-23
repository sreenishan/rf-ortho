import "server-only";
import { esc } from "@/lib/escape";
import type { Email } from "@/adapters/email";

// Account emails: plain, brand-coloured, readable without images. They carry a link and a first name only.
const PRODUCT = "RF Health Ortho";
const TEAL = "#0F766E";

function layout(title: string, paragraphs: string[], button?: { label: string; url: string }, footnote?: string) {
  const html = `<!doctype html><html><body style="margin:0;background:#f4f6f8;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1f2933">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;padding:32px">
<tr><td style="font-size:15px;font-weight:600;color:${TEAL};padding-bottom:20px">${PRODUCT}</td></tr>
<tr><td style="font-size:20px;font-weight:600;padding-bottom:12px">${esc(title)}</td></tr>
${paragraphs.map((p) => `<tr><td style="font-size:15px;line-height:1.55;padding-bottom:12px">${p}</td></tr>`).join("")}
${button ? `<tr><td style="padding:12px 0 20px"><a href="${esc(button.url)}" style="display:inline-block;background:${TEAL};color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:8px">${esc(button.label)}</a></td></tr>
<tr><td style="font-size:12px;color:#64748b;padding-bottom:12px;word-break:break-all">Or paste this link into your browser:<br>${esc(button.url)}</td></tr>` : ""}
${footnote ? `<tr><td style="font-size:13px;color:#64748b;border-top:1px solid #e5e7eb;padding-top:16px">${footnote}</td></tr>` : ""}
</table></td></tr></table></body></html>`;
  const text = [PRODUCT, "", title, "", ...paragraphs.map((p) => p.replace(/<[^>]+>/g, "")), ...(button ? ["", `${button.label}: ${button.url}`] : []), ...(footnote ? ["", footnote.replace(/<[^>]+>/g, "")] : [])].join("\n");
  return { html, text };
}

const first = (name: string) => esc(name.replace(/^dr\.?\s+/i, "Dr. ").split(" ").slice(0, 2).join(" "));

export function verifyEmailMessage(to: string, name: string, url: string): Email {
  return {
    to,
    subject: `Confirm your email for ${PRODUCT}`,
    ...layout(
      "Confirm your email",
      [`Hello ${first(name)},`, "Please confirm this email address to finish setting up your account."],
      { label: "Confirm email", url },
      "This link works once and expires in 24 hours. If you didn’t create an account, ignore this email.",
    ),
  };
}

export function resetPasswordMessage(to: string, name: string, url: string): Email {
  return {
    to,
    subject: `Reset your ${PRODUCT} password`,
    ...layout(
      "Reset your password",
      [`Hello ${first(name)},`, "We received a request to reset the password for your account."],
      { label: "Choose a new password", url },
      "This link works once and expires in 30 minutes. If you didn’t ask for this, ignore this email: your password stays the same.",
    ),
  };
}

/** Sent instead of a new account when someone signs up with an email that already has one (no enumeration). */
export function alreadyRegisteredMessage(to: string, loginUrl: string, resetUrl: string): Email {
  return {
    to,
    subject: `You already have a ${PRODUCT} account`,
    ...layout(
      "You already have an account",
      [
        "Someone (hopefully you) tried to create an account with this email address, but one already exists.",
        `You can <a href="${esc(loginUrl)}" style="color:${TEAL}">sign in</a> or <a href="${esc(resetUrl)}" style="color:${TEAL}">reset your password</a>.`,
      ],
      undefined,
      "If this wasn’t you, no action is needed.",
    ),
  };
}
