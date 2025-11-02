require('dotenv').config();
const { EmailHandler } = require('./handlers/emailHandler');

async function testEmail() {
  console.log('Testing Email functionality...\n');
  
  const emailHandler = new EmailHandler();
  
  if (!emailHandler.isReady()) {
    console.error('❌ Email not configured!');
    console.log('\nPlease add the following to your .env file:');
    console.log('\n# For Gmail (recommended):');
    console.log('EMAIL_SERVICE=gmail');
    console.log('EMAIL_USER=your-email@gmail.com');
    console.log('EMAIL_PASSWORD=your_app_password  # Use App Password, not regular password');
    console.log('EMAIL_FROM=your-email@gmail.com');
    console.log('EMAIL_TO=recipient@example.com');
    console.log('\n# OR for SendGrid:');
    console.log('EMAIL_SERVICE=sendgrid');
    console.log('SENDGRID_API_KEY=your_sendgrid_api_key');
    console.log('EMAIL_TO=recipient@example.com');
    console.log('\n# OR for custom SMTP:');
    console.log('EMAIL_SERVICE=smtp');
    console.log('SMTP_HOST=smtp.example.com');
    console.log('SMTP_PORT=587');
    console.log('SMTP_SECURE=false');
    console.log('EMAIL_USER=your-email@example.com');
    console.log('EMAIL_PASSWORD=your_password');
    console.log('EMAIL_TO=recipient@example.com');
    console.log('\n💡 For Gmail App Password:');
    console.log('   1. Enable 2-Step Verification: https://myaccount.google.com/security');
    console.log('   2. Generate App Password: https://myaccount.google.com/apppasswords');
    console.log('   3. Use the 16-character password in EMAIL_PASSWORD');
    process.exit(1);
  }
  
  console.log('✅ Email Handler configured');
  console.log(`📧 Sending test email to: ${emailHandler.toEmail}`);
  console.log(`📨 From: ${emailHandler.fromEmail}\n`);
  
  const testSubject = '🧪 Test Email from OMI App';
  const testMessage = `🧪 Test Email from OMI App

This is a test message to verify email functionality is working correctly.

Timestamp: ${new Date().toISOString()}

Contact Information Test:
Name: John Doe
Phone: +1 (555) 123-4567
Email: john.doe@example.com

If you received this, email integration is working! ✅`;
  
  try {
    console.log('Sending email...');
    const result = await emailHandler.sendEmail(testSubject, testMessage);
    
    if (result.success) {
      console.log('\n✅ Test email sent successfully!');
      console.log(`   Message ID: ${result.messageId}`);
      console.log(`   Response: ${result.response}`);
      console.log(`   To: ${result.to}`);
      console.log('\n📬 Check your inbox (and spam folder) for the test email.');
    } else {
      console.error('\n❌ Failed to send email');
      console.error(`   Error: ${result.error}`);
      if (result.errorCode) {
        console.error(`   Error Code: ${result.errorCode}`);
      }
      process.exit(1);
    }
  } catch (error) {
    console.error('\n❌ Error sending email:', error.message);
    process.exit(1);
  }
}

testEmail();

