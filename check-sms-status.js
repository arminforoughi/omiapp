require('dotenv').config();
const twilio = require('twilio');

async function checkSMSStatus(messageSid) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;

  if (!accountSid || !authToken) {
    console.error('❌ Twilio credentials not set');
    process.exit(1);
  }

  const client = twilio(accountSid, authToken);

  try {
    const message = await client.messages(messageSid).fetch();
    
    console.log('📊 SMS Message Status:\n');
    console.log(`   SID: ${message.sid}`);
    console.log(`   Status: ${message.status}`);
    console.log(`   To: ${message.to}`);
    console.log(`   From: ${message.from}`);
    console.log(`   Date Created: ${message.dateCreated}`);
    console.log(`   Date Sent: ${message.dateSent || 'Not sent yet'}`);
    console.log(`   Date Updated: ${message.dateUpdated}`);
    console.log(`   Error Code: ${message.errorCode || 'None'}`);
    console.log(`   Error Message: ${message.errorMessage || 'None'}`);
    
    if (message.status === 'failed') {
      console.log('\n❌ Message failed to send!');
      if (message.errorCode === 21610) {
        console.log('\n💡 Error 21610: Unverified Recipient');
        console.log('   This means your Twilio trial account can only send to verified numbers.');
        console.log('   Solution:');
        console.log('   1. Go to https://console.twilio.com/us1/develop/phone-numbers/manage/verified');
        console.log('   2. Add and verify your phone number');
        console.log('   3. Try sending again');
      } else if (message.errorCode === 21211) {
        console.log('\n💡 Error 21211: Invalid "To" Phone Number');
        console.log('   Check that the phone number format is correct: +1XXXXXXXXXX');
      }
    } else if (message.status === 'queued' || message.status === 'sending') {
      console.log('\n⏳ Message is still being processed...');
      console.log('   This is normal - delivery can take a few seconds to a minute.');
    } else if (message.status === 'sent' || message.status === 'delivered') {
      console.log('\n✅ Message was sent successfully!');
      console.log('   If you didn\'t receive it, check:');
      console.log('   - Phone is on and has signal');
      console.log('   - Number is correct');
      console.log('   - Check spam/blocked messages');
    }
    
  } catch (error) {
    console.error('❌ Error checking message status:', error.message);
  }
}

// Get message SID from command line argument or use the latest one
const messageSid = process.argv[2] || 'SM19168d06030b5b856324743a82fc1b04';

console.log('Checking SMS status...\n');
checkSMSStatus(messageSid);

