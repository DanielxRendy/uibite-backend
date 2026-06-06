import nodemailer from "nodemailer";

const EMAIL_USER = process.env.EMAIL_USER ?? "";
const EMAIL_PASSWORD = process.env.EMAIL_PASSWORD ?? "";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: EMAIL_USER, pass: EMAIL_PASSWORD },
});

export const getEmailTransporter = async () => transporter;

export const sendEmail = async (to: string, subject: string, html: string): Promise<void> => {
  await transporter.sendMail({
    from: `"UIBite" <${EMAIL_USER}>`,
    to,
    subject,
    html,
  });
};
