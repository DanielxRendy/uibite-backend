import { getEmailTransporter } from "../config/email";
import sanitizedConfig from "../config";

const companyName = "";
const logoUrl = "https://uibite.xyz/assets/images/logo.png";

// Color palette from logo:
// Sage green (primary): 
// Warm gold (accent):   
// Off-white background: 
// Dark text:            
const getEmailTemplate = (content: string) => `
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${companyName}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f0f0ec; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f0f0ec;">
    <tr>
      <td align="center" style="padding: 48px 16px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.07);">

          <!-- Header: white bg so logo renders cleanly -->
      

          <!-- Content -->
 

          <!-- Footer -->        
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;


type TSendOtpResetPassword = {
  username: string;
  email: string;
  otp: string;
};

export const sendOtpResetPasswordEmail = (data: TSendOtpResetPassword): Promise<boolean> =>
  new Promise(async (resolve, reject) => {
    const { username, email, otp } = data;

    const subject = `[${companyName}] Kode OTP Reset Password Anda`;

    const emailContent = `
      <!-- Badge -->
      <div style="margin-bottom: 24px;">
        <span style="display: inline-block; background-color: #c9a96e; color: #ffffff; font-size: 11px; font-weight: 700; padding: 5px 14px; border-radius: 20px; letter-spacing: 0.6px; text-transform: uppercase;">
          Reset Password
        </span>
      </div>

      <!-- Greeting -->
      <h2 style="margin: 0 0 12px 0; color: #2e3d35; font-size: 22px; font-weight: 700;">
        Halo, ${username}
      </h2>
      <p style="margin: 0 0 28px 0; color: #5a6b60; font-size: 14px; line-height: 1.8;">
        Kami menerima permintaan untuk mereset password akun Anda. Gunakan kode OTP di bawah ini untuk melanjutkan proses reset password.
      </p>

      <!-- OTP Box -->
      <div style="background-color: #5c7a6a; border-radius: 12px; padding: 32px 24px; margin-bottom: 28px; text-align: center;">
        <p style="margin: 0 0 12px 0; color: rgba(255,255,255,0.7); font-size: 12px; text-transform: uppercase; letter-spacing: 2px;">Kode OTP Anda</p>
        <div style="display: inline-block; background-color: #ffffff; border-radius: 10px; padding: 16px 40px;">
          <span style="font-size: 40px; font-weight: 800; letter-spacing: 12px; color: #2e3d35; font-family: 'Courier New', monospace;">${otp}</span>
        </div>
        <p style="margin: 16px 0 0 0; color: rgba(255,255,255,0.65); font-size: 12px;">
          Kode ini berlaku selama <strong style="color: #ffffff;">15 menit</strong>
        </p>
      </div>

      <!-- Divider -->
      <div style="text-align: center; margin-bottom: 24px;">
        <div style="width: 48px; height: 2px; background-color: #c9a96e; margin: 0 auto;"></div>
      </div>

      <!-- Warning note -->
      <div style="background-color: #fdf8ef; border: 1px solid #e8d4a0; border-left: 4px solid #c9a96e; border-radius: 8px; padding: 14px 18px; margin-bottom: 20px;">
        <p style="margin: 0; color: #7a6030; font-size: 13px; line-height: 1.7;">
          <strong>Penting:</strong> Jangan bagikan kode ini kepada siapapun, termasuk tim ${companyName}. Jika Anda tidak merasa melakukan permintaan ini, abaikan email ini.
        </p>
      </div>

      <p style="margin: 0; color: #8a9a8e; font-size: 13px; line-height: 1.7;">
        Jika Anda mengalami kesulitan, silakan hubungi admin kami untuk mendapatkan bantuan.
      </p>
    `;

    const emailHTML = getEmailTemplate(emailContent);

    try {
      const transporter = await getEmailTransporter();
      const fromEmail = sanitizedConfig.EMAIL_USER ?? "noreply@uibite.com";

      await transporter.sendMail({
        from: `"${companyName}" <${fromEmail}>`,
        to: email,
        subject,
        html: emailHTML,
      });

      console.log(`[Email] OTP reset password sent to ${email}`);
      resolve(true);
    } catch (err) {
      console.error(`[Email] Failed to send OTP to ${email}:`, err);
      reject(err);
    }
  });
