require('dotenv').config();
const fetch = require('node-fetch');

// Test contact sharing trigger
async function testContactTrigger() {
  const webhookUrl = process.env.WEBHOOK_URL || 'http://localhost:3000/webhook';
  
  console.log('Testing contact sharing trigger...\n');
  console.log(`Webhook URL: ${webhookUrl}\n`);
  
  // Test messages that should trigger contact sharing
  const testMessages = [
    {
      name: 'Phone Number',
      message: 'My phone number is 415-555-1234',
      description: 'Should detect phone number'
    },
    {
      name: 'Email',
      message: 'Email me at john.doe@example.com',
      description: 'Should detect email address'
    },
    {
      name: 'Full Contact',
      message: 'Hi, I am Jane Smith. My number is 555-123-4567 and email is jane@example.com',
      description: 'Should detect name, phone, and email'
    },
    {
      name: 'Contact Info',
      message: 'Here is my contact information: call me at (415) 555-9876',
      description: 'Should detect phone with trigger words'
    }
  ];
  
  for (const test of testMessages) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Test: ${test.name}`);
    console.log(`Description: ${test.description}`);
    console.log(`Message: "${test.message}"`);
    console.log('-'.repeat(60));
    
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: test.message,
          conversation_id: `test_${Date.now()}`
        })
      });
      
      const result = await response.json();
      
      console.log('Response:');
      console.log(`  Contact Shared: ${result.contact_shared || false}`);
      console.log(`  Email Sent: ${result.email_sent || false}`);
      
      if (result.contact_info) {
        console.log('  Contact Info:');
        if (result.contact_info.name) console.log(`    Name: ${result.contact_info.name}`);
        if (result.contact_info.phone) console.log(`    Phone: ${result.contact_info.phone}`);
        if (result.contact_info.email) console.log(`    Email: ${result.contact_info.email}`);
      }
      
      if (result.email_result) {
        console.log('  Email Result:');
        console.log(`    Success: ${result.email_result.success || false}`);
        if (result.email_result.error) {
          console.log(`    Error: ${result.email_result.error}`);
        }
      }
      
      if (result.response) {
        console.log(`  Response Preview: ${result.response.substring(0, 100)}...`);
      }
      
      // Wait a bit between tests
      await new Promise(resolve => setTimeout(resolve, 2000));
      
    } catch (error) {
      console.error(`  Error: ${error.message}`);
    }
  }
  
  console.log(`\n${'='.repeat(60)}`);
  console.log('✅ Testing complete!');
  console.log('\n💡 Check your dashboard - you should see email notifications!');
  console.log('💡 Also check your inbox for the email summaries.');
}

testContactTrigger().catch(console.error);



