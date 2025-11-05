#!/bin/bash

echo "=== Firebase Environment Configuration ==="
echo ""
echo "This script will help you configure environment variables for your Firebase Functions."
echo ""

# Required variables
echo "Setting up REQUIRED variables..."
echo ""
echo "1. OpenAI API Key (REQUIRED for conversation and image generation)"
firebase functions:secrets:set OPENAI_API_KEY

echo ""
echo "=== Optional Variables ==="
echo ""
read -p "Do you want to configure Twilio (for SMS)? (y/n): " setup_twilio
if [ "$setup_twilio" = "y" ]; then
  firebase functions:secrets:set TWILIO_ACCOUNT_SID
  firebase functions:secrets:set TWILIO_AUTH_TOKEN
  firebase functions:secrets:set TWILIO_PHONE_NUMBER
fi

echo ""
read -p "Do you want to configure Google Calendar? (y/n): " setup_calendar
if [ "$setup_calendar" = "y" ]; then
  firebase functions:secrets:set GOOGLE_CLIENT_ID
  firebase functions:secrets:set GOOGLE_CLIENT_SECRET
  firebase functions:secrets:set GOOGLE_REDIRECT_URI
fi

echo ""
read -p "Do you want to configure Email? (y/n): " setup_email
if [ "$setup_email" = "y" ]; then
  firebase functions:secrets:set EMAIL_USER
  firebase functions:secrets:set EMAIL_PASSWORD
fi

echo ""
echo "✅ Environment configuration complete!"
echo ""
echo "You can now deploy with: firebase deploy"
