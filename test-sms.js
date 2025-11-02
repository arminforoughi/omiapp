require('dotenv').config();
const { SMSHandler } = require('./handlers/smsHandler');

async function testSMS() {
  console.log('Testing SMS functionality...\n');
  
  const smsHandler = new SMSHandler();
  
  if (!smsHandler.isReady()) {
    console.error('❌ SMS not configured!');
    console.log('\nPlease add the following to your .env file:');
    console.log('TWILIO_ACCOUNT_SID=your_account_sid');
    console.log('TWILIO_AUTH_TOKEN=your_auth_token');
    console.log('TWILIO_PHONE_NUMBER=+1234567890');
    console.log('TWILIO_TO_PHONE=+19876543210');
    console.log('\nGet your Twilio credentials from: https://console.twilio.com/');
    process.exit(1);
  }
  
  console.log('✅ SMS Handler configured');
  console.log(`📱 Sending test message to: ${smsHandler.toNumber}`);
  console.log(`📞 From: ${smsHandler.fromNumber}\n`);
  
  const testMessage = `🧪 Test SMS from OMI App

This is a test message to verify SMS functionality is working correctly.

Timestamp: ${new Date().toISOString()}

If you received this, SMS integration is working! ✅`;
  
  try {
    console.log('Sending message...');
    const result = await smsHandler.sendSMS(testMessage);
    
    if (result.success) {
      console.log('\n✅ Test SMS sent successfully!');
      console.log(`   Message SID: ${result.messageSid}`);
      console.log(`   Status: ${result.status}`);
      console.log(`   To: ${result.to}`);
    } else {
      console.error('\n❌ Failed to send SMS');
      console.error(`   Error: ${result.error}`);
      process.exit(1);
    }
  } catch (error) {
    console.error('\n❌ Error sending SMS:', error.message);
    process.exit(1);
  }
}

testSMS();

