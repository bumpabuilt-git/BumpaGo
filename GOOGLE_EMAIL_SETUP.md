# Google Email Configuration Setup

## Overview
The application has been updated to work with Google's Gmail SMTP service instead of Microsoft 365. You need to update the following environment variables in your Replit secrets.

## Required Environment Variables

Update these secrets in your Replit environment:

### SMTP_HOST
- **Old Value:** `smtp.office365.com` (Microsoft 365)
- **New Value:** `smtp.gmail.com`

### SMTP_PORT
- **Current Value:** `587` (keep this the same)
- **New Value:** `587` (no change needed)

### SMTP_USER
- **Old Value:** Your Microsoft 365 email
- **New Value:** `no-reply@bumpabuilt.com` (your Google email)

### SMTP_PASSWORD
- **Old Value:** Microsoft 365 app password
- **New Value:** Google App Password (see instructions below)

## Google App Password Setup

Since you're using a custom domain (bumpabuilt.com) with Google Workspace, you'll need to:

1. **Enable 2-Factor Authentication** (if not already enabled)
   - Go to your Google Account settings
   - Security → 2-Step Verification
   - Enable 2-step verification

2. **Create an App Password**
   - Go to Google Account settings
   - Security → 2-Step Verification → App passwords
   - Select "Mail" as the app
   - Select "Other" as the device and name it "BumpaGo App"
   - Copy the 16-character app password

3. **Update Replit Secrets**
   - In Replit, go to Secrets tab
   - Update the `SMTP_PASSWORD` with the Google App Password (16 characters, no spaces)

## Configuration Changes Made

The application now includes:
- ✅ Updated SMTP configuration for Gmail
- ✅ Optimized rate limiting for Gmail (14 emails/second instead of 20)
- ✅ Proper TLS settings for Google's servers
- ✅ Connection pooling optimized for Gmail

## Testing

After updating the secrets:
1. The application will automatically restart
2. Test email functionality by triggering any email (like password reset)
3. Check server logs for any connection errors

## Troubleshooting

**Current Issue: "Username and Password not accepted" Error (STILL OCCURRING)**

Gmail is still rejecting the authentication even after updating the App Password. Here's the step-by-step fix:

1. **Verify 2-Factor Authentication is enabled:**
   - Go to [Google Account Security](https://myaccount.google.com/security)
   - Ensure "2-Step Verification" is ON
   - This is REQUIRED for App Passwords

2. **Create a new App Password:**
   - Go to [Google Account Security](https://myaccount.google.com/security)
   - Click "2-Step Verification"
   - Scroll down to "App passwords"
   - Click "App passwords"
   - Select "Mail" and "Other (Custom name)"
   - Enter "BumpaGo Email" as the name
   - Copy the 16-character password (no spaces)

3. **Update Replit Secrets with the exact values:**
   - `SMTP_USER`: `no-reply@bumpabuilt.com`
   - `SMTP_PASSWORD`: The 16-character App Password (no spaces)
   - `SMTP_HOST`: `smtp.gmail.com`

**Important Notes:**
- Regular Google passwords will NOT work - you MUST use an App Password
- Remove any spaces from the App Password when entering it
- The email must be managed through Google Workspace (not just forwarded)

**Common Issues:**
- **Authentication failed:** Make sure you're using the App Password, not your regular Google password
- **Connection timeout:** Verify SMTP_HOST is set to `smtp.gmail.com`
- **Rate limiting:** The app is configured to send 14 emails/second (within Gmail's 15/second limit)

**Security Note:** 
App passwords are more secure than using your main password and can be revoked independently if needed.