# Contact Sharing Functionality - How It Works

## Overview
When someone shares their contact information during a conversation, the system automatically detects it, extracts the details, generates a summary, and sends you an email.

## Step-by-Step Flow

### 1️⃣ **Trigger Detection**
When a message comes in, the system checks if it contains contact-sharing trigger words:

**Trigger Words:**
- "contact"
- "phone number" / "phone"
- "mobile" / "cell" / "telephone"
- "email" / "e-mail"
- "my number" / "my contact"
- "reach me" / "call me" / "text me"
- "contact info" / "contact information"
- "reach me at" / "call me at"

**Example triggers:**
```
✅ "Here's my phone number: 555-123-4567"
✅ "My contact is john@example.com"
✅ "Call me at (415) 555-1234"
✅ "Email me at jane.doe@company.com"
✅ "My number is 4155551234"
```

### 2️⃣ **Contact Extraction**
Once triggered, the system extracts:
- **Phone numbers** (various formats):
  - `555-123-4567`
  - `(555) 123-4567`
  - `5551234567`
  - `+1-555-123-4567`
  - `+15551234567`

- **Email addresses**:
  - `john@example.com`
  - `jane.doe@company.co.uk`

- **Names** (if mentioned):
  - "My name is John Smith"
  - "I'm Jane Doe"
  - "This is Bob Johnson"

### 3️⃣ **Storage**
The contact information is stored in the conversation store for future reference.

### 4️⃣ **Summary Generation**
The system generates a comprehensive summary including:

**With OpenAI (if configured):**
- AI-generated summary of the conversation
- Who was talked to (extracted from conversation history)
- Contact information in a formatted way

**Without OpenAI (fallback):**
- Recent conversation snippets
- Extracted names of people talked to
- Formatted contact information

### 5️⃣ **Email Sending** ⚡
**IMMEDIATELY** after contact is detected and summary is generated, an email is sent to:

**Recipient:** `EMAIL_TO` from your `.env` file (currently: `armin.foroughi@aparavi.com`)

**Email Subject:** `📋 Contact Shared: [Name]` or `📋 Contact Shared: New Contact`

**Email Content:**
- Conversation summary
- Who you talked to
- Complete contact information (name, phone, email)

## Example Scenarios

### Scenario 1: Phone Number Shared
**User says:** "My phone number is 415-555-1234"

**What happens:**
1. ✅ Trigger detected ("phone number")
2. ✅ Phone extracted: `+1 (415) 555-1234`
3. ✅ Contact stored
4. ✅ Summary generated
5. ✅ Email sent immediately to `armin.foroughi@aparavi.com`

### Scenario 2: Email Shared
**User says:** "Email me at john.doe@example.com"

**What happens:**
1. ✅ Trigger detected ("email")
2. ✅ Email extracted: `john.doe@example.com`
3. ✅ Contact stored
4. ✅ Summary generated
5. ✅ Email sent immediately

### Scenario 3: Full Contact Info
**User says:** "Hi, I'm Jane Smith. My number is 555-123-4567 and my email is jane@example.com"

**What happens:**
1. ✅ Trigger detected ("I'm", "number", "email")
2. ✅ Name extracted: `Jane Smith`
3. ✅ Phone extracted: `+1 (555) 123-4567`
4. ✅ Email extracted: `jane@example.com`
5. ✅ Contact stored
6. ✅ Summary generated with full context
7. ✅ Email sent immediately

## When Email is NOT Sent

❌ **Email is NOT sent if:**
- No contact information could be extracted (only trigger words, but no actual phone/email)
- Email is not configured in `.env` (but summary is still generated)
- Email sending fails (error logged, but contact is still stored)

## Configuration

The email recipient is set in your `.env` file:
```bash
EMAIL_TO=armin.foroughi@aparavi.com
```

To change who receives the emails, update `EMAIL_TO` in `.env`.

## Timing

⏱️ **Email is sent IMMEDIATELY** when:
- Contact sharing is detected
- Contact information is successfully extracted
- Email service is configured

The entire process happens in real-time as the message is processed (usually within 1-2 seconds).



