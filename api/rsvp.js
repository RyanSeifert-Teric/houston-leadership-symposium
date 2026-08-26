const resendApiUrl = "https://api.resend.com/emails";

const eventDetails = {
  title: "Rolling Out AI Without Rolling the Dice",
  date: "Tuesday, September 22, 2026",
  time: "3:00 to 5:00 PM",
  after: "Happy hour to follow",
  location: "BoyarMiller",
  addressLine1: "2925 Richmond Avenue, 14th Floor",
  addressLine2: "Houston, TX 77098",
};

const defaultNotifyTo = ["rseifert@terictechnology.com", "bill@mgt-resources.com"];

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function parseNotifyList(value) {
  if (!value) {
    return defaultNotifyTo;
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseBody(body) {
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }

  return typeof body === "object" && body !== null ? body : {};
}

async function sendEmail({ apiKey, payload, idempotencyKey }) {
  const response = await fetch(resendApiUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify(payload),
  });

  const responseBody = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = responseBody?.message || responseBody?.error || "Resend email request failed.";
    throw new Error(message);
  }

  return responseBody;
}

function notificationHtml({ name, email, company, role, invitedBy, interest }) {
  const rows = [
    ["Name", name],
    ["Email", email],
    ["Company", company || "Not provided"],
    ["Role", role || "Not provided"],
    ["Invited by", invitedBy || "Not provided"],
    ["Interest / notes", interest || "Not provided"],
  ];

  return `
    <div style="font-family:Aptos, Calibri, Arial, sans-serif; color:#172027; font-size:15px; line-height:1.45;">
      <h2 style="margin:0 0 12px;">New HXE RSVP</h2>
      <p style="margin:0 0 16px;">Someone submitted RSVP interest for <strong>${eventDetails.title}</strong>.</p>
      <table style="border-collapse:collapse; width:100%; max-width:640px;">
        ${rows
          .map(
            ([label, value]) => `
              <tr>
                <td style="padding:8px 10px; border:1px solid #c8d7e2; color:#5c6973; font-weight:700; width:160px;">${escapeHtml(label)}</td>
                <td style="padding:8px 10px; border:1px solid #c8d7e2;">${escapeHtml(value)}</td>
              </tr>
            `,
          )
          .join("")}
      </table>
    </div>
  `;
}

function confirmationHtml({ name }) {
  return `
    <div style="font-family:Aptos, Calibri, Arial, sans-serif; color:#172027; font-size:15px; line-height:1.5;">
      <p style="margin:0 0 12px;">Hi ${escapeHtml(name)},</p>
      <p style="margin:0 0 12px;">You are registered for <strong>${eventDetails.title}</strong>. We are excited to see you there.</p>
      <p style="margin:0 0 4px;"><strong>Event details</strong></p>
      <p style="margin:0 0 12px;">
        ${eventDetails.date}<br>
        ${eventDetails.time}<br>
        ${eventDetails.after}<br>
        ${eventDetails.location}<br>
        ${eventDetails.addressLine1}<br>
        ${eventDetails.addressLine2}
      </p>
      <p style="margin:0;">Thank you,</p>
      <p style="margin:0;">Houston Executive Exchange</p>
    </div>
  `;
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const body = parseBody(req.body);
  const name = clean(body.name);
  const email = clean(body.email);
  const company = clean(body.company);
  const role = clean(body.role);
  const invitedBy = clean(body.invitedBy);
  const interest = clean(body.interest);
  const website = clean(body.website);

  if (website) {
    return res.status(200).json({ ok: true });
  }

  if (!name || !email) {
    return res.status(400).json({ error: "Name and email are required." });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: "RSVP email service is not configured yet." });
  }

  const from = process.env.RSVP_FROM_EMAIL || "Houston Executive Exchange <info@terictechnology.com>";
  const notifyTo = parseNotifyList(process.env.RSVP_NOTIFY_TO);
  const submittedAt = new Date().toISOString();
  const safeName = name.replace(/[^a-z0-9]+/gi, "-").replace(/(^-|-$)/g, "").toLowerCase() || "guest";

  try {
    const notification = await sendEmail({
      apiKey,
      idempotencyKey: `hxe-rsvp-notify-${safeName}-${submittedAt}`,
      payload: {
        from,
        to: notifyTo,
        reply_to: email,
        subject: `HXE RSVP - ${name}`,
        html: notificationHtml({ name, email, company, role, invitedBy, interest }),
      },
    });

    const confirmation = await sendEmail({
      apiKey,
      idempotencyKey: `hxe-rsvp-confirm-${safeName}-${submittedAt}`,
      payload: {
        from,
        to: email,
        reply_to: notifyTo[0],
        subject: `Registered: ${eventDetails.title}`,
        html: confirmationHtml({ name }),
      },
    });

    return res.status(200).json({
      ok: true,
      notificationId: notification.id,
      confirmationId: confirmation.id,
    });
  } catch (error) {
    return res.status(502).json({
      error: "RSVP could not be sent. Please try again or contact Ryan directly.",
    });
  }
};
