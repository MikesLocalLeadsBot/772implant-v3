/**
 * 772 Implant - Google Apps Script Lead Ingest
 * Receives secure server-to-server POST requests and writes leads to Google Sheets.
 *
 * Required Script Properties:
 * - SHEET_ID: target spreadsheet id
 * - INTEGRATION_TOKEN: shared secret used by website backend
 */

const CONFIG = {
  // Change if you want a different tab name
  SHEET_NAME: '772 Implant',
  DEFAULT_STATUS: 'Lead',
  HEADERS: [
    'Date Submitted',
    'Status',
    'Name',
    'Email',
    'Phone',
    'Called #',
    'Interest',
    'Preferred contact',
    'Best time',
    'Message',
    'Notes',
    'ZIP',
    'Reason Not Interested',
    'Condition',
    'Dates Called',
    'Appt Date & Time',
    'Call Back Date',
    'Appt Request?',
    'Sign Up? Price?',
    'Form',
    'Page',
    'Referrer',
    'Treatment Plan Sent?',
    "Mike's Targeting Notes"
  ]
};

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse(400, { success: false, message: 'Missing payload' });
    }

    const payload = JSON.parse(e.postData.contents);
    const expectedToken = (PropertiesService.getScriptProperties().getProperty('INTEGRATION_TOKEN') || '').trim();
    const providedToken = String(payload.integrationToken || '').trim();

    if (!expectedToken || providedToken !== expectedToken) {
      return jsonResponse(401, { success: false, message: 'Unauthorized' });
    }

    const spreadsheetId = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
    if (!spreadsheetId) {
      return jsonResponse(500, { success: false, message: 'Missing SHEET_ID property' });
    }

    const sheet = getOrCreateSheet(spreadsheetId, CONFIG.SHEET_NAME);
    ensureHeaders(sheet);

    // Keep row 2 as divider and always place newest lead on row 3.
    // Insert BEFORE row 3 so existing leads move down.
    sheet.insertRowsBefore(3, 1);
    normalizeLeadRowFormatting(sheet);
    const rowData = buildLeadRow(payload);
    sheet.getRange(3, 1, 1, CONFIG.HEADERS.length).setValues([rowData]);

    return jsonResponse(200, { success: true });
  } catch (error) {
    console.error('Error in doPost:', error);
    return jsonResponse(500, { success: false, message: 'Server error' });
  }
}

function doGet() {
  return jsonResponse(200, {
    service: '772 Implant Lead Ingest',
    status: 'online'
  });
}

function buildLeadRow(payload) {
  const firstName = clean(payload.first_name);
  const lastName = clean(payload.last_name);
  const providedName = clean(payload.name);
  const fullName = providedName || [firstName, lastName].filter(Boolean).join(' ').trim();
  const interest = clean(payload.interest) || clean(payload.subject) || clean(payload.formType);
  const zip = clean(payload.zip) || clean(payload.postal_code) || clean(payload['address-1-zip']);
  const submittedAt = parseSubmittedDate(payload.submitted_at);

  return [
    submittedAt,
    CONFIG.DEFAULT_STATUS,
    fullName,
    clean(payload.email),
    clean(payload.phone),
    '',
    interest,
    clean(payload.contact_method),
    clean(payload.best_time),
    clean(payload.message),
    '',
    zip,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    clean(payload.formType),
    clean(payload.page_url),
    clean(payload.referrer),
    '',
    ''
  ];
}

function normalizeLeadRowFormatting(sheet) {
  const width = CONFIG.HEADERS.length;
  const row3 = sheet.getRange(3, 1, 1, width);
  const row4 = sheet.getRange(4, 1, 1, width);

  // Prefer data-row formatting from row 4. If unavailable, clear divider styling.
  if (sheet.getLastRow() >= 4) {
    row4.copyTo(row3, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  } else {
    row3.clearFormat();
    row3.setBackground('#ffffff');
    row3.setFontColor('#000000');
  }
}

function parseSubmittedDate(value) {
  if (!value) {
    return new Date();
  }

  const d = new Date(value);
  if (isNaN(d.getTime())) {
    return new Date();
  }

  return d;
}

function clean(value) {
  return String(value || '').trim();
}

function getOrCreateSheet(spreadsheetId, sheetName) {
  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  let sheet = spreadsheet.getSheetByName(sheetName);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(sheetName);
  }

  return sheet;
}

function ensureHeaders(sheet) {
  const headerWidth = CONFIG.HEADERS.length;

  if (sheet.getMaxColumns() < headerWidth) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), headerWidth - sheet.getMaxColumns());
  }

  // Force canonical headers in row 1 for clean CRM structure.
  sheet.getRange(1, 1, 1, headerWidth).setValues([CONFIG.HEADERS]);
  sheet.setFrozenRows(1);

  // Clear any trailing legacy headers to avoid confusion.
  const lastColumn = sheet.getLastColumn();
  if (lastColumn > headerWidth) {
    sheet.getRange(1, headerWidth + 1, 1, lastColumn - headerWidth).clearContent();
  }
}

function jsonResponse(statusCode, body) {
  return ContentService
    .createTextOutput(JSON.stringify({ ...body, statusCode }))
    .setMimeType(ContentService.MimeType.JSON);
}
