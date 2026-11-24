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
      [
        `Hello ${first(name)},`,
        "Thank you for registering as an orthopaedic doctor. Please confirm this email address.",
        "After you confirm, our team checks your medical registration. We’ll email you as soon as your account is approved.",
      ],
      { label: "Confirm email", url },
      "This link works once and expires in 24 hours. If you didn’t register, ignore this email.",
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
        `You can <a href="${esc(loginUrl)}" style="color:${TEAL}">sign in with your username</a> or <a href="${esc(resetUrl)}" style="color:${TEAL}">reset your password</a>.`,
      ],
      undefined,
      "If this wasn’t you, no action is needed.",
    ),
  };
}

/** To platform admins: a doctor confirmed their email and is waiting for approval. Professional details only. */
export function adminReviewMessage(to: string, d: { name: string; registrationNo: string; council: string; city: string }, url: string): Email {
  return {
    to,
    subject: `New orthopaedic doctor to review: ${d.name}`,
    ...layout(
      "A doctor is waiting for approval",
      [
        `<strong>${esc(d.name)}</strong> · ${esc(d.city)}`,
        `Registration no. ${esc(d.registrationNo)} · ${esc(d.council)}`,
        "Check the registration with the council before approving.",
      ],
      { label: "Review in the admin area", url },
    ),
  };
}

export function accountApprovedMessage(to: string, name: string, username: string, loginUrl: string): Email {
  return {
    to,
    subject: `Your ${PRODUCT} account is approved`,
    ...layout(
      "Your account is approved",
      [`Hello ${first(name)},`, `You can now sign in with your username <strong>${esc(username)}</strong>.`],
      { label: "Sign in", url: loginUrl },
    ),
  };
}

export function accountRejectedMessage(to: string, name: string, reason: string | null): Email {
  return {
    to,
    subject: `About your ${PRODUCT} registration`,
    ...layout(
      "We couldn’t approve your registration",
      [`Hello ${first(name)},`, "We weren’t able to verify your registration details.", ...(reason ? [`Reason: ${esc(reason)}`] : [])],
      undefined,
      "If you think this is a mistake, reply to this email with your registration certificate.",
    ),
  };
}

export function accountSuspendedMessage(to: string, name: string, reason: string | null): Email {
  return {
    to,
    subject: `Your ${PRODUCT} account is suspended`,
    ...layout(
      "Your account is suspended",
      [`Hello ${first(name)},`, "Sign-in to your account has been paused.", ...(reason ? [`Reason: ${esc(reason)}`] : [])],
      undefined,
      "Your clinic’s records are kept safely. Reply to this email to resolve it.",
    ),
  };
}

/** To platform admins: the free-plan database or file storage is filling up. */
export function usageWarningMessage(to: string, lines: string[], url: string): Email {
  return {
    to,
    subject: `${PRODUCT}: storage is filling up`,
    ...layout("Storage is filling up", [...lines.map(esc), "Upgrade the Supabase plan, or free up space, before it runs out: the app stops saving new records and X-rays when it does."], { label: "Open Supabase usage", url }),
  };
}
