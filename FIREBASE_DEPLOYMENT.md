# Firebase Deployment Guide for OMI App

## Project Information
- **Project ID**: omi-app-1762210204
- **Project Name**: OMI App
- **Console**: https://console.firebase.google.com/project/omi-app-1762210204/overview

## Configuration Steps

### 1. Set Up Environment Variables (REQUIRED)

Before your app will work, you need to configure the OpenAI API key:

```bash
# Set the required OpenAI API key
firebase functions:secrets:set OPENAI_API_KEY
```

When prompted, paste your OpenAI API key.

### 2. Optional Environment Variables

If you want to use additional features, configure these as well:

```bash
# For SMS functionality (Twilio)
firebase functions:secrets:set TWILIO_ACCOUNT_SID
firebase functions:secrets:set TWILIO_AUTH_TOKEN
firebase functions:secrets:set TWILIO_PHONE_NUMBER

# For Google Calendar integration
firebase functions:secrets:set GOOGLE_CLIENT_ID
firebase functions:secrets:set GOOGLE_CLIENT_SECRET
firebase functions:secrets:set GOOGLE_REDIRECT_URI

# For email functionality
firebase functions:secrets:set EMAIL_USER
firebase functions:secrets:set EMAIL_PASSWORD
```

Alternatively, you can run the helper script:
```bash
./configure-env.sh
```

### 3. Update Functions to Use Secrets

The functions/index.js needs to be updated to reference the secrets. Edit the file to add:

```javascript
const { defineSecret } = require('firebase-functions/params');

// Define secrets
const openaiApiKey = defineSecret('OPENAI_API_KEY');
```

And update the function export to:

```javascript
exports.api = functions
  .runWith({ secrets: ['OPENAI_API_KEY'] })
  .https.onRequest(app);
```

### 4. Deploy

```bash
firebase deploy
```

Or deploy specific parts:
```bash
# Deploy only hosting
firebase deploy --only hosting

# Deploy only functions
firebase deploy --only functions
```

## Access Your Deployed App

After deployment:
- **Hosting URL**: Will be shown after deployment (usually https://omi-app-1762210204.web.app)
- **Functions URL**: https://us-central1-omi-app-1762210204.cloudfunctions.net/api
- **Webhook URL**: https://us-central1-omi-app-1762210204.cloudfunctions.net/api/webhook

## Troubleshooting

### Functions not working
1. Check that environment variables are set: `firebase functions:secrets:access OPENAI_API_KEY`
2. Check function logs: `firebase functions:log`

### Hosting not loading
1. Make sure files are in the `public` directory
2. Redeploy: `firebase deploy --only hosting`

## Local Testing

Test functions locally:
```bash
firebase emulators:start
```

This will start:
- Functions emulator on http://localhost:5001
- Hosting emulator on http://localhost:5000

## Important Notes

1. **Socket.io**: Firebase Functions have limitations with WebSocket connections. Real-time features may need adjustment.
2. **Cold Starts**: Functions may have cold start delays. Consider using Firebase App Hosting for better performance.
3. **Costs**: Monitor your Firebase usage at the console to avoid unexpected charges.
