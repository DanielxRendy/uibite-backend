import { getEmailTransporter } from "../config/email";
import sanitizedConfig from "../config";

const FRONTEND_URL: string = (sanitizedConfig as any).FRONTEND_URL ?? "https://uibite.xyz";

// ── Base template — dark purple theme ────────────────────────────────────────

function getEmailTemplate(content: { header: string; body: string }): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>UIBite</title>
</head>
<body style="margin:0;padding:0;background-color:#0d0d14;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0d0d14;padding:48px 16px;">
    <tr>
      <td align="center">
        <table cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;border-radius:16px;overflow:hidden;border:1px solid rgba(139,92,246,0.2);box-shadow:0 0 40px rgba(124,58,237,0.15);">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#4c1d95 0%,#7c3aed 50%,#9333ea 100%);padding:36px 40px;text-align:center;">
              <div style="margin-bottom:20px;">
                <div style="display:inline-block;background:rgba(255,255,255,0.15);border-radius:10px;padding:8px 18px;">
                  <span style="font-size:20px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">UIBITE</span>
                </div>
              </div>
              ${content.header}
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="background-color:#13131f;padding:40px;">
              ${content.body}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#0d0d14;padding:24px 40px;text-align:center;border-top:1px solid rgba(139,92,246,0.15);">
              <p style="margin:0 0 6px;color:rgba(255,255,255,0.3);font-size:12px;">
                &copy; ${new Date().getFullYear()} UIBite &middot; Design Research, Reimagined
              </p>
              <p style="margin:0;">
                <a href="${FRONTEND_URL}" style="color:rgba(139,92,246,0.7);font-size:12px;text-decoration:none;">uibite.xyz</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ── Shared helpers ────────────────────────────────────────────────────────────

function ctaButton(href: string, label: string): string {
  return `<div style="text-align:center;margin:32px 0 8px;">
    <a href="${href}" style="display:inline-block;padding:14px 36px;background:linear-gradient(135deg,#7c3aed,#9333ea);color:#ffffff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:600;letter-spacing:0.2px;box-shadow:0 4px 20px rgba(124,58,237,0.4);">
      ${label}
    </a>
  </div>`;
}

const divider = `<div style="border-top:1px solid rgba(139,92,246,0.15);margin:28px 0;"></div>`;

// ── Welcome Email ─────────────────────────────────────────────────────────────

export type TSendWelcomeEmail = {
  username: string;
  email: string;
};

export const sendWelcomeEmail = async (data: TSendWelcomeEmail): Promise<void> => {
  const { username, email } = data;

  const header = `
    <h1 style="margin:8px 0 0;color:#ffffff;font-size:26px;font-weight:700;letter-spacing:-0.3px;">Welcome to UIBite 🎉</h1>
    <p style="margin:10px 0 0;color:rgba(255,255,255,0.7);font-size:14px;">Your design research journey starts here</p>`;

  const body = `
    <p style="margin:0 0 6px;color:#ffffff;font-size:16px;font-weight:600;">Hi, ${username} 👋</p>
    <p style="margin:0 0 28px;color:rgba(255,255,255,0.6);font-size:14px;line-height:1.8;">
      You're now part of UIBite — a curated library of real app UI screenshots to help designers and developers research, get inspired, and ship better products.
    </p>

    <div style="background:rgba(124,58,237,0.1);border:1px solid rgba(124,58,237,0.25);border-radius:12px;padding:24px;margin-bottom:28px;">
      <p style="margin:0 0 16px;color:#a78bfa;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">What you can do now</p>
      <table cellpadding="0" cellspacing="0" width="100%">
        <tr><td style="padding:7px 0;color:rgba(255,255,255,0.85);font-size:14px;"><span style="color:#a78bfa;margin-right:10px;">&#10022;</span>Browse 1000+ real app UI screenshots</td></tr>
        <tr><td style="padding:7px 0;color:rgba(255,255,255,0.85);font-size:14px;"><span style="color:#a78bfa;margin-right:10px;">&#10022;</span>Search by screen type, style, or UI elements using AI</td></tr>
        <tr><td style="padding:7px 0;color:rgba(255,255,255,0.85);font-size:14px;"><span style="color:#a78bfa;margin-right:10px;">&#10022;</span>Bookmark and organize your favorites</td></tr>
        <tr><td style="padding:7px 0;color:rgba(255,255,255,0.85);font-size:14px;"><span style="color:#a78bfa;margin-right:10px;">&#10022;</span>Explore app flows module by module</td></tr>
      </table>
    </div>

    ${ctaButton(FRONTEND_URL, "Start Exploring")}

    ${divider}

    <p style="margin:0;color:rgba(255,255,255,0.3);font-size:12px;text-align:center;line-height:1.7;">
      If you didn't create this account, you can safely ignore this email.
    </p>`;

  const html = getEmailTemplate({ header, body });
  const transporter = await getEmailTransporter();
  await transporter.sendMail({
    from: `"UIBite" <${sanitizedConfig.EMAIL_USER}>`,
    to: email,
    subject: "Welcome to UIBite — Let's build something great 🚀",
    html,
  });

  console.log(`[Email] Welcome email sent to ${email}`);
};

// ── Subscription Confirmation Email ───────────────────────────────────────────

export type TSendSubscriptionConfirmation = {
  username: string;
  email: string;
  planName: string;
  planInterval: "monthly" | "yearly" | "lifetime";
  amount: number;
  currency: string;
};

export const sendSubscriptionConfirmationEmail = async (
  data: TSendSubscriptionConfirmation
): Promise<void> => {
  const { username, email, planName, planInterval, amount, currency } = data;

  const intervalLabel =
    planInterval === "lifetime"
      ? "One-time payment (Lifetime access)"
      : planInterval === "yearly"
      ? "Billed yearly"
      : "Billed monthly";

  const amountFormatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount);

  const header = `
    <div style="width:56px;height:56px;background:rgba(255,255,255,0.15);border-radius:50%;margin:0 auto 16px;line-height:56px;text-align:center;font-size:26px;">&#10003;</div>
    <h1 style="margin:0 0 8px;color:#ffffff;font-size:24px;font-weight:700;">Payment Confirmed!</h1>
    <p style="margin:0;color:rgba(255,255,255,0.7);font-size:14px;">Your subscription is now active</p>`;

  const body = `
    <p style="margin:0 0 6px;color:#ffffff;font-size:16px;font-weight:600;">Hi, ${username} 👋</p>
    <p style="margin:0 0 28px;color:rgba(255,255,255,0.6);font-size:14px;line-height:1.8;">
      Thank you for subscribing to UIBite. Your payment has been processed successfully and your account has been upgraded.
    </p>

    <div style="background:rgba(124,58,237,0.1);border:1px solid rgba(124,58,237,0.3);border-radius:12px;padding:24px;margin-bottom:20px;">
      <p style="margin:0 0 16px;color:#a78bfa;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Subscription Details</p>
      <table cellpadding="0" cellspacing="0" width="100%">
        <tr>
          <td style="padding:9px 0;border-bottom:1px solid rgba(255,255,255,0.06);color:rgba(255,255,255,0.45);font-size:13px;">Plan</td>
          <td style="padding:9px 0;border-bottom:1px solid rgba(255,255,255,0.06);text-align:right;color:#ffffff;font-size:13px;font-weight:600;">${planName}</td>
        </tr>
        <tr>
          <td style="padding:9px 0;border-bottom:1px solid rgba(255,255,255,0.06);color:rgba(255,255,255,0.45);font-size:13px;">Billing</td>
          <td style="padding:9px 0;border-bottom:1px solid rgba(255,255,255,0.06);text-align:right;color:#ffffff;font-size:13px;">${intervalLabel}</td>
        </tr>
        <tr>
          <td style="padding:12px 0 0;color:rgba(255,255,255,0.45);font-size:13px;">Amount paid</td>
          <td style="padding:12px 0 0;text-align:right;color:#a78bfa;font-size:20px;font-weight:700;">${amountFormatted}</td>
        </tr>
      </table>
    </div>

    <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:20px;margin-bottom:28px;">
      <p style="margin:0 0 14px;color:rgba(255,255,255,0.4);font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">What's unlocked</p>
      <table cellpadding="0" cellspacing="0" width="100%">
        <tr><td style="padding:6px 0;color:rgba(255,255,255,0.8);font-size:13px;"><span style="color:#a78bfa;margin-right:8px;">&#10022;</span>Unlimited app &amp; screen browsing</td></tr>
        <tr><td style="padding:6px 0;color:rgba(255,255,255,0.8);font-size:13px;"><span style="color:#a78bfa;margin-right:8px;">&#10022;</span>AI-powered smart search</td></tr>
        <tr><td style="padding:6px 0;color:rgba(255,255,255,0.8);font-size:13px;"><span style="color:#a78bfa;margin-right:8px;">&#10022;</span>Unlimited bookmarks &amp; folders</td></tr>
        <tr><td style="padding:6px 0;color:rgba(255,255,255,0.8);font-size:13px;"><span style="color:#a78bfa;margin-right:8px;">&#10022;</span>Download screenshots</td></tr>
        <tr><td style="padding:6px 0;color:rgba(255,255,255,0.8);font-size:13px;"><span style="color:#a78bfa;margin-right:8px;">&#10022;</span>Figma plugin access</td></tr>
      </table>
    </div>

    ${ctaButton(FRONTEND_URL, "Go to UIBite")}

    ${divider}

    <p style="margin:0;color:rgba(255,255,255,0.3);font-size:12px;text-align:center;line-height:1.7;">
      Questions? <a href="${FRONTEND_URL}/contact" style="color:#7c3aed;text-decoration:none;">Contact our support</a>
    </p>`;

  const html = getEmailTemplate({ header, body });
  const transporter = await getEmailTransporter();
  await transporter.sendMail({
    from: `"UIBite" <${sanitizedConfig.EMAIL_USER}>`,
    to: email,
    subject: `You're now on ${planName} — Welcome to Pro 🚀`,
    html,
  });

  console.log(`[Email] Subscription confirmation sent to ${email} (${planName})`);
};

// ── Admin New User Notification Email ────────────────────────────────────────

const ADMIN_NOTIFICATION_EMAIL = "roy.technubi@gmail.com";

export type TSendNewUserAdminNotification = {
  username: string;
  email: string;
  totalUsers: number;
  registeredAt: Date;
};

export const sendNewUserAdminNotification = async (
  data: TSendNewUserAdminNotification
): Promise<void> => {
  const { username, email, totalUsers, registeredAt } = data;

  const formattedDate = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
    hour12: false,
  }).format(registeredAt) + " WIB";

  const header = `
    <h1 style="margin:8px 0 0;color:#ffffff;font-size:24px;font-weight:700;">New User Registered</h1>
    <p style="margin:10px 0 0;color:rgba(255,255,255,0.7);font-size:14px;">Someone just joined UIBite</p>`;

  const body = `
    <p style="margin:0 0 6px;color:#ffffff;font-size:16px;font-weight:600;">Hi Daniel Roy 👋</p>
    <p style="margin:0 0 28px;color:rgba(255,255,255,0.6);font-size:14px;line-height:1.8;">
      Seseorang baru saja mendaftar di UIBite. Berikut detailnya:
    </p>

    <div style="background:rgba(124,58,237,0.1);border:1px solid rgba(124,58,237,0.25);border-radius:12px;padding:24px;margin-bottom:24px;">
      <p style="margin:0 0 16px;color:#a78bfa;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Info Registrasi</p>
      <table cellpadding="0" cellspacing="0" width="100%">
        <tr>
          <td style="padding:9px 0;border-bottom:1px solid rgba(255,255,255,0.06);color:rgba(255,255,255,0.45);font-size:13px;width:40%;">Username</td>
          <td style="padding:9px 0;border-bottom:1px solid rgba(255,255,255,0.06);color:#ffffff;font-size:13px;font-weight:600;">${username}</td>
        </tr>
        <tr>
          <td style="padding:9px 0;border-bottom:1px solid rgba(255,255,255,0.06);color:rgba(255,255,255,0.45);font-size:13px;">Email</td>
          <td style="padding:9px 0;border-bottom:1px solid rgba(255,255,255,0.06);color:#ffffff;font-size:13px;">${email}</td>
        </tr>
        <tr>
          <td style="padding:9px 0 0;color:rgba(255,255,255,0.45);font-size:13px;">Waktu Daftar</td>
          <td style="padding:9px 0 0;color:#ffffff;font-size:13px;">${formattedDate}</td>
        </tr>
      </table>
    </div>

    <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:24px;margin-bottom:28px;text-align:center;">
      <p style="margin:0 0 8px;color:rgba(255,255,255,0.4);font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Total User Terdaftar</p>
      <p style="margin:0;color:#a78bfa;font-size:40px;font-weight:800;letter-spacing:-1px;">${totalUsers.toLocaleString("id-ID")}</p>
      <p style="margin:6px 0 0;color:rgba(255,255,255,0.3);font-size:12px;">users</p>
    </div>

    ${divider}

    <p style="margin:0;color:rgba(255,255,255,0.3);font-size:12px;text-align:center;line-height:1.7;">
      Notifikasi ini dikirim otomatis setiap kali ada user baru yang mendaftar.
    </p>`;

  const html = getEmailTemplate({ header, body });
  const transporter = await getEmailTransporter();
  await transporter.sendMail({
    from: `"UIBite" <${sanitizedConfig.EMAIL_USER}>`,
    to: ADMIN_NOTIFICATION_EMAIL,
    subject: `🔔 New User Registered — @${username}`,
    html,
  });

  console.log(`[Email] Admin notification sent for new user: ${email}`);
};

// ── OTP Reset Password Email ──────────────────────────────────────────────────

export type TSendOtpResetPassword = {
  username: string;
  email: string;
  otp: string;
};

export const sendOtpResetPasswordEmail = (data: TSendOtpResetPassword): Promise<boolean> =>
  new Promise(async (resolve, reject) => {
    const { username, email, otp } = data;

    const header = `
      <h1 style="margin:8px 0 0;color:#ffffff;font-size:22px;font-weight:700;">Reset Your Password</h1>
      <p style="margin:10px 0 0;color:rgba(255,255,255,0.7);font-size:14px;">We received a reset request for your account</p>`;

    const body = `
      <p style="margin:0 0 6px;color:#ffffff;font-size:16px;font-weight:600;">Hi, ${username} 👋</p>
      <p style="margin:0 0 28px;color:rgba(255,255,255,0.6);font-size:14px;line-height:1.8;">
        We received a request to reset the password for your UIBite account. Use the OTP code below to continue.
      </p>

      <div style="background:rgba(124,58,237,0.15);border:1px solid rgba(124,58,237,0.3);border-radius:12px;padding:32px 24px;margin-bottom:28px;text-align:center;">
        <p style="margin:0 0 12px;color:rgba(255,255,255,0.5);font-size:11px;text-transform:uppercase;letter-spacing:2px;">Your OTP Code</p>
        <div style="display:inline-block;background:rgba(255,255,255,0.07);border:1px solid rgba(139,92,246,0.4);border-radius:10px;padding:16px 40px;">
          <span style="font-size:36px;font-weight:800;letter-spacing:12px;color:#ffffff;font-family:'Courier New',monospace;">${otp}</span>
        </div>
        <p style="margin:16px 0 0;color:rgba(255,255,255,0.4);font-size:12px;">
          This code expires in <strong style="color:rgba(255,255,255,0.7);">15 minutes</strong>
        </p>
      </div>

      ${divider}

      <div style="background:rgba(234,179,8,0.08);border:1px solid rgba(234,179,8,0.2);border-radius:8px;padding:14px 16px;">
        <p style="margin:0;color:rgba(234,179,8,0.8);font-size:13px;line-height:1.7;">
          &#9888;&#65039; <strong>Don't share this code</strong> with anyone, including the UIBite team. If you didn't request this, ignore this email.
        </p>
      </div>`;

    const html = getEmailTemplate({ header, body });

    try {
      const transporter = await getEmailTransporter();
      await transporter.sendMail({
        from: `"UIBite" <${sanitizedConfig.EMAIL_USER}>`,
        to: email,
        subject: "[UIBite] Your OTP Reset Password Code",
        html,
      });
      console.log(`[Email] OTP reset password sent to ${email}`);
      resolve(true);
    } catch (err) {
      console.error(`[Email] Failed to send OTP to ${email}:`, err);
      reject(err);
    }
  });
