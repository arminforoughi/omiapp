require('dotenv').config();
const twilio = require('twilio');

async function checkVerifiedNumbers() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const toPhone = process.env.TWILIO_TO_PHONE;

  if (!accountSid || !authToken) {
    console.error('❌ Twilio credentials not set');
    process.exit(1);
  }

  const client = twilio(accountSid, authToken);

  try {
    // Check account type
    const account = await client.api.accounts(accountSid).fetch();
    const isTrial = account.type === 'Trial';
    
    console.log(`Account Type: ${account.type}\n`);
    
    if (isTrial) {
      console.log('⚠️  You are using a Twilio TRIAL account.');
      console.log('   Trial accounts can ONLY send SMS to verified phone numbers.\n');
      
      // Try to list outgoing caller IDs (verified numbers)
      try {
        const callerIds = await client.outgoingCallerIds.list({ limit: 20 });
        
        console.log('📱 Verified Phone Numbers (can receive SMS):');
        if (callerIds.length > 0) {
          callerIds.forEach(callerId => {
            const isTarget = callerId.phoneNumber === toPhone;
            console.log(`   ${isTarget ? '✅' : '   '} ${callerId.phoneNumber} ${isTarget ? '<-- THIS IS YOUR TARGET NUMBER' : ''}`);
          });
          
          const isVerified = callerIds.some(c => c.phoneNumber === toPhone);
          if (!isVerified && toPhone) {
            console.log(`\n❌ ${toPhone} is NOT verified!`);
            console.log('\n💡 To verify your phone number:');
            console.log('   1. Go to: https://console.twilio.com/us1/develop/phone-numbers/manage/verified');
            console.log('   2. Click "Add a new Caller ID" or "Verify a number"');
            console.log('   3. Enter your phone number: ' + toPhone);
            console.log('   4. Verify the code sent to your phone');
            console.log('   5. Try sending SMS again');
          } else if (isVerified) {
            console.log(`\n✅ ${toPhone} is verified! SMS should work.`);
          }
        } else {
          console.log('   No verified numbers found.');
          if (toPhone) {
            console.log(`\n❌ ${toPhone} needs to be verified first!`);
            console.log('\n💡 Verify it at: https://console.twilio.com/us1/develop/phone-numbers/manage/verified');
          }
        }
      } catch (error) {
        console.error('Error checking verified numbers:', error.message);
      }
    } else {
      console.log('✅ You have a paid Twilio account - can send to any number!');
      if (toPhone) {
        console.log(`   Target number: ${toPhone}`);
      }
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkVerifiedNumbers();

