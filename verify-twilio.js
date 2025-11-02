require('dotenv').config();
const twilio = require('twilio');

async function verifyTwilio() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;

  if (!accountSid || !authToken) {
    console.error('❌ TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN not set in .env');
    process.exit(1);
  }

  console.log('Verifying Twilio credentials...\n');
  console.log(`Account SID: ${accountSid.substring(0, 10)}...`);
  console.log(`Auth Token: ${authToken.substring(0, 10)}...\n`);

  try {
    const client = twilio(accountSid, authToken);
    
    // Try to fetch account info to verify credentials
    const account = await client.api.accounts(accountSid).fetch();
    
    console.log('✅ Twilio credentials are valid!');
    console.log(`   Account Name: ${account.friendlyName || 'N/A'}`);
    console.log(`   Account Status: ${account.status || 'N/A'}`);
    
    // Check available phone numbers
    const incomingNumbers = await client.incomingPhoneNumbers.list({ limit: 5 });
    console.log(`\n📱 Available Twilio Phone Numbers:`);
    if (incomingNumbers.length > 0) {
      incomingNumbers.forEach(num => {
        console.log(`   - ${num.phoneNumber} (${num.friendlyName || 'No name'})`);
      });
    } else {
      console.log('   No phone numbers found. Get one from: https://console.twilio.com/us1/develop/phone-numbers/manage/incoming');
    }
    
  } catch (error) {
    console.error('❌ Twilio authentication failed!');
    console.error(`   Error: ${error.message}`);
    console.error(`   Code: ${error.code}`);
    
    if (error.code === 20003) {
      console.log('\n💡 This usually means:');
      console.log('   1. Your Account SID or Auth Token is incorrect');
      console.log('   2. Your Twilio account is suspended');
      console.log('   3. You need to verify your account at https://console.twilio.com/');
    }
    
    console.log('\n📝 To fix this:');
    console.log('   1. Go to https://console.twilio.com/');
    console.log('   2. Check your Account SID and Auth Token');
    console.log('   3. Make sure your account is active');
    console.log('   4. If using a trial account, verify your phone number');
    
    process.exit(1);
  }
}

verifyTwilio();

