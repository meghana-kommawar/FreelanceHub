const express = require("express");
const ContactMessage = require("../models/ContactMessage");
const Admin = require("../models/Admin");
const { sendContactMessageEmail } = require("../services/emailService");
const { createAdminNotification } = require("../services/notificationService");

const router = express.Router();

router.post("/", async (req, res) => {
  const body = req.body || {};
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const userType = body.userType;
  const category = body.category;
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (
    !fullName || fullName.length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
    !["client", "freelancer", "visitor"].includes(userType) ||
    !["general", "registration", "login", "verification", "project", "payment", "technical", "other", "freelancer-verification", "account-assistance", "technical-support", "general-enquiry"].includes(category) ||
    !subject || subject.length > 150 ||
    message.length < 10 || message.length > 1000 ||
    phone.length > 30
  ) {
    return res.status(400).json({
      success: false,
      message: "Complete each required field with valid values."
    });
  }

  try {
    const contactMessage = await ContactMessage.create({
      fullName,
      email,
      phone,
      userType,
      category,
      subject,
      message
    });

    let emailSent = false;
    let emailNotificationsEnabled = true;
    try {
      const admin = await Admin.findOne({ role: "admin", isActive: true })
        .select("notificationPreferences.emailNotifications")
        .lean();
      emailNotificationsEnabled = admin?.notificationPreferences?.emailNotifications !== false;
    } catch (preferenceError) {
      console.error("Admin email notification preference could not be loaded:", preferenceError.message || preferenceError);
    }
    if (emailNotificationsEnabled) {
      try {
        await sendContactMessageEmail({ fullName, email, phone, userType, category, subject, message });
        emailSent = true;
      } catch (emailError) {
        console.error("Contact message email could not be delivered:", emailError.message || emailError);
      }
    }

    if (emailSent) {
      await ContactMessage.findByIdAndUpdate(contactMessage._id, { emailSent: true });
    }

    await createAdminNotification(req.app, {
      title: "New contact message",
      detail: `${fullName}: ${subject}`,
      type: "contact",
      href: "/admin/complaints",
      metadata: { contactMessageId: String(contactMessage._id), category }
    });

    return res.status(201).json({
      success: true,
      message: "Your message has been sent successfully.",
      contactMessage: { id: contactMessage._id }
    });
  } catch (error) {
    console.error("Contact message could not be saved:", error.message || error);
    return res.status(500).json({
      success: false,
      message: "Your message could not be sent. Please try again."
    });
  }
});

module.exports = router;
