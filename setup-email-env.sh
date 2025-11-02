#!/bin/bash

# Script to help set up email environment variables
# Usage: ./setup-email-env.sh

echo "Setting up email configuration..."
echo ""

# Get email from user
read -p "Enter your Gmail address: " email_user
read -p "Enter recipient email (where you want to receive summaries): " email_to
echo ""
echo "Enter your Google App Password (16 characters, spaces will be removed automatically):"
read -p "App Password: " app_password

# Remove spaces from app password
clean_password=$(echo "$app_password" | tr -d ' ')

# Check if .env exists
if [ ! -f .env ]; then
    echo "Creating .env file..."
    touch .env
fi

# Remove existing email config
sed -i.bak '/^EMAIL_/d; /^SMTP_/d; /^SENDGRID_/d' .env
rm -f .env.bak

# Add email configuration
echo "" >> .env
echo "# Email Configuration (for contact sharing feature)" >> .env
echo "EMAIL_SERVICE=gmail" >> .env
echo "EMAIL_USER=$email_user" >> .env
echo "EMAIL_PASSWORD=$clean_password" >> .env
echo "EMAIL_FROM=$email_user" >> .env
echo "EMAIL_TO=$email_to" >> .env

echo ""
echo "✅ Email configuration added to .env file!"
echo ""
echo "Configuration:"
echo "  EMAIL_USER: $email_user"
echo "  EMAIL_TO: $email_to"
echo "  EMAIL_PASSWORD: (hidden)"
echo ""
echo "Run 'node test-email.js' to test!"

