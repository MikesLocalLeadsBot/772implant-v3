# 772 Implant Lead Backend

## Architecture

- Browser forms submit to `POST /api/lead.php` on your own domain.
- `api/lead.php` validates, rate-limits, and sends SMTP email notifications.
- The same backend optionally forwards the lead to Google Apps Script.
- Apps Script validates a shared secret token, then appends to Google Sheets.

This keeps all secrets server-side and out of frontend JavaScript.

## 1) Local setup

1. In the project root, copy `.env.example` to `.env`
2. Fill in SMTP + recipient values
3. Install dependencies:

```bash
composer install --no-dev --optimize-autoloader
```

## 2) Required `.env` values

- `LEAD_RECIPIENT_EMAILS=implantteeth@gmail.com,doctor@example.com`
- `MAIL_FROM=...`
- `MAIL_FROM_NAME=...`
- `MAIL_FROM_TO_PATIENT=care@772implant.com`
- `MAIL_FROM_TO_PATIENT_NAME=772 Implant Care Team`
- `ENABLE_PATIENT_AUTOREPLY=true`
- `SMTP_HOST=...`
- `SMTP_PORT=587` with `SMTP_ENCRYPTION=tls` or `SMTP_PORT=465` with `SMTP_ENCRYPTION=ssl`
- `SMTP_USER=...`
- `SMTP_PASS=...`
- `ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com`

## 3) Google Apps Script setup (for Sheets)

1. Open your target Google Sheet
2. Go to `Extensions -> Apps Script`
3. Paste `backend/Code.gs`
4. In Apps Script: `Project Settings -> Script properties`
5. Add:
   - `SHEET_ID=<your sheet id>`
   - `INTEGRATION_TOKEN=<long random secret>`
6. Deploy as Web App:
   - Execute as: `Me`
   - Who has access: `Anyone`
7. Copy deployment URL

Then set in website `.env`:

- `GOOGLE_SCRIPT_URL=<deployment url>`
- `GOOGLE_SCRIPT_TOKEN=<same INTEGRATION_TOKEN>`

## 4) SiteGround deployment notes

1. Upload site files including `api/`.
2. Upload `.env` (do not commit it).
3. Run `composer install --no-dev --optimize-autoloader` on server.
4. Confirm PHP has `curl` enabled.
5. Ensure document root includes this project root.

## 5) Security controls included

- Server-side input validation and normalization
- Honeypot field for bot noise reduction
- Per-IP rate limiting
- Origin allowlist enforcement (`ALLOWED_ORIGINS`)
- Secrets stored in `.env` only
- Shared-secret validation between website backend and Apps Script

## 6) Smoke tests

1. Submit contact form
2. Confirm email arrives at `implantteeth@gmail.com`
3. Confirm row appears in Google Sheet
4. Check `storage/logs/lead-errors.log` if either integration fails
