# 772 Implant Website - Backend Setup Guide

## Overview

This document explains how to set up the backend for form handling, email notifications, and Google Sheets integration.

---

## Google Apps Script Setup

### Step 1: Create a Google Sheet for Leads

1. Go to [Google Sheets](https://sheets.google.com) and create a new spreadsheet
2. Name it "772 Implant Leads"
3. Copy the Sheet ID from the URL:
   - URL format: `https://docs.google.com/spreadsheets/d/[SHEET_ID]/edit`
   - Example: `https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit`
   - The SHEET_ID would be: `1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms`

### Step 2: Set Up Google Apps Script

1. In your Google Sheet, go to **Extensions > Apps Script**
2. Delete any existing code
3. Copy the contents of `Code.gs` into the editor
4. Update the CONFIG section with your actual values:
   ```javascript
   const CONFIG = {
     SHEET_ID: 'YOUR_ACTUAL_SHEET_ID',
     DOCTOR_EMAIL: 'leads@772implant.com',
     PATIENT_AUTO_REPLY_EMAIL: 'care@772implant.com',
     // ... other settings
   };
   ```
5. Click **Save** (Ctrl+S)

### Step 3: Deploy as Web App

1. Click **Deploy > New deployment**
2. Click the gear icon ⚙️ next to "Select type"
3. Choose **Web app**
4. Configure:
   - Description: "772 Implant Form Backend v1"
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Click **Deploy**
6. Copy the **Web app URL** - you'll need this for the frontend

### Step 4: Update Frontend Form Handler

1. Open `assets/js/main.js`
2. Find the `submitToGoogleScript` function
3. Update the `scriptUrl` with your deployment URL:
   ```javascript
   const scriptUrl = 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec';
   ```

---

## Email Setup (Gmail)

### For Gmail Senders:

1. Go to [Google Account Security](https://myaccount.google.com/security)
2. Enable 2-Factor Authentication if not already enabled
3. Go to **App passwords**
4. Select app: "Mail"
5. Select device: "Other (Custom name)" - enter "772 Implant Website"
6. Click **Generate**
7. Copy the 16-character password
8. In `Code.gs`, set:
   ```javascript
   SMTP_USER: 'care@772implant.com', // Your Gmail
   SMTP_PASS: 'xxxx xxxx xxxx xxxx'  // App password
   ```

### For Other SMTP Providers:

Update these in `Code.gs`:
```javascript
SMTP_HOST: 'smtp.your-provider.com',
SMTP_PORT: 587, // or 465 for SSL
SMTP_USER: 'your-username',
SMTP_PASS: 'your-password'
```

---

## Testing

### Test the Backend:

1. Open your Google Apps Script editor
2. Select `testSetup` from the function dropdown
3. Click **Run**
4. Check the execution log for any errors

### Test the Forms:

1. Open the website locally
2. Fill out any form
3. Check:
   - [ ] Data appears in Google Sheet
   - [ ] Doctor receives email notification
   - [ ] Patient receives auto-reply

---

## Troubleshooting

### "Permission denied" errors
- Make sure the Web App is deployed with "Anyone" access
- Re-deploy if you made changes to the code

### Emails not sending
- Check the execution log in Apps Script (Executions tab)
- Verify SMTP credentials are correct
- For Gmail, ensure you're using an App Password, not your regular password

### Form submissions not appearing in sheet
- Check the execution log for errors
- Verify the SHEET_ID is correct
- Make sure the sheet hasn't been deleted

---

## Form Types Handled

| Form | Endpoint | Description |
|------|----------|-------------|
| Consultation | `formType: 'consultation'` | Main lead form |
| Quiz | `formType: 'quiz'` | Smile assessment results |
| Contact | `formType: 'contact'` | General contact form |
| Popup | `formType: 'popup'` | Exit-intent popup |

---

## Support

For issues with the backend, check:
1. Google Apps Script Execution Log
2. Browser console for frontend errors
3. Network tab to see if requests are completing

---

## Maintenance

- Monitor your Google Sheet for new leads
- Review email deliverability regularly
- Update the deployment if you modify the code
