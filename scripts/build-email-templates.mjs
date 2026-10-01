// Generates the branded Supabase auth emails into docs/email-templates/.
//   node scripts/build-email-templates.mjs
//
// Supabase Dashboard -> Authentication -> Emails -> Templates: paste each file's
// HTML into the matching template and set the subject listed in README.md.
// Email clients are stuck in 2008: table layout, inline styles, no external CSS.
// The {{ .Variables }} are Supabase's own and are filled in when the email is sent.
import { mkdirSync, writeFileSync } from "node:fs";

const SITE = "https://pulse-xp.vercel.app";
const LOGO = `${SITE}/pwa-192.png`;
const CONTACT = "inioluwasamuel.13@gmail.com";
const TEAL = "#0891B2";

const layout = ({ preheader, heading, bodyHtml, button, afterHtml, note }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${heading}</title>
<style>
  @media (prefers-color-scheme: dark) {
    .bg { background-color: #0b1220 !important; }
    .card { background-color: #121b2e !important; border-color: #1f2c47 !important; }
    .text { color: #e8eef7 !important; }
    .muted { color: #9fb0c8 !important; }
    .code { background-color: #0b1220 !important; color: #e8eef7 !important; }
    .divider { border-top-color: #1f2c47 !important; }
  }
  @media only screen and (max-width: 480px) {
    .card { border-radius: 0 !important; }
    .pad { padding-left: 22px !important; padding-right: 22px !important; }
  }
</style>
</head>
<body class="bg" style="margin:0;padding:0;background-color:#eef3f7;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="bg" style="background-color:#eef3f7;">
  <tr><td align="center" style="padding:28px 12px;">
    <table role="presentation" width="480" cellspacing="0" cellpadding="0" border="0" class="card" style="width:100%;max-width:480px;background-color:#ffffff;border:1px solid #dbe5ec;border-radius:20px;overflow:hidden;">
      <tr><td align="center" style="background-color:#0b1220;padding:30px 24px 26px;">
        <img src="${LOGO}" width="56" height="56" alt="Pulse XP" style="display:block;border:0;border-radius:14px;">
        <div style="margin-top:12px;font-family:Arial,Helvetica,sans-serif;font-size:13px;letter-spacing:4px;font-weight:700;color:#7dd3e6;">PULSE XP</div>
      </td></tr>
      <tr><td class="pad" style="padding:34px 36px 8px;font-family:Arial,Helvetica,sans-serif;">
        <h1 class="text" style="margin:0 0 14px;font-size:24px;line-height:1.25;color:#0b1220;">${heading}</h1>
        <div class="muted" style="font-size:15px;line-height:1.6;color:#4a5a6f;">${bodyHtml}</div>
      </td></tr>
      ${
        button
          ? `<tr><td class="pad" align="center" style="padding:24px 36px 8px;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>
          <td align="center" bgcolor="${TEAL}" style="border-radius:12px;">
            <a href="${button.url}" style="display:inline-block;padding:15px 34px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;">${button.label}</a>
          </td>
        </tr></table>
      </td></tr>
      <tr><td class="pad" style="padding:18px 36px 6px;font-family:Arial,Helvetica,sans-serif;">
        <div class="muted" style="font-size:12px;line-height:1.5;color:#7a8a9e;">Button not working? Copy and paste this link into your browser:<br>
        <a href="${button.url}" style="color:${TEAL};word-break:break-all;">${button.url}</a></div>
      </td></tr>`
          : ""
      }
      ${afterHtml ? `<tr><td class="pad" style="padding:8px 36px 6px;font-family:Arial,Helvetica,sans-serif;">${afterHtml}</td></tr>` : ""}
      <tr><td class="pad" style="padding:22px 36px 30px;font-family:Arial,Helvetica,sans-serif;">
        <div class="muted divider" style="border-top:1px solid #e3ebf1;padding-top:18px;font-size:12px;line-height:1.6;color:#7a8a9e;">${note}</div>
      </td></tr>
    </table>
    <div class="muted" style="max-width:480px;padding:18px 12px 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;color:#8a99ab;text-align:center;">
      Pulse XP &middot; Train. Track. Level up.<br>
      Questions? Write to <a href="mailto:${CONTACT}" style="color:#8a99ab;">${CONTACT}</a>
    </div>
  </td></tr>
</table>
</body>
</html>
`;

const ignore = "If you didn&rsquo;t ask for this, you can safely ignore this email &mdash; nothing will change.";

const templates = [
  {
    file: "confirm-signup.html",
    template: "Confirm signup",
    subject: "Confirm your Pulse XP account",
    html: layout({
      preheader: "One tap to confirm your email and start your first quest.",
      heading: "Confirm your email",
      bodyHtml: `Welcome to Pulse XP! Tap the button to confirm <strong style="color:#0b1220;" class="text">{{ .Email }}</strong> and your account is ready for its first quest.`,
      button: { label: "Confirm my email", url: "{{ .ConfirmationURL }}" },
      note: `This link works once and expires soon. If it has expired, open the app and tap <em>Resend email</em>.<br>${ignore}`,
    }),
  },
  {
    file: "reset-password.html",
    template: "Reset password",
    subject: "Reset your Pulse XP password",
    html: layout({
      preheader: "Choose a new password for your Pulse XP account.",
      heading: "Choose a new password",
      bodyHtml: `We got a request to reset the password for <strong style="color:#0b1220;" class="text">{{ .Email }}</strong>. Tap the button to pick a new one.`,
      button: { label: "Choose a new password", url: "{{ .ConfirmationURL }}" },
      note: `This link works once and expires soon. For your security, never share it with anyone.<br>${ignore} Your current password stays exactly as it is.`,
    }),
  },
  {
    file: "magic-link.html",
    template: "Magic link",
    subject: "Your Pulse XP sign-in link",
    html: layout({
      preheader: "Tap to sign in to Pulse XP.",
      heading: "Sign in to Pulse XP",
      bodyHtml: "Tap the button to sign in. No password needed.",
      button: { label: "Sign in", url: "{{ .ConfirmationURL }}" },
      note: `This link works once and expires soon.<br>${ignore}`,
    }),
  },
  {
    file: "change-email.html",
    template: "Change email address",
    subject: "Confirm your new Pulse XP email",
    html: layout({
      preheader: "Confirm the new email address for your account.",
      heading: "Confirm your new email",
      bodyHtml: `You asked to change your Pulse XP email from <strong style="color:#0b1220;" class="text">{{ .Email }}</strong> to <strong style="color:#0b1220;" class="text">{{ .NewEmail }}</strong>. Tap the button to confirm the change.`,
      button: { label: "Confirm new email", url: "{{ .ConfirmationURL }}" },
      note: `This link works once and expires soon.<br>If you didn&rsquo;t request this, secure your account by resetting your password.`,
    }),
  },
  {
    file: "invite.html",
    template: "Invite user",
    subject: "You're invited to Pulse XP",
    html: layout({
      preheader: "Accept your invitation to Pulse XP.",
      heading: "You're invited",
      bodyHtml: "Someone invited you to join Pulse XP. Tap the button to accept and set up your account.",
      button: { label: "Accept invitation", url: "{{ .ConfirmationURL }}" },
      note: `This link works once and expires soon.<br>${ignore}`,
    }),
  },
  {
    file: "reauthentication.html",
    template: "Reauthentication",
    subject: "Your Pulse XP security code",
    html: layout({
      preheader: "Your one-time security code.",
      heading: "Your security code",
      bodyHtml: "Enter this code to confirm it&rsquo;s really you:",
      afterHtml: `<div class="code" style="margin:6px 0 4px;padding:18px 0;text-align:center;font-family:'Courier New',monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:#0b1220;background-color:#eef6f9;border-radius:12px;">{{ .Token }}</div>`,
      note: `The code expires soon and can only be used once. Pulse XP will never ask you to read it out to anyone.<br>${ignore}`,
    }),
  },
];

mkdirSync("docs/email-templates", { recursive: true });
for (const t of templates) writeFileSync(`docs/email-templates/${t.file}`, t.html);

const readme = `# Pulse XP auth emails

Generated by \`node scripts/build-email-templates.mjs\` - edit the script, not the HTML.

Paste each file into **Supabase Dashboard -> Authentication -> Emails -> Templates**
(older dashboards: Authentication -> Email Templates) and set the subject:

| Supabase template | Subject | File |
|---|---|---|
${templates.map((t) => `| ${t.template} | ${t.subject} | \`${t.file}\` |`).join("\n")}

"Magic link", "Invite user" and "Reauthentication" aren't used by the app today; setting
them keeps any future use on-brand. The ones that matter now are **Confirm signup** and
**Reset password**.
`;
writeFileSync("docs/email-templates/README.md", readme);
console.log(`wrote ${templates.length} templates + README to docs/email-templates/`);
