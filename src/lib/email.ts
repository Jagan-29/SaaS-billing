import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

const FROM = `"${process.env.SMTP_FROM_NAME || 'SaaS Billing Portal'}" <${process.env.SMTP_FROM_EMAIL || 'noreply@saasportal.com'}>`;
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'SaaS Billing Portal';

function baseTemplate(content: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${APP_NAME}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f4f4f5; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 40px auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
  .header { background: linear-gradient(135deg, #6366f1, #8b5cf6); padding: 32px; text-align: center; }
  .header h1 { color: #fff; margin: 0; font-size: 24px; font-weight: 700; }
  .body { padding: 32px; color: #374151; line-height: 1.6; }
  .button { display: inline-block; background: #6366f1; color: #fff !important; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 16px 0; }
  .footer { background: #f9fafb; padding: 20px 32px; text-align: center; color: #9ca3af; font-size: 13px; border-top: 1px solid #e5e7eb; }
</style>
</head>
<body>
  <div class="container">
    <div class="header"><h1>${APP_NAME}</h1></div>
    <div class="body">${content}</div>
    <div class="footer">© ${new Date().getFullYear()} ${APP_NAME}. All rights reserved.</div>
  </div>
</body>
</html>`;
}

export async function sendWelcomeEmail(to: string, name: string) {
  const html = baseTemplate(`
    <h2>Welcome to ${APP_NAME}, ${name}! 🎉</h2>
    <p>Your account has been created successfully. You can now log in and start exploring all the features.</p>
    <a href="${APP_URL}/dashboard" class="button">Go to Dashboard</a>
    <p>If you have any questions, feel free to reply to this email.</p>
  `);

  await transporter.sendMail({ from: FROM, to, subject: `Welcome to ${APP_NAME}!`, html });
}

export async function sendEmailVerification(to: string, name: string, token: string) {
  const verifyUrl = `${APP_URL}/verify-email?token=${token}`;
  const html = baseTemplate(`
    <h2>Verify your email address</h2>
    <p>Hi ${name}, please verify your email address by clicking the button below:</p>
    <a href="${verifyUrl}" class="button">Verify Email</a>
    <p>This link will expire in 24 hours. If you didn't create an account, you can safely ignore this email.</p>
  `);

  await transporter.sendMail({ from: FROM, to, subject: 'Verify your email address', html });
}

export async function sendPasswordResetEmail(to: string, name: string, token: string) {
  const resetUrl = `${APP_URL}/reset-password?token=${token}`;
  const html = baseTemplate(`
    <h2>Reset your password</h2>
    <p>Hi ${name}, you requested a password reset. Click the button below to set a new password:</p>
    <a href="${resetUrl}" class="button">Reset Password</a>
    <p>This link will expire in 1 hour. If you didn't request this, you can safely ignore this email.</p>
  `);

  await transporter.sendMail({ from: FROM, to, subject: 'Reset your password', html });
}

export async function sendInvitationEmail(
  to: string,
  inviterName: string,
  orgName: string,
  role: string,
  token: string
) {
  const inviteUrl = `${APP_URL}/accept-invitation?token=${token}`;
  const html = baseTemplate(`
    <h2>You've been invited to ${orgName}</h2>
    <p>${inviterName} has invited you to join <strong>${orgName}</strong> as a <strong>${role}</strong>.</p>
    <a href="${inviteUrl}" class="button">Accept Invitation</a>
    <p>This invitation will expire in 7 days.</p>
  `);

  await transporter.sendMail({ from: FROM, to, subject: `Invitation to join ${orgName}`, html });
}

export async function sendSubscriptionConfirmationEmail(
  to: string,
  name: string,
  orgName: string,
  planName: string,
  amount: number
) {
  const html = baseTemplate(`
    <h2>Subscription Confirmed! ✅</h2>
    <p>Hi ${name}, your subscription to the <strong>${planName}</strong> plan has been activated for <strong>${orgName}</strong>.</p>
    <table style="width:100%;border-collapse:collapse;margin:20px 0;">
      <tr style="background:#f9fafb;"><td style="padding:12px;font-weight:600;">Plan</td><td style="padding:12px;">${planName}</td></tr>
      <tr><td style="padding:12px;font-weight:600;">Amount</td><td style="padding:12px;">₹${amount}/month</td></tr>
      <tr style="background:#f9fafb;"><td style="padding:12px;font-weight:600;">Organization</td><td style="padding:12px;">${orgName}</td></tr>
    </table>
    <a href="${APP_URL}/billing" class="button">Manage Billing</a>
  `);

  await transporter.sendMail({
    from: FROM,
    to,
    subject: `Subscription to ${planName} confirmed`,
    html,
  });
}

export async function sendInvoiceEmail(
  to: string,
  name: string,
  invoiceNumber: string,
  amount: number,
  invoiceUrl: string
) {
  const html = baseTemplate(`
    <h2>Invoice ${invoiceNumber}</h2>
    <p>Hi ${name}, your invoice is ready.</p>
    <table style="width:100%;border-collapse:collapse;margin:20px 0;">
      <tr style="background:#f9fafb;"><td style="padding:12px;font-weight:600;">Invoice #</td><td style="padding:12px;">${invoiceNumber}</td></tr>
      <tr><td style="padding:12px;font-weight:600;">Amount Due</td><td style="padding:12px;">₹${amount}</td></tr>
    </table>
    <a href="${invoiceUrl}" class="button">View Invoice</a>
  `);

  await transporter.sendMail({ from: FROM, to, subject: `Invoice ${invoiceNumber}`, html });
}

export async function sendPaymentFailedEmail(
  to: string,
  name: string,
  amount: number,
  reason: string
) {
  const html = baseTemplate(`
    <h2>Payment Failed ⚠️</h2>
    <p>Hi ${name}, we were unable to process your payment of <strong>₹${amount}</strong>.</p>
    <p><strong>Reason:</strong> ${reason}</p>
    <p>Please update your payment method to avoid service interruption.</p>
    <a href="${APP_URL}/billing" class="button">Update Payment Method</a>
  `);

  await transporter.sendMail({ from: FROM, to, subject: 'Payment failed — action required', html });
}
