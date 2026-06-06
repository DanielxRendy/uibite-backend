export const forgotPasswordEmailTemplate = (resetLink: string, username: string): string => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset Password - UIBite</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;font-family:'Inter',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f6;padding:48px 16px;">
    <tr>
      <td align="center">
        <table cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;background-color:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 8px 32px rgba(0,0,0,0.08);">

          <!-- Header Gradient -->
          <tr>
            <td style="background:linear-gradient(135deg,#2563EB 0%,#9333EA 100%);padding:40px 40px 36px;text-align:center;">
              <div style="margin-bottom:20px;">
                <div style="display:inline-block;width:48px;height:48px;background:rgba(255,255,255,0.2);border-radius:14px;line-height:48px;text-align:center;font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">U</div>
                <span style="display:inline-block;margin-left:10px;font-size:22px;font-weight:800;color:#ffffff;vertical-align:middle;letter-spacing:-0.3px;">UIBite</span>
              </div>
              <div style="width:68px;height:68px;background:rgba(255,255,255,0.15);border-radius:50%;margin:0 auto 18px;display:flex;align-items:center;justify-content:center;">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;margin:18px auto 0;">
                  <path d="M12 15V17M6 21H18C19.1046 21 20 20.1046 20 19V13C20 11.8954 19.1046 11 18 11H6C4.89543 11 4 11.8954 4 13V19C4 20.1046 4.89543 21 6 21ZM16 11V7C16 4.79086 14.2091 3 12 3C9.79086 3 8 4.79086 8 7V11H16Z" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </div>
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;letter-spacing:-0.3px;">Reset Your Password</h1>
              <p style="margin:10px 0 0;color:rgba(255,255,255,0.8);font-size:14px;font-weight:400;">A password reset was requested for your account</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="margin:0 0 6px;color:#111827;font-size:15px;font-weight:600;">Hi, ${username} 👋</p>
              <p style="margin:0 0 28px;color:#6B7280;font-size:14px;line-height:1.7;">
                We received a request to reset the password for your UIBite account associated with this email address. Click the button below to set a new password.
              </p>

              <!-- CTA Button -->
              <div style="text-align:center;margin:0 0 28px;">
                <a href="${resetLink}"
                  style="display:inline-block;padding:15px 40px;background:linear-gradient(135deg,#2563EB 0%,#9333EA 100%);color:#ffffff;text-decoration:none;border-radius:12px;font-size:15px;font-weight:600;letter-spacing:0.2px;box-shadow:0 4px 14px rgba(37,99,235,0.3);">
                  Reset Password
                </a>
              </div>

              <!-- Expiry Notice -->
              <div style="background:linear-gradient(135deg,rgba(37,99,235,0.06),rgba(147,51,234,0.06));border:1px solid rgba(37,99,235,0.12);border-radius:10px;padding:14px 16px;margin-bottom:24px;text-align:center;">
                <p style="margin:0;color:#4B5563;font-size:13px;">
                  ⏱️ This link will expire in <strong style="color:#2563EB;">15 minutes</strong>
                </p>
              </div>

              <!-- Fallback Link -->
              <p style="margin:0 0 6px;color:#9CA3AF;font-size:12px;">If the button doesn't work, copy and paste this link:</p>
              <p style="margin:0 0 28px;word-break:break-all;">
                <a href="${resetLink}" style="color:#2563EB;font-size:12px;text-decoration:none;">${resetLink}</a>
              </p>

              <!-- Divider -->
              <hr style="border:none;border-top:1px solid #F3F4F6;margin:0 0 24px;" />

              <!-- Warning -->
              <div style="background-color:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:14px 16px;">
                <p style="margin:0;color:#92400E;font-size:13px;line-height:1.6;">
                  ⚠️ <strong>Didn't request this?</strong> If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#F9FAFB;padding:24px 40px;text-align:center;border-top:1px solid #F3F4F6;">
              <p style="margin:0 0 6px;color:#9CA3AF;font-size:12px;">
                © 2025 UIBite · Discover the best UI inspiration
              </p>
              <p style="margin:0;">
                <a href="https://uibite.xyz" style="color:#6B7280;font-size:12px;text-decoration:none;">uibite.xyz</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;
