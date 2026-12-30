
const nodemailer = require("nodemailer");
const {
  logEmailDiagnostic,
  logEmailDeliveryError,
  logSafeError
} = require("../utils/clientAuthUtils");

let transporter = null;

function isEmailDeliveryConfigured() {
  return Boolean(
    process.env.EMAIL_HOST &&
    process.env.EMAIL_USER &&
    process.env.EMAIL_PASSWORD &&
    process.env.EMAIL_FROM
  );
}

function createTransporter() {
  if (!isEmailDeliveryConfigured()) {
    throw new Error(
      "SMTP delivery is not configured. Check EMAIL_HOST, EMAIL_USER, EMAIL_PASSWORD and EMAIL_FROM in backend/.env."
    );
  }

  const port = Number(process.env.EMAIL_PORT || 587);

  if (![465, 587].includes(port)) {
    throw new Error("Invalid Gmail SMTP port. Use 465 or 587.");
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port,
      secure: port === 465,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
      }
    });
  }

  return transporter;
}

// Verify SMTP connection.
async function verifyEmailConnection() {
  try {
    const mailer = createTransporter();
    await mailer.verify();

    if (process.env.NODE_ENV === "development") {
      console.info("[email-debug] SMTP connection verified");
    }

    return true;
  } catch (error) {
    logSafeError("SMTP connection verification failed", error);

    return false;
  }
}

// Send registration email OTP.
async function sendEmailOtp(email, code) {
  try {
    const mailer = createTransporter();

    const info = await mailer.sendMail({
      from: process.env.EMAIL_FROM,
      to: email,
      subject: "Your FreelanceHub Email Verification Code",

      text: `
Welcome to FreelanceHub!

Your email verification code is: ${code}

This code expires in 10 minutes.

Please do not share this code with anyone.
      `,

      html: `
        <div style="
          max-width:550px;
          margin:auto;
          padding:30px;
          font-family:Arial,sans-serif;
          background:#f8f7ff;
          border-radius:12px;
        ">
          <h1 style="color:#6d28d9;text-align:center;">
            FreelanceHub
          </h1>

          <h2 style="text-align:center;">
            Email Verification
          </h2>

          <p>Hello,</p>

          <p>
            Thank you for registering with FreelanceHub.
            Use the verification code below to verify your email address.
          </p>

          <div style="
            background:#ffffff;
            padding:20px;
            text-align:center;
            border-radius:10px;
          ">
            <h1 style="
              color:#6d28d9;
              letter-spacing:10px;
              font-size:32px;
            ">
              ${code}
            </h1>
          </div>

          <p>
            This verification code expires in
            <strong>10 minutes</strong>.
          </p>

          <p>Please do not share this code with anyone.</p>

          <p style="color:#777;">
            Regards,<br/>
            FreelanceHub Team
          </p>
        </div>
      `
    });

    logEmailDiagnostic("registration OTP delivery result", {
      recipient: email,
      smtpMessageId: info.messageId,
      accepted: Boolean(info.accepted && info.accepted.length),
      rejected: Boolean(info.rejected && info.rejected.length)
    });

    return info;
  } catch (error) {
    logEmailDeliveryError("Registration email delivery failed", email, error);

    throw error;
  }
}

// Send password reset OTP.
async function sendPasswordResetOtp(email, code) {
  try {
    const mailer = createTransporter();

    const info = await mailer.sendMail({
      from: process.env.EMAIL_FROM,
      to: email,
      subject: "Your FreelanceHub Password Reset Code",

      text: `
You requested to reset your FreelanceHub password.

Your password reset code is: ${code}

This code expires in 10 minutes.

If you did not request this, please ignore this email.
      `,

      html: `
        <div style="
          max-width:550px;
          margin:auto;
          padding:30px;
          font-family:Arial,sans-serif;
          background:#f8f7ff;
          border-radius:12px;
        ">
          <h1 style="color:#6d28d9;text-align:center;">
            FreelanceHub
          </h1>

          <h2 style="text-align:center;">
            Password Reset
          </h2>

          <p>You requested to reset your password.</p>

          <div style="
            background:#ffffff;
            padding:20px;
            text-align:center;
            border-radius:10px;
          ">
            <h1 style="
              color:#6d28d9;
              letter-spacing:10px;
              font-size:32px;
            ">
              ${code}
            </h1>
          </div>

          <p>
            This code expires in
            <strong>10 minutes</strong>.
          </p>

          <p>
            If you did not request a password reset,
            you can ignore this email.
          </p>

          <p style="color:#777;">
            Regards,<br/>
            FreelanceHub Team
          </p>
        </div>
      `
    });

    logEmailDiagnostic("password reset OTP delivery result", {
      recipient: email,
      smtpMessageId: info.messageId,
      accepted: Boolean(info.accepted && info.accepted.length),
      rejected: Boolean(info.rejected && info.rejected.length)
    });

    return info;
  } catch (error) {
    logEmailDeliveryError("Password reset email delivery failed", email, error);

    throw error;
  }
}

async function sendNotificationEmail(email, notification) {
  const mailer = createTransporter();
  const title = String(notification.title || "Account notification")
    .replace(/[\r\n]+/g, " ")
    .slice(0, 120);
  const detail = String(notification.detail || "").slice(0, 2000);
  const info = await mailer.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: `FreelanceHub: ${title}`,
    text: `${title}\n\n${detail}\n\nSign in to FreelanceHub to view the update.`
  });
  logEmailDiagnostic("account notification email delivery result", {
    recipient: email,
    smtpMessageId: info.messageId,
    accepted: Boolean(info.accepted && info.accepted.length),
    rejected: Boolean(info.rejected && info.rejected.length)
  });
  return info;
}

async function sendContactMessageEmail(contact) {
  const mailer = createTransporter();
  const recipient = process.env.ADMIN_EMAIL || process.env.EMAIL_USER;
  const phone = contact.phone || "Not provided";
  const info = await mailer.sendMail({
    from: process.env.EMAIL_FROM,
    to: recipient,
    replyTo: contact.email,
    subject: `FreelanceHub contact: ${contact.subject}`,
    text: `New contact message\n\nName: ${contact.fullName}\nEmail: ${contact.email}\nPhone: ${phone}\nUser type: ${contact.userType}\nCategory: ${contact.category}\nSubject: ${contact.subject}\n\nMessage:\n${contact.message}`,
    html: `
      <div style="max-width:600px;margin:auto;font-family:Arial,sans-serif;border:1px solid #e2e8f0;border-radius:12px;padding:24px">
        <h2 style="color:#04765f">New FreelanceHub Contact Message</h2>
        <p><strong>Name:</strong> ${contact.fullName}</p>
        <p><strong>Email:</strong> ${contact.email}</p>
        <p><strong>Phone:</strong> ${phone}</p>
        <p><strong>User type:</strong> ${contact.userType}</p>
        <p><strong>Category:</strong> ${contact.category}</p>
        <p><strong>Subject:</strong> ${contact.subject}</p>
        <div style="margin-top:16px;padding:16px;background:#f8fafc;border-radius:8px">${contact.message.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character])}</div>
      </div>
    `
  });
  logEmailDiagnostic("contact message email delivery result", {
    recipient,
    smtpMessageId: info.messageId,
    accepted: Boolean(info.accepted && info.accepted.length),
    rejected: Boolean(info.rejected && info.rejected.length)
  });
  return info;
}

module.exports = {
  isEmailDeliveryConfigured,
  createTransporter,
  verifyEmailConnection,
  sendEmailOtp,
  sendPasswordResetOtp,
  sendNotificationEmail,
  sendContactMessageEmail
};
