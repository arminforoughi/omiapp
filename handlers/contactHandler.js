/**
 * Handles contact sharing detection and extraction
 */
class ContactHandler {
  /**
   * Check if a message contains contact sharing trigger words
   * @param {string} message - The message to check
   * @returns {boolean} - True if message contains contact triggers
   */
  static hasContactTrigger(message) {
    if (!message) return false;
    
    const triggerWords = [
      'contact',
      'phone number',
      'phone',
      'mobile',
      'cell',
      'telephone',
      'email',
      'e-mail',
      'my number',
      'my contact',
      'reach me',
      'call me',
      'text me',
      'contact info',
      'contact information',
      'reach me at',
      'call me at'
    ];

    const messageLower = message.toLowerCase();
    return triggerWords.some(trigger => messageLower.includes(trigger));
  }

  /**
   * Extract contact information from a message
   * @param {string} message - The full message
   * @returns {object} - Extracted contact information
   */
  static extractContactInfo(message) {
    if (!message) {
      return { name: null, phone: null, email: null, rawText: null };
    }

    const contactInfo = {
      name: null,
      phone: null,
      email: null,
      rawText: message.trim()
    };

    // Extract phone numbers (various formats)
    const phonePatterns = [
      /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g,  // US format: 123-456-7890
      /\b\(\d{3}\)\s?\d{3}[-.\s]?\d{4}\b/g,  // (123) 456-7890
      /\b\d{10}\b/g,                          // 1234567890
      /\b\+?1[-.\s]?\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g,  // +1 123-456-7890
      /\b\d{3}[-.\s]?\d{4}[-.\s]?\d{3}\b/g   // Alternative format
    ];

    for (const pattern of phonePatterns) {
      const matches = message.match(pattern);
      if (matches && matches.length > 0) {
        // Clean up the phone number
        contactInfo.phone = matches[0].replace(/[-.\s()]/g, '');
        // Add +1 if it's a 10-digit number (US)
        if (contactInfo.phone.length === 10 && !contactInfo.phone.startsWith('1')) {
          contactInfo.phone = '+1' + contactInfo.phone;
        } else if (contactInfo.phone.length === 10) {
          contactInfo.phone = '+' + contactInfo.phone;
        }
        break;
      }
    }

    // Extract email addresses
    const emailPattern = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
    const emailMatch = message.match(emailPattern);
    if (emailMatch && emailMatch.length > 0) {
      contactInfo.email = emailMatch[0];
    }
    
    // Also look for incomplete emails (common in transcription errors)
    // Pattern: "my email is [word]" or "email is [word]"
    const incompleteEmailPattern = /\b(?:my\s+)?email\s+is\s+([a-z0-9._+-]+)\b/gi;
    const incompleteMatch = message.match(incompleteEmailPattern);
    if (incompleteMatch && !contactInfo.email) {
      // Check if it looks like it might be missing @domain
      const potentialEmail = incompleteMatch[1] || (incompleteMatch[0] ? incompleteMatch[0].split(/\s+/).pop() : null);
      if (potentialEmail && potentialEmail.length > 3 && !potentialEmail.includes('@')) {
        // Store as raw text but don't mark as valid email
        console.log(`⚠️ Incomplete email detected: "${potentialEmail}" - missing domain`);
      }
    }

    // Try to extract name (look for "my name is", "I'm", "this is", etc.)
    const namePatterns = [
      /(?:my name is|I'm|I am|this is|call me|name's)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i,
      /^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:here|speaking)/i,
      /([A-Z][a-z]+\s+[A-Z][a-z]+)/g  // Two capitalized words (likely name)
    ];

    for (const pattern of namePatterns) {
      const match = message.match(pattern);
      if (match && match[1]) {
        contactInfo.name = match[1].trim();
        break;
      }
    }

    return contactInfo;
  }

  /**
   * Format contact information as a readable string
   * @param {object} contactInfo - Contact information object
   * @returns {string} - Formatted contact string
   */
  static formatContactInfo(contactInfo) {
    const parts = [];
    
    if (contactInfo.name) {
      parts.push(`Name: ${contactInfo.name}`);
    }
    
    if (contactInfo.phone) {
      // Format phone number nicely
      let formattedPhone = contactInfo.phone;
      if (contactInfo.phone.startsWith('+1') && contactInfo.phone.length === 12) {
        const digits = contactInfo.phone.substring(2);
        formattedPhone = `+1 (${digits.substring(0, 3)}) ${digits.substring(3, 6)}-${digits.substring(6)}`;
      } else if (contactInfo.phone.length === 10) {
        formattedPhone = `(${contactInfo.phone.substring(0, 3)}) ${contactInfo.phone.substring(3, 6)}-${contactInfo.phone.substring(6)}`;
      }
      parts.push(`Phone: ${formattedPhone}`);
    }
    
    if (contactInfo.email) {
      parts.push(`Email: ${contactInfo.email}`);
    }
    
    if (parts.length === 0 && contactInfo.rawText) {
      return `Contact: ${contactInfo.rawText}`;
    }
    
    return parts.join('\n');
  }
}

module.exports = { ContactHandler };

