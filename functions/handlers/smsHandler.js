/**
 * Handles SMS/text message sending using Twilio
 */
class SMSHandler {
  constructor() {
    this.twilio = null;
    this.fromNumber = null;
    this.toNumber = null;
    this.isConfigured = false;
    this.initializeTwilio();
  }

  initializeTwilio() {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    this.fromNumber = process.env.TWILIO_PHONE_NUMBER;
    this.toNumber = process.env.TWILIO_TO_PHONE; // Your phone number to receive texts

    if (accountSid && authToken && this.fromNumber && this.toNumber) {
      try {
        const twilio = require('twilio');
        this.twilio = twilio(accountSid, authToken);
        this.isConfigured = true;
        console.log('SMSHandler: Twilio initialized successfully');
        console.log(`SMSHandler: Messages will be sent to ${this.toNumber}`);
      } catch (error) {
        console.error('SMSHandler: Failed to initialize Twilio:', error);
        this.isConfigured = false;
      }
    } else {
      console.warn('SMSHandler: Twilio not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER, and TWILIO_TO_PHONE in .env');
      this.isConfigured = false;
    }
  }

  /**
   * Send an SMS message
   * @param {string} message - The message to send
   * @param {string} toNumber - Optional: override the default recipient number
   * @returns {Promise<{success: boolean, messageSid?: string, error?: string}>}
   */
  async sendSMS(message, toNumber = null) {
    if (!this.isConfigured) {
      return {
        success: false,
        error: 'Twilio not configured. Please set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER, and TWILIO_TO_PHONE in .env'
      };
    }

    if (!message || message.trim().length === 0) {
      return {
        success: false,
        error: 'Message cannot be empty'
      };
    }

    const recipientNumber = toNumber || this.toNumber;

    try {
      // Normalize phone number (remove spaces, ensure + prefix)
      const normalizedTo = recipientNumber.replace(/\s+/g, '').replace(/^(\d)/, '+$1');
      const normalizedFrom = this.fromNumber.replace(/\s+/g, '').replace(/^(\d)/, '+$1');

      console.log(`Attempting to send SMS from ${normalizedFrom} to ${normalizedTo}`);

      const result = await this.twilio.messages.create({
        body: message,
        from: normalizedFrom,
        to: normalizedTo,
        // Add status callback to track delivery
        statusCallback: process.env.TWILIO_STATUS_CALLBACK_URL || undefined
      });

      console.log(`SMS queued successfully to ${normalizedTo}. SID: ${result.sid}, Status: ${result.status}`);
      
      // Wait a moment and check the status
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      try {
        const messageStatus = await this.twilio.messages(result.sid).fetch();
        console.log(`Message status check: ${messageStatus.status}`);
        
        if (messageStatus.status === 'failed' || messageStatus.status === 'undelivered') {
          console.warn(`⚠️  Message may have failed: ${messageStatus.status}`);
          console.warn(`   Error Code: ${messageStatus.errorCode || 'N/A'}`);
          console.warn(`   Error Message: ${messageStatus.errorMessage || 'N/A'}`);
          
          // Provide helpful error messages
          if (messageStatus.errorCode === 30032) {
            console.warn('   💡 Error 30032: Message delivery failed - check carrier/country restrictions');
          } else if (messageStatus.errorCode === 21610) {
            console.warn('   💡 Error 21610: Unverified recipient (trial account)');
          } else if (messageStatus.errorCode === 21211) {
            console.warn('   💡 Error 21211: Invalid phone number format');
          }
        }
      } catch (statusError) {
        // Status check failed, but message was queued
        console.log('Could not check message status immediately (this is OK)');
      }
      
      return {
        success: true,
        messageSid: result.sid,
        status: result.status,
        to: normalizedTo,
        note: 'Message queued. Check Twilio console for final delivery status.'
      };
    } catch (error) {
      console.error('Error sending SMS:', error);
      let errorMessage = error.message || 'Failed to send SMS';
      
      // Provide more helpful error messages
      if (error.code === 21610) {
        errorMessage = 'Trial account restriction: Phone number must be verified in Twilio console';
      } else if (error.code === 21211) {
        errorMessage = 'Invalid phone number format. Use E.164 format: +1XXXXXXXXXX';
      } else if (error.code === 30032) {
        errorMessage = 'Message delivery failed. Check carrier restrictions or phone number validity';
      }
      
      return {
        success: false,
        error: errorMessage,
        errorCode: error.code
      };
    }
  }

  /**
   * Check if SMS is configured and ready to send
   * @returns {boolean}
   */
  isReady() {
    return this.isConfigured;
  }
}

module.exports = { SMSHandler };

