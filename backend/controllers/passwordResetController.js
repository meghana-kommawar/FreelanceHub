const bcrypt = require("bcryptjs");
const {
  generateOtp,
  hashOtp,
  isValidEmail,
  normalizeEmail,
  OTP_PATTERN,
  validatePassword,
  verifyOtp,
  logEmailDeliveryError,
  logSafeError
} = require("../utils/clientAuthUtils");
const {
  isEmailDeliveryConfigured,
  sendPasswordResetOtp
} = require("../services/emailService");

const OTP_LIFETIME_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const GENERIC_SUCCESS_MESSAGE =
  "If an account exists for that email, a reset code has been sent.";

function createPasswordResetHandlers({
  Model,
  passwordField,
  accountFilter = {},
  clearSession = () => {},
  emailDeliveryConfigured = isEmailDeliveryConfigured,
  sendResetCode = sendPasswordResetOtp
}) {
  async function forgotPassword(req, res) {
    try {
      const email = normalizeEmail((req.body || {}).email);
      if (!isValidEmail(email)) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid email address."
        });
      }

      if (!emailDeliveryConfigured()) {
        return res.status(503).json({
          success: false,
          message: "Password reset email is temporarily unavailable."
        });
      }

      const account = await Model.findOne({ email, ...accountFilter });
      if (!account) {
        return res.status(200).json({
          success: true,
          message: GENERIC_SUCCESS_MESSAGE
        });
      }

      const now = new Date();
      const code = generateOtp();
      const codeHash = hashOtp(code);
      const resetRequest = await Model.findOneAndUpdate(
        {
          _id: account._id,
          $or: [
            { passwordResetOtpSentAt: null },
            {
              passwordResetOtpSentAt: {
                $lte: new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS)
              }
            }
          ]
        },
        {
          $set: {
            passwordResetOtpHash: codeHash,
            passwordResetOtpExpiresAt: new Date(now.getTime() + OTP_LIFETIME_MS),
            passwordResetOtpAttempts: 0,
            passwordResetOtpSentAt: now
          }
        },
        { returnDocument: "after", projection: "email" }
      );

      if (!resetRequest) {
        return res.status(200).json({
          success: true,
          message: GENERIC_SUCCESS_MESSAGE
        });
      }

      try {
        await sendResetCode(resetRequest.email, code);
      } catch (error) {
        logEmailDeliveryError(
          "Password reset email delivery failed",
          resetRequest.email,
          error
        );
        await Model.updateOne(
          { _id: account._id, passwordResetOtpHash: codeHash },
          { $set: { passwordResetOtpSentAt: null } }
        );
        return res.status(503).json({
          success: false,
          message: "Password reset email could not be delivered. Please try again later."
        });
      }

      return res.status(200).json({
        success: true,
        message: GENERIC_SUCCESS_MESSAGE
      });
    } catch (error) {
      logSafeError("Password reset request failed", error);
      return res.status(500).json({
        success: false,
        message: "Password reset could not be requested. Please try again."
      });
    }
  }

  async function resetPassword(req, res) {
    try {
      const body = req.body || {};
      const email = normalizeEmail(body.email);
      const code = String(body.code || "");
      const passwordError = validatePassword(body.password);

      if (!isValidEmail(email) || !OTP_PATTERN.test(code)) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid email address and 6-digit reset code."
        });
      }
      if (passwordError) {
        return res.status(400).json({
          success: false,
          message: passwordError
        });
      }

      const account = await Model.findOne({ email, ...accountFilter }).select(
        "+passwordResetOtpHash +passwordResetOtpExpiresAt +passwordResetOtpAttempts"
      );
      if (
        !account ||
        !account.passwordResetOtpHash ||
        !account.passwordResetOtpExpiresAt ||
        account.passwordResetOtpExpiresAt <= new Date() ||
        account.passwordResetOtpAttempts >= MAX_OTP_ATTEMPTS
      ) {
        return res.status(400).json({
          success: false,
          message: "That reset code is invalid or expired."
        });
      }

      if (!verifyOtp(code, account.passwordResetOtpHash)) {
        await Model.updateOne(
          {
            _id: account._id,
            passwordResetOtpHash: account.passwordResetOtpHash,
            passwordResetOtpAttempts: { $lt: MAX_OTP_ATTEMPTS },
            passwordResetOtpExpiresAt: { $gt: new Date() }
          },
          { $inc: { passwordResetOtpAttempts: 1 } }
        );
        return res.status(400).json({
          success: false,
          message: "That reset code is invalid or expired."
        });
      }

      const passwordHash = await bcrypt.hash(body.password, 12);
      const update = await Model.updateOne(
        {
          _id: account._id,
          passwordResetOtpHash: account.passwordResetOtpHash,
          passwordResetOtpExpiresAt: { $gt: new Date() },
          passwordResetOtpAttempts: { $lt: MAX_OTP_ATTEMPTS }
        },
        {
          $set: {
            [passwordField]: passwordHash,
            passwordResetOtpHash: null,
            passwordResetOtpExpiresAt: null,
            passwordResetOtpAttempts: 0,
            passwordResetOtpSentAt: null
          },
          $inc: { authVersion: 1 }
        }
      );

      if (update.matchedCount === 0) {
        return res.status(400).json({
          success: false,
          message: "That reset code is invalid or expired."
        });
      }

      clearSession(res);
      return res.status(200).json({
        success: true,
        message: "Password reset successfully. You can now sign in."
      });
    } catch (error) {
      logSafeError("Password reset failed", error);
      return res.status(500).json({
        success: false,
        message: "Password reset failed. Please try again."
      });
    }
  }

  return { forgotPassword, resetPassword };
}

module.exports = { createPasswordResetHandlers };
