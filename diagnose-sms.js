require('dotenv').config();
const twilio = require('twilio');

async function diagnoseSMS() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_PHONE_NUMBER;
  const toNumber = process.env.TWILIO_TO_PHONE;

  if (!accountSid || !authToken) {
    console.error('❌ Twilio credentials not set');
    process.exit(1);
  }

  const client = twilio(accountSid, authToken);

  console.log('🔍 SMS Delivery Diagnostics\n');
  console.log('=' .repeat(50));

  // 1. Check account status
  try {
    const account = await client.api.accounts(accountSid).fetch();
    console.log('\n1️⃣ Account Status:');
    console.log(`   Type: ${account.type}`);
    console.log(`   Status: ${account.status}`);
    console.log(`   Friendly Name: ${account.friendlyName}`);
  } catch (error) {
    console.error('   Error checking account:', error.message);
  }

  // 2. Check Twilio phone number
  if (fromNumber) {
    console.log('\n2️⃣ Twilio Phone Number:');
    try {
      const numbers = await client.incomingPhoneNumbers.list();
      const ourNumber = numbers.find(n => n.phoneNumber === fromNumber.replace(/\s+/g, ''));
      
      if (ourNumber) {
        console.log(`   ✅ Found: ${ourNumber.phoneNumber}`);
        console.log(`   Friendly Name: ${ourNumber.friendlyName || 'N/A'}`);
        console.log(`   Capabilities:`);
        console.log(`     - SMS: ${ourNumber.capabilities.sms ? '✅' : '❌'}`);
        console.log(`     - Voice: ${ourNumber.capabilities.voice ? '✅' : '❌'}`);
        console.log(`     - MMS: ${ourNumber.capabilities.mms ? '✅' : '❌'}`);
        console.log(`   Region: ${ourNumber.region || 'N/A'}`);
        console.log(`   Country: ${ourNumber.addressRequirements || 'N/A'}`);
      } else {
        console.log(`   ⚠️  ${fromNumber} not found in your account`);
        console.log(`   💡 Make sure this is the correct number from: https://console.twilio.com/us1/develop/phone-numbers/manage/incoming`);
      }
    } catch (error) {
      console.error('   Error checking number:', error.message);
    }
  }

  // 3. Check recent message failures
  console.log('\n3️⃣ Recent Message History:');
  try {
    const messages = await client.messages.list({ limit: 5, to: toNumber });
    
    if (messages.length > 0) {
      console.log(`   Found ${messages.length} recent messages to ${toNumber}:`);
      messages.forEach((msg, i) => {
        console.log(`\n   Message ${i + 1}:`);
        console.log(`     SID: ${msg.sid}`);
        console.log(`     Status: ${msg.status}`);
        console.log(`     From: ${msg.from}`);
        console.log(`     Date: ${msg.dateSent || msg.dateCreated}`);
        if (msg.errorCode) {
          console.log(`     ❌ Error Code: ${msg.errorCode}`);
          console.log(`     Error Message: ${msg.errorMessage || 'N/A'}`);
          
          // Explain error codes
          const errorExplanations = {
            '30032': 'Carrier rejected the message - possible reasons:\n        • Carrier blocking messages from this number\n        • Number may be on DNC list\n        • Carrier filtering/spam protection\n        • Regional restrictions',
            '21610': 'Unverified recipient (Trial account restriction)',
            '21211': 'Invalid "To" phone number format',
            '21408': 'Permission to send an SMS has not been enabled for the region indicated',
            '30003': 'Unreachable destination handset',
            '30004': 'Message blocked',
            '30005': 'Unknown destination handset',
            '30006': 'Landline or unreachable carrier'
          };
          
          if (errorExplanations[msg.errorCode]) {
            console.log(`     💡 Explanation: ${errorExplanations[msg.errorCode]}`);
          }
        }
      });
    } else {
      console.log(`   No recent messages found`);
    }
  } catch (error) {
    console.error('   Error checking messages:', error.message);
  }

  // 4. Recommendations
  console.log('\n4️⃣ Recommendations:\n');
  
  if (toNumber) {
    console.log(`   Target Number: ${toNumber}`);
    console.log(`\n   💡 Solutions to try:`);
    console.log(`   1. Check Twilio Message Logs:`);
    console.log(`      https://console.twilio.com/us1/monitor/logs/sms`);
    console.log(`\n   2. Verify the phone number is correct:`);
    console.log(`      - Format: +1XXXXXXXXXX (E.164 format)`);
    console.log(`      - Include country code (+1 for US)`);
    console.log(`      - No spaces or dashes`);
    console.log(`\n   3. Check if carrier is blocking:`);
    console.log(`      - Contact your carrier about message blocking`);
    console.log(`      - Try from a different carrier's number if possible`);
    console.log(`      - Check if number is on any DNC list`);
    console.log(`\n   4. Test with Twilio Console:`);
    console.log(`      - Go to: https://console.twilio.com/us1/monitor/logs/sms`);
    console.log(`      - Click "Send a message"`);
    console.log(`      - Try sending directly from console`);
    console.log(`\n   5. Try a different Twilio number:`);
    console.log(`      - Get a new number: https://console.twilio.com/us1/develop/phone-numbers/manage/search`);
    console.log(`      - Some numbers have better delivery rates`);
    console.log(`\n   6. Contact Twilio Support:`);
    console.log(`      - If issue persists: https://support.twilio.com/`);
    console.log(`      - They can check carrier-specific issues`);
  }
}

diagnoseSMS();

