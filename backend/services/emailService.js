const nodemailer = require('nodemailer');
const config = require('../config/env');

let transporter = null;
const getTransporter = () => {
  if (!config.email.host) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.email.host,
      port: config.email.port,
      secure: config.email.port === 465,
      auth: config.email.user ? { user: config.email.user, pass: config.email.pass } : undefined,
    });
  }
  return transporter;
};

/**
 * Sends an email. When SMTP is not configured the message is printed to the
 * server console so the password-reset flow can be tested locally.
 * Email problems never break the main request.
 */
async function sendEmail({ to, subject, text }) {
  const transport = getTransporter();
  if (!transport) {
    if (!config.isTest) console.log(`\n[email:dev-console] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return { sent: false, mode: 'console' };
  }
  try {
    await transport.sendMail({ from: config.email.from, to, subject, text });
    return { sent: true, mode: 'smtp' };
  } catch (err) {
    console.error('Email sending failed:', err.message);
    return { sent: false, mode: 'error' };
  }
}

const sendPasswordResetEmail = (user, resetUrl) =>
  sendEmail({
    to: user.email,
    subject: 'Reset your E-Mart password',
    text: `Hi ${user.name},\n\nUse this link to choose a new password. It expires in 30 minutes:\n${resetUrl}\n\nIf you did not ask for this, you can ignore this email.`,
  });

const sendOrderConfirmationEmail = (user, order) =>
  sendEmail({
    to: user.email,
    subject: `Order ${order.orderNumber} confirmed`,
    text: `Hi ${user.name},\n\nThanks for your order ${order.orderNumber}.\nTotal: ₹${order.pricing.total} (${order.payment.method === 'cod' ? 'Pay on delivery' : 'Paid online'}).\nTrack it any time at ${config.clientUrl}/pages/order-details.html?id=${order._id}`,
  });

module.exports = { sendEmail, sendPasswordResetEmail, sendOrderConfirmationEmail };
