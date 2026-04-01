/**
 * 772 Implant - Google Apps Script Backend
 * Handles form submissions, SMTP emails, and Google Sheets integration
 * 
 * SETUP INSTRUCTIONS:
 * 1. Create a new Google Sheet and copy the Sheet ID from the URL
 * 2. Go to Extensions > Apps Script
 * 3. Replace this code and save
 * 4. Deploy as Web App (Execute as: Me, Access: Anyone)
 * 5. Copy the deployment URL for use in your HTML forms
 */

// ============================================
// CONFIGURATION - Replace these values
// ============================================
const CONFIG = {
  // Google Sheet ID (from the sheet URL)
  SHEET_ID: 'YOUR_GOOGLE_SHEET_ID_HERE',
  
  // Email Configuration
  DOCTOR_EMAIL: 'leads@772implant.com',
  PATIENT_AUTO_REPLY_EMAIL: 'care@772implant.com',
  PRACTICE_NAME: '772 Implant',
  PRACTICE_PHONE: '(772) 467-5268',
  PRACTICE_ADDRESS: '900 SE Ocean Blvd., Suite A-103, Stuart, FL 34994',
  
  // Email SMTP Settings (for custom SMTP if not using Gmail)
  // For Gmail, use your Gmail address and App Password
  SMTP_HOST: 'smtp.gmail.com',
  SMTP_PORT: 465,
  SMTP_USER: 'care@772implant.com', // Your Gmail address
  SMTP_PASS: 'YOUR_APP_PASSWORD_HERE' // Gmail App Password
};

// ============================================
// DO NOT EDIT BELOW UNLESS YOU KNOW WHAT YOU'RE DOING
// ============================================

/**
 * Handle POST requests from website forms
 */
function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const formType = payload.formType || 'unknown';
    
    // Log the submission
    console.log('Received form submission:', formType, payload);
    
    // Add to Google Sheets
    addToSheet(payload);
    
    // Send appropriate emails
    if (formType === 'consultation') {
      sendDoctorNotification(payload);
      sendPatientAutoReply(payload);
    } else if (formType === 'quiz') {
      sendDoctorQuizNotification(payload);
      sendPatientQuizAutoReply(payload);
    } else if (formType === 'contact') {
      sendDoctorContactNotification(payload);
      sendPatientAutoReply(payload);
    } else if (formType === 'popup') {
      sendDoctorPopupNotification(payload);
    }
    
    return ContentService
      .createTextOutput(JSON.stringify({ success: true, message: 'Form submitted successfully' }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (error) {
    console.error('Error processing form submission:', error);
    return ContentService
      .createTextOutput(JSON.stringify({ success: false, error: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Handle GET requests (for testing)
 */
function doGet(e) {
  return ContentService
    .createTextOutput(JSON.stringify({ 
      status: 'online',
      service: '772 Implant Form Backend',
      version: '1.0.0'
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Add submission to Google Sheet
 */
function addToSheet(data) {
  const sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getActiveSheet();
  
  // Determine headers based on form type
  let headers = [];
  let values = [];
  
  if (data.formType === 'consultation' || data.formType === 'contact') {
    headers = ['Timestamp', 'Form Type', 'Name', 'Email', 'Phone', 'Dental Issue', 'Message', 'IP Address'];
    values = [
      new Date(),
      data.formType || 'unknown',
      data.name || '',
      data.email || '',
      data.phone || '',
      data.dentalIssue || '',
      data.message || '',
      data.ipAddress || ''
    ];
  } else if (data.formType === 'quiz') {
    headers = ['Timestamp', 'Form Type', 'Name', 'Email', 'Phone', 'Quiz Score', 'Concerns', 'IP Address'];
    values = [
      new Date(),
      'quiz',
      data.name || '',
      data.email || '',
      data.phone || '',
      data.score || 'N/A',
      data.concerns || '',
      data.ipAddress || ''
    ];
  } else if (data.formType === 'popup') {
    headers = ['Timestamp', 'Form Type', 'Name', 'Email', 'Phone', 'IP Address'];
    values = [
      new Date(),
      'popup',
      data.name || '',
      data.email || '',
      data.phone || '',
      data.ipAddress || ''
    ];
  }
  
  // Add row to sheet
  sheet.appendRow(values);
  
  // Optional: Format the timestamp column
  const lastRow = sheet.getLastRow();
  sheet.getRange(lastRow, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');
}

/**
 * Send notification email to doctor
 */
function sendDoctorNotification(data) {
  const subject = `New Patient Consultation Request - ${data.name}`;
  
  const body = `
New Consultation Request

Patient Information:
- Name: ${data.name}
- Email: ${data.email}
- Phone: ${data.phone}
- Dental Issue: ${data.dentalIssue || 'Not specified'}

Message:
${data.message || 'No additional message'}

---
Submitted from: 772implant.com/contact
Time: ${new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })}
  `;
  
  sendEmail(CONFIG.DOCTOR_EMAIL, subject, body);
}

/**
 * Send quiz results to doctor
 */
function sendDoctorQuizNotification(data) {
  const subject = `New Smile Quiz Submission - Score: ${data.score || 'N/A'}`;
  
  const body = `
New Smile Quiz Submission

Patient Information:
- Name: ${data.name}
- Email: ${data.email}
- Phone: ${data.phone}
- Quiz Score: ${data.score || 'N/A'}

Patient Concerns:
${data.concerns || 'No concerns specified'}

---
Submitted from: 772implant.com/quiz
Time: ${new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })}
  `;
  
  sendEmail(CONFIG.DOCTOR_EMAIL, subject, body);
}

/**
 * Send contact form notification to doctor
 */
function sendDoctorContactNotification(data) {
  const subject = `New Contact Form Submission - ${data.name}`;
  
  const body = `
New Contact Form Submission

Patient Information:
- Name: ${data.name}
- Email: ${data.email}
- Phone: ${data.phone}

Message:
${data.message || 'No message'}

---
Submitted from: 772implant.com/contact
Time: ${new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })}
  `;
  
  sendEmail(CONFIG.DOCTOR_EMAIL, subject, body);
}

/**
 * Send popup lead notification to doctor
 */
function sendDoctorPopupNotification(data) {
  const subject = `New Popup Lead - ${data.name}`;
  
  const body = `
New Popup Lead Captured

- Name: ${data.name}
- Email: ${data.email}
- Phone: ${data.phone || 'Not provided'}

---
Source: Popup on website
Time: ${new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })}
  `;
  
  sendEmail(CONFIG.DOCTOR_EMAIL, subject, body);
}

/**
 * Send auto-reply to patient after consultation request
 */
function sendPatientAutoReply(data) {
  const subject = `Thank You for Contacting 772 Implant - ${data.name}`;
  
  const body = `
Dear ${data.name},

Thank you for reaching out to 772 Implant! We have received your consultation request and our team will contact you within 24-48 hours to schedule your appointment.

Here's a summary of your request:
- Dental Concern: ${data.dentalIssue || 'To be discussed'}

While you wait, here are some helpful resources:
- Our FAQ: https://772implant.com/faq
- Before Your Visit: https://772implant.com/before-your-visit

If you have an urgent question, please call us at ${CONFIG.PRACTICE_PHONE}.

We look forward to helping you achieve the smile of your dreams!

Best regards,
${CONFIG.PRACTICE_NAME}
${CONFIG.PRACTICE_PHONE}
${CONFIG.PRACTICE_ADDRESS}
  `;
  
  sendEmail(data.email, subject, body);
}

/**
 * Send auto-reply to quiz taker
 */
function sendPatientQuizAutoReply(data) {
  const subject = `Your Smile Assessment Results - 772 Implant`;
  
  const body = `
Dear ${data.name},

Thank you for taking our Smile Assessment Quiz! Based on your answers, you may benefit from dental implants or another restorative procedure.

Your next steps:
1. Schedule a free consultation at ${CONFIG.PRACTICE_PHONE}
2. Or book online at: https://772implant.com/free-consultation

During your consultation, we'll:
- Perform a comprehensive oral exam
- Take 3D scans of your jaw
- Discuss all your treatment options
- Provide a detailed treatment plan

This consultation is completely free with no obligation. We'll help you understand all your options and find a solution that fits your budget.

We look forward to meeting you!

Best regards,
${CONFIG.PRACTICE_NAME}
${CONFIG.PRACTICE_PHONE}
${CONFIG.PRACTICE_ADDRESS}
  `;
  
  sendEmail(data.email, subject, body);
}

/**
 * Core email sending function using Gmail
 */
function sendEmail(to, subject, body) {
  try {
    GmailApp.sendEmail(to, subject, body, {
      from: CONFIG.PATIENT_AUTO_REPLY_EMAIL,
      name: CONFIG.PRACTICE_NAME
    });
    console.log('Email sent successfully to:', to);
  } catch (error) {
    console.error('Error sending email:', error);
    // Fallback to MailApp if GmailApp fails
    try {
      MailApp.sendEmail(to, subject, body);
    } catch (e) {
      console.error('MailApp fallback also failed:', e);
    }
  }
}

/**
 * Test function - run this to verify setup
 */
function testSetup() {
  console.log('Testing 772 Implant Backend...');
  console.log('Config:', CONFIG);
  
  // Test Google Sheet access
  try {
    const sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID);
    console.log('Google Sheet connected:', sheet.getName());
  } catch (e) {
    console.error('Google Sheet error:', e);
  }
  
  // Test email (uncomment to send test email)
  // sendEmail('your-email@gmail.com', 'Test Subject', 'Test Body');
  
  return 'Setup test complete. Check Logs for results.';
}