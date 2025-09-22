import { sendMail } from "../../utils/mailer.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { fullName, email, company, message } = req.body;

    if (!fullName || !email || !message) {
      return res
        .status(400)
        .json({ error: "Full Name, Email, and Message are required." });
    }

    // Build email content
    const mailOptions = {
      to: process.env.CONTACT_RECEIVER_EMAIL, // where you receive messages
      subject: `New Contact Form Message from ${fullName}`,
      text: `
        Name: ${fullName}
        Email: ${email}
        Company: ${company || "N/A"}
        Message: ${message}
      `,
      html: `
        <h3>New Contact Message</h3>
        <p><b>Name:</b> ${fullName}</p>
        <p><b>Email:</b> ${email}</p>
        <p><b>Company:</b> ${company || "N/A"}</p>
        <p><b>Message:</b><br/>${message}</p>
      `,
    };

    await sendMail(mailOptions);

    return res
      .status(200)
      .json({ ok: true, message: "Message sent successfully!" });
  } catch (err) {
    console.error("Contact API Error:", err);
    return res
      .status(500)
      .json({ error: "Something went wrong. Please try again later." });
  }
}
