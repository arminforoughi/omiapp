const nodemailer = require('nodemailer');

/**
 * Handles email sending using nodemailer (supports Gmail, SendGrid, SMTP, etc.)
 */
class EmailHandler {
  constructor() {
    this.transporter = null;
    this.fromEmail = null;
    this.toEmail = null;
    this.isConfigured = false;
    this.initializeEmail();
  }

  initializeEmail() {
    // Get email configuration from environment variables
    const emailService = process.env.EMAIL_SERVICE || 'gmail'; // gmail, sendgrid, smtp, etc.
    const emailUser = process.env.EMAIL_USER;
    const emailPassword = process.env.EMAIL_PASSWORD || process.env.EMAIL_APP_PASSWORD; // For Gmail, use App Password
    this.fromEmail = process.env.EMAIL_FROM || emailUser;
    this.toEmail = process.env.EMAIL_TO;

    // For Gmail with App Password
    if (emailService === 'gmail' && emailUser && emailPassword) {
      // Remove spaces from app password (Google formats it with spaces for readability)
      const cleanPassword = emailPassword.replace(/\s+/g, '');
      
      this.transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: emailUser,
          pass: cleanPassword
        }
      });
      this.isConfigured = true;
      console.log('EmailHandler: Gmail configured successfully');
      console.log(`EmailHandler: Emails will be sent from ${this.fromEmail} to ${this.toEmail}`);
    }
    // For SendGrid
    else if (emailService === 'sendgrid' && process.env.SENDGRID_API_KEY) {
      this.transporter = nodemailer.createTransport({
        service: 'SendGrid',
        auth: {
          user: 'apikey',
          pass: process.env.SENDGRID_API_KEY
        }
      });
      this.isConfigured = true;
      console.log('EmailHandler: SendGrid configured successfully');
    }
    // For custom SMTP
    else if (emailService === 'smtp' && emailUser && emailPassword && process.env.SMTP_HOST) {
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
        auth: {
          user: emailUser,
          pass: emailPassword
        }
      });
      this.isConfigured = true;
      console.log('EmailHandler: SMTP configured successfully');
    }
    // Check if basic configuration exists
    else if (!this.toEmail) {
      console.warn('EmailHandler: EMAIL_TO not configured. Set EMAIL_TO in .env');
      this.isConfigured = false;
    }
    else if (!emailUser || !emailPassword) {
      console.warn('EmailHandler: Email not configured. Set EMAIL_USER and EMAIL_PASSWORD (or EMAIL_APP_PASSWORD for Gmail) in .env');
      this.isConfigured = false;
    }
    else {
      console.warn('EmailHandler: Email configuration incomplete');
      this.isConfigured = false;
    }
  }

  /**
   * Send an email
   * @param {string} subject - Email subject
   * @param {string} message - Email body (HTML or plain text)
   * @param {object} options - Optional: { to, from, html }
   * @returns {Promise<{success: boolean, messageId?: string, error?: string}>}
   */
  async sendEmail(subject, message, options = {}) {
    if (!this.isConfigured) {
      return {
        success: false,
        error: 'Email not configured. Please set EMAIL_USER, EMAIL_PASSWORD, and EMAIL_TO in .env'
      };
    }

    if (!subject || subject.trim().length === 0) {
      return {
        success: false,
        error: 'Email subject cannot be empty'
      };
    }

    if (!message || message.trim().length === 0) {
      return {
        success: false,
        error: 'Email message cannot be empty'
      };
    }

    const recipientEmail = options.to || this.toEmail;

    if (!recipientEmail) {
      return {
        success: false,
        error: 'Recipient email address not specified'
      };
    }

    try {
      const mailOptions = {
        from: options.from || this.fromEmail,
        to: recipientEmail,
        subject: subject,
        text: options.html ? undefined : message,
        html: options.html || this.formatAsHTML(message)
      };

      const result = await this.transporter.sendMail(mailOptions);

      console.log(`Email sent successfully to ${recipientEmail}. Message ID: ${result.messageId}`);
      
      return {
        success: true,
        messageId: result.messageId,
        response: result.response,
        to: recipientEmail
      };
    } catch (error) {
      console.error('Error sending email:', error);
      
      let errorMessage = error.message || 'Failed to send email';
      
      // Provide helpful error messages
      if (error.code === 'EAUTH') {
        errorMessage = 'Email authentication failed. Check EMAIL_USER and EMAIL_PASSWORD. For Gmail, use an App Password.';
      } else if (error.code === 'ECONNECTION') {
        errorMessage = 'Could not connect to email server. Check your internet connection and SMTP settings.';
      } else if (error.code === 'ETIMEDOUT') {
        errorMessage = 'Email server connection timeout. Check SMTP settings.';
      }
      
      return {
        success: false,
        error: errorMessage,
        errorCode: error.code
      };
    }
  }

  /**
   * Format plain text as simple HTML
   * @param {string} text - Plain text
   * @returns {string} - HTML formatted text
   */
  formatAsHTML(text) {
    // Convert plain text to simple HTML
    let html = text
      .replace(/\n\n/g, '</p><p>')
      .replace(/\n/g, '<br>')
      .replace(/📋/g, '📋')
      .replace(/✅/g, '✅')
      .replace(/📱/g, '📱')
      .replace(/🧪/g, '🧪');
    
    // Wrap in paragraph tags if not already wrapped
    if (!html.startsWith('<')) {
      html = `<p>${html}</p>`;
    }
    
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .contact-info { background-color: #f4f4f4; padding: 15px; border-radius: 5px; margin: 15px 0; }
            .summary-section { margin: 20px 0; }
          </style>
        </head>
        <body>
          ${html}
        </body>
      </html>
    `;
  }

  /**
   * Check if email is configured and ready to send
   * @returns {boolean}
   */
  isReady() {
    return this.isConfigured;
  }
}

module.exports = { EmailHandler };

